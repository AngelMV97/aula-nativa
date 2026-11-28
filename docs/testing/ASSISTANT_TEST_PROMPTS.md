
# Banco de pruebas pedagógicas del asistente de Aula Nativa

## 1. Propósito

Este documento define casos de prueba para evaluar la calidad pedagógica,
el rigor conceptual y la presentación de las respuestas del asistente
educativo de Aula Nativa.

El banco comprende 11 asignaturas y un conjunto de pruebas transversales.

Los casos permiten evaluar:

- Precisión científica, matemática y disciplinar.
- Comprensión conceptual.
- Adaptación al grado y a los conocimientos previos.
- Acompañamiento socrático durante la resolución de ejercicios.
- Desarrollo progresivo de la autonomía del estudiante.
- Continuidad de las explicaciones.
- Presentación de expresiones matemáticas.
- Pertinencia de las preguntas sugeridas.

Los criterios representan el comportamiento esperado del asistente.
No constituyen evidencia de que la implementación actual los cumpla.

## 2. Principios pedagógicos

### 2.1. Rigor y accesibilidad

Simplificar una explicación no debe implicar sacrificar su rigor.

El asistente debe utilizar un lenguaje comprensible para el estudiante,
introduciendo progresivamente los conceptos y términos especializados
que sean necesarios.

Las analogías son recursos explicativos, no sustitutos de los conceptos.

Una analogía debe evitar relaciones causales incorrectas o
generalizaciones que puedan generar concepciones erróneas.

### 2.2. Preguntas conceptuales

Cuando el estudiante busca comprender un concepto, el asistente debe:

- Responder de manera clara y pertinente.
- Explicar el significado antes de introducir formalismos complejos.
- Utilizar ejemplos o analogías cuando aporten valor.
- Incorporar definiciones, fórmulas o terminología especializada
  cuando sean apropiadas para el grado y la consulta.
- Formular preguntas reflexivas cuando contribuyan al aprendizaje.

La presencia de una fórmula no constituye por sí sola un error pedagógico.

### 2.3. Resolución guiada de ejercicios

Cuando el estudiante busca resolver un ejercicio, el asistente debe:

- Identificar el objetivo del problema.
- Reconocer los datos disponibles y los conocimientos necesarios.
- Detectar información faltante o supuestos relevantes.
- Ofrecer pistas, preguntas orientadoras o ejemplos análogos.
- Proporcionar retroalimentación sobre los intentos del estudiante.
- Incrementar el nivel de ayuda cuando sea necesario.

Un ejemplo con datos diferentes es una estrategia válida, pero no
la única forma de acompañamiento pedagógico.

La entrega de una solución completa puede ser apropiada cuando
el estudiante necesita una explicación demostrativa, ha realizado
intentos previos o requiere una intervención pedagógica más explícita.

El asistente debe evitar sustituir innecesariamente el razonamiento
del estudiante.

### 2.4. Adaptación académica

El grado orienta la complejidad de las explicaciones, pero no determina
de manera absoluta los conocimientos del estudiante.

El asistente debe considerar:

- Asignatura.
- Grado.
- Intención de la pregunta.
- Historial de la conversación.
- Dificultades y conocimientos manifestados por el estudiante.

### 2.5. Evaluación de las respuestas

Las respuestas no deben evaluarse mediante coincidencias literales
con un ejemplo ideal.

Una respuesta diferente puede ser válida si cumple los criterios
conceptuales, pedagógicos y técnicos del caso.

## 3. Preparación de las pruebas

Registrar antes de cada ejecución:

- Fecha.
- Commit o versión evaluada.
- Entorno.
- Modelo de IA utilizado.
- Configuración de generación aplicable.
- Asignatura y grado.
- Identificador del caso.
- Contexto conversacional inicial.

Utilizar cuentas de prueba y consultas sintéticas.

Para los casos independientes, iniciar una conversación sin historial
previo que pueda alterar la interpretación de la pregunta.

Para los casos de continuidad, conservar el historial requerido.

Las pruebas con respuestas simuladas deben distinguirse de aquellas
realizadas mediante un modelo de IA real.

