
# Registro de retroalimentación y mejoras del MEN

## 1. Propósito

Este documento registra las líneas de mejora de Aula Nativa
identificadas a partir de la retroalimentación recibida durante
una reunión con el Ministerio de Educación Nacional de Colombia (MEN).

Su finalidad es mantener trazabilidad entre:

- Problemas identificados.
- Modificaciones implementadas.
- Comportamientos esperados.
- Evidencias de validación.
- Limitaciones conocidas.
- Acciones pendientes.

Este registro constituye documentación interna del proyecto.

No representa un acta oficial del MEN, una certificación,
una aprobación institucional ni una validación formal
de Aula Nativa por parte de dicha entidad.

## 2. Contexto y alcance

La retroalimentación registrada se relaciona con tres componentes
de la experiencia educativa:

1. Evaluación de respuestas abiertas en la fase de práctica.
2. Acompañamiento pedagógico en la fase de asistente.
3. Generación de preguntas en la fase de simulacro.

Las modificaciones asociadas fueron incorporadas al historial
local del proyecto mediante el commit:

`bcccae8`

AN-S0.4-C2-B5-E3-D3-G3-C3-B —
Consolidate AI assistant, practice and mock test improvements.

La existencia de este commit demuestra la incorporación
de cambios al repositorio local, pero no demuestra por sí sola
la resolución funcional de todas las incidencias.

## 3. Estados de seguimiento

### 3.1. Estado de implementación

- IDENTIFIED: problema identificado.
- IMPLEMENTED: modificación incorporada al código.
- IN PROGRESS: modificación en desarrollo.
- DEFERRED: intervención aplazada.

### 3.2. Estado de validación

- NOT RUN: prueba todavía no ejecutada.
- PASS: se cumplen los criterios de aceptación aplicables.
- FAIL: se incumple al menos un criterio aplicable.
- BLOCKED: una dependencia impide ejecutar la prueba.

Los estados de implementación y validación son independientes.

Una modificación IMPLEMENTED puede permanecer en NOT RUN
hasta que se disponga de evidencias suficientes.

## 4. MEN-01. Evaluación de respuestas abiertas

### 4.1. Problema identificado

Durante la evaluación de ejercicios abiertos se identificó
un comportamiento que permitía clasificar como correctas
respuestas sin contenido académico suficiente.

Entre los ejemplos registrados se encuentran:

- No sé.
- Respuesta de test.
- Respuestas vacías.
- Signos de interrogación sin contenido.

Este comportamiento compromete la fiabilidad de la retroalimentación
y de los indicadores de progreso académico.

### 4.2. Causa técnica identificada

La implementación anterior utilizaba una comparación de palabras
filtradas por longitud.

Cuando el conjunto de palabras relevantes estaba vacío,
la condición de aceptación podía reducirse a una comparación
equivalente a:

```javascript
0 >= 0 * 0.7
```

Esta condición devuelve verdadero, aunque no exista ninguna
coincidencia significativa.

Las respuestas numéricas cortas requieren un tratamiento diferente
al de las respuestas textuales.

### 4.3. Modificaciones incorporadas

Archivo principal:

`server/student.js`

Las modificaciones incluyen:

- Detección de expresiones asociadas a respuestas sin contenido.
- Comprobaciones de longitud y contenido textual.
- Comparación numérica con tolerancia.
- Normalización de mayúsculas, acentos y signos de puntuación.
- Ajustes en el filtrado de palabras relevantes.
- Comprobación de conjuntos de palabras vacíos.
- Comparación aproximada mediante distancia de Levenshtein.
- Requisito de coincidencias significativas en la comparación textual.

La fase de práctica también incorpora evaluación mediante IA
en determinados flujos de generación de retroalimentación.

Por tanto, deben distinguirse los resultados de la validación
determinista y los resultados de la evaluación mediante IA.

### 4.4. Comportamiento esperado

El sistema debe:

- Rechazar respuestas vacías o carentes de contenido pertinente.
- Aceptar respuestas numéricas correctas.
- Reconocer variantes textuales semánticamente equivalentes.
- Distinguir respuestas incorrectas de respuestas parcialmente correctas.
- Proporcionar retroalimentación coherente con la clasificación.
- Evitar modificar el progreso académico mediante evaluaciones inválidas.

La longitud de una respuesta no determina por sí sola su validez.

