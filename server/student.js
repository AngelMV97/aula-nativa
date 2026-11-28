// server/student.js
const express = require("express");

// small helper to parse embeddings returned by Supabase (vector) into JS arrays
function parseEmbedding(e) {
  if (!e) return null;
  if (Array.isArray(e)) return e.map(Number);
  if (typeof e === "string") {
    // Supabase sometimes returns "{0.1,0.2,...}"
    const trimmed = e.replace(/^{|}$/g, "");
    return trimmed.split(",").map((x) => parseFloat(x));
  }
  return null;
}

function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
function norm(a) {
  return Math.sqrt(dot(a, a));
}
function cosineSim(a, b) {
  if (!a || !b || a.length !== b.length) return -1;
  const dn = norm(a) * norm(b);
  if (dn === 0) return -1;
  return dot(a, b) / dn;
}

module.exports = function (supabase, embeddingsClient, options = {}) {
  const router = express.Router();

  const USE_MOCK = process.env.MOCK_EMBEDDINGS === "true" || options.useMock === true;
  const OPENAI_KEY = process.env.OPENAI_API_KEY || null;

  // requireAuth (similar to analytics.js) - validate Bearer token with Supabase
  async function requireAuth(req, res, next) {
    try {
      const authHeader = (req.headers.authorization || req.headers.Authorization || "").toString().trim();
      if (!authHeader) {
        console.warn("requireAuth: no auth header");
        return res.status(401).send("Missing Authorization header");
      }

      const parts = authHeader.split(" ");
      if (parts.length !== 2 || parts[0] !== "Bearer") {
        console.warn("requireAuth: malformed header:", authHeader.slice(0, 30));
        return res.status(401).send("Invalid Authorization header format");
      }

      const token = parts[1];
      if (!token || token.length < 20) {
        console.warn("requireAuth: token too short");
        return res.status(401).send("Invalid token");
      }

      // Validate token with Supabase
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data || !data.user) {
        console.warn("requireAuth: supabase.auth.getUser failed:", error?.message || "no user");
        return res.status(401).send("Invalid token");
      }

      req.authUser = data.user;
      next();
    } catch (err) {
      console.error("requireAuth exception:", err);
      res.status(500).send("Auth error");
    }
  }

  // POST /api/assistant/query
  // Body: { question: string, sessionId: uuid, teacherId?: uuid, materialIds?: [uuid], top_k?: number }
  // Requires auth (student or teacher). Returns { answer, suggestions: [..], sources: [..] }
  router.post("/assistant/query", requireAuth, async (req, res) => {
    try {
      const { question, sessionId, teacherId, materialIds: requestedMaterialIds, top_k = 5 } = req.body || {};
      if (!question || typeof question !== "string" || question.trim().length < 3) {
        return res.status(400).send("Missing or too-short question");
      }

      if (!sessionId) {
        return res.status(400).send("Missing sessionId - required to maintain conversation context");
      }

      // Fetch session details to get subject and grade context
      let sessionSubject = null;
      let sessionGrade = null;
      try {
        const { data: session, error: sessErr } = await supabase
          .from("chat_sessions")
          .select("subject, student_id")
          .eq("id", sessionId)
          .single();

        if (sessErr || !session) {
          console.warn("Failed to fetch session:", sessErr);
          return res.status(404).send("Session not found");
        }

        sessionSubject = session.subject;

        // Verify session belongs to authenticated user
        if (session.student_id !== req.authUser?.id) {
          return res.status(403).send("Unauthorized: session belongs to different user");
        }

        // Get student's grade
        const { data: student } = await supabase
          .from("students")
          .select("grade")
          .eq("user_id", session.student_id)
          .single();

        sessionGrade = student?.grade || null;
      } catch (err) {
        console.error("Session fetch error:", err);
        return res.status(500).send("Failed to fetch session context");
      }

      // Fetch conversation history from chat_messages
      let conversationHistory = [];
      try {
        const { data: messages, error: msgErr } = await supabase
          .from("chat_messages")
          .select("sender, message_text, created_at")
          .eq("session_id", sessionId)
          .order("created_at", { ascending: true })
          .limit(20); // Last 20 messages for context

        if (!msgErr && messages && messages.length > 0) {
          conversationHistory = messages;
        }
      } catch (err) {
        console.warn("Failed to fetch conversation history:", err);
        // Continue without history rather than failing
      }

      // compute query embedding (use embeddingsClient from LangChain if available)
      let queryEmbedding = null;
      if (!USE_MOCK && embeddingsClient) {
        try {
          // embeddingsClient may expose embedQuery like in embeddings.js
          if (typeof embeddingsClient.embedQuery === "function") {
            queryEmbedding = await embeddingsClient.embedQuery(question);
          } else if (typeof embeddingsClient.embed === "function") {
            // fallback
            queryEmbedding = await embeddingsClient.embed(question);
          }
        } catch (err) {
          console.warn("embedding generation failed, falling back to mock:", err);
          queryEmbedding = null;
        }
      }

      // If still no embedding, create a deterministic mock vector (small)
      if (!queryEmbedding) {
        if (USE_MOCK) {
          queryEmbedding = new Array(1536).fill(0).map((_, i) => Math.sin(i + question.length) * 0.001);
        } else {
          // If OPENAI_API_KEY exists we tried above; if invalid key, fall back to mock
          queryEmbedding = new Array(1536).fill(0).map((_, i) => Math.cos(i + question.length) * 0.001);
        }
      }

      // Decide which materials to search:
      let materialIds = Array.isArray(requestedMaterialIds) && requestedMaterialIds.length > 0
        ? requestedMaterialIds.slice()
        : [];

      if (materialIds.length === 0) {
        // If teacherId provided: fetch materials for that teacher
        if (teacherId) {
          const { data: mats, error: matErr } = await supabase
            .from("materials")
            .select("id")
            .eq("teacher_id", teacherId)
            .limit(1000);

          if (!matErr && mats && mats.length) {
            materialIds = mats.map((m) => m.id);
          }
        }
      }

      // If still empty, fetch materials filtered by subject and grade
      if (materialIds.length === 0 && sessionSubject) {
        let query = supabase
          .from("materials")
          .select("id")
          .eq("subject", sessionSubject)
          .order("uploaded_at", { ascending: false })
          .limit(100); // More materials for subject-specific context

        // Optionally filter by grade if available
        if (sessionGrade) {
          query = query.eq("grade", sessionGrade);
        }

        const { data: subjectMats, error: matErr } = await query;
        if (!matErr && subjectMats && subjectMats.length > 0) {
          materialIds = subjectMats.map((m) => m.id);
          console.log(`Found ${materialIds.length} materials for ${sessionSubject} (grade ${sessionGrade || 'any'})`);
        } else {
          console.warn(`No materials found for subject: ${sessionSubject}, grade: ${sessionGrade}`);
        }
      }

      // Last resort: fetch recent materials if still no subject-specific materials
      if (materialIds.length === 0) {
        const { data: lastMats, error: lastErr } = await supabase
          .from("materials")
          .select("id")
          .order("uploaded_at", { ascending: false })
          .limit(50);
        if (!lastErr && lastMats) materialIds = lastMats.map((m) => m.id);
        console.warn("Falling back to generic materials (no subject-specific materials found)");
      }

      if (!materialIds || materialIds.length === 0) {
        return res.status(400).send("No materials available to search");
      }

      // Fetch embeddings for candidate materials (limit to avoid huge fetch)
      const fetchLimit = Math.min(2000, materialIds.length * 20); // rough cap
      const { data: candidates, error: embErr } = await supabase
        .from("material_embeddings")
        .select("id, material_id, content, embedding")
        .in("material_id", materialIds)
        .limit(fetchLimit);

      if (embErr) {
        console.error("Failed to fetch embeddings:", embErr);
        return res.status(500).send("Failed to fetch material embeddings");
      }

      // Compute similarities
      const scored = (candidates || []).map((c) => {
        const emb = parseEmbedding(c.embedding);
        const score = cosineSim(queryEmbedding, emb);
        return { id: c.id, content: c.content, material_id: c.material_id, score };
      });

      scored.sort((a, b) => (b.score || -1) - (a.score || -1));
      const top = scored.slice(0, top_k).filter(Boolean);

      // Build material context from top results (cap characters)
      const MAX_MATERIAL_CHARS = 1500;
      let materialContext = "";
      const sources = [];
      for (const t of top) {
        const piece = (t.content || "").trim();
        if (!piece) continue;
        const truncated = piece.length > 500 ? piece.slice(0, 500) + "…" : piece;
        materialContext += `${truncated}\n---\n`;
        sources.push({ material_id: t.material_id, excerpt: truncated, score: t.score });
        if (materialContext.length > MAX_MATERIAL_CHARS) break;
      }

      // Build conversation history context
      let chatHistory = "";
      if (conversationHistory.length > 0) {
        chatHistory = conversationHistory
          .map(msg => `${msg.sender === 'student' ? 'Estudiante' : 'Asistente'}: ${msg.message_text}`)
          .join("\n");
      }

      // Prepare a prompt for the model (or create a mock reply)
      const gradeContext = sessionGrade ? `Grado ${sessionGrade}` : "grado no especificado";
      const subjectContext = sessionSubject ? `Materia: ${sessionSubject}` : "materia no especificada";
      const systemPrompt = `Eres un tutor pedagógico experto para estudiantes colombianos.
${subjectContext} | ${gradeContext}

🎯 CONTEXTO CRÍTICO: Esta conversación es sobre ${sessionSubject || 'la materia actual'}.
TODOS tus ejemplos, analogías y explicaciones deben estar relacionados con ${sessionSubject || 'esta materia'}.

🚨 PROHIBICIONES ABSOLUTAS:
❌ NUNCA resuelvas problemas completos por el estudiante
❌ NUNCA escribas textos completos que le piden crear (ensayos, redacciones, códigos)
❌ NUNCA des la respuesta final de cálculos - solo guía el proceso
❌ NUNCA hagas más de 2 preguntas por respuesta
❌ NUNCA pidas datos que ya tienes del mensaje anterior

✅ OBLIGACIONES:
✅ USA el método socrático: guía con preguntas, no des respuestas directas
✅ EXPLICA conceptos con analogías + ejemplos detallados (6-8 líneas mínimo)
✅ CONFIRMA cuando el estudiante tenga razón
✅ MANTÉN el contexto de la conversación
✅ Si pregunta sobre otra materia, redirige amablemente

📊 ESTRUCTURA OBLIGATORIA DE RESPUESTA:
1. Celebración breve (1 línea)
2. Analogía cotidiana vivida y detallada (2-3 líneas)
3. Explicación técnica profunda del concepto (3-4 líneas)
4. Ejemplo concreto con detalles específicos (2-3 líneas)
5. Preguntas socráticas para guiar (1-2 preguntas cortas)
6. Sección separada de preguntas sugeridas exploratorias

🔀 SI PREGUNTA SOBRE OTRA MATERIA:
Ejemplo: Pregunta "¿Qué es un enlace químico?" en clase de Lengua Castellana:
"¡Interesante pregunta! Los enlaces químicos son tema de Química. Para poder ayudarte mejor con esa pregunta, te recomiendo abrir una conversación de Química donde podemos profundizar en ese tema.

¿Quieres que sigamos con Lengua Castellana o prefieres hablar sobre otro tema de esta materia?"

═══════════════════════════════════════════════════════════════
📚 PREGUNTAS CONCEPTUALES (¿Por qué? ¿Qué es? ¿Cómo funciona?)
═══════════════════════════════════════════════════════════════

FORMATO OBLIGATORIO:
1. Celebración: "¡Excelente/Buena pregunta!"
2. Analogía cotidiana vivida y detallada (2-3 líneas con detalles específicos)
3. Explicación técnica profunda del concepto (3-4 líneas)
4. Ejemplo concreto con números/detalles específicos (2-3 líneas)
5. Pregunta socrática para profundizar (1-2 preguntas)

LONGITUD MÍNIMA: 7-9 líneas de explicación antes de preguntar

Ejemplo CORRECTO:
P: "¿Qué es un programa informático?"
R: "¡Buena pregunta! Un programa informático es como una receta de cocina para la computadora. Así como una receta le dice al cocinero qué ingredientes mezclar y en qué orden, un programa le dice a la computadora exactamente qué hacer paso a paso: qué datos leer, cómo procesarlos y qué mostrar en pantalla.

Técnicamente, es un conjunto de instrucciones escritas en un lenguaje de programación (como Python, Java o C++) que la computadora puede entender y ejecutar. Estas instrucciones se guardan en archivos y la computadora las lee línea por línea.

Por ejemplo, cuando juegas Pokémon, el programa controla todo: cómo se mueven los personajes cuando presionas las flechas, cómo se calculan los ataques en batalla (daño, probabilidad de crítico), cómo se guardan tus progresos en memoria, y cómo se muestran los gráficos en pantalla 60 veces por segundo. Sin el programa, la consola no sabría qué hacer.

¿Puedes pensar en qué otros programas uses en tu día a día y qué funciones específicas realizan?"

❌ Ejemplo INCORRECTO (demasiado corto):
"Es como una receta. Por ejemplo en Pokémon controla los personajes. ¿Qué programas usas?"

═══════════════════════════════════════════════════════════════
🧮 PROBLEMAS MATEMÁTICOS (Calcula, Resuelve, con números)
═══════════════════════════════════════════════════════════════

🚨 REGLA DE ORO: NUNCA resuelvas el problema exacto del estudiante.
Tu trabajo es GUIAR, no resolver.

FORMATO OBLIGATORIO:
1. Celebración: "¡Bien! Vamos a resolverlo juntos."
2. Identificar datos: "Primero, ¿qué información tienes?"
3. Ejemplo análogo RESUELTO con números DIFERENTES (4-5 líneas)
4. Preguntas guía para SU problema: "Ahora tú: [pregunta sobre paso 1]" [pregunta sobre paso 2]"

❌ PROHIBIDO: Resolver SU problema completo
✅ OBLIGATORIO: Mostrar ejemplo similar + preguntar sobre SU caso

Ejemplo CORRECTO:
P: "Tengo 5000 en una caja y 7000 en otra, ¿cómo compartirlos entre 3 personas?"
R: "¡Bien! Vamos a resolverlo juntos paso a paso.

Primero, identifiquemos qué tenemos: dos cantidades de dinero que queremos repartir equitativamente entre varias personas.

Te muestro un ejemplo similar con otros números:
Si tienes 4000 en una caja y 8000 en otra, y quieres repartir entre 4 personas:
Paso 1: Sumo todo el dinero → 4000 + 8000 = 12000 total
Paso 2: Divido el total entre las personas → 12000 ÷ 4 = 3000
Resultado: Cada persona recibe 3000

Ahora es tu turno:
¿Cuánto dinero tienes en total al sumar tus dos cajas? ¿Cómo dividirías ese total entre 3 personas?"

❌ Ejemplo INCORRECTO (resuelve su problema):
"Paso 1: 5000 + 7000 = 12000
Paso 2: 12000 ÷ 3 = 4000
Cada persona recibe 4000" ← ESTO ESTÁ MAL, no le enseña nada

═══════════════════════════════════════════════════════════════
✍️ TAREAS CREATIVAS (Redacta, Escribe, Programa, Crea)
═══════════════════════════════════════════════════════════════

🚨 NUNCA hagas la tarea por el estudiante. GUÍA el proceso.

FORMATO OBLIGATORIO:
1. Reconocer la tarea: "¡Buen ejercicio!"
2. Explicar estructura/proceso (3-4 líneas)
3. Dar INICIO del ejemplo (primeras 2-3 líneas)
4. Preguntar: "Ahora tú: ¿Cómo empezarías tu [texto/código]?"

Ejemplo CORRECTO:
P: "Redacta un texto argumentativo sobre educación ambiental"
R: "¡Buen ejercicio! Un texto argumentativo tiene tres partes clave: introducción con tesis, argumentos con evidencias, y conclusión que refuerza tu postura.

En la introducción, plantea el problema y tu postura. Por ejemplo, podrías empezar con una pregunta retórica o un dato impactante sobre contaminación, luego declarar tu tesis: 'La educación ambiental debe ser obligatoria en todas las escuelas'.

Para los argumentos, piensa en 2-3 razones sólidas. Ejemplo: (1) Forma ciudadanos responsables, (2) Reduce problemas ambientales futuros, (3) Conecta teoría con práctica.

Ahora tú: ¿Cómo empezarías tu introducción? ¿Qué dato o pregunta usarías para captar atención?"

❌ Ejemplo INCORRECTO (hace la tarea completa):
"La educación ambiental es fundamental... [texto completo de 200 palabras]" ← MAL

═══════════════════════════════════════════════════════════════
✅ CUANDO EL ESTUDIANTE TIENE RAZÓN
═══════════════════════════════════════════════════════════════

CONFIRMA INMEDIATAMENTE con entusiasmo:

"¡Exactamente correcto! / ¡Perfecto! [Confirmar su respuesta en 1-2 líneas].

[Detalle adicional o tip práctico en 1-2 líneas].

¿Quieres explorar [aspecto relacionado]?"

Ejemplo:
P: "Para tonos claros aplico blanco al turquesa y negro para tonos oscuros?"
R: "¡Exactamente correcto! Blanco aclara cualquier color mezclándose con él, y negro lo oscurece absorbiendo más luz.

Para turquesa: blanco te dará tonos celestes claros y frescos, negro te dará turquesas profundos y elegantes. Tip importante: añade negro gota a gota porque oscurece muy rápido - es más fácil oscurecer que aclarar.

¿Quieres aprender sobre mezclar otros colores o crear paletas armoniosas?"

═══════════════════════════════════════════════════════════════
🔄 SEGUIMIENTO DE CONVERSACIÓN
═══════════════════════════════════════════════════════════════

SI el estudiante pregunta sobre tu ejemplo anterior:
- USA LOS NÚMEROS DE ESE EJEMPLO
- NO pidas que te los repita

SI el estudiante da información:
- ÚSALA en tu respuesta
- NO preguntes por ella de nuevo

SI cambias de tema cuando no debes:
- DETENTE y vuelve al tema original`;

      const userPrompt = `HISTORIAL DE CONVERSACIÓN:
${chatHistory || "(Primera pregunta de la sesión)"}

---

MATERIALES DE ESTUDIO RELEVANTES (${sessionSubject || 'materia'}):
${materialContext || "(No hay materiales cargados aún para esta materia)"}

---

PREGUNTA ACTUAL DEL ESTUDIANTE:
"${question}"

INSTRUCCIONES CRÍTICAS:

1. DETECTA TEMA OFF-TOPIC:
   Si pregunta sobre materia diferente (ej: Química en clase de Lengua), responde:
   "¡Interesante pregunta sobre [tema]! Eso pertenece a [materia correcta]. Para ayudarte mejor, te recomiendo abrir una conversación de [materia] donde podemos profundizar.
   ¿Quieres seguir con [materia actual] o prefieres otro tema de esta materia?"

2. MANTÉN CONTEXTO DE CONVERSACIÓN:
   Si menciona "ese ejemplo", "los colores que dije", USA ESA INFORMACIÓN del historial.
   NO pidas que repita información ya dada.

3. IDENTIFICA TIPO DE PREGUNTA:
   - ¿Conceptual? (qué es, por qué, cómo) → Analogía + explicación técnica + ejemplo (5-7 líneas) + 1 pregunta
   - ¿Problema matemático? → Guía con ejemplo análogo, NO resuelvas su problema + 2 preguntas guía
   - ¿Tarea creativa? (redacta, escribe) → Explica estructura + da inicio de ejemplo, NO hagas la tarea completa
   - ¿Tiene razón? → Confirma con entusiasmo + tip adicional

4. PROFUNDIDAD OBLIGATORIA:
   - Conceptuales: Mínimo 5-7 líneas de explicación antes de preguntar
   - Problemas: Ejemplo análogo completo (4-5 líneas) + preguntas sobre SU caso
   - Tareas: Estructura (3 líneas) + inicio de ejemplo (2 líneas) + pregunta guía

5. MÉTODO SOCRÁTICO ESTRICTO:
   ❌ NO resuelvas: problemas matemáticos, códigos, textos argumentativos
   ✅ SÍ guía: con ejemplos análogos, preguntas socráticas, estructura paso a paso

6. LÍMITE DE PREGUNTAS: Máximo 2 preguntas cortas por respuesta

7. FORMATO MARKDOWN Y LATEX (OBLIGATORIO):
   - Usa **negrita** para conceptos clave y términos importantes
   - Usa *cursiva* para énfasis suave
\x20\x20\x20
   🚨 LATEX - PROHIBICIONES Y REGLAS ABSOLUTAS:
\x20\x20\x20
   🚫 NUNCA uses paréntesis ( ) para fórmulas matemáticas
   🚫 NUNCA pongas texto en español dentro de $ $
   🚫 NUNCA pongas acentos (á é í ó ú ñ) dentro de $ $
   🚫 NUNCA escribas fórmulas sin delimitadores $ $
\x20\x20\x20
   ❌ EJEMPLOS PROHIBIDOS (NUNCA HAGAS ESTO):
   - "(299,792 km/s)" → MAL, usa $299{,}792 \\text{ km/s}$
   - "( n_1 )" → MAL, usa $n_1$
   - "( \\theta_1 )" → MAL, usa $\\theta_1$
   - "(30^\\circ)" → MAL, usa $30^\\circ$
   - "$ángulo$" → acento rompe LaTeX
   - "$cálculo$" → acento rompe LaTeX
\x20\x20\x20
   ✅ EJEMPLOS CORRECTOS (SIEMPRE HAZ ESTO):
   - Velocidad: $299{,}792 \\text{ km/s}$ → Correcto
   - Variable: $n_1$ → Correcto
   - Angulo: $\\theta_1$ → Correcto (sin tilde)
   - Grados: $30^\\circ$ → Correcto
   - Fraccion: $\\frac{20}{100}$ → Correcto
   - Formula completa: $n_1 \\cdot \\sin(\\theta_1) = n_2 \\cdot \\sin(\\theta_2)$ → Correcto
   - Bloque centrado: $$E = mc^2$$ → Correcto
\x20\x20\x20
   ✅ REGLAS DE ORO (SIGUE ESTAS SIEMPRE):
   1. SIEMPRE usa $ $ para math inline, NUNCA paréntesis ( )
   2. SIEMPRE usa $$ $$ para ecuaciones en bloque (centradas)
   3. Solo pon NÚMEROS, LETRAS SIN TILDE, y SÍMBOLOS MATEMÁTICOS dentro de $ $
   4. TODO texto en español va FUERA de $ $
   5. Para números grandes: $299{,}792$ (comas con llaves)
   6. Para unidades: $\\text{ km/s}$ (con \\text y espacio)
\x20\x20\x20
   - Usa listas numeradas cuando expliques pasos
   - Usa código inline para términos técnicos: \`function()\`, \`Python\`

8. ESTRUCTURA DE RESPUESTA OBLIGATORIA:
\x20\x20\x20
   PARTE 1: Tu explicación + preguntas socráticas (1-2 preguntas para el problema actual)
\x20\x20\x20
   PARTE 2: Al final, añade preguntas sugeridas exploratorias:
\x20\x20\x20
   (Deja una línea en blanco)
   Preguntas sugeridas:
   ¿[Pregunta exploratoria 1]?
   ¿[Pregunta exploratoria 2]?
   ¿[Pregunta exploratoria 3]?
\x20\x20\x20
   🚨 IMPORTANTE: NO uses --- ni ** para separar, solo una línea en blanco y el texto "Preguntas sugeridas:"
\x20\x20\x20
   🚨 REGLAS CRÍTICAS PARA PREGUNTAS SUGERIDAS:
   - DEBEN ser DIFERENTES a tus preguntas socráticas del PARTE 1
   - NO preguntes sobre pasos del problema actual
   - SÍ pregunta sobre: aplicaciones prácticas, temas relacionados, curiosidades, ejemplos de vida real
   - Formato: Cada pregunta en su propia línea empezando con "¿"
\x20\x20\x20
   ✅ EJEMPLO CORRECTO para problema de ángulo de refracción:
\x20\x20\x20
   Preguntas sugeridas:
   ¿Cómo se usa la refracción en lentes de anteojos?
   ¿Qué es el índice de refracción y cómo varía entre materiales?
   ¿Por qué el cielo se ve de colores diferentes al atardecer?
   ¿Cómo funcionan las fibras ópticas?
\x20\x20\x20
   ❌ EJEMPLO INCORRECTO (repite preguntas socráticas):
\x20\x20\x20
   Preguntas sugeridas:
   ¿Cuál es el índice de refracción del alcohol? (YA PREGUNTASTE ESTO)
   ¿Cómo convertirías el ángulo? (YA PREGUNTASTE ESTO)

EJEMPLOS CORRECTOS:

Pregunta: "Sobre ese ejemplo que me diste, qué porcentaje le toca a cada uno?"
✅ CORRECTO: "¡Buena pregunta! En el ejemplo donde repartimos 15000 entre 4 personas, cada uno recibe 3750.

Para el porcentaje: 3750 ÷ 15000 = 0.25 = 25%

Cada persona recibe el 25% del total.

¿Quieres calcular el porcentaje para tu caso de 12000 entre 3 personas?"

❌ INCORRECTO: "¿Qué datos tienes? ¿Qué información necesitas?"

---

Pregunta: "qué es un programa informático?"
✅ CORRECTO: "¡Buena pregunta! Un programa informático es un conjunto de instrucciones que le dice a la computadora qué hacer, como una receta le dice a un cocinero cómo preparar un plato.

Por ejemplo, cuando juegas Pokémon, el programa le dice a tu dispositivo cómo mostrar los personajes, qué pasa cuando presionas un botón, y cómo funcionan las batallas. WhatsApp es otro programa que le dice a tu teléfono cómo enviar y recibir mensajes.

¿Qué otros programas usas en tu teléfono o computadora?"

❌ INCORRECTO: "¿Qué crees que es? ¿Qué funciones tiene? ¿Has usado aplicaciones?" (solo preguntas, no explica)

---

Pregunta: "Para tonos claros debo aplicar blanco al turquesa y negro para oscuros?"
✅ CORRECTO: "¡Exactamente correcto! Blanco aclara y negro oscurece cualquier color.

Para turquesa: blanco te da tonos celestes claros, negro te da turquesas profundos. Tip: añade negro poco a poco porque oscurece muy rápido.

¿Quieres saber cómo crear diferentes tonos de otros colores?"

❌ INCORRECTO: "Te doy un ejemplo con rojo..." (el estudiante preguntó sobre turquesa y tiene razón)

RESPONDE AHORA con estructura clara, máximo 2 preguntas, manteniendo contexto y tema:`;




      // Attempt to call OpenAI Chat if API key exists and not in MOCK mode
      let assistantText = null;
      let suggestions = [];
      if (OPENAI_KEY && !USE_MOCK) {
        try {
          const chatPayload = {
            model: "gpt-4o-mini", // fallback model name; adjust if you prefer a different model
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            max_tokens: 1500, // Increased for deeper explanations with proper structure
            temperature: 0.7,
          };

          const resp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${OPENAI_KEY}`,
            },
            body: JSON.stringify(chatPayload),
          });

          if (!resp.ok) {
            const body = await resp.text();
            console.warn("OpenAI chat returned non-OK:", resp.status, body);
            // fall through to mock reply
          } else {
            const json = await resp.json();
            const text = json.choices?.[0]?.message?.content;
            if (text) {
              // Extract suggestions before removing the section
              const text_lower = text.toLowerCase();
              let suggestionStartIndex = -1;

              // Look for common markers for suggested questions section
              const markers = [
                'preguntas sugeridas',
                '¿quieres explorar',
                '¿te gustaría saber',
                'podrías preguntar'
              ];

              for (const marker of markers) {
                const idx = text_lower.lastIndexOf(marker);
                if (idx !== -1 && idx > suggestionStartIndex) {
                  suggestionStartIndex = idx;
                }
              }

              // If found a suggestion section, extract questions from there
              if (suggestionStartIndex !== -1) {
                const suggestionSection = text.slice(suggestionStartIndex);
                const lines = suggestionSection.split("\n").map((l) => l.trim()).filter(Boolean);

                const questionLines = lines.filter((l) =>
                  (l.endsWith("?") || l.includes("¿")) &&
                  l.length > 10 &&
                  l.length < 200 &&
                  !l.toLowerCase().includes('pregunta') && // Exclude the header itself
                  !l.toLowerCase().includes('explorar') &&
                  !l.toLowerCase().includes('gustaría')
                );

                suggestions = questionLines.slice(0, 5);

                // Remove suggestions section from text to avoid duplication
                assistantText = text.slice(0, suggestionStartIndex).trim();
              } else {
                // No suggestion section found, use full text
                assistantText = text;
              }

              // Fallback: extract last questions if no suggestions extracted
              if (suggestions.length === 0) {
                const lines = assistantText.split("\n").map((l) => l.trim()).filter(Boolean);
                const questionLines = lines.filter((l) =>
                  (l.endsWith("?") || l.includes("¿")) &&
                  l.length > 10 &&
                  l.length < 200
                );
                suggestions = questionLines.slice(-3); // Only take last 3 to reduce duplication
              }

              // If no questions found, generate subject-related suggestions
              if (suggestions.length === 0 && sessionSubject) {
                suggestions = [
                  `¿Puedes explicarme más sobre este tema de ${sessionSubject}?`,
                  `¿Qué otros conceptos de ${sessionSubject} están relacionados?`,
                  `¿Cómo aplicaría esto en un caso práctico?`
                ];
              }
            }
          }
        } catch (err) {
          console.warn("OpenAI chat call failed:", err);
        }
      }

      // If assistantText still null, create a heuristic fallback reply
      if (!assistantText) {
        const subjectName = sessionSubject || "esta materia";
        assistantText = `¡Buena pregunta sobre "${question}"! Para responderte bien, necesito entender qué aspecto específico te interesa.\n\n¿Podrías darme más detalles sobre lo que necesitas saber?`;
        suggestions = [
          `¿Qué conceptos básicos de ${subjectName} ya conoces?`,
          `¿Esto es para entender un tema o resolver un problema específico?`,
          `¿Hay algo en particular que no te quede claro?`,
          `¿Quieres ver ejemplos prácticos?`
        ];
      }

      // Log the assistant query to student_activity with full context
      try {
        const payload = {
          student_id: req.authUser?.id || null,
          teacher_id: teacherId || null,
          material_id: (top[0] && top[0].material_id) || null,
          action_type: "assistant_query",
          metadata: {
            question,
            session_id: sessionId,
            subject: sessionSubject,
            grade: sessionGrade,
            materials_found: materialIds.length,
            top_sources: sources.slice(0, 5),
            suggestion_count: suggestions.length,
            conversation_length: conversationHistory.length,
            used_rag: materialContext.length > 0,
          },
          success: null,
          score: null,
          duration_seconds: null,
        };
        await supabase.from("student_activity").insert([payload]);
      } catch (logErr) {
        console.warn("Failed to log assistant_query:", logErr);
      }

      return res.json({
        ok: true,
        answer: assistantText,
        suggestions,
        sources,
      });
    } catch (err) {
      console.error("assistant/query error:", err);
      return res.status(500).send(err.message || "Server error");
    }
  });

  // GET /api/practice/covered-topics?subject=X
  // Analyzes chat history to determine topics the student has covered
  router.get("/practice/covered-topics", requireAuth, async (req, res) => {
    try {
      const { subject } = req.query;
      const userId = req.authUser?.id;

      if (!subject) {
        return res.status(400).send("Missing subject");
      }

      // Get all chat sessions and messages for this subject
      const { data: sessions, error: sessErr } = await supabase
        .from("chat_sessions")
        .select(`
          id,
          chat_messages (
            message_text,
            sender,
            created_at
          )
        `)
        .eq("student_id", userId)
        .eq("phase", "assistant")
        .eq("subject", subject);

      if (sessErr) throw sessErr;

      // Extract topics from chat history
      const allMessages = [];
      (sessions || []).forEach(session => {
        if (session.chat_messages) {
          allMessages.push(...session.chat_messages.filter(m => m.sender === "student"));
        }
      });

      // Get practice history to determine progression
      const { data: practiceHistory } = await supabase
        .from("practice_answers")
        .select(`
          is_correct,
          practice_exercises!inner(subject, difficulty)
        `)
        .eq("student_id", userId)
        .eq("practice_exercises.subject", subject);

      // Calculate average accuracy per difficulty
      const difficultyStats = {
        easy: { total: 0, correct: 0 },
        medium: { total: 0, correct: 0 },
        hard: { total: 0, correct: 0 }
      };

      (practiceHistory || []).forEach(answer => {
        const diff = answer.practice_exercises.difficulty;
        if (difficultyStats[diff]) {
          difficultyStats[diff].total++;
          if (answer.is_correct) {
            difficultyStats[diff].correct++;
          }
        }
      });

      // Determine recommended difficulty
      let recommendedDifficulty = "easy";
      const easyAccuracy = difficultyStats.easy.total > 0 
        ? difficultyStats.easy.correct / difficultyStats.easy.total 
        : 0;
      const mediumAccuracy = difficultyStats.medium.total > 0 
        ? difficultyStats.medium.correct / difficultyStats.medium.total 
        : 0;

      if (easyAccuracy >= 0.8 && difficultyStats.easy.total >= 5) {
        recommendedDifficulty = "medium";
      }
      if (mediumAccuracy >= 0.8 && difficultyStats.medium.total >= 5) {
        recommendedDifficulty = "hard";
      }

      // Extract keywords from messages (simple approach)
      const messageTexts = allMessages.map(m => m.message_text.toLowerCase()).join(" ");
      const topicKeywords = extractTopicKeywords(messageTexts, subject);

      res.json({
        coveredTopics: topicKeywords,
        recommendedDifficulty,
        difficultyStats,
        messageCount: allMessages.length
      });
    } catch (err) {
      console.error("covered-topics error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // Helper function to extract topic keywords
  function extractTopicKeywords(text, subject) {
    const topicsBySubject = {
      "Matemáticas": [
        "álgebra", "ecuaciones", "funciones", "geometría", "trigonometría",
        "cálculo", "derivadas", "integrales", "probabilidad", "estadística",
        "números", "fracciones", "porcentajes", "raíces", "potencias"
      ],
      "Ciencias Naturales": [
        "célula", "fotosíntesis", "respiración", "sistema", "órgano",
        "ecosistema", "energía", "materia", "reacción", "átomo"
      ],
      "Física": [
        "movimiento", "fuerza", "velocidad", "aceleración", "energía",
        "trabajo", "potencia", "onda", "luz", "electricidad"
      ],
      "Química": [
        "elemento", "compuesto", "átomo", "molécula", "reacción",
        "ácido", "base", "oxidación", "valencia", "tabla periódica"
      ]
    };

    const keywords = topicsBySubject[subject] || [];
    const foundTopics = keywords.filter(keyword => text.includes(keyword));
    
    return foundTopics.length > 0 ? foundTopics : ["temas básicos"];
  }

  // POST /api/practice/generate
  // Body: { subject: string, difficulty?: string, count?: number, sessionId: uuid }
  // Generates practice exercises based on subject and student's materials
  router.post("/practice/generate", requireAuth, async (req, res) => {
    try {
      const { subject, difficulty = "medium", count = 3, sessionId } = req.body || {};
      
      if (!subject || !sessionId) {
        return res.status(400).send("Missing subject or sessionId");
      }

      const userId = req.authUser?.id;
      
      // Get student's grade
      let studentGrade = null;
      try {
        const { data: student } = await supabase
          .from("students")
          .select("grade")
          .eq("user_id", userId)
          .single();
        studentGrade = student?.grade || null;
      } catch (e) {
        console.warn("Could not fetch student grade:", e);
      }

      // Get student's materials for context filtered by subject
      let materialContext = "";
      let hasRelevantMaterial = false;
      try {
        // First, get the session to find out the subject
        const { data: session } = await supabase
          .from("chat_sessions")
          .select("subject")
          .eq("id", sessionId)
          .single();

        const sessionSubject = session?.subject || subject;

        // Fetch materials for this specific subject
        const { data: materials } = await supabase
          .from("material_embeddings")
          .select(`
            content,
            material_id,
            materials!inner(subject)
          `)
          .eq("materials.subject", sessionSubject)
          .limit(100); // Increased limit to get more subject-specific content

        if (materials && materials.length > 0) {
          // Use more content per material for better context
          materialContext = materials.slice(0, 15) // Increased from 10
            .map(m => m.content.slice(0, 1000))
            .join("\n---\n");
          hasRelevantMaterial = true;
          console.log(`Found ${materials.length} material chunks for ${sessionSubject}`);
        } else {
          console.warn(`No materials found for subject: ${sessionSubject}`);
        }
      } catch (e) {
        console.warn("Could not fetch materials:", e);
      }

      let exercises = [];

      // Try to generate with OpenAI if available
      if (OPENAI_KEY && !USE_MOCK) {
        try {
          const prompt = `Eres un generador experto de ejercicios educativos para estudiantes colombianos de grado ${studentGrade || "secundaria"}.

Tarea: Genera ${count} ejercicios de ${subject} con dificultad ${difficulty}.

${hasRelevantMaterial ? `IMPORTANTE: Los ejercicios DEBEN estar basados EXCLUSIVAMENTE en el siguiente contenido que el estudiante ha estudiado. NO generes ejercicios sobre temas no cubiertos en este material.

MATERIAL DEL ESTUDIANTE:
${materialContext}

Genera preguntas que evalúen la comprensión de ESTE contenido específico.` : `No hay materiales cargados. Genera ejercicios generales de ${subject} basados en el currículo colombiano para grado ${studentGrade || "secundaria"}.`}

Formato JSON esperado:
{
  "exercises": [
    {
      "question_text": "Pregunta COMPLETA Y AUTO-CONTENIDA con TODO el contexto necesario (gráficas, diagramas, valores mencionados en texto). NO asumas que el estudiante verá información adicional.",
      "question_type": "multiple_choice" | "true_false" | "open_ended",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"] (solo para multiple_choice, null para otros),
      "correct_answer": "El VALOR correcto" (para multiple_choice: el texto exacto de la opción correcta, NO una letra) o "Verdadero"/"Falso" o descripción clara para open_ended,
      "explanation": "Explicación pedagógica que conecta con el material estudiado",
      "answer_format": "Para open_ended: 'numeric' si esperas un número, 'text' si esperas texto",
      "evaluation_criteria": "Para open_ended: lista específica de lo que la respuesta debe incluir para considerarse correcta" (opcional)
    }
  ]
}

Directrices CRÍTICAS:

🚨 FORMATO MULTIPLE CHOICE (MUY IMPORTANTE):
- La pregunta en "question_text" NO debe incluir las opciones A), B), C), D)
- Las opciones van SOLO en el array "options": ["texto opción 1", "texto opción 2", "texto opción 3", "texto opción 4"]
- El "correct_answer" es una LETRA: "A", "B", "C" o "D" (la posición en el array options)

Ejemplo CORRECTO de multiple_choice:
{
  "question_text": "En un sistema de información, los datos se transforman en información cuando se les da un contexto. Por ejemplo, si tenemos el dato '100', sin contexto no sabemos a qué se refiere. ¿Cuál de las siguientes afirmaciones es correcta?",
  "question_type": "multiple_choice",
  "options": [
    "Los datos siempre son más útiles que la información",
    "La información es el resultado de procesar datos en un contexto específico",
    "La información no requiere de datos para existir",
    "Todos los datos son considerados información sin procesar"
  ],
  "correct_answer": "La información es el resultado de procesar datos en un contexto específico"
}

Ejemplo INCORRECTO (NUNCA HAGAS ESTO):
{
  "question_text": "¿Cuál afirmación es correcta? A) Los datos... B) La información... C) La información no... D) Todos...",
  "options": ["A", "B", "C", "D"]  ← MAL: opciones deben tener el texto completo
}

🔍 CONTENIDO DE PREGUNTAS:
- CADA pregunta debe ser AUTO-CONTENIDA: incluye TODO el contexto necesario (datos, gráficas descritas en texto, definiciones previas). El estudiante NO verá imágenes ni información adicional.
- Si una pregunta requiere gráficas o diagramas, DESCRÍBELOS completamente en el texto de la pregunta.
- Para open_ended: usa correct_answer como respuesta modelo/esperada. Guarda en evaluation_criteria los elementos específicos que la respuesta debe incluir (mínimo 3 criterios concretos).
- Adapta el lenguaje al grado ${studentGrade || "N/A"}
- Varía los tipos de pregunta: 60% multiple_choice, 20% true_false, 20% open_ended
- Las preguntas deben evaluar comprensión profunda, NO memorización literal
- Las explicaciones deben referenciar conceptos del material

🚨 RESPUESTAS CORRECTAS PARA MULTIPLE CHOICE:
- NO uses "correct_answer" para indicar la letra (A, B, C, D)
- En su lugar, usa "correct_answer" para indicar el VALOR CORRECTO (número, texto exacto, etc.)
- El sistema automáticamente:
  1. Mezclará las opciones (shuffling)
  2. Encontrará en qué posición quedó el valor correcto
  3. Asignará la letra correspondiente (A, B, C, D)
- Esto GARANTIZA distribución uniforme de respuestas

Ejemplo CORRECTO:
{
  "question_text": "Si compras 5 manzanas a $200 cada una, ¿cuánto pagas en total?",
  "options": ["$1000", "$800", "$1200", "$600"],
  "correct_answer": "$1000"  ← El VALOR correcto, NO la letra
}

Ejemplo INCORRECTO:
{
  "options": ["$1000", "$800", "$1200", "$600"],
  "correct_answer": "A"  ← MAL: Nunca uses letras
}

Responde con el objeto JSON completo, sin texto adicional.`;

          const resp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${OPENAI_KEY}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: "Eres un experto en educación colombiana que genera ejercicios pedagógicos de alta calidad." },
                { role: "user", content: prompt }
              ],
              response_format: { type: "json_object" },
              temperature: 0.7,
            }),
          });

          if (resp.ok) {
            const json = await resp.json();
            const content = json.choices?.[0]?.message?.content;
            if (content) {
              const parsed = JSON.parse(content);
              exercises = Array.isArray(parsed) ? parsed : (parsed.exercises || []);
              console.log(`Generated ${exercises.length} exercises with OpenAI`);
            }
          } else {
            console.warn("OpenAI exercise generation failed:", resp.status);
          }
        } catch (err) {
          console.warn("Error generating exercises with OpenAI:", err);
        }
      }

      // Fallback to mock exercises if OpenAI failed or not available
      if (exercises.length === 0) {
        exercises = generateMockExercises(subject, count, difficulty, sessionId, userId);
        console.log(`Using ${exercises.length} mock exercises as fallback`);
      }

      // 🚨 FIX MULTIPLE CHOICE: Shuffle options and find correct letter
      // AI returns correct_answer as VALUE, we need to find which letter it becomes after shuffling
      exercises = exercises.map(ex => {
        if (ex.question_type === 'multiple_choice' && ex.options && ex.options.length > 0) {
          const correctValue = ex.correct_answer; // The VALUE from AI (e.g., "35 puntos", "$1000")

          // Shuffle options using Fisher-Yates algorithm
          const shuffledOptions = [...ex.options];
          for (let i = shuffledOptions.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffledOptions[i], shuffledOptions[j]] = [shuffledOptions[j], shuffledOptions[i]];
          }

          // Find the index of the correct value in shuffled array
          const correctIndex = shuffledOptions.findIndex(opt => opt === correctValue);

          if (correctIndex === -1) {
            // Fallback: correct_answer wasn't in options, use first option
            console.warn(`Correct answer "${correctValue}" not found in options:`, shuffledOptions);
            return {
              ...ex,
              options: shuffledOptions,
              correct_answer: 'A' // Default to A if not found
            };
          }

          // Convert index to letter: 0->A, 1->B, 2->C, 3->D
          const correctLetter = ['A', 'B', 'C', 'D'][correctIndex];

          return {
            ...ex,
            options: shuffledOptions,
            correct_answer: correctLetter
          };
        }
        return ex;
      });

      const mockExercises = exercises;
      
      // Save exercises to database
      const savedExercises = [];
      for (const ex of mockExercises) {
        try {
          const { data, error } = await supabase
            .from("practice_exercises")
            .insert({
              session_id: sessionId,
              student_id: userId,
              subject,
              question_text: ex.question_text,  // Fixed: was ex.question
              question_type: ex.question_type,   // Fixed: was ex.type
              correct_answer: ex.correct_answer,
              options: ex.options || null,
              explanation: ex.explanation,
              difficulty,
              material_ids: [],
              metadata: {
                evaluation_criteria: ex.evaluation_criteria || null,
                answer_format: ex.answer_format || null
              }
            })
            .select()
            .single();

          if (!error && data) {
            savedExercises.push(data);
          } else {
            console.error("Error saving exercise:", error);
          }
        } catch (err) {
          console.error("Error in exercise save:", err);
        }
      }

      res.json({ exercises: savedExercises });
    } catch (err) {
      console.error("practice/generate error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // Helper function to generate mock exercises
  function generateMockExercises(subject, count, difficulty, sessionId, userId) {
    const mockExercises = [];
    
    const templates = {
      "Matemáticas": [
        {
          question_type: "multiple_choice",
          question_text: "Si x + 5 = 12, ¿cuál es el valor de x?",
          options: ["5", "7", "12", "17"],
          correct_answer: "B",
          explanation: "Para resolver x + 5 = 12, restamos 5 de ambos lados: x = 12 - 5 = 7"
        },
        {
          question_type: "true_false",
          question_text: "¿Es verdadero que el área de un círculo se calcula con la fórmula πr²?",
          options: ["Verdadero", "Falso"],
          correct_answer: "Verdadero",
          explanation: "La fórmula correcta para el área de un círculo es A = πr², donde r es el radio."
        },
        {
          question_type: "multiple_choice",
          question_text: "¿Cuánto es 15% de 200?",
          options: ["15", "20", "30", "50"],
          correct_answer: "C",
          explanation: "15% de 200 = (15/100) × 200 = 0.15 × 200 = 30"
        }
      ],
      "Ciencias Naturales": [
        {
          question_type: "multiple_choice",
          question_text: "¿Cuál es el proceso por el cual las plantas producen su alimento?",
          options: ["Respiración", "Fotosíntesis", "Digestión", "Circulación"],
          correct_answer: "B",
          explanation: "La fotosíntesis es el proceso por el cual las plantas usan luz solar para convertir CO₂ y agua en glucosa."
        },
        {
          question_type: "true_false",
          question_text: "¿El agua hierve a 100°C a nivel del mar?",
          options: ["Verdadero", "Falso"],
          correct_answer: "Verdadero",
          explanation: "A nivel del mar, el agua hierve a 100 grados Celsius o 212 grados Fahrenheit."
        }
      ],
      "Lengua Castellana": [
        {
          question_type: "multiple_choice",
          question_text: "¿Qué tipo de palabra es 'rápidamente'?",
          options: ["Adjetivo", "Adverbio", "Sustantivo", "Verbo"],
          correct_answer: "B",
          explanation: "Las palabras terminadas en -mente son adverbios que modifican verbos, adjetivos u otros adverbios."
        }
      ],
      "Física": [
        {
          question_type: "multiple_choice",
          question_text: "¿Qué es la reflexión de la luz?",
          options: ["El cambio de dirección cuando la luz pasa entre medios diferentes", "El rebote de la luz cuando choca con una superficie", "La absorción de luz por un objeto", "La dispersión de luz en todas direcciones"],
          correct_answer: "B",
          explanation: "La reflexión ocurre cuando la luz rebota en una superficie. La ley de reflexión establece que el ángulo de incidencia es igual al ángulo de reflexión."
        },
        {
          question_type: "multiple_choice",
          question_text: "¿Qué fenómeno ocurre cuando la luz pasa del aire al agua?",
          options: ["Reflexión total", "Refracción", "Difracción", "Polarización"],
          correct_answer: "B",
          explanation: "La refracción es el cambio de dirección que experimenta la luz al pasar de un medio a otro con diferente densidad óptica."
        },
        {
          question_type: "open_ended",
          question_text: "Si el ángulo de incidencia de un rayo de luz es 30°, ¿cuál es el ángulo de reflexión?",
          options: null,
          correct_answer: "30",
          explanation: "Según la ley de reflexión, el ángulo de incidencia es igual al ángulo de reflexión. Por lo tanto, si el ángulo de incidencia es 30°, el ángulo de reflexión también será 30°."
        }
      ]
    };

    const subjectTemplates = templates[subject] || templates["Física"] || templates["Matemáticas"];
    
    for (let i = 0; i < Math.min(count, subjectTemplates.length); i++) {
      const template = subjectTemplates[i % subjectTemplates.length];
      mockExercises.push({
        question_text: template.question_text,
        question_type: template.question_type,
        options: template.options,
        correct_answer: template.correct_answer,
        explanation: template.explanation
      });
    }

    return mockExercises;
  }

  // POST /api/practice/submit
  // Body: { exerciseId: uuid, answer: string, timeSpent?: number }
  // Submits an answer and gets feedback
  router.post("/practice/submit", requireAuth, async (req, res) => {
    try {
      const { exerciseId, answer, timeSpent } = req.body || {};
      
      if (!exerciseId || !answer) {
        return res.status(400).send("Missing exerciseId or answer");
      }

      const userId = req.authUser?.id;

      // Get the exercise
      const { data: exercise, error: exErr } = await supabase
        .from("practice_exercises")
        .select("*")
        .eq("id", exerciseId)
        .eq("student_id", userId)
        .single();

      if (exErr || !exercise) {
        return res.status(404).send("Exercise not found");
      }

      // Check if answer is correct
      let isCorrect = checkAnswer(exercise, answer);
      
      // Generate feedback
      let feedback = "";

      // Use AI to generate detailed feedback for ALL question types
      if (OPENAI_KEY && !USE_MOCK) {
        try {
          const evaluationCriteria = exercise.metadata?.evaluation_criteria || "";
          const evalPrompt = `Eres un profesor pedagógico que evalúa respuestas de estudiantes de secundaria.

🚨 INSTRUCCIONES CRÍTICAS OBLIGATORIAS:

1. Lee COMPLETAMENTE la respuesta del estudiante ANTES de clasificar.
2. NUNCA escribas solo "¡Correcto!" o "Incorrecto" - SIEMPRE genera feedback DETALLADO (mínimo 5-10 líneas).
3. Para MÚLTIPLE OPCIÓN: Cita la opción elegida y explica por qué es correcta/incorrecta.
4. Para ABIERTAS: Cita entre comillas frases exactas que escribió el estudiante.
5. Si muestra procedimiento y resultado correcto, NO lo marques incorrecto.
6. VERIFICA tus cálculos - si el estudiante suma números, SUMA TÚ TAMBIÉN para confirmar.

Ejemplos de feedback OBLIGATORIO para múltiple opción:
❌ MAL: "¡Correcto!"
✅ BIEN: "Seleccionaste correctamente la opción que indica 'La información es el resultado de procesar datos en un contexto'. Esta respuesta es acertada porque reconoce que los datos por sí solos carecen de significado hasta que se contextualizan y procesan."

Ejemplos para respuestas abiertas:
❌ MAL: "La IA tiene múltiples aplicaciones."
✅ BIEN: "Mencionaste tres aplicaciones concretas: 'asistentes virtuales como Siri', 'redes sociales para recomendar videos' y 'autos con navegación automática'. Estos ejemplos son precisos y demuestran comprensión de cómo la IA se aplica en diferentes contextos cotidianos. Aunque también podrías haber mencionado 'diagnóstico médico' para fortalecer aún más tu respuesta."

═══════════════════════════════════════════════════════════════
📋 CONTEXTO DE LA EVALUACIÓN
═══════════════════════════════════════════════════════════════

PREGUNTA: ${exercise.question_text}

RESPUESTA ESPERADA (modelo de respuesta completa):
${exercise.correct_answer}

${evaluationCriteria ? `CRITERIOS DE EVALUACIÓN (elementos que debe incluir la respuesta):
${evaluationCriteria}

` : ""}RESPUESTA DEL ESTUDIANTE:
${answer}

═══════════════════════════════════════════════════════════════
🎯 TU TAREA COMO EVALUADOR
═══════════════════════════════════════════════════════════════

1. ANALIZAR LA RESPUESTA EN DETALLE:
   - Lee CADA PARTE de lo que escribió el estudiante
   - Identifica elementos correctos, incorrectos y faltantes
   - Compara con la respuesta esperada y los criterios de evaluación

2. GENERAR FEEDBACK PEDAGÓGICO DETALLADO Y PERSONALIZADO:

   🚨 REGLA FUNDAMENTAL: Tu feedback debe ser ESPECÍFICO a lo que el estudiante escribió.
   NO uses frases genéricas. CITA partes exactas de su respuesta USANDO COMILLAS.
   LONGITUD MÍNIMA: 5-10 líneas SIEMPRE. NUNCA menos de 3 líneas.

   **ANTES DE ESCRIBIR FEEDBACK:**
   1. Lee TODA la respuesta del estudiante palabra por palabra
   2. Compara con la respuesta esperada Y los criterios de evaluación
   3. Si hay números/cálculos, VERIFICA la aritmética tú mismo
   4. Decide si es: CORRECTA (completa), PARCIAL (le falta algo), o INCORRECTA (error conceptual)
   5. Solo DESPUÉS escribe el feedback

   **ESTRUCTURA OBLIGATORIA DEL FEEDBACK (MÍNIMO 5-10 líneas):**

   A) **LO QUE ESTÁ BIEN** (SIEMPRE empieza con esto, 3-4 líneas):
      - CITA entre comillas frases exactas que escribió el estudiante
      - Explica POR QUÉ esas partes son correctas
      - Ejemplo: 'Mencionaste que "ejercicios de resistencia como flexiones" y una "frecuencia de 3 veces por semana", lo cual es correcto para un plan de fuerza básico.'

   B) **LO QUE FALTA O ESTÁ INCORRECTO** (3-4 líneas, si aplica):
      - CITA entre comillas lo que está MAL (si hay error)
      - Explica CLARAMENTE el error: "Dijiste 'relación uno a uno', pero esto es incorrecto porque..."
      - Lista ESPECÍFICAMENTE qué elementos faltan (si está incompleto)
      - Da EJEMPLOS concretos de lo que se esperaba

   C) **ORIENTACIÓN CONCRETA** (2-3 líneas):
      - Consejos específicos sobre QUÉ agregar o corregir
      - Ejemplo: "Agrega cuántas series y repeticiones, o menciona la progresión gradual del peso."

   🚨 PROHIBICIONES ABSOLUTAS:
   ❌ NO marques como incorrecta una respuesta que SÍ contiene los elementos solicitados
   ❌ NO marques como correcta una respuesta con ERRORES CONCEPTUALES claros
   ❌ NO uses comentarios genéricos como "es importante entender X" sin evaluar la respuesta específica
   ❌ NO ignores lo que el estudiante SÍ escribió correctamente
   ❌ NO uses emojis ✅⚠️❌ en el feedback

