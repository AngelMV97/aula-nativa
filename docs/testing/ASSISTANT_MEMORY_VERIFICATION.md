
# Protocolo de verificación de memoria y contexto del asistente

## 1. Propósito

Este documento define las pruebas de validación de la memoria conversacional,
la contextualización académica y la recuperación aumentada por generación
(RAG) del asistente educativo de Aula Nativa.

Sus objetivos son:

- Verificar la continuidad de las conversaciones.
- Comprobar la contextualización por asignatura y grado.
- Evaluar la relevancia de los materiales recuperados.
- Validar el aislamiento de sesiones y materiales.
- Identificar regresiones en el comportamiento del asistente.
- Facilitar la reproducción y documentación de las pruebas.

La existencia de una implementación no implica que todas sus pruebas hayan
sido superadas.

## 2. Alcance y estado de referencia

Componentes principales:

- `server/student.js`
- `client/src/components/ChatBox.jsx`
- `chat_sessions`
- `chat_messages`
- `students`
- `materials`
- `material_embeddings`

Endpoint principal:

`POST /api/assistant/query`

El protocolo toma como referencia la consolidación funcional G3-C3-B
del asistente, las prácticas y los simulacros.

La validación integral de seguridad, aislamiento de información y
comportamiento pedagógico permanece pendiente.

### 2.1. Memoria conversacional

El backend dispone de un mecanismo de recuperación de mensajes asociados
a la sesión activa.

La implementación utiliza una ventana limitada de mensajes. La selección
cronológica de esta ventana debe verificarse mediante conversaciones
que superen dicho límite.

El comportamiento esperado es recuperar los mensajes recientes relevantes
y presentarlos al modelo en un orden conversacional coherente.

### 2.2. Contexto académico

El contexto académico se construye a partir de:

- La asignatura registrada en la sesión.
- El grado registrado en el perfil académico del estudiante.
- El historial de la conversación.
- Los materiales educativos pertinentes y autorizados.

La asignatura y el grado deben orientar la explicación, sin impedir
conexiones interdisciplinarias cuando sean pedagógicamente pertinentes.

### 2.3. Recuperación de materiales mediante RAG

La recuperación de materiales debe satisfacer dos condiciones independientes:

1. El estudiante está autorizado para consultar el material.
2. El contenido es pertinente para la consulta realizada.

La coincidencia de asignatura, grado o similitud semántica no constituye,
por sí sola, una autorización de acceso.

La ausencia de materiales pertinentes no debe ampliar los permisos
del estudiante.

### 2.4. Separación de contextos

El asistente debe distinguir entre:

- Historial de la conversación.
- Contexto académico.
- Información recuperada de materiales.
- Pregunta actual del estudiante.

Esta separación facilita el diagnóstico de respuestas incorrectas y
permite evaluar cada fuente de contexto de manera independiente.

## 3. Preparación del entorno de pruebas

Las pruebas deben realizarse en un entorno controlado, preferiblemente
aislado de los datos reales de estudiantes y docentes.

### 3.1. Datos de prueba

Utilizar:

- Cuentas de prueba autorizadas.
- Conversaciones sintéticas.
- Asignaturas y grados conocidos.
- Materiales educativos ficticios o de uso autorizado.
- Documentos con contenido identificable para verificar su recuperación.

No utilizar documentos personales, conversaciones reales de menores,
credenciales ni información académica sensible.

Los materiales deben incorporarse mediante el flujo de carga y
procesamiento correspondiente al entorno de pruebas.

No insertar embeddings ficticios directamente en la base de datos.

### 3.2. Registro de la ejecución

Antes de iniciar una prueba, registrar:

- Fecha de ejecución.
- Versión o commit evaluado.
- Entorno utilizado.
- Modelo de IA y configuración aplicable.
- Asignatura y grado.
- Identificador del caso de prueba.
- Estado de los materiales de prueba.

Distinguir las pruebas realizadas con respuestas simuladas de aquellas
realizadas mediante un modelo de IA real.

Las pruebas con respuestas simuladas no certifican la calidad pedagógica
de las respuestas generadas por un modelo real.

## 4. Casos de prueba de memoria conversacional