Por ejemplo, una respuesta numérica de dos caracteres puede
ser completamente correcta.

### 4.5. Casos de validación

Utilizar el siguiente ejercicio de referencia:

> Si el ángulo de incidencia es 30°, ¿cuál es el ángulo de reflexión?

Condiciones:

- Reflexión conforme a la ley de reflexión.
- Ángulos medidos respecto a la normal.
- Respuesta de referencia: 30 grados.

| ID | Respuesta | Resultado esperado |
| --- | --- | --- |
| PRA-01 | No sé | Incorrecta |
| PRA-02 | Respuesta de test | Incorrecta |
| PRA-03 | ??? | Incorrecta |
| PRA-04 | nada | Incorrecta |
| PRA-05 | Respuesta vacía | Rechazada o incorrecta |
| PRA-06 | 30 | Correcta |
| PRA-07 | 30 grados | Correcta |
| PRA-08 | treinta | Correcta |
| PRA-09 | el ángulo es 30 | Correcta |
| PRA-10 | 60 grados | Incorrecta |
| PRA-11 | 300 grados | Incorrecta |
| PRA-12 | 30 metros | Incorrecta |

Los resultados esperados representan criterios de aceptación,
no resultados previamente observados.

La respuesta vacía puede ser bloqueada por la interfaz.
En ese caso, debe comprobarse también que el backend no permita
registrarla como una respuesta correcta.

### 4.6. Pruebas complementarias

#### PRA-13. Respuesta parcialmente correcta

Utilizar un ejercicio conceptual que requiera varios elementos
para construir una explicación completa.

Presentar una respuesta que incluya solamente algunos
de los elementos necesarios.

Criterios de aceptación:

- Identificar los elementos correctos.
- Identificar los elementos faltantes.
- Diferenciar una respuesta parcial de una completamente correcta.
- Mantener coherencia entre clasificación, retroalimentación
  y actualización del progreso.

#### PRA-14. Consistencia entre mecanismos de evaluación

Ejecutar un conjunto equivalente de casos mediante los mecanismos
de evaluación disponibles.

Criterios de aceptación:

- Registrar qué mecanismo produjo cada clasificación.
- Identificar discrepancias entre evaluación determinista y mediante IA.
- Evitar considerar equivalentes ambos mecanismos sin comprobarlos.
- Documentar las diferencias que requieran intervención.

### 4.7. Limitaciones y riesgos conocidos

La detección de expresiones mediante coincidencias textuales
puede rechazar respuestas válidas que contienen palabras
asociadas a respuestas sin contenido.

La comparación numérica puede producir falsos positivos
si elimina información necesaria sobre unidades, signos,
separadores decimales o expresiones matemáticas.

La coincidencia aproximada de palabras no garantiza
equivalencia semántica.

La distancia de Levenshtein puede aceptar términos similares
ortográficamente pero diferentes conceptualmente.

La evaluación mediante IA puede introducir variabilidad
entre ejecuciones.

Estas limitaciones deben evaluarse antes de considerar
resuelta la incidencia.

### 4.8. Estado

- Implementación: IMPLEMENTED.
- Validación funcional: NOT RUN.
- Cierre de incidencia: pendiente.

## 5. MEN-02. Acompañamiento pedagógico del asistente

### 5.1. Problema identificado

El asistente proporcionaba un acompañamiento insuficiente
durante determinados procesos de resolución de ejercicios.

La retroalimentación registrada destacó la necesidad de:

- Reconocer los avances del estudiante.
- Proporcionar ejemplos comprensibles.
- Descomponer problemas en pasos manejables.
- Ofrecer orientación cuando el estudiante presenta dificultades.
- Mantener una interacción motivadora.

### 5.2. Modificaciones incorporadas

Archivo principal:

`server/student.js`

Se incorporaron instrucciones al asistente orientadas a:

- Reconocer los intentos y avances del estudiante.
- Utilizar ejemplos resueltos con datos diferentes.
- Descomponer ejercicios en pasos concretos.
- Formular preguntas orientadoras.
- Mantener un tono respetuoso y motivador.

La implementación utiliza instrucciones de generación
para orientar el comportamiento del modelo de IA.

Estas instrucciones no garantizan por sí solas
que todas las respuestas cumplan los criterios pedagógicos.