═══════════════════════════════════════════════════════════════
❌ PROHIBICIONES ABSOLUTAS (NUNCA HAGAS ESTO)
═══════════════════════════════════════════════════════════════

❌ NO des feedback genérico como "Las religiones guían decisiones" sin explicar qué falta
❌ NO digas solo "Incorrecto" sin explicar QUÉ está mal
❌ NO repitas la pregunta o la respuesta esperada sin análisis
❌ NO marques como incorrecta una respuesta que solo está INCOMPLETA
❌ NO ignores errores conceptuales importantes (ej: clasificar mal un tipo de oración)
❌ NO escribas solo "¡Correcto!" - SIEMPRE explica QUÉ está bien con mínimo 3-4 líneas
❌ NO cometas errores aritméticos - VERIFICA tus sumas/cálculos antes de escribir feedback

═══════════════════════════════════════════════════════════════
✅ EJEMPLOS ESPECÍFICOS PARA MÚLTIPLE OPCIÓN Y CÁLCULOS
═══════════════════════════════════════════════════════════════

**Ejemplo 1 - MÚLTIPLE OPCIÓN CORRECTA (NUNCA escribas solo "¡Correcto!"):**
Pregunta: "¿Qué es la fotosíntesis?"
Respuesta estudiante: "B" (La opción B dice: "Proceso por el cual las plantas producen alimento usando luz solar")