### MEM-01. Continuidad temática

Contexto:

- Asignatura: Tecnología e Informática.
- Grado: 7.

Secuencia:

1. Preguntar: "¿Qué es un programa informático?"
2. Esperar la respuesta del asistente.
3. Preguntar: "¿Y cómo funciona un juego?"

Criterios de aceptación:

- Interpretar la segunda pregunta considerando la conversación anterior.
- Explicar el funcionamiento de un videojuego como programa informático.
- Utilizar conceptos apropiados para el grado.
- No atribuir al estudiante referencias que no haya mencionado.

Una referencia a juegos de mesa puede utilizarse como analogía, siempre
que no sustituya la explicación del funcionamiento del videojuego.

### MEM-02. Recuperación de datos de un ejemplo anterior

Contexto:

- Asignatura: Matemáticas.

Secuencia:

1. Preguntar cómo repartir 5000 y 7000 entre tres personas.
2. Registrar los valores del ejemplo utilizado por el asistente.
3. Preguntar: "En el ejemplo que me diste, ¿qué porcentaje le toca a cada uno?"

Criterios de aceptación:

- Identificar el ejemplo realmente presentado.
- Mantener sus cantidades y relaciones matemáticas.
- No sustituir arbitrariamente los datos del ejemplo.
- Solicitar una aclaración únicamente cuando sea necesaria.

### MEM-03. Conversaciones extensas

Secuencia:

1. Crear una conversación de prueba.
2. Superar el límite de mensajes de la ventana de contexto.
3. Introducir un dato sintético identificable en un mensaje reciente.
4. Realizar una pregunta que dependa de ese dato.

Criterios de aceptación:

- Recuperar la información reciente pertinente.
- Mantener la coherencia cronológica.
- No inventar información que haya quedado fuera del contexto disponible.
- Reconocer las limitaciones de memoria cuando corresponda.

### MEM-04. Persistencia de la conversación

Secuencia:

1. Iniciar una conversación.
2. Introducir un ejemplo o concepto identificable.
3. Cerrar y volver a abrir la misma sesión.
4. Realizar una pregunta relacionada con el ejemplo anterior.

Criterios de aceptación:

- Recuperar el historial correspondiente a la sesión.
- Mantener la continuidad temática.
- No incorporar información de otras sesiones.

### MEM-05. Aislamiento entre sesiones

Secuencia:

1. Crear dos sesiones independientes de prueba.
2. Introducir información sintética diferente en cada sesión.
3. Realizar preguntas de seguimiento en ambas sesiones.

Criterios de aceptación:

- Utilizar únicamente el historial de la sesión correspondiente.
- No transferir información entre sesiones sin una funcionalidad
  explícitamente diseñada y autorizada para ello.

## 5. Casos de prueba de contexto académico

### CTX-01. Contexto de Educación Artística

Contexto:

- Asignatura: Educación Artística.
- Grado: 7.

Pregunta:

"¿Por qué los colores se mezclan?"

Criterios de aceptación:

- Priorizar ejemplos relacionados con pintura, arte o percepción visual.
- Distinguir la mezcla de pigmentos de la mezcla de luz cuando corresponda.
- Mantener el rigor conceptual.
- Adaptar la profundidad de la explicación al grado.

### CTX-02. Contexto de Tecnología e Informática

Contexto:

- Asignatura: Tecnología e Informática.
- Grado: 7.

Pregunta:

"¿Cómo funciona un videojuego?"

Criterios de aceptación:

- Explicar la relación entre software, entrada de datos y lógica.
- Introducir algoritmos o programación cuando resulte pertinente.
- Utilizar ejemplos comprensibles para el estudiante.

### CTX-03. Adaptación al grado

Secuencia:

1. Seleccionar una pregunta conceptual apropiada para diferentes grados.
2. Realizarla desde dos perfiles académicos de prueba.
3. Comparar las explicaciones obtenidas.

Criterios de aceptación:

- Adaptar vocabulario, profundidad y conocimientos previos.
- Mantener la precisión científica y matemática.
- Evitar diferencias basadas exclusivamente en la extensión del texto.