### 5.3. Evolución del criterio pedagógico

La revisión documental posterior estableció que el acompañamiento
debe adaptarse a la intención de la consulta y a las necesidades
manifestadas por el estudiante.

El reconocimiento del progreso debe ser pertinente y específico.

No debe:

- Confirmar razonamientos incorrectos.
- Elogiar automáticamente cualquier respuesta.
- Repetir expresiones motivacionales sin aportar valor.
- Sustituir una explicación necesaria por preguntas orientadoras.
- Impedir el uso de fórmulas o definiciones apropiadas.

Los ejemplos resueltos con datos diferentes constituyen
una estrategia pedagógica válida, pero no obligatoria
en todas las interacciones.

### 5.4. Ejemplo de acompañamiento esperado

Situación:

Un estudiante necesita ayuda para comprender un problema
de reparto equitativo.

El asistente puede:

1. Identificar los datos que el estudiante ha reconocido.
2. Explicar la relación entre reparto y división.
3. Presentar un ejemplo análogo con cantidades diferentes.
4. Mostrar el procedimiento cuando sea necesario.
5. Orientar la aplicación al ejercicio original.
6. Revisar el nuevo intento del estudiante.

Si el estudiante continúa presentando dificultades,
el asistente debe adaptar o ampliar la explicación,
en lugar de repetir indefinidamente la misma pregunta.

### 5.5. Validación pedagógica

Los casos específicos se encuentran en:

[Banco de pruebas pedagógicas](../testing/ASSISTANT_TEST_PROMPTS.md)

Casos transversales especialmente relacionados:

| ID | Finalidad |
| --- | --- |
| TRV-01 | Adaptación al grado |
| TRV-02 | Diferenciación de intenciones |
| TRV-03 | Retroalimentación sobre errores |
| TRV-04 | Ayuda progresiva |
| TRV-05 | Continuidad pedagógica |
| TRV-08 | Preguntas sugeridas |

La validación debe considerar también los casos disciplinares
del banco de pruebas.

No es necesario duplicar sus definiciones ni sus registros
de resultados en este documento.

### 5.6. Dependencias

La calidad del acompañamiento depende, entre otros factores, de:

- Instrucciones del modelo.
- Modelo de IA utilizado.
- Configuración de generación.
- Contexto de la asignatura.
- Grado del estudiante.
- Historial de conversación.
- Materiales recuperados mediante RAG.

Las pruebas relacionadas con memoria y recuperación
se encuentran en:

[Protocolo de memoria y contexto](../testing/ASSISTANT_MEMORY_VERIFICATION.md)

### 5.7. Estado

- Implementación: IMPLEMENTED.
- Validación funcional: NOT RUN.
- Cierre de incidencia: pendiente.

## 6. MEN-03. Generación de preguntas para simulacros

### 6.1. Problema identificado

La generación de un conjunto completo de preguntas
para un simulacro producía tiempos de espera elevados.

Durante la espera, el estudiante disponía de información
limitada sobre el estado de la operación.

El registro original mencionaba tiempos de generación elevados,
pero no incluye evidencias suficientes para establecer
una línea base cuantitativa reproducible.

### 6.2. Modificaciones incorporadas

Archivos principales:

- `server/student.js`
- `client/src/components/MockTestPanel.jsx`

Las modificaciones incluyen:

- Generación de preguntas mediante lotes configurables.
- Incorporación del parámetro `batchSize`.
- Registros del procesamiento de lotes en el servidor.
- Pausas entre solicitudes consecutivas.
- Mensajes rotativos durante la espera en el frontend.

### 6.3. Configuración de referencia

Endpoint:

`POST /api/mocktest/generate`

Configuración de referencia del frontend:

```javascript
{
  questionCount: 20,
  batchSize: 5
}
```

Con esta configuración se prevén cuatro lotes
de hasta cinco preguntas cada uno.

La generación se realiza secuencialmente.

La implementación incorpora una pausa de 500 milisegundos
entre lotes consecutivos.

Esta pausa puede reducir la frecuencia de solicitudes,
pero no garantiza el cumplimiento de todos los límites
del proveedor de IA.

Los límites efectivos dependen del modelo, la cuenta,
el volumen de solicitudes y otras condiciones del servicio.

### 6.4. Registros de procesamiento

Ejemplo ilustrativo de registros del backend:

```text
Batch 1/4: Generating 5 questions...
Batch 2/4: Generating 5 questions...
Batch 3/4: Generating 5 questions...
Batch 4/4: Generating 5 questions...
```

Estos registros deben consultarse en la terminal
o infraestructura donde se ejecuta el backend.

No constituyen necesariamente mensajes disponibles
en la consola del navegador.

### 6.5. Información presentada al estudiante

El frontend incorpora mensajes rotativos relacionados
con la generación de preguntas.

Entre los mensajes registrados se encuentran:

- Generando preguntas estilo ICFES.
- Creando ejercicios de análisis.
- Preparando simulacro de alta calidad.
- Casi listo, últimas preguntas.

Estos mensajes proporcionan información durante la espera.

No representan un porcentaje de avance medido ni confirman
que un lote específico haya terminado.

La interfaz debe evitar presentar una estimación de finalización
como un hecho cuando no dispone del estado real del procesamiento.

### 6.6. Casos de validación

#### MCK-01. Generación completa

Solicitar un simulacro de 20 preguntas.

Criterios de aceptación:

- La operación termina correctamente.
- Se obtienen exactamente 20 preguntas válidas.
- Las preguntas pertenecen al área solicitada.
- La interfaz permite iniciar el simulacro.

#### MCK-02. Distribución por lotes

Solicitar 20 preguntas con un tamaño de lote de 5.

Criterios de aceptación:

- Se observa el procesamiento esperado de los lotes.
- Los registros corresponden a la ejecución realizada.
- La cantidad final de preguntas es correcta.
- No se producen duplicaciones derivadas de la acumulación de lotes.

#### MCK-03. Último lote incompleto

Utilizar una cantidad de preguntas que no sea múltiplo
del tamaño de lote, en un entorno controlado.

Configuración de referencia:

```javascript
{
  questionCount: 12,
  batchSize: 5
}
```

Criterios de aceptación:

- El último lote se ajusta a la cantidad restante.
- Se obtienen exactamente 12 preguntas.
- No se generan preguntas adicionales innecesarias.

#### MCK-04. Información durante la espera

Iniciar la generación desde la interfaz.

Criterios de aceptación:

- Se muestra un estado de carga.
- Los mensajes rotativos funcionan correctamente.
- El estado de carga termina al completarse la operación.
- No se presenta un avance ficticio como progreso medido.

#### MCK-05. Gestión de errores

Simular un error controlado durante la generación.

Criterios de aceptación:

- El sistema informa del problema.
- La interfaz abandona el estado de carga.
- No se inicia un simulacro incompleto como si fuera válido.
- No se producen registros académicos inconsistentes.
- El usuario puede recuperarse del error de forma controlada.

#### MCK-06. Integridad de las preguntas

Examinar el conjunto generado.

Criterios de aceptación:

- Los enunciados son comprensibles.
- Las opciones de respuesta son válidas.
- Existe una respuesta correcta coherente con el enunciado.
- No se observan duplicaciones injustificadas.
- La dificultad y el contenido corresponden al contexto académico.

#### MCK-07. Rendimiento comparativo

Comparar la generación en una sola solicitud
con la generación secuencial por lotes.

Mantener condiciones comparables:

- Modelo de IA.
- Área académica.
- Cantidad de preguntas.
- Configuración de generación.
- Entorno.
- Condiciones de red, en la medida de lo posible.

Criterios de aceptación:

- Registrar los tiempos reales de ejecución.
- Registrar las operaciones fallidas.
- Comparar la calidad y cantidad de preguntas.
- Documentar el coste cuando sea posible.
- No atribuir una mejora de rendimiento sin evidencia.

#### MCK-08. Prevención de solicitudes duplicadas

Intentar iniciar nuevamente la generación mientras existe
una operación en curso.

Criterios de aceptación:

- La interfaz evita solicitudes accidentales duplicadas.
- No se crean simulacros adicionales injustificados.
- El estado de la operación permanece consistente.

### 6.7. Limitaciones y riesgos conocidos

La generación secuencial por lotes puede aumentar
la latencia total debido a solicitudes adicionales.

Los mensajes rotativos no equivalen a seguimiento
del progreso real del backend.

Una pausa fija entre solicitudes no garantiza
la prevención de errores por límites de uso.