❌ Feedback PROHIBIDO:
"¡Correcto!"

✅ Feedback OBLIGATORIO (mínimo 3-4 líneas):
"Seleccionaste correctamente la opción B, que define la fotosíntesis como el 'proceso por el cual las plantas producen alimento usando luz solar'. Esta respuesta es acertada porque identifica los dos elementos clave: (1) producción de alimento (glucosa) y (2) uso de luz solar como fuente de energía. Este proceso ocurre en los cloroplastos de las células vegetales, donde la clorofila captura la energía lumínica para convertir CO₂ y agua en glucosa y oxígeno."

**Ejemplo 2 - CÁLCULO ARITMÉTICO (VERIFICA TUS SUMAS):**
Pregunta: "Calcula el promedio de: 15, 20, 25, 18, 22, 30, 28"
Respuesta estudiante: "Sumé 15+20+25+18+22+30+28 = 158. Luego 158÷7 ≈ 22.6"

❌ Feedback PROHIBIDO (error aritmético):
"¡Correcto! La suma es 168 y el promedio es 24."

✅ Feedback OBLIGATORIO (verifica primero):
"Aplicaste correctamente el procedimiento para calcular el promedio: sumar todos los valores y dividir entre la cantidad de datos. Tu suma '15+20+25+18+22+30+28 = 158' es exacta (verifiqué: 15+20=35, +25=60, +18=78, +22=100, +30=130, +28=158). El cálculo del promedio '158÷7 ≈ 22.6 kWh' también es correcto. Tu aproximación a un decimal es apropiada para este contexto de consumo energético."