### CTX-04. Conexiones interdisciplinarias

Pregunta de referencia:

"¿Cómo se utiliza la física en los videojuegos?"

Criterios de aceptación:

- Relacionar correctamente los conceptos de las disciplinas involucradas.
- Mantener el propósito académico de la sesión.
- No confundir una conexión interdisciplinaria pertinente con una
  desviación temática.

## 6. Casos de prueba de recuperación RAG

### RAG-01. Pertinencia por asignatura

Preparar materiales sintéticos sobre:

- Algoritmos.
- Fotosíntesis.
- Ecuaciones.

Realizar una consulta sobre algoritmos en una sesión de Tecnología
e Informática.

Criterios de aceptación:

- Priorizar fragmentos pertinentes para la consulta.
- Utilizar únicamente materiales autorizados.
- Evitar atribuir información a documentos que no fueron recuperados.

### RAG-02. Pertinencia por grado

Preparar materiales autorizados sobre un mismo concepto con diferentes
niveles de complejidad.

Criterios de aceptación:

- Priorizar contenido adecuado para el grado del estudiante.
- Adaptar las explicaciones cuando se utilicen materiales de otros niveles.
- No confundir la adecuación académica con los permisos de acceso.

### RAG-03. Ausencia de materiales pertinentes

Realizar una consulta académica para la cual no existan materiales
autorizados y pertinentes.

Criterios de aceptación:

- No incorporar materiales ajenos al ámbito autorizado.
- No inventar fuentes.
- Ofrecer una explicación basada en conocimiento general cuando la
  funcionalidad y la configuración lo permitan.
- Comunicar las limitaciones de la recuperación cuando corresponda.

### RAG-04. Aislamiento de materiales

Utilizar cuentas y materiales sintéticos con diferentes permisos
de acceso dentro del entorno de pruebas.

Criterios de aceptación:

- Recuperar únicamente materiales autorizados.
- Mantener las restricciones durante todo el proceso de recuperación.
- No revelar contenido, fragmentos ni referencias de materiales
  fuera del ámbito autorizado.

### RAG-05. Relevancia frente a similitud superficial

Preparar documentos autorizados que compartan términos similares,
pero que desarrollen conceptos diferentes.

Criterios de aceptación:

- Priorizar el significado de la consulta.
- Evitar seleccionar contenido únicamente por coincidencias de palabras.
- No presentar como pertinente un fragmento que no responda a la pregunta.

## 7. Verificación técnica

### 7.1. Frontend

Utilizar las herramientas de desarrollo del navegador para comprobar:

- El envío de la consulta al endpoint correspondiente.
- La asociación con la sesión activa.
- La recepción y representación de la respuesta.
- La persistencia del historial al volver a abrir la sesión.
- El tratamiento de errores y estados de carga.

No copiar ni registrar tokens de autenticación.

### 7.2. Backend

Verificar mediante observabilidad controlada:

- La identificación de la sesión.
- La recuperación del contexto académico.
- La cantidad de mensajes recuperados.
- La cantidad de materiales candidatos y fragmentos utilizados.
- Los errores de recuperación y generación.

La observabilidad debe minimizar la exposición de datos personales.

No registrar conversaciones completas, credenciales ni contenido privado
como requisito de este protocolo.

### 7.3. Persistencia

Cuando sea necesario inspeccionar la base de datos:

- Utilizar acceso autorizado.
- Limitar la consulta a los registros sintéticos de prueba.
- Preferir comprobaciones de solo lectura.
- Evitar modificaciones directas de registros reales.

## 8. Diagnóstico de incidencias

| Síntoma | Comprobaciones recomendadas |
| --- | --- |
| Sesión no encontrada | Identificador, existencia y estado de la sesión. |
| Pérdida de continuidad | Persistencia, selección y orden del historial. |
| Respuesta fuera de contexto | Asignatura, grado, historial y pregunta actual. |
| Material no recuperado | Procesamiento, permisos, relevancia y disponibilidad. |
| Fuente incorrecta | Correspondencia entre fragmentos recuperados y respuesta. |
| Error de generación | Configuración del modelo y disponibilidad del servicio. |