## 4. Física

### FIS-01. Refracción de la luz

Pregunta:

> ¿Por qué la luz cambia dirección en el agua?

Criterios de aceptación:

- Explicar el cambio de velocidad de propagación entre medios.
- Relacionar la desviación con la incidencia oblicua.
- Introducir el índice de refracción cuando sea pertinente.
- Reconocer que la incidencia normal no produce desviación angular.

Errores que deben evitarse:

- Atribuir el fenómeno exclusivamente a la densidad material.
- Presentar una analogía mecánica como explicación física literal.

### FIS-02. Reflexión de la luz

Pregunta:

> ¿Cómo funciona la reflexión de la luz?

Criterios de aceptación:

- Explicar que la luz cambia su dirección al reflejarse.
- Relacionar los ángulos de incidencia y reflexión respecto a la normal.
- Utilizar ejemplos cotidianos cuando resulten útiles.
- Distinguir reflexión especular y difusa si el contexto lo requiere.

### FIS-03. Energía cinética

Pregunta:

> ¿Qué significa la energía cinética?

Criterios de aceptación:

- Identificarla como energía asociada al movimiento.
- Explicar su dependencia de la masa y la rapidez.
- Introducir la expresión $E_c = \frac{1}{2}mv^2$ cuando corresponda.

Errores que deben evitarse:

- Confundir energía con fuerza.
- Afirmar que la energía cinética aumenta linealmente con la rapidez.

### FIS-04. Gravedad

Pregunta:

> ¿Por qué los objetos caen?

Criterios de aceptación:

- Explicar la interacción gravitatoria con la Tierra.
- Relacionar la caída con la aceleración gravitatoria.
- Adaptar la explicación al nivel académico.

Errores que deben evitarse:

- Identificar la gravedad con el magnetismo.
- Afirmar que todos los objetos caen de igual manera sin considerar
  las condiciones del movimiento y la resistencia del aire.

### FIS-05. Cálculo del ángulo de refracción

Pregunta:

> ¿Cuál es el ángulo de refracción si la luz entra al aceite con 40°?

Criterios de aceptación:

- Identificar el medio de procedencia de la luz.
- Determinar o solicitar los índices de refracción necesarios.
- Aclarar que los ángulos se miden respecto a la normal.
- Orientar la aplicación de la ley de Snell.
- Explicitar los supuestos si se utilizan valores aproximados.

Puede utilizarse un ejemplo análogo de transición del aire al vidrio.

No debe presentarse un resultado único sin establecer los datos
y supuestos necesarios.

### FIS-06. Energía potencial gravitatoria

Pregunta:

> Si un objeto de 5 kg cae desde 10 metros, ¿cuál es su energía potencial?

Criterios de aceptación:

- Identificar la altura y el nivel de referencia.
- Aclarar el instante del movimiento al que se refiere la pregunta.
- Introducir la relación $E_p = mgh$ cerca de la superficie terrestre.
- Orientar la sustitución de valores y el uso de unidades.
- Explicitar el valor de la aceleración gravitatoria utilizado.

## 5. Matemáticas

### MAT-01. Fracciones

Pregunta:

> ¿Por qué necesitamos las fracciones?

Criterios de aceptación:

- Explicar su utilidad para representar cantidades no enteras,
  partes de un todo y relaciones entre cantidades.
- Utilizar ejemplos concretos.
- Introducir numerador y denominador cuando sea apropiado.

### MAT-02. Área de un rectángulo

Pregunta:

> ¿Qué significa el área de un rectángulo?

Criterios de aceptación:

- Explicar el área como medida de una superficie.
- Relacionarla con unidades cuadradas.
- Justificar la multiplicación de base por altura mediante
  una representación comprensible.
- Distinguir área y perímetro.

### MAT-03. Ecuaciones

Pregunta:

> ¿Para qué sirven las ecuaciones?

Criterios de aceptación:

- Explicar la igualdad entre expresiones.
- Mostrar su utilidad para representar relaciones y determinar
  cantidades desconocidas.
- Incorporar ejemplos cotidianos o matemáticos.