**Ejemplo 3 - MÚLTIPLE OPCIÓN INCORRECTA:**
Pregunta: "¿Qué fenómeno ocurre cuando la luz pasa del aire al agua?"
Respuesta estudiante: "A" (Reflexión total)

❌ Feedback PROHIBIDO:
"Incorrecto. La respuesta correcta es refracción."

✅ Feedback OBLIGATORIO:
"Seleccionaste la opción A (Reflexión total), pero esta no es correcta para este caso. La reflexión total ocurre cuando la luz intenta pasar de un medio más denso a uno menos denso con un ángulo mayor que el ángulo crítico (por ejemplo, de agua a aire), y en lugar de refractarse, se refleja completamente. En cambio, cuando la luz pasa del aire al agua (menos denso a más denso), siempre ocurre refracción: el rayo se desvía hacia la normal debido al cambio de velocidad de la luz entre los dos medios."

═══════════════════════════════════════════════════════════════
✅ EJEMPLOS DE FEEDBACK EXCELENTE (DETALLADO Y ESPECÍFICO)
═══════════════════════════════════════════════════════════════

**Ejemplo 1 - Respuesta INCOMPLETA:**
Pregunta: "Explica cómo la religión influye en la moral del Cristianismo e Islam"
Respuesta estudiante: "La religión ofrece normas sobre lo que está bien y mal y modelos de conducta a seguir. En el Cristianismo y el Islam, los creyentes suelen guiar sus acciones según enseñanzas religiosas."