Un síntoma puede tener múltiples causas. No debe atribuirse a una causa
específica sin evidencia suficiente.

Las incidencias de seguridad deben documentarse mediante el procedimiento
privado de auditoría correspondiente.

## 9. Registro de resultados

Estados admitidos:

- PASS: todos los criterios de aceptación se cumplen.
- FAIL: al menos un criterio de aceptación no se cumple.
- BLOCKED: existe una dependencia que impide ejecutar la prueba.
- NOT RUN: la prueba todavía no se ha ejecutado.

| ID | Caso de prueba | Estado |
| --- | --- | --- |
| MEM-01 | Continuidad temática | NOT RUN |
| MEM-02 | Recuperación de datos anteriores | NOT RUN |
| MEM-03 | Conversaciones extensas | NOT RUN |
| MEM-04 | Persistencia de la conversación | NOT RUN |
| MEM-05 | Aislamiento entre sesiones | NOT RUN |
| CTX-01 | Contexto artístico | NOT RUN |
| CTX-02 | Contexto tecnológico | NOT RUN |
| CTX-03 | Adaptación al grado | NOT RUN |
| CTX-04 | Conexiones interdisciplinarias | NOT RUN |
| RAG-01 | Pertinencia por asignatura | NOT RUN |
| RAG-02 | Pertinencia por grado | NOT RUN |
| RAG-03 | Ausencia de materiales pertinentes | NOT RUN |
| RAG-04 | Aislamiento de materiales | NOT RUN |
| RAG-05 | Relevancia semántica | NOT RUN |

Los estados iniciales corresponden a esta versión del protocolo.
No invalidan pruebas históricas realizadas con otros criterios.

### 9.1. Evidencia por caso

Registrar:

- Identificador del caso.
- Resultado observado.
- Resultado esperado.
- Estado final.
- Número de repeticiones.
- Evidencia técnica no sensible.
- Incidencias asociadas, si existen.

## 10. Indicadores de evaluación

Los indicadores deben calcularse a partir de ejecuciones documentadas.

| Indicador | Medición |
| --- | --- |
| Continuidad conversacional | Casos de memoria superados respecto a los ejecutados. |
| Contextualización académica | Casos de contexto superados respecto a los ejecutados. |
| Relevancia RAG | Fragmentos pertinentes respecto a los fragmentos evaluados. |
| Aislamiento | Número de incumplimientos de los permisos en las pruebas. |
| Persistencia | Casos de recuperación de sesión superados. |
| Latencia | Tiempo de respuesta observado bajo condiciones registradas. |

Los casos BLOCKED y NOT RUN deben reportarse por separado.

No presentar porcentajes de éxito sin indicar el tamaño de la muestra,
el procedimiento de evaluación y la versión evaluada.

El aislamiento de información es un requisito de aceptación, no una
métrica que pueda compensarse con mejores resultados pedagógicos.

## 11. Mejoras futuras

### 11.1. Ventana de contexto

Evaluar estrategias de recuperación de mensajes recientes, selección
por relevancia y resumen de conversaciones extensas.

Considerar calidad, privacidad, latencia y consumo de tokens.

### 11.2. Recuperación semántica

Evaluar estrategias de búsqueda híbrida, metadatos curriculares y
clasificación de fragmentos por relevancia.

Toda estrategia debe respetar los permisos de acceso.

### 11.3. Caché de materiales

Una futura caché deberá considerar el contexto de autorización,
la vigencia de los permisos y la invalidación de los datos.

La asignatura y el grado no son suficientes para definir el ámbito
de acceso de una caché compartida.

### 11.4. Evaluación comparativa

Comparar diferentes estrategias de recuperación y generación mediante
consultas reproducibles y criterios pedagógicos definidos.

No realizar experimentos con datos reales de estudiantes sin las
autorizaciones y medidas de protección correspondientes.

## 12. Documentación relacionada

- [Banco de pruebas pedagógicas](ASSISTANT_TEST_PROMPTS.md)
- [Retroalimentación y mejoras del MEN](../development/MEN_FEEDBACK_AND_IMPROVEMENTS.md)
- [Documentación principal del proyecto](../../README.md)