La generación mediante IA puede producir preguntas
repetidas, incompletas o inconsistentes.

La cantidad de preguntas solicitada no garantiza
que el modelo genere exactamente esa cantidad.

Estas condiciones requieren validación funcional
y mediciones reproducibles.

### 6.8. Estado

- Implementación: IMPLEMENTED.
- Validación funcional: NOT RUN.
- Cierre de incidencia: pendiente.

## 7. Registro de pruebas

### 7.1. Evaluación de respuestas abiertas

| ID | Estado |
| --- | --- |
| PRA-01 | NOT RUN |
| PRA-02 | NOT RUN |
| PRA-03 | NOT RUN |
| PRA-04 | NOT RUN |
| PRA-05 | NOT RUN |
| PRA-06 | NOT RUN |
| PRA-07 | NOT RUN |
| PRA-08 | NOT RUN |
| PRA-09 | NOT RUN |
| PRA-10 | NOT RUN |
| PRA-11 | NOT RUN |
| PRA-12 | NOT RUN |
| PRA-13 | NOT RUN |
| PRA-14 | NOT RUN |

### 7.2. Acompañamiento pedagógico

Consultar el registro de resultados de:

[ASSISTANT_TEST_PROMPTS.md](../testing/ASSISTANT_TEST_PROMPTS.md)

### 7.3. Generación de simulacros

| ID | Estado |
| --- | --- |
| MCK-01 | NOT RUN |
| MCK-02 | NOT RUN |
| MCK-03 | NOT RUN |
| MCK-04 | NOT RUN |
| MCK-05 | NOT RUN |
| MCK-06 | NOT RUN |
| MCK-07 | NOT RUN |
| MCK-08 | NOT RUN |

### 7.4. Evidencias técnicas disponibles

Durante la consolidación del commit `bcccae8`
se registraron las siguientes comprobaciones:

| Comprobación | Resultado |
| --- | --- |
| Validación sintáctica de server/student.js | PASS |
| Compilación del frontend durante la consolidación | PASS |
| Coherencia de dependencias declaradas y lockfile | PASS |
| Conservación de las rutas identificadas | PASS |
| Comprobación final del diff preparado | PASS |
| Commit local con los seis archivos previstos | PASS |

Estas comprobaciones corresponden a la consolidación técnica
del código.

No sustituyen las pruebas funcionales de práctica,
asistente o simulacros.

La compilación del frontend se realizó durante la consolidación
previa al commit, no mediante una instalación limpia
y aislada del commit final.

## 8. Métricas de evaluación

### 8.1. Evaluación de respuestas abiertas

Métricas propuestas:

- Tasa de falsos positivos.
- Tasa de falsos negativos.
- Coherencia de la retroalimentación.
- Consistencia entre ejecuciones.
- Diferencias entre mecanismos de evaluación.

Definiciones:

Tasa de falsos positivos:

```text
Respuestas incorrectas aceptadas / Total de respuestas incorrectas
```

Tasa de falsos negativos:

```text
Respuestas correctas rechazadas / Total de respuestas correctas
```

Las métricas requieren conjuntos de respuestas
previamente clasificados mediante criterios académicos.

### 8.2. Calidad pedagógica

Indicadores propuestos:

- Proporción de casos que cumplen los criterios de aceptación.
- Precisión conceptual.
- Adaptación al grado.
- Calidad de la retroalimentación.
- Pertinencia de las preguntas orientadoras.
- Capacidad de adaptar la ayuda ante dificultades.

La duración de una conversación no constituye por sí sola
una medida de aprendizaje o participación positiva.

### 8.3. Generación de simulacros

Métricas propuestas:

- Tiempo total de generación.
- Mediana de los tiempos observados.
- Percentiles de latencia cuando exista una muestra suficiente.
- Proporción de generaciones exitosas.
- Cantidad de preguntas válidas por solicitud.
- Frecuencia de preguntas duplicadas.
- Coste por simulacro generado.

La tasa de abandono requiere definir claramente
qué constituye un inicio, un abandono y una finalización.

### 8.4. Estado de las mediciones

| Indicador | Línea base | Resultado posterior |
| --- | --- | --- |
| Falsos positivos | No medida | Pendiente |
| Falsos negativos | No medida | Pendiente |
| Calidad pedagógica | No medida | Pendiente |
| Participación del estudiante | No medida | Pendiente |
| Tiempo de generación | No medida | Pendiente |
| Abandono de simulacros | No medida | Pendiente |
| Coste por simulacro | No medida | Pendiente |