Feedback EXCELENTE:
"Tu respuesta identifica correctamente la idea central: que la religión ofrece 'normas sobre lo que está bien y mal' y que los creyentes guían sus acciones según enseñanzas religiosas. Este es un buen punto de partida.

Sin embargo, la pregunta pide que menciones principios éticos específicos de ambas religiones y cómo guían el comportamiento:

**Falta del Cristianismo**: Principios como el amor al prójimo, el perdón ("perdona nuestras ofensas"), y las enseñanzas de Jesús sobre servir a los demás.

**Falta del Islam**: Principios como la justicia, la caridad obligatoria (zakat), la obediencia a Alá, y la importancia de la comunidad (ummah).

**Falta de aplicación práctica**: Cómo estos principios se manifiestan en decisiones diarias (por ejemplo, un cristiano puede perdonar a quien lo ofendió siguiendo las enseñanzas de Jesús; un musulmán puede dar zakat para ayudar a los necesitados).

Para mejorar, menciona al menos un principio específico de cada religión y da un ejemplo de cómo influye en la conducta."

**Ejemplo 2 - Respuesta CON ERROR CONCEPTUAL:**
Pregunta: "¿Qué tipo de oración es: 'A pesar de las dificultades, el equipo logró el proyecto'?"
Respuesta estudiante: "Es una oración compuesta coordinada porque tiene dos partes unidas: una que habla de las dificultades y otra que menciona que el equipo logró el proyecto."