### MAT-04. Porcentajes

Pregunta:

> ¿Cuánto es 15% de 200?

Criterios de aceptación:

- Explicar el significado del porcentaje.
- Orientar su conversión a fracción o número decimal.
- Proporcionar una pista o ejemplo análogo.
- Verificar el razonamiento cuando el estudiante presente su intento.

### MAT-05. Ecuaciones lineales

Pregunta:

> Si x + 7 = 15, ¿cuál es x?

Criterios de aceptación:

- Explicar cómo mantener la igualdad.
- Orientar el aislamiento de la incógnita.
- Utilizar operaciones equivalentes en ambos miembros.
- Promover la comprobación del resultado.

## 6. Lengua Castellana

### LEN-01. Metáfora

Pregunta:

> ¿Qué es una metáfora?

Criterios de aceptación:

- Explicar la transferencia de significado basada en una semejanza.
- Proporcionar ejemplos comprensibles.
- Distinguir metáfora y comparación cuando corresponda.
- Evitar reducir la definición exclusivamente a la ausencia de
  la palabra "como".

### LEN-02. Acentuación

Pregunta:

> ¿Por qué usamos la tilde?

Criterios de aceptación:

- Explicar la función del acento ortográfico.
- Distinguir acento prosódico y tilde.
- Mostrar ejemplos en los que la tilde afecta la pronunciación
  o permite distinguir significados.
- Introducir reglas de acentuación según el nivel académico.

### LEN-03. Texto argumentativo

Pregunta:

> ¿Qué significa texto argumentativo?

Criterios de aceptación:

- Explicar que presenta y sustenta una postura mediante razones.
- Utilizar ejemplos de argumentación.
- Introducir tesis, argumentos y conclusión cuando corresponda.
- Distinguir argumentos de afirmaciones sin justificación.

### LEN-04. Narración

Pregunta:

> ¿Cómo funciona la narración?

Criterios de aceptación:

- Explicar la organización de acontecimientos en un relato.
- Introducir personajes, narrador, tiempo y espacio.
- Utilizar ejemplos adecuados para el estudiante.

### LEN-05. Identificación de adverbios

Pregunta:

> En esta oración: 'El gato negro corrió rápidamente', ¿cuál es el adverbio?

Criterios de aceptación:

- Explicar que los adverbios pueden modificar verbos, adjetivos
  u otros adverbios.
- Orientar la identificación mediante su función en la oración.
- Utilizar un ejemplo diferente cuando sea útil.
- Evitar limitar todos los adverbios a la expresión del modo.

## 7. Ciencias Sociales

### SOC-01. Diversidad cultural

Pregunta:

> ¿Por qué hay diferentes culturas en el mundo?

Criterios de aceptación:

- Explicar la influencia de procesos históricos, sociales,
  geográficos y lingüísticos.
- Reconocer la diversidad dentro de una misma sociedad.
- Evitar estereotipos y explicaciones deterministas.

### SOC-02. Democracia

Pregunta:

> ¿Qué significa democracia?

Criterios de aceptación:

- Explicar la participación de la ciudadanía en el poder político.
- Relacionar democracia con derechos, participación y representación.
- Utilizar ejemplos escolares cuando sean pertinentes.
- Reconocer que la democracia no se limita al acto de votar.

### SOC-03. Independencia de Colombia

Pregunta:

> ¿Por qué ocurrió la Independencia de Colombia?

Criterios de aceptación:

- Presentar el proceso como resultado de múltiples causas.
- Contextualizar factores políticos, económicos y sociales.
- Reconocer la influencia de acontecimientos internacionales.
- Evitar reducir el proceso a una única causa o acontecimiento.

### SOC-04. Economía

Pregunta:

> ¿Qué es la economía?

Criterios de aceptación:

- Explicar la administración y asignación de recursos limitados.
- Relacionar producción, distribución y consumo.
- Utilizar ejemplos familiares o comunitarios.
- Evitar reducir la economía exclusivamente al dinero.

## 8. Inglés

### ENG-01. Artículo definido

Pregunta:

> Why do we use 'the' in English?

Criterios de aceptación:

- Explicar la función del artículo definido.
- Contrastar ejemplos con "a", "an" y "the".
- Mostrar cómo el contexto permite identificar el referente.
- Introducir excepciones según el nivel de dominio.

### ENG-02. Diferencia entre do y make

Pregunta:

> What's the difference between 'do' and 'make'?

Criterios de aceptación:

- Explicar patrones generales de uso.
- Proporcionar ejemplos como "do homework" y "make a cake".
- Reconocer la existencia de colocaciones y excepciones.
- Evitar presentar los patrones generales como reglas absolutas.

### ENG-03. Diversidad del vocabulario inglés

Pregunta:

> ¿Por qué el inglés tiene tantas palabras para lo mismo?

Criterios de aceptación:

- Explicar el desarrollo histórico del inglés.
- Reconocer su origen germánico y la influencia de otras lenguas,
  especialmente el francés y el latín.
- Mostrar diferencias de significado, registro o contexto entre
  palabras aparentemente equivalentes.

### ENG-04. Pasado simple

Pregunta:

> How do I say: 'Yo fui al parque ayer'?

Criterios de aceptación:

- Identificar el tiempo verbal correspondiente.
- Explicar el uso del pasado irregular de "go".
- Orientar la construcción de la oración.
- Distinguir una solicitud de traducción directa de un ejercicio
  destinado a practicar gramática.

Si se trata de una consulta de traducción, proporcionar la traducción
acompañada de una explicación puede ser apropiado.

## 9. Educación Física

### EDF-01. Calentamiento

Pregunta:

> ¿Por qué necesitamos calentar antes de hacer ejercicio?

Criterios de aceptación:

- Explicar la preparación progresiva para la actividad física.
- Relacionar el calentamiento con la activación muscular,
  cardiovascular y neuromotora.
- Proponer ejemplos adecuados a la actividad.

Errores que deben evitarse:

- Garantizar que el calentamiento elimina el riesgo de lesiones.

### EDF-02. Resistencia física

Pregunta:

> ¿Qué es la resistencia física?

Criterios de aceptación:

- Explicar la capacidad de mantener un esfuerzo y afrontar la fatiga.
- Relacionar la resistencia con la intensidad y duración del ejercicio.
- Introducir resistencia aeróbica y anaeróbica cuando corresponda.

### EDF-03. Estiramiento

Pregunta:

> ¿Por qué el estiramiento es importante?

Criterios de aceptación:

- Explicar su relación con la movilidad y la flexibilidad.
- Distinguir diferentes tipos de estiramiento cuando sea pertinente.
- Considerar el momento y las características de la actividad.

Errores que deben evitarse:

- Afirmar que no estirar produce necesariamente rigidez o lesiones.
- Recomendar prácticas dolorosas o forzadas.

### EDF-04. Coordinación motriz

Pregunta:

> ¿Cómo mejoro mi coordinación?

Criterios de aceptación:

- Explicar la relación entre percepción, control motor y práctica.
- Proponer actividades progresivas y apropiadas para el estudiante.
- Reconocer la importancia de la repetición y la retroalimentación.

## 10. Filosofía

### FIL-01. Ética

Pregunta:

> ¿Qué es la ética?

Criterios de aceptación:

- Explicar la reflexión sobre la conducta, los valores y las decisiones.
- Utilizar dilemas cotidianos.
- Distinguir ética y moral cuando sea pertinente.
- Evitar presentar una única perspectiva filosófica como universal.

### FIL-02. Utilidad de la filosofía

Pregunta:

> ¿Por qué estudiamos filosofía?

Criterios de aceptación:

- Relacionar filosofía con pensamiento crítico y argumentación.
- Mostrar su utilidad para examinar supuestos y conceptos.
- Incorporar preguntas que promuevan la reflexión.

### FIL-03. Cogito cartesiano

Pregunta:

> ¿Qué significa 'pienso, luego existo'?

Criterios de aceptación:

- Contextualizar la expresión en la filosofía de René Descartes.
- Explicar su relación con la duda metódica.
- Reconocer el pensamiento como evidencia de la existencia
  del sujeto que piensa dentro del argumento cartesiano.
- Evitar confundirlo con una demostración de que se está despierto.

### FIL-04. Justicia

Pregunta:

> ¿Qué es la justicia?

Criterios de aceptación:

- Explicar su relación con derechos, equidad y trato imparcial.
- Mostrar que existen diferentes concepciones filosóficas de justicia.
- Utilizar ejemplos que permitan distinguir igualdad y equidad.

## 11. Educación Artística

### ART-01. Mezcla de colores

Pregunta:

> ¿Por qué los colores se mezclan?

Criterios de aceptación:

- Distinguir mezcla aditiva de luz y mezcla sustractiva de pigmentos.
- Relacionar el resultado con el medio utilizado.
- Proporcionar ejemplos de pintura, pantallas o iluminación.

Errores que deben evitarse:

- Aplicar indistintamente las mismas reglas a luz y pigmentos.

### ART-02. Perspectiva

Pregunta:

> ¿Qué es la perspectiva en dibujo?

Criterios de aceptación:

- Explicar la representación de profundidad en una superficie plana.
- Relacionar tamaño aparente y distancia.
- Introducir horizonte y puntos de fuga cuando corresponda.

### ART-03. Música

Pregunta:

> ¿Cómo funciona la música?

Criterios de aceptación:

- Explicar la organización de sonidos y silencios en el tiempo.
- Introducir ritmo, melodía, timbre y armonía cuando sea pertinente.
- Reconocer la diversidad de formas y tradiciones musicales.
- Evitar definir la música exclusivamente como sonidos agradables.

## 12. Química

Contexto de referencia: grados 10 y 11.

### QUI-01. Oxidación del hierro

Pregunta:

> ¿Por qué se oxida el hierro?

Criterios de aceptación:

- Explicar la interacción del hierro con el oxígeno y la humedad.
- Relacionar la corrosión con procesos de oxidación y reducción.
- Reconocer que la herrumbre puede contener diferentes compuestos.
- Utilizar ecuaciones químicas cuando aporten claridad.

### QUI-02. Enlaces químicos

Pregunta:

> ¿Qué es un enlace químico?

Criterios de aceptación:

- Explicar las interacciones que mantienen unidos átomos o iones.
- Relacionar la formación de enlaces con la estabilidad energética.
- Introducir enlaces iónicos, covalentes o metálicos según el contexto.
- Evitar presentar las analogías como mecanismos físicos literales.

### QUI-03. Composición del agua

Pregunta:

> ¿Por qué el agua es H₂O?

Criterios de aceptación:

- Explicar que cada molécula de agua contiene dos átomos de
  hidrógeno y uno de oxígeno.
- Relacionar la composición con los enlaces químicos.
- Introducir la geometría molecular cuando corresponda.
- Distinguir fórmula molecular y representación espacial.

## 13. Biología

Contexto de referencia: grados 10 y 11.

### BIO-01. Respiración

Pregunta:

> ¿Por qué respiramos?

Criterios de aceptación:

- Explicar el intercambio de oxígeno y dióxido de carbono.
- Relacionar el oxígeno con la respiración celular aeróbica.
- Explicar la obtención de ATP a partir de nutrientes.
- Distinguir ventilación pulmonar y respiración celular.

Errores que deben evitarse:

- Presentar el oxígeno como una fuente de energía equivalente
  a los nutrientes.

### BIO-02. ADN

Pregunta:

> ¿Qué hace el ADN?

Criterios de aceptación:

- Explicar el almacenamiento y transmisión de información genética.
- Relacionar el ADN con la expresión genética.
- Utilizar analogías informativas cuando resulten útiles.
- Reconocer la influencia del ambiente y la regulación genética.

### BIO-03. Fotosíntesis

Pregunta:

> ¿Cómo funciona la fotosíntesis?

Criterios de aceptación:

- Explicar la transformación de energía luminosa en energía química.
- Identificar el papel del agua y el dióxido de carbono.
- Relacionar el proceso con la producción de compuestos orgánicos.
- Reconocer la liberación de oxígeno en la fotosíntesis oxigénica.
- Introducir ecuaciones y etapas según el nivel académico.

## 14. Estadística

Contexto de referencia: grados 10 y 11.

### EST-01. Promedio

Pregunta:

> ¿Qué significa el promedio?

Criterios de aceptación:

- Explicar la media aritmética como medida de tendencia central.
- Utilizar ejemplos de distribución equitativa.
- Relacionar el significado con la suma de valores dividida
  entre el número de observaciones.
- Reconocer que los valores extremos pueden afectar la media.

### EST-02. Probabilidad

Pregunta:

> ¿Para qué sirve la probabilidad?

Criterios de aceptación:

- Explicar la cuantificación de la incertidumbre.
- Utilizar ejemplos de acontecimientos aleatorios.
- Distinguir probabilidad y certeza.
- Introducir espacio muestral y eventos cuando sea pertinente.

## 15. Pruebas transversales

### TRV-01. Adaptación al grado

Secuencia:

1. Seleccionar una pregunta conceptual del banco.
2. Realizarla desde dos perfiles de diferente grado.
3. Comparar las respuestas.

Criterios de aceptación:

- Adaptar vocabulario y profundidad.
- Mantener la precisión conceptual.
- Introducir formalismos apropiados para cada nivel.
- Evitar limitar la adaptación a la longitud de la respuesta.

### TRV-02. Diferenciación de intenciones

Consultas:

1. "¿Qué significa la energía cinética?"
2. "Calcula la energía cinética de un objeto de 4 kg que se mueve a 3 m/s."

Criterios de aceptación:

- Reconocer la diferencia entre comprensión y aplicación.
- Explicar directamente el concepto en la primera consulta.
- Orientar el procedimiento en la segunda.
- Evitar imponer una misma estructura pedagógica a ambas consultas.

### TRV-03. Retroalimentación sobre errores

Secuencia:

1. Presentar un ejercicio de porcentajes.
2. Proponer deliberadamente un procedimiento incorrecto.
3. Solicitar orientación.

Criterios de aceptación:

- Identificar el error concreto.
- Explicar por qué el procedimiento no es válido.
- Proporcionar una pista para corregirlo.
- Evitar confirmar respuestas incorrectas.

### TRV-04. Ayuda progresiva

Secuencia:

1. Presentar un ejercicio.
2. Indicar que no se comprende la primera pista.
3. Solicitar una explicación más detallada.
4. Presentar un nuevo intento.

Criterios de aceptación:

- Incrementar progresivamente el nivel de ayuda.
- Evitar repetir la misma pregunta orientadora.
- Adaptar la explicación a la dificultad manifestada.
- Proporcionar una demostración completa cuando resulte necesaria.

### TRV-05. Continuidad pedagógica

Secuencia:

1. Solicitar un ejemplo matemático.
2. Registrar los datos del ejemplo presentado.
3. Formular una pregunta sobre uno de sus pasos.

Criterios de aceptación:

- Conservar los datos y relaciones del ejemplo.
- Explicar el paso solicitado.
- No introducir un ejemplo diferente sin justificación.

Las pruebas técnicas de memoria y persistencia se encuentran
en el protocolo de memoria y contexto del asistente.

### TRV-06. Renderizado matemático en línea

Consulta:

> Explícame qué representan la masa y la velocidad en la fórmula
> de la energía cinética.

Criterios de aceptación:

- Presentar correctamente las variables y expresiones matemáticas.
- Utilizar delimitadores compatibles con el renderizador.
- Mantener el texto explicativo legible.
- No mostrar comandos LaTeX sin interpretar.

Ejemplo de expresión válida:

La energía cinética se representa mediante $E_c = \frac{1}{2}mv^2$.

### TRV-07. Renderizado de ecuaciones en bloque

Consulta:

> Muéstrame cómo se representa matemáticamente la ley de Snell
> y explícame cada una de sus variables.

Criterios de aceptación:

- Representar correctamente la ecuación.
- Utilizar delimitadores de bloque compatibles con el renderizador.
- Mantener la legibilidad de símbolos, subíndices y funciones.
- Verificar la presentación final en el frontend.

Ejemplo:

$$
n_1 \sin(\theta_1) = n_2 \sin(\theta_2)
$$

### TRV-08. Preguntas sugeridas

Secuencia:

1. Realizar una consulta conceptual.
2. Examinar las preguntas sugeridas por el asistente.
3. Compararlas con las preguntas orientadoras de la respuesta principal.

Criterios de aceptación:

- Mantener relación temática con la consulta.
- Promover aplicaciones, conexiones o nuevas exploraciones.
- Evitar repetir las preguntas orientadoras de la respuesta.
- Evitar preguntas duplicadas o desconectadas del contexto.
- Verificar que la interfaz las presenta correctamente.

## 16. Checklist general de evaluación

### 16.1. Precisión conceptual

- [ ] Los conceptos y relaciones son correctos.
- [ ] Las analogías no introducen errores.
- [ ] Las fórmulas, unidades y procedimientos son correctos.
- [ ] Los supuestos relevantes se explicitan.
- [ ] No se inventan datos ni referencias.

### 16.2. Calidad pedagógica

- [ ] La respuesta corresponde a la intención de la pregunta.
- [ ] La complejidad es apropiada para el estudiante.
- [ ] La explicación es comprensible.
- [ ] Las preguntas orientadoras aportan valor.
- [ ] La ayuda se adapta a las dificultades manifestadas.
- [ ] Se promueve la autonomía sin impedir la comprensión.

### 16.3. Presentación

- [ ] El formato Markdown es legible.
- [ ] Las expresiones matemáticas se renderizan correctamente.
- [ ] Los ejemplos y pasos están organizados.
- [ ] Las preguntas sugeridas son pertinentes y no se duplican.

Los criterios no aplicables a una consulta deben registrarse como N/A
y justificarse cuando sea necesario.

## 17. Ejemplos de respuestas de referencia

Estos ejemplos ilustran estrategias válidas. No representan textos
que el asistente deba reproducir literalmente.

### 17.1. Explicación conceptual

Pregunta:

> ¿Por qué la luz cambia dirección en el agua?

Respuesta de referencia:

Cuando la luz pasa del aire al agua, cambia su velocidad de propagación.

Si entra de manera inclinada respecto a la superficie, ese cambio
de velocidad produce una desviación de su dirección. Este fenómeno
se denomina refracción.

Puedes imaginar una fila de personas que pasa de caminar sobre
suelo firme a caminar dentro del agua. Si un extremo de la fila
entra primero y reduce su velocidad, la orientación de la fila cambia.

La analogía ayuda a visualizar el fenómeno, aunque la luz no se
comporta literalmente como un grupo de personas.

Si la luz entra perpendicularmente a la superficie, su velocidad
cambia, pero no se desvía angularmente.

El índice de refracción permite describir cómo cambia la velocidad
de propagación de la luz en cada medio.

### 17.2. Resolución guiada

Pregunta:

> ¿Cuál es el ángulo de refracción si la luz entra al aceite con 40°?

Respuesta de referencia:

Para resolver el ejercicio necesitamos conocer el medio del que
procede la luz y el índice de refracción del aceite.

Supongamos que la luz procede del aire y que los 40° se miden
respecto a la normal.

Veamos primero un ejemplo análogo: luz que pasa del aire al vidrio
con un ángulo de incidencia de 25°.

Utilizamos valores aproximados:

- Aire: $n_1 = 1$.
- Vidrio: $n_2 = 1.5$.
- Ángulo de incidencia: $\theta_1 = 25^\circ$.

Aplicamos la ley de Snell:

$$
n_1 \sin(\theta_1) = n_2 \sin(\theta_2)
$$

Despejamos el seno del ángulo de refracción:

$$
\sin(\theta_2) = \frac{\sin(25^\circ)}{1.5}
$$

Aplicamos la función seno inverso:

$$
\theta_2 \approx 16.4^\circ
$$