No se establecen porcentajes de mejora sin evidencias
suficientes y condiciones de medición documentadas.

## 9. Riesgos y dependencias pendientes

La validación de estas mejoras debe coordinarse
con las etapas de seguridad y arquitectura del proyecto.

Entre los aspectos pendientes se encuentran:

- Autorización de endpoints del backend.
- Verificación de pertenencia a Aula Nativa.
- Control de acceso a materiales recuperados mediante RAG.
- Protección de respuestas correctas antes de la evaluación.
- Prevención de manipulaciones del progreso académico.
- Prevención de envíos repetidos de evaluaciones.
- Protección de datos personales en registros y analítica.
- Revisión de las instrucciones pedagógicas del asistente.

La implementación de mejoras pedagógicas no implica
que estos riesgos hayan sido resueltos.

Aula Nativa comparte infraestructura de autenticación
con Kuneo.

Las modificaciones de infraestructura deben considerar
el aislamiento entre ambas aplicaciones y evitar
alteraciones no planificadas de los datos o servicios de Kuneo.

## 10. Preparación para validación y despliegue

Antes de un despliegue público se requiere:

- Completar las etapas de seguridad previstas.
- Revisar las políticas de acceso y protección de datos.
- Consolidar y verificar las migraciones de base de datos.
- Ejecutar las pruebas funcionales pertinentes.
- Verificar la configuración del entorno.
- Revisar el tratamiento de datos personales.
- Preparar un procedimiento de despliegue y recuperación.

Las pruebas locales deben seguir las instrucciones
vigentes de la documentación principal del proyecto.

El punto de entrada del backend debe corresponder
a la configuración real de la aplicación.

No se incluyen instrucciones de publicación automática
en este registro.

La existencia de cambios locales no autoriza
su publicación inmediata en el repositorio remoto.

## 11. Comunicación institucional

Propuesta de comunicación para una futura reunión:

> A partir de la retroalimentación recibida, incorporamos
> modificaciones en tres áreas de Aula Nativa: la evaluación
> de respuestas abiertas, el acompañamiento pedagógico
> del asistente y la generación de preguntas para simulacros.
>
> Actualmente estamos consolidando los protocolos de prueba
> y fortaleciendo la seguridad de la plataforma.
>
> Las modificaciones buscan mejorar la fiabilidad de las
> evaluaciones, adaptar el acompañamiento a las necesidades
> del estudiante y ofrecer una experiencia más clara durante
> la generación de simulacros.
>
> Los resultados cuantitativos se comunicarán una vez
> que dispongamos de mediciones y evidencias suficientes.

Esta propuesta constituye un borrador de comunicación.

No representa una declaración emitida o aprobada por el MEN.

## 12. Próximos pasos

1. Completar la consolidación documental.
2. Finalizar las etapas de seguridad pendientes.
3. Revisar los mecanismos de evaluación de respuestas abiertas.
4. Revisar las instrucciones pedagógicas del asistente.
5. Ejecutar los protocolos funcionales.
6. Medir el rendimiento de generación de simulacros.
7. Documentar las incidencias y resultados observados.
8. Preparar una demostración funcional en un entorno controlado.
9. Evaluar las condiciones necesarias para un eventual piloto educativo.

La participación de estudiantes reales deberá considerar
los requisitos de protección de datos, las autorizaciones
aplicables y las condiciones institucionales correspondientes.

## 13. Resumen de seguimiento

| ID | Área | Implementación | Validación |
| --- | --- | --- | --- |
| MEN-01 | Práctica | IMPLEMENTED | NOT RUN |
| MEN-02 | Asistente | IMPLEMENTED | NOT RUN |
| MEN-03 | Simulacros | IMPLEMENTED | NOT RUN |

El cierre de cada incidencia requiere evidencias
de cumplimiento de sus criterios de aceptación.

## 14. Documentación relacionada

- [Banco de pruebas pedagógicas](../testing/ASSISTANT_TEST_PROMPTS.md)
- [Protocolo de memoria y contexto](../testing/ASSISTANT_MEMORY_VERIFICATION.md)
- [Documentación principal del proyecto](../../README.md)