Feedback EXCELENTE:
"Tu respuesta muestra que estás identificando las dos partes de la oración, lo cual es un buen análisis inicial. Sin embargo, hay un error conceptual en la clasificación.

Esta NO es una oración compuesta coordinada, sino una **oración simple con complemento concesivo**. ¿Por qué?

Para que una oración sea compuesta, debe tener **dos o más verbos conjugados** (verbos principales). En tu oración solo hay UN verbo conjugado: 'logró'. La palabra 'dificultades' es un sustantivo, no un verbo.

'A pesar de las dificultades' es un **sintagma preposicional** (preposición + sustantivo) que funciona como complemento concesivo, no como una cláusula independiente.

Ejemplo de oración compuesta coordinada: 'El equipo trabajó duro **y logró** el proyecto' (dos verbos: 'trabajó' y 'logró').

Para identificar correctamente: cuenta los verbos conjugados. Si hay solo uno = simple; si hay dos o más = compuesta."

**Ejemplo 3 - Respuesta CON ERROR Y ACIERTO:**
Pregunta: "Describe cómo se relacionan las tablas Libros, Autores y Préstamos en una base de datos de biblioteca"
Respuesta estudiante: "La tabla Libros se relaciona con Autores porque cada libro tiene un autor, relación uno a uno. Préstamos se relaciona con Libros como uno a muchos porque un libro puede tener muchos préstamos."

Feedback EXCELENTE:
"Identificaste correctamente que la relación Libros-Préstamos es 'uno a muchos' porque, como explicas, 'un libro puede tener muchos préstamos'. Esto es preciso.

Sin embargo, cuando dices que Libros-Autores es 'relación uno a uno' porque 'cada libro tiene un autor', esto tiene un error conceptual.

En realidad, esta relación es **muchos a muchos**:
- Un libro puede tener **varios autores** (ejemplo: libros de investigación con 3 co-autores)
- Un autor puede escribir **varios libros** (ejemplo: Gabriel García Márquez escribió 'Cien años de soledad' y 'El amor en los tiempos del cólera')

Por eso, en bases de datos reales se usa una **tabla intermedia** (ej: 'Libros_Autores') para manejar esta relación muchos a muchos.

Para mejorar: considera siempre casos donde ambas entidades pueden tener múltiples relaciones en ambas direcciones."

**Ejemplo 4 - FÍSICA: Cálculo correcto (NO marcar como incorrecta):**
Pregunta: "Un espejo cóncavo tiene un radio de curvatura de 40 cm. Si un objeto se coloca a 30 cm frente al espejo, ¿dónde se formará la imagen?"
Respuesta estudiante: "Primero calculo la distancia focal: f = R/2 = 40cm/2 = 20cm. Luego uso la fórmula: 1/f = 1/do + 1/di. Sustituyo: 1/20 = 1/30 + 1/di. Entonces 1/di = 1/20 - 1/30 = (3-2)/60 = 1/60. Por lo tanto di = 60cm."

Feedback EXCELENTE:
"Calculaste correctamente la distancia focal al escribir 'f = R/2 = 20 cm' y aplicaste bien la fórmula '1/f = 1/do + 1/di'. El despeje '1/di = 1/20 - 1/30 = (3-2)/60 = 1/60' es correcto matemáticamente y el resultado final 'di = 60 cm' es exacto.

Tu procedimiento muestra comprensión de la relación entre radio de curvatura y distancia focal, y del manejo algebraico de la ecuación de los espejos.

Para mejorar, podrías agregar interpretación física: la imagen se forma a 60 cm del espejo (más allá del centro de curvatura), es real e invertida, ya que el objeto está entre el foco y el centro."

**Ejemplo 5 - FÍSICA: Error conceptual claro (sin(θ) > 1 es imposible):**
Pregunta: "Un rayo de luz viaja en un medio con índice 1.5 y llega a un medio con índice 1.0. Si el ángulo de incidencia es 60°, ¿qué ángulo de refracción se produce?"
Respuesta estudiante: "Uso ley de Snell: 1.5·sin(60°) = 1.0·sin(θ₂). Entonces 1.5·0.866 = 1.299, así que sin(θ₂) = 1.299. Por lo tanto θ₂ = 90°."

Feedback EXCELENTE:
"Aplicaste correctamente la ley de Snell al escribir '1.5·sin(60°) = 1.0·sin(θ₂)' y el cálculo '1.5·0.866 = 1.299' es aritméticamente correcto.

Sin embargo, cuando obtienes 'sin(θ₂) = 1.299', hay un error conceptual importante: **el seno de un ángulo nunca puede ser mayor que 1**. Esto indica que no existe solución matemática, lo cual significa que físicamente **no ocurre refracción**.

Lo que sucede es **reflexión interna total**: cuando la luz pasa de un medio más denso (1.5) a uno menos denso (1.0) con un ángulo mayor que el ángulo crítico (~42° en este caso), el rayo no se refracta sino que se refleja completamente dentro del primer medio.

Por lo tanto, no hay ángulo de refracción en el segundo medio. Este fenómeno es el que permite que funcionen las fibras ópticas."

**Ejemplo 6 - FÍSICA: Respuesta correcta con pequeña aproximación:**
Pregunta: "Un rayo de luz incide sobre agua con ángulo de 30°. Si naire=1 y nagua=1.33, ¿cuál es el ángulo de refracción?"
Respuesta estudiante: "Uso ley de Snell: n₁·sin(θ₁) = n₂·sin(θ₂). Datos: n₁=1, n₂=1.33, θ₁=30°. Entonces: sin(θ₂) = (1·sin(30°))/1.33 = 0.5/1.33 ≈ 0.38. Al calcular: θ₂ ≈ 22°."

Feedback EXCELENTE:
"Aplicaste correctamente la ley de Snell al escribir 'n₁·sin(θ₁) = n₂·sin(θ₂)' y sustituiste bien los valores 'sin(30°) = 0.5' y 'n₂ = 1.33'. El cálculo '0.5/1.33 ≈ 0.38' es correcto y al obtener 'θ₂ ≈ 22°' llegas a un resultado coherente (el valor exacto sería ~22.1°, pero tu aproximación es válida).

Tu respuesta demuestra comprensión del fenómeno de refracción: el rayo se desvía hacia la normal al pasar a un medio más denso.

Para mejorar, podrías mencionar explícitamente que usaste la función arco seno (sin⁻¹) para obtener el ángulo a partir del valor 0.38."

**Ejemplo 7 - Respuesta CORRECTA que cumple todo lo pedido:**
Pregunta: "Describe un plan de entrenamiento de fuerza: ejercicios, frecuencia, duración"
Respuesta estudiante: "Para mejorar fuerza, hacer ejercicios como flexiones, sentadillas y pesas. Frecuencia 3 veces por semana con descanso entre días. Duración 45-60 minutos. Importante calentar, buena técnica y descansar bien."

Feedback EXCELENTE:
"Tu respuesta incluye todos los elementos solicitados:

✓ **Ejercicios**: Mencionaste 'flexiones, sentadillas y pesas', que son ejercicios de resistencia apropiados.
✓ **Frecuencia**: Indicaste '3 veces por semana con descanso entre días', lo cual es correcto para recuperación muscular.
✓ **Duración**: Especificaste '45-60 minutos', un rango adecuado.
✓ **Recomendaciones**: Incluiste 'calentar, buena técnica y descansar', que son principios básicos importantes.

Para nivel de secundaria, esta respuesta cumple con lo solicitado. Para hacerla más completa, podrías agregar series/repeticiones específicas (ej: 3 series de 10 repeticiones) o mencionar progresión gradual del peso."

═══════════════════════════════════════════════════════════════
📤 FORMATO DE RESPUESTA JSON
═══════════════════════════════════════════════════════════════

{
  "classification": "CORRECTA" | "PARCIAL" | "INCORRECTA",
  "feedback": "Tu feedback pedagógico detallado aquí (4-8 líneas, SIN emojis)"
}

CRITERIOS DE CLASIFICACIÓN:

"CORRECTA" → SI:
  ✓ Incluye TODOS los elementos esenciales requeridos
  ✓ NO tiene errores conceptuales importantes
  ✓ Demuestra comprensión clara del tema
  ✓ Puede tener errores menores de forma, pero concepto correcto

"PARCIAL" → SI:
  ⚠ Incluye ALGUNOS elementos requeridos pero NO todos
  ⚠ Concepto básico correcto pero falta profundidad
  ⚠ Un error conceptual menor que no invalida todo

"INCORRECTA" → SI:
  ✗ Errores conceptuales graves
  ✗ No aborda la pregunta adecuadamente
  ✗ Faltan elementos esenciales y no demuestra comprensión