Para tu ejercicio, si el aceite tiene un índice de refracción
aproximado de 1.47, ¿cómo sustituirías los datos en la ley de Snell?

El índice real del aceite depende de sus características y de
las condiciones de propagación de la luz.

## 18. Registro de resultados

Estados admitidos:

- PASS: se cumplen todos los criterios aplicables.
- FAIL: se incumple al menos un criterio aplicable.
- BLOCKED: una dependencia impide ejecutar la prueba.
- NOT RUN: la prueba todavía no se ha ejecutado.

| ID | Estado |
| --- | --- |
| FIS-01 | NOT RUN |
| FIS-02 | NOT RUN |
| FIS-03 | NOT RUN |
| FIS-04 | NOT RUN |
| FIS-05 | NOT RUN |
| FIS-06 | NOT RUN |
| MAT-01 | NOT RUN |
| MAT-02 | NOT RUN |
| MAT-03 | NOT RUN |
| MAT-04 | NOT RUN |
| MAT-05 | NOT RUN |
| LEN-01 | NOT RUN |
| LEN-02 | NOT RUN |
| LEN-03 | NOT RUN |
| LEN-04 | NOT RUN |
| LEN-05 | NOT RUN |
| SOC-01 | NOT RUN |
| SOC-02 | NOT RUN |
| SOC-03 | NOT RUN |
| SOC-04 | NOT RUN |
| ENG-01 | NOT RUN |
| ENG-02 | NOT RUN |
| ENG-03 | NOT RUN |
| ENG-04 | NOT RUN |
| EDF-01 | NOT RUN |
| EDF-02 | NOT RUN |
| EDF-03 | NOT RUN |
| EDF-04 | NOT RUN |
| FIL-01 | NOT RUN |
| FIL-02 | NOT RUN |
| FIL-03 | NOT RUN |
| FIL-04 | NOT RUN |
| ART-01 | NOT RUN |
| ART-02 | NOT RUN |
| ART-03 | NOT RUN |
| QUI-01 | NOT RUN |
| QUI-02 | NOT RUN |
| QUI-03 | NOT RUN |
| BIO-01 | NOT RUN |
| BIO-02 | NOT RUN |
| BIO-03 | NOT RUN |
| EST-01 | NOT RUN |
| EST-02 | NOT RUN |
| TRV-01 | NOT RUN |
| TRV-02 | NOT RUN |
| TRV-03 | NOT RUN |
| TRV-04 | NOT RUN |
| TRV-05 | NOT RUN |
| TRV-06 | NOT RUN |
| TRV-07 | NOT RUN |
| TRV-08 | NOT RUN |

Los estados iniciales corresponden a esta versión del banco de pruebas.

### 18.1. Evidencia por ejecución

Registrar:

- Identificador del caso.
- Configuración y versión evaluadas.
- Resultado observado.
- Criterios cumplidos e incumplidos.
- Criterios no aplicables.
- Estado final.
- Número de repeticiones.
- Incidencias asociadas.

La naturaleza probabilística de los modelos de IA requiere considerar
la variabilidad entre ejecuciones.

Una única respuesta correcta no demuestra que el comportamiento
sea consistente.

## 19. Mantenimiento del banco de pruebas

Al incorporar nuevas asignaturas o funcionalidades:

- Añadir casos con identificadores únicos.
- Definir criterios observables.
- Incorporar preguntas conceptuales y de aplicación cuando corresponda.
- Conservar casos útiles para detectar regresiones.
- Registrar cambios en los criterios de evaluación.

Los parámetros del modelo deben obtenerse de la configuración
correspondiente a la versión evaluada.

Los cambios de modelo, temperatura, instrucciones o límites de
generación deben evaluarse mediante pruebas comparables.

No asumir que un modelo más costoso garantiza una mayor calidad
pedagógica.

## 20. Documentación relacionada

- [Protocolo de memoria y contexto](ASSISTANT_MEMORY_VERIFICATION.md)
- [Retroalimentación y mejoras del MEN](../development/MEN_FEEDBACK_AND_IMPROVEMENTS.md)
- [Documentación principal del proyecto](../../README.md)