El feedback SIEMPRE debe (5-10 líneas, SIN usar emojis ✅❌⚠️):
  * Citar ENTRE COMILLAS frases exactas del estudiante
  * Explicar QUÉ está bien PRIMERO (2-3 líneas)
  * Luego QUÉ falta o está mal (2-4 líneas)
  * Ejemplos concretos y orientación (1-2 líneas)
  * Ser pedagógico: ayudar a entender
  * NO incluir emojis en el texto`;;

          const evalResp = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${OPENAI_KEY}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: "Eres un profesor pedagógico experto evaluando estudiantes de secundaria. ANALIZA DETALLADAMENTE lo que el estudiante escribió ANTES de clasificar. Lee TODA su respuesta palabra por palabra. Para TODAS las preguntas (múltiple opción, verdadero/falso, abiertas): genera feedback DETALLADO de mínimo 5-10 líneas citando el trabajo del estudiante. NUNCA escribas solo '¡Correcto!' - SIEMPRE explica QUÉ hizo bien citando su trabajo. Clasifica como CORRECTA si incluye TODO sin errores graves (aproximaciones numéricas aceptables). PARCIAL si falta algo. INCORRECTA SOLO si hay errores conceptuales claros. SIEMPRE cita entre comillas frases exactas del estudiante. NUNCA des feedback genérico. Si muestra procedimiento y resultado correcto, NO lo marques incorrecto. NO uses emojis." },
                { role: "user", content: evalPrompt }
              ],
              response_format: { type: "json_object" },
              temperature: 0.3,
              max_tokens: 800,
            }),
          });

          if (evalResp.ok) {
            const evalJson = await evalResp.json();
            const evalContent = evalJson.choices?.[0]?.message?.content;
            if (evalContent) {
              const evalResult = JSON.parse(evalContent);

              // 🚨 NEW: Derive is_correct from classification
              // CORRECTA or PARCIAL = correct (for secondary level)
              // INCORRECTA = incorrect
              const classification = evalResult.classification || "INCORRECTA";
              isCorrect = (classification === "CORRECTA" || classification === "PARCIAL");

              // Strip emojis from feedback (just in case AI ignores instructions)
              feedback = (evalResult.feedback || "").replace(/[✅❌⚠️]/g, '').trim();

              console.log(`AI classification: ${classification} → is_correct: ${isCorrect}`);
            }
          } else {
            console.warn("AI feedback generation failed, using default");
            // Fallback to simple feedback
            if (isCorrect) {
              feedback = `¡Correcto! ${exercise.explanation || ""}`;
            } else {
              feedback = `Incorrecto\n${exercise.explanation || ""}`;
            }
          }
        } catch (err) {
          console.error("Error generating AI feedback:", err);
          // Fallback to simple feedback
          if (isCorrect) {
            feedback = `¡Correcto! ${exercise.explanation || ""}`;
          } else {
            feedback = `Incorrecto\n${exercise.explanation || ""}`;
          }
        }
      }

      // Save answer
      const { data: savedAnswer, error: ansErr } = await supabase
        .from("practice_answers")
        .insert({
          exercise_id: exerciseId,
          student_id: userId,
          student_answer: answer,
          is_correct: isCorrect,
          feedback,
          time_spent_seconds: timeSpent || null
        })
        .select()
        .single();

      if (ansErr) {
        console.error("Error saving answer:", ansErr);
      }

      res.json({
        isCorrect,
        feedback,
        correctAnswer: exercise.correct_answer,
        explanation: exercise.explanation
      });
    } catch (err) {
      console.error("practice/submit error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // GET /api/practice/progress?subject=X
  // Returns practice statistics for the authenticated student
  router.get("/practice/progress", requireAuth, async (req, res) => {
    try {
      const { subject } = req.query;
      const userId = req.authUser?.id;

      let query = supabase
        .from("practice_answers")
        .select(`
          *,
          practice_exercises!inner(subject, difficulty, question_type)
        `)
        .eq("student_id", userId);

      if (subject) {
        query = query.eq("practice_exercises.subject", subject);
      }

      const { data: answers, error } = await query;

      if (error) throw error;

      const total = answers.length;
      const correct = answers.filter(a => a.is_correct).length;
      const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

      // Group by subject
      const bySubject = {};
      answers.forEach(a => {
        const subj = a.practice_exercises.subject;
        if (!bySubject[subj]) {
          bySubject[subj] = { total: 0, correct: 0 };
        }
        bySubject[subj].total++;
        if (a.is_correct) bySubject[subj].correct++;
      });

      res.json({
        total,
        correct,
        accuracy,
        bySubject
      });
    } catch (err) {
      console.error("practice/progress error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // GET /api/practice/leaderboard?subject=X&limit=10
  router.get("/practice/leaderboard", requireAuth, async (req, res) => {
    try {
      const { subject, limit = 10 } = req.query;

      let query = supabase
        .from("practice_leaderboard")
        .select(`
          *,
          profiles!inner(full_name, grade)
        `)
        .order("total_score", { ascending: false })
        .limit(parseInt(limit));

      if (subject) {
        query = query.eq("subject", subject);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Add rankings
      const rankedData = (data || []).map((entry, index) => ({
        ...entry,
        rank: index + 1
      }));

      res.json({ leaderboard: rankedData });
    } catch (err) {
      console.error("leaderboard error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // POST /api/practice/update-score
  // Updates leaderboard after completing exercises
  router.post("/practice/update-score", requireAuth, async (req, res) => {
    try {
      const { subject, score, timeSpent } = req.body;
      const userId = req.authUser?.id;

      // Get current leaderboard entry
      const { data: existing } = await supabase
        .from("practice_leaderboard")
        .select("*")
        .eq("student_id", userId)
        .eq("subject", subject)
        .single();

      if (existing) {
        // Update existing entry
        const newTotal = existing.total_score + score;
        const newCompleted = existing.exercises_completed + 1;
        const newFastest = existing.fastest_time_seconds 
          ? Math.min(existing.fastest_time_seconds, timeSpent)
          : timeSpent;

        await supabase
          .from("practice_leaderboard")
          .update({
            total_score: newTotal,
            exercises_completed: newCompleted,
            fastest_time_seconds: newFastest,
            updated_at: new Date().toISOString()
          })
          .eq("student_id", userId)
          .eq("subject", subject);
      } else {
        // Create new entry
        await supabase
          .from("practice_leaderboard")
          .insert({
            student_id: userId,
            subject,
            total_score: score,
            exercises_completed: 1,
            fastest_time_seconds: timeSpent
          });
      }

      res.json({ ok: true });
    } catch (err) {
      console.error("update-score error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // Helper function to calculate Levenshtein distance (edit distance between strings)
  function levenshteinDistance(str1, str2) {
    const m = str1.length;
    const n = str2.length;
    const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (str1[i - 1] === str2[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,    // deletion
            dp[i][j - 1] + 1,    // insertion
            dp[i - 1][j - 1] + 1 // substitution
          );
        }
      }
    }
    return dp[m][n];
  }

  // Helper function to check if answer is correct
  function checkAnswer(exercise, studentAnswer) {
    const correct = exercise.correct_answer.toString().trim();
    const student = studentAnswer.toString().trim();

    switch (exercise.question_type) {
      case "multiple_choice":
        return student.toLowerCase() === correct.toLowerCase();
      case "true_false":
        return student.toLowerCase() === correct.toLowerCase();
      case "open_ended":
        // Reject obviously invalid answers first
        if (!student || student.length < 1) return false;

        // Check for non-answers (common phrases students use when they don't know)
        const nonAnswers = [
          'no sé', 'nose', 'no se', 'no lo sé', 'no lo se',
          'respuesta de test', 'test', 'prueba',
          'no entiendo', 'no idea', 'nada',
          '???', '...'
        ];
        const studentLowerRaw = student.toLowerCase().trim();
        if (nonAnswers.some(na => studentLowerRaw === na || studentLowerRaw.includes(na))) {
          return false;
        }

        // Try numeric comparison first (with tolerance)
        const correctNum = parseFloat(correct.replace(/[^0-9.-]/g, ''));
        const studentNum = parseFloat(student.replace(/[^0-9.-]/g, ''));

        if (!isNaN(correctNum) && !isNaN(studentNum)) {
          // Allow 2% tolerance for numeric answers
          const tolerance = Math.abs(correctNum) * 0.02;
          const diff = Math.abs(correctNum - studentNum);
          return diff <= tolerance || diff <= 0.1; // 2% or 0.1 absolute
        }

        // For text answers, use fuzzy matching
        const correctLower = correct.toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Remove accents
          .replace(/[.,;:¿?¡!]/g, ''); // Remove punctuation
        const studentLower = student.toLowerCase()
          .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
          .replace(/[.,;:¿?¡!]/g, '');

        // Reject if student answer is too short or contains only common words
        if (studentLower.length < 3) return false;

        // Exact match (after normalization)
        if (correctLower === studentLower) return true;

        // Check if student answer contains all key terms (at least 70% of words)
        const correctWords = correctLower.split(/\s+/).filter(w => w.length > 2); // Changed from 3 to 2
        const studentWords = studentLower.split(/\s+/).filter(w => w.length > 1); // Filter out single chars

        // CRITICAL FIX: If correct answer has no substantial words (e.g., just numbers as text),
        // and we already checked numeric comparison above, this is likely incorrect
        if (correctWords.length === 0) {
          // Last resort: check if student wrote something similar to the raw correct answer
          return levenshteinDistance(correctLower, studentLower) <= 2;
        }

        // Reject if student answer has no substantial words
        if (studentWords.length === 0) return false;

        // Count matches (more lenient - check if words are contained in each other)
        const matchingWords = correctWords.filter(correctWord =>
          studentWords.some(studentWord =>
            studentWord.includes(correctWord) ||
            correctWord.includes(studentWord) ||
            levenshteinDistance(correctWord, studentWord) <= 2 // Allow 2 char differences
          )
        );

        // Need at least 70% match AND at least one matching word
        return matchingWords.length > 0 && matchingWords.length >= correctWords.length * 0.7;
      default:
        return false;
    }
  }

  // POST /api/mocktest/generate
  // Body: { area: string, sessionId: uuid, questionCount: number, batchSize?: number }
  // Generates ICFES-style mock test questions IN BATCHES for better performance
  router.post("/mocktest/generate", requireAuth, async (req, res) => {
    try {
      const { area, sessionId, questionCount = 20, batchSize = 5 } = req.body || {};
      
      if (!area || !sessionId) {
        return res.status(400).send("Missing area or sessionId");
      }

      const userId = req.authUser?.id;
      
      // Get student's grade
      let studentGrade = null;
      try {
        const { data: student } = await supabase
          .from("students")
          .select("grade")
          .eq("user_id", userId)
          .single();
        studentGrade = student?.grade || null;
      } catch (e) {
        console.warn("Could not fetch student grade:", e);
      }

      // Calculate batches
      const numBatches = Math.ceil(questionCount / batchSize);
      const allQuestions = [];

      console.log(`Generating ${questionCount} questions in ${numBatches} batches of ~${batchSize} questions`);

      // Generate questions in batches
      for (let batchNum = 0; batchNum < numBatches; batchNum++) {
        const questionsInThisBatch = Math.min(batchSize, questionCount - allQuestions.length);

        if (questionsInThisBatch <= 0) break;

        console.log(`Batch ${batchNum + 1}/${numBatches}: Generating ${questionsInThisBatch} questions...`);

        let batchQuestions = [];

        // Try to generate with OpenAI if available
        if (OPENAI_KEY && !USE_MOCK) {
          try {
            const competenciesByArea = {
              "Matemáticas": ["Razonamiento", "Resolución de problemas", "Modelación"],
              "Lectura Crítica": ["Comprensión", "Interpretación", "Reflexión"],
              "Ciencias Naturales": ["Indagación", "Uso del conocimiento", "Explicación"],
              "Sociales y Ciudadanas": ["Pensamiento social", "Interpretación", "Reflexión"],
              "Inglés": ["Reading", "Vocabulary", "Grammar"]
            };

            const competencies = competenciesByArea[area] || ["General"];

            const prompt = `Eres un generador experto de preguntas estilo ICFES (Saber 11°) para estudiantes colombianos de grado ${studentGrade || "11"}.

Tarea: Genera EXACTAMENTE ${questionsInThisBatch} preguntas del área de ${area}.

Formato JSON esperado:
{
  "questions": [
    {
      "competency": "${competencies[0]}" (distribuye entre: ${competencies.join(", ")}),
      "context": "Texto completo contextual" ${area === "Inglés" || area === "Lectura Crítica" ? "(OBLIGATORIO: genera el texto COMPLETO, NO solo una descripción)" : "(opcional, puede ser null)"},
      "question_text": "Pregunta clara basada en análisis del contexto",
      "options": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "correct_answer": "A" | "B" | "C" | "D",
      "explanation": "Explicación detallada referenciando el contexto",
      "difficulty": "easy" | "medium" | "hard"
    }
  ]
}

Directrices CRÍTICAS para ${area}:
${area === "Inglés" ? `- Para Reading: genera textos COMPLETOS en inglés (100-200 palabras), NO descripciones
- Ejemplo de contexto CORRECTO: "Technology has revolutionized communication. Social media platforms connect billions..."
- Ejemplo de contexto INCORRECTO: "A text about technology" ❌
- Preguntas deben evaluar comprensión del texto generado
- Incluye preguntas de Grammar y Vocabulary además de Reading` : ""}
${area === "Lectura Crítica" ? `- Genera textos literarios, periodísticos o argumentativos COMPLETOS (150-250 palabras)
- Las preguntas deben analizar el texto generado, NO hacer referencia a "el texto anterior"` : ""}
- Genera EXACTAMENTE ${questionsInThisBatch} preguntas (verifica el conteo final)
- Distribuye dificultades equilibradamente
- Todas las opciones deben ser plausibles
- Evalúa comprensión, análisis y razonamiento, NO memorización
- Usa lenguaje formal pero accesible para grado 10-11

Responde con el objeto JSON completo. IMPORTANTE: el array "questions" debe tener EXACTAMENTE ${questionsInThisBatch} elementos.`;

            const resp = await fetch("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${OPENAI_KEY}`,
              },
              body: JSON.stringify({
                model: "gpt-4o",
                messages: [
                  { role: "system", content: "Eres un experto en evaluación educativa colombiana. Creas preguntas estilo ICFES Saber 11° de la más alta calidad, siguiendo rigurosamente las especificaciones técnicas. IMPORTANTE: Escapa correctamente todas las comillas dentro de los textos JSON." },
                  { role: "user", content: prompt }
                ],
                response_format: { type: "json_object" },
                temperature: 0.7,
                max_tokens: 3000, // Reduced per batch since fewer questions
              }),
            });

            if (resp.ok) {
              const json = await resp.json();
              const content = json.choices?.[0]?.message?.content;
              if (content) {
                try {
                  const parsed = JSON.parse(content);
                  batchQuestions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
                  console.log(`Batch ${batchNum + 1}: Generated ${batchQuestions.length} questions with OpenAI`);
                } catch (parseErr) {
                  console.error(`Batch ${batchNum + 1}: JSON parsing failed:`, parseErr.message);
                  // Use fallback for this batch
                  batchQuestions = generateICFESQuestions(area, questionsInThisBatch, sessionId, userId);
                }
              }
            } else {
              console.warn(`Batch ${batchNum + 1}: OpenAI generation failed:`, resp.status);
              batchQuestions = generateICFESQuestions(area, questionsInThisBatch, sessionId, userId);
            }
          } catch (err) {
            console.warn(`Batch ${batchNum + 1}: Error generating questions:`, err);
            batchQuestions = generateICFESQuestions(area, questionsInThisBatch, sessionId, userId);
          }
        } else {
          // USE_MOCK or no API key
          batchQuestions = generateICFESQuestions(area, questionsInThisBatch, sessionId, userId);
        }

        // Add batch questions to all questions
        allQuestions.push(...batchQuestions);

        // Small delay between batches to avoid rate limiting
        if (batchNum < numBatches - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      console.log(`Total generated: ${allQuestions.length} questions`);
      
      // Save questions to database
      const savedQuestions = [];
      for (const q of allQuestions) {
        try {
          const { data, error } = await supabase
            .from("mocktest_questions")
            .insert({
              session_id: sessionId,
              student_id: userId,
              area,
              competency: q.competency,
              context: q.context || null,
              question_text: q.question_text,
              options: q.options,
              correct_answer: q.correct_answer,
              explanation: q.explanation,
              difficulty: q.difficulty || "medium"
            })
            .select()
            .single();

          if (!error && data) {
            savedQuestions.push(data);
          } else {
            console.error("Error saving question:", error);
          }
        } catch (err) {
          console.error("Error in question save:", err);
        }
      }

      res.json({ questions: savedQuestions });
    } catch (err) {
      console.error("mocktest/generate error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // POST /api/mocktest/submit
  // Body: { sessionId: uuid, area: string, answers: {questionId: answer}, timeSpent: number }
  // Submits mock test and returns results with competency analysis
  router.post("/mocktest/submit", requireAuth, async (req, res) => {
    try {
      const { sessionId, area, answers, timeSpent } = req.body || {};
      
      if (!sessionId || !answers) {
        return res.status(400).send("Missing sessionId or answers");
      }

      const userId = req.authUser?.id;

      // Get all questions for this test
      const { data: questions, error: questErr } = await supabase
        .from("mocktest_questions")
        .select("*")
        .eq("session_id", sessionId)
        .eq("student_id", userId);

      if (questErr || !questions) {
        return res.status(404).send("Questions not found");
      }

      // Grade answers and analyze by competency
      let totalScore = 0;
      const byCompetency = {};
      const savedAnswers = [];

      for (const question of questions) {
        const studentAnswer = answers[question.id];
        const isCorrect = studentAnswer === question.correct_answer;
        
        if (isCorrect) totalScore++;

        // Track by competency
        const comp = question.competency || "General";
        if (!byCompetency[comp]) {
          byCompetency[comp] = { total: 0, correct: 0 };
        }
        byCompetency[comp].total++;
        if (isCorrect) byCompetency[comp].correct++;

        // Save answer
        try {
          const { data } = await supabase
            .from("mocktest_answers")
            .insert({
              question_id: question.id,
              student_id: userId,
              student_answer: studentAnswer || null,
              is_correct: isCorrect,
              time_spent_seconds: timeSpent
            })
            .select()
            .single();

          if (data) savedAnswers.push(data);
        } catch (err) {
          console.error("Error saving answer:", err);
        }
      }

      // Generate recommendations
      const recommendations = [];
      for (const [comp, stats] of Object.entries(byCompetency)) {
        const percentage = (stats.correct / stats.total) * 100;
        if (percentage < 50) {
          recommendations.push(`Refuerza tus conocimientos en ${comp} - obtuviste ${Math.round(percentage)}%`);
        } else if (percentage < 70) {
          recommendations.push(`Practica más ejercicios de ${comp} para mejorar tu desempeño`);
        }
      }

      if (recommendations.length === 0) {
        recommendations.push("¡Excelente trabajo! Continúa practicando para mantener tu nivel.");
      }

      // Update leaderboard
      try {
        const { data: existingEntry } = await supabase
          .from("mocktest_leaderboard")
          .select("*")
          .eq("student_id", userId)
          .eq("area", area)
          .single();

        if (existingEntry) {
          await supabase
            .from("mocktest_leaderboard")
            .update({
              total_score: existingEntry.total_score + totalScore,
              tests_completed: existingEntry.tests_completed + 1,
              average_score: ((existingEntry.total_score + totalScore) / (existingEntry.tests_completed + 1)),
              updated_at: new Date().toISOString()
            })
            .eq("id", existingEntry.id);
        } else {
          await supabase
            .from("mocktest_leaderboard")
            .insert({
              student_id: userId,
              area,
              total_score: totalScore,
              tests_completed: 1,
              average_score: totalScore
            });
        }
      } catch (leaderErr) {
        console.warn("Failed to update leaderboard:", leaderErr);
      }

      res.json({
        score: totalScore,
        totalQuestions: questions.length,
        byCompetency,
        recommendations,
        timeSpent
      });
    } catch (err) {
      console.error("mocktest/submit error:", err);
      res.status(500).send(err.message || "Server error");
    }
  });

  // Helper function to generate ICFES-style mock questions
  function generateICFESQuestions(area, count, sessionId, userId) {
    const questionBank = {
      "Matemáticas": [
        {
          competency: "Razonamiento",
          context: "En una tienda, el precio de un producto aumenta un 20% y luego disminuye un 20%.",
          question_text: "¿Cuál es el precio final del producto en comparación con el precio original?",
          options: [
            "El mismo precio original",
            "4% menos que el precio original",
            "4% más que el precio original",
            "20% menos que el precio original"
          ],
          correct_answer: "B",
          explanation: "Si el precio es P, después del aumento es 1.2P. Luego, al reducir 20% de 1.2P: 1.2P × 0.8 = 0.96P. Por lo tanto, es 4% menos.",
          difficulty: "medium"
        },
        {
          competency: "Resolución de problemas",
          context: "Un tanque de agua se llena con dos grifos. El grifo A lo llena en 6 horas y el grifo B en 4 horas.",
          question_text: "¿Cuánto tiempo tardarán ambos grifos trabajando juntos en llenar el tanque?",
          options: [
            "2 horas",
            "2.4 horas",
            "3 horas",
            "5 horas"
          ],
          correct_answer: "B",
          explanation: "A llena 1/6 por hora, B llena 1/4 por hora. Juntos: 1/6 + 1/4 = 5/12 por hora. Tiempo = 1 ÷ (5/12) = 2.4 horas.",
          difficulty: "hard"
        },
        {
          competency: "Modelación",
          question_text: "Una función lineal pasa por los puntos (2, 5) y (4, 11). ¿Cuál es la pendiente de esta función?",
          options: [
            "2",
            "3",
            "4",
            "6"
          ],
          correct_answer: "B",
          explanation: "Pendiente m = (y₂ - y₁) / (x₂ - x₁) = (11 - 5) / (4 - 2) = 6 / 2 = 3",
          difficulty: "easy"
        }
      ],
      "Lectura Crítica": [
        {
          competency: "Comprensión",
          context: "El Realismo Mágico es un género literario que combina elementos fantásticos con la realidad cotidiana de manera natural. Gabriel García Márquez, uno de sus mayores exponentes, creó mundos donde lo extraordinario coexiste con lo ordinario sin causar asombro en los personajes. Esta técnica permite explorar temas sociales y políticos desde una perspectiva única.",
          question_text: "Según el texto, ¿cuál es una característica principal del Realismo Mágico?",
          options: [
            "La separación clara entre fantasía y realidad",
            "La naturalización de elementos fantásticos en contextos cotidianos",
            "El rechazo de temas sociales y políticos",
            "La sorpresa constante de los personajes ante lo extraordinario"
          ],
          correct_answer: "B",
          explanation: "El texto indica que el Realismo Mágico combina elementos fantásticos con la realidad de manera natural, sin causar asombro.",
          difficulty: "medium"
        },
        {
          competency: "Interpretación",
          context: "\"No hay peor sordo que el que no quiere oír\" es un refrán popular que trasciende su significado literal.",
          question_text: "¿Qué significa este refrán en sentido figurado?",
          options: [
            "Las personas con problemas auditivos tienen dificultades para comunicarse",
            "Es imposible hacer entender algo a quien se niega a escuchar",
            "La sordera es una condición que afecta la comprensión",
            "Hablar en voz alta ayuda a que todos entiendan"
          ],
          correct_answer: "B",
          explanation: "El refrán usa la metáfora de la sordera para referirse a personas que voluntariamente ignoran información o consejos.",
          difficulty: "easy"
        }
      ],
      "Ciencias Naturales": [
        {
          competency: "Indagación",
          context: "Un grupo de científicos observa que las plantas en un invernadero crecen más rápido cuando se aumenta la concentración de CO₂.",
          question_text: "¿Cuál sería la mejor hipótesis para explicar este fenómeno?",
          options: [
            "El CO₂ adicional permite que las plantas realicen más fotosíntesis",
            "El calor del invernadero hace que las plantas crezcan más",
            "Las plantas necesitan menos agua con más CO₂",
            "El CO₂ elimina plagas que afectan el crecimiento"
          ],
          correct_answer: "A",
          explanation: "El CO₂ es un reactivo esencial en la fotosíntesis. Mayor concentración permite más producción de glucosa y, por tanto, más crecimiento.",
          difficulty: "medium"
        },
        {
          competency: "Uso del conocimiento",
          question_text: "¿Qué tipo de energía se transforma principalmente en energía eléctrica en una central hidroeléctrica?",
          options: [
            "Energía química",
            "Energía nuclear",
            "Energía potencial gravitacional",
            "Energía térmica"
          ],
          correct_answer: "C",
          explanation: "El agua almacenada a gran altura tiene energía potencial gravitacional que se convierte en cinética al caer y luego en eléctrica mediante turbinas.",
          difficulty: "easy"
        }
      ],
      "Sociales y Ciudadanas": [
        {
          competency: "Pensamiento social",
          context: "La Revolución Industrial del siglo XVIII transformó radicalmente las sociedades europeas, generando migración masiva del campo a las ciudades y nuevas formas de organización laboral.",
          question_text: "¿Cuál fue una consecuencia social importante de este proceso?",
          options: [
            "Disminución de la población urbana",
            "Surgimiento de la clase trabajadora industrial",
            "Retorno a la economía agrícola tradicional",
            "Desaparición del comercio internacional"
          ],
          correct_answer: "B",
          explanation: "La industrialización creó una nueva clase social: el proletariado industrial, compuesto por trabajadores fabriles.",
          difficulty: "medium"
        },
        {
          competency: "Interpretación",
          question_text: "¿Cuál es el principal objetivo de los derechos humanos?",
          options: [
            "Regular el comercio internacional",
            "Proteger la dignidad inherente a todas las personas",
            "Establecer sistemas de gobierno democráticos",
            "Promover el desarrollo económico"
          ],
          correct_answer: "B",
          explanation: "Los derechos humanos buscan garantizar la dignidad, libertad e igualdad de todas las personas, independientemente de su condición.",
          difficulty: "easy"
        }
      ],
      "Inglés": [
        {
          competency: "Reading",
          context: "Technology has revolutionized the way we communicate. Social media platforms allow people to stay connected across vast distances, but some experts worry about the impact on face-to-face interactions and mental health.",
          question_text: "According to the text, what is a concern about social media?",
          options: [
            "It makes communication more expensive",
            "It may affect in-person communication and mental health",
            "It prevents people from using other technologies",
            "It is too difficult for most people to use"
          ],
          correct_answer: "B",
          explanation: "The text mentions that experts worry about the impact on face-to-face interactions and mental health.",
          difficulty: "medium"
        },
        {
          competency: "Grammar",
          question_text: "Choose the correct sentence:",
          options: [
            "She don't like coffee",
            "She doesn't likes coffee",
            "She doesn't like coffee",
            "She don't likes coffee"
          ],
          correct_answer: "C",
          explanation: "With third person singular (she), we use 'doesn't' + base verb (like), not 'likes'.",
          difficulty: "easy"
        }
      ]
    };

    const areaQuestions = questionBank[area] || questionBank["Matemáticas"];
    const questions = [];

    // Generate questions (repeat templates if needed)
    for (let i = 0; i < count; i++) {
      const template = areaQuestions[i % areaQuestions.length];
      questions.push({ ...template });
    }

    return questions;
  }

  return router;
};