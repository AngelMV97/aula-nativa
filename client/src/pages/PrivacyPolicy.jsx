// client/src/pages/PrivacyPolicy.jsx
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useIsMobile } from '../hooks/useMediaQuery';

export default function PrivacyPolicy() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const sections = [
    {
      title: "1. Información general y alcance",
      content: `Aula Nativa es una plataforma educativa que busca apoyar el aprendizaje mediante herramientas digitales, inteligencia artificial, actividades de práctica y simulacros académicos.

Esta Política de Tratamiento de Datos Personales describe las finalidades, condiciones y procedimientos relacionados con el tratamiento de información personal en Aula Nativa.

Su ámbito de aplicación comprende a estudiantes, docentes, representantes legales y demás personas cuyos datos sean tratados en relación con esta plataforma.

La política se enmarca en la Constitución Política de Colombia, la Ley 1581 de 2012, el Decreto 1074 de 2015, la Ley 1098 de 2006 y las demás disposiciones aplicables.

**Versión:** 0.2.0-draft
**Estado:** Borrador de prepublicación.
**Fecha de revisión:** 28 de noviembre de 2026.

Esta versión se encuentra en revisión jurídica y técnica. Su publicación definitiva y entrada en vigencia están condicionadas a la implementación y validación de los procedimientos y medidas de protección correspondientes.`
    },
    {
      title: "2. Responsable del tratamiento",
      content: `El responsable del tratamiento es la persona que determina las finalidades y condiciones bajo las cuales se tratan los datos personales.

**Identificación del responsable:**
Luis Ángel Motta Valero, persona natural, bajo la marca Aula Nativa.

**Domicilio:** Florencia, Caquetá, Colombia.
**Dirección de contacto:** [DIRECCION_DE_CONTACTO]
**Teléfono:** [TELEFONO_DE_CONTACTO]
**Correo electrónico:** institucional@aulanativa.com

La atención de consultas, reclamos y solicitudes relacionadas con datos personales estará a cargo del responsable del tratamiento.

La identificación definitiva del responsable deberá confirmarse antes de la entrada en vigencia de esta política.`
    },
    {
      title: "3. Datos personales tratados",
      content: `Dependiendo del tipo de usuario, las funcionalidades utilizadas y las autorizaciones aplicables, Aula Nativa puede tratar las siguientes categorías de información:

**Datos de identificación y contacto:**
• Nombre.
• Correo electrónico.
• Identificadores de usuario y cuenta.

**Datos de autenticación y acceso:**
• Información necesaria para la creación y autenticación de cuentas.
• Identificadores de sesión.
• Información de pertenencia a la plataforma y rol de usuario.

Las credenciales de autenticación son gestionadas mediante el servicio de autenticación utilizado por la plataforma.

**Datos académicos:**
• Grado y curso, cuando corresponda.
• Código de estudiante, cuando sea aplicable.
• Ejercicios, respuestas y retroalimentación.
• Resultados de prácticas y simulacros.
• Calificaciones y registros de progreso académico.

**Datos relacionados con el asistente educativo:**
• Preguntas y mensajes enviados.
• Respuestas generadas mediante inteligencia artificial.
• Historial de conversaciones.
• Contexto académico asociado a las consultas.

**Materiales educativos:**
• Archivos y documentos proporcionados por usuarios autorizados.
• Contenido textual extraído de los documentos.
• Metadatos, fragmentos y representaciones vectoriales utilizados para recuperar información.

**Datos de actividad y funcionamiento:**
• Eventos de interacción con la plataforma.
• Fechas y tiempos asociados al uso de funcionalidades.
• Información técnica necesaria para el funcionamiento, diagnóstico y seguridad del servicio.

**Datos de atención y autorizaciones:**
• Comunicaciones relacionadas con solicitudes de soporte.
• Información necesaria para atender consultas y reclamos.
• Datos y evidencias de autorización, cuando corresponda y se encuentren habilitados los procedimientos respectivos.

No todas las categorías de información son necesarias para todos los usuarios.

Aula Nativa no solicita de manera ordinaria datos sensibles como información biométrica, creencias religiosas, orientación política o información clínica.

Los usuarios deben evitar introducir datos sensibles o información personal innecesaria en conversaciones, archivos y materiales educativos.`
    },
    {
      title: "4. Finalidades del tratamiento",
      content: `Los datos personales se tratarán para finalidades determinadas, relacionadas con el funcionamiento de Aula Nativa y debidamente informadas al titular.

**Gestión de cuentas y acceso:**
• Crear y administrar cuentas.
• Autenticar usuarios.
• Gestionar la pertenencia a Aula Nativa.
• Aplicar los permisos correspondientes al rol y contexto de acceso.

**Prestación de servicios educativos:**
• Proporcionar asistencia pedagógica mediante inteligencia artificial.
• Adaptar explicaciones y actividades al contexto académico.
• Generar ejercicios de práctica y simulacros.
• Conservar el historial necesario para la continuidad del aprendizaje.

**Gestión de materiales educativos:**
• Almacenar y procesar materiales proporcionados por usuarios autorizados.
• Recuperar información pertinente para las consultas educativas.
• Facilitar el acceso a contenidos dentro de los ámbitos autorizados.

**Seguimiento académico:**
• Registrar respuestas, resultados y progreso.
• Facilitar la consulta de información académica.
• Apoyar el seguimiento por parte de docentes autorizados, cuando corresponda.

**Funcionamiento y mejora del servicio:**
• Identificar errores técnicos.
• Evaluar el funcionamiento de las funcionalidades.
• Analizar patrones de uso.
• Mejorar la experiencia educativa y la seguridad de la plataforma.

Los registros de actividad pueden estar asociados a identificadores de usuario. No se consideran automáticamente anónimos.

**Comunicación y atención:**
• Responder solicitudes de soporte.
• Gestionar consultas y reclamos.
• Comunicar información necesaria sobre el servicio.

**Cumplimiento de obligaciones:**
• Atender requerimientos legales.
• Gestionar autorizaciones y solicitudes relacionadas con datos personales.
• Prevenir usos indebidos y gestionar incidentes de seguridad.

Aula Nativa no tiene como finalidad vender datos personales ni utilizarlos para publicidad comportamental.

Cualquier nueva finalidad deberá evaluarse e informarse al titular y requerirá una nueva autorización cuando resulte legalmente necesario.`
    },
    {
      title: "5. Inteligencia artificial y materiales educativos",
      content: `Aula Nativa utiliza servicios de inteligencia artificial para generar explicaciones, actividades, retroalimentación y otros contenidos educativos.

Para realizar estas operaciones pueden procesarse preguntas, mensajes anteriores, información del contexto académico y fragmentos de materiales educativos.

**Procesamiento mediante inteligencia artificial:**

La información necesaria para generar respuestas puede enviarse a proveedores externos de inteligencia artificial, como OpenAI.

Aunque no sea necesario incluir directamente el nombre o correo electrónico del usuario en una consulta, el contenido de los mensajes o documentos puede contener información personal.

Por esta razón, la ausencia de identificadores explícitos no garantiza que la información procesada sea anónima.

**Recuperación aumentada por generación (RAG):**

Los materiales educativos pueden procesarse para extraer texto, dividirlo en fragmentos y generar representaciones vectoriales denominadas embeddings.

Estas representaciones permiten recuperar información relacionada con las consultas del asistente.

Los fragmentos y embeddings derivados de materiales que contienen datos personales deben recibir medidas de protección acordes con la naturaleza de la información.

El acceso a materiales debe limitarse a los ámbitos autorizados. La relevancia académica o semántica de un documento no constituye por sí sola autorización para consultarlo.

**Limitaciones de las respuestas generadas:**

Las respuestas producidas mediante inteligencia artificial pueden contener errores, imprecisiones o información incompleta.

Los resultados del asistente y las evaluaciones automatizadas constituyen herramientas de apoyo educativo y no sustituyen necesariamente el criterio profesional del docente.

Los usuarios pueden comunicar errores y solicitar la revisión de información personal o académica que consideren incorrecta.

**Uso responsable:**

No deben introducirse contraseñas, documentos de identidad, información médica, datos de terceros ni otros datos personales innecesarios en las consultas al asistente.`
    },
    {
      title: "6. Proveedores y tratamiento internacional",
      content: `Para prestar sus servicios, Aula Nativa utiliza infraestructura y servicios tecnológicos externos.

**Supabase:**
Proporciona servicios de autenticación, base de datos y almacenamiento de archivos.

**OpenAI:**
Proporciona servicios de inteligencia artificial utilizados para la generación de contenido y el procesamiento de información mediante embeddings.

**Servicios de comunicación:**
Pueden utilizarse proveedores de correo electrónico para gestionar comunicaciones institucionales, solicitudes de soporte y atención de derechos.

**Infraestructura tecnológica:**
La prestación del servicio puede requerir proveedores de alojamiento, procesamiento, conectividad y otros servicios técnicos.

Dependiendo de la infraestructura y las condiciones de los proveedores, la información puede almacenarse o procesarse fuera de Colombia.

El tratamiento internacional de datos deberá ajustarse a las disposiciones aplicables sobre transmisión y transferencia de datos personales.

La clasificación jurídica de cada proveedor dependerá de las funciones que desempeñe y de las condiciones contractuales correspondientes.

Antes de la entrada en vigencia de esta política deberán verificarse las condiciones de tratamiento, las ubicaciones de procesamiento, los periodos de conservación y las garantías aplicables a los proveedores utilizados.

No se presume que todos los proveedores procesen exclusivamente información anónima ni que sus periodos de conservación sean idénticos.`
    },
    {
      title: "7. Protección de niños, niñas y adolescentes",
      content: `Aula Nativa está orientada al ámbito educativo y puede ser utilizada por estudiantes menores de edad.

El tratamiento de sus datos personales está sujeto a condiciones especiales de protección, conforme a la legislación colombiana.

Dicho tratamiento deberá respetar el interés superior de los niños, niñas y adolescentes, sus derechos fundamentales y su derecho a ser escuchados de acuerdo con su madurez y capacidad de comprensión.

**Autorización del representante legal:**

Cuando el usuario sea menor de edad, deberá obtenerse la autorización de su representante legal conforme a los requisitos aplicables.

El menor deberá recibir información comprensible sobre el tratamiento de sus datos y tener la oportunidad de expresar su opinión.

La simple declaración del menor de contar con autorización no sustituye la autorización que deba otorgar su representante legal.

**Minimización de información:**

La recopilación de datos de menores deberá limitarse a la información necesaria para las finalidades educativas y operativas autorizadas.

El suministro de datos sensibles no será una condición ordinaria de acceso al servicio.

**Ejercicio de derechos:**

Los representantes legales podrán presentar solicitudes relacionadas con los datos personales de los menores a quienes representan, previa verificación de su identidad y legitimación.

Antes de habilitar el uso público de la plataforma por menores de edad deberán estar establecidos y validados los procedimientos de información, autorización, conservación de evidencias y atención de solicitudes correspondientes.`
    },
    {
      title: "8. Acceso y comunicación de información",
      content: `La información personal deberá tratarse dentro de los ámbitos de acceso correspondientes a cada usuario y finalidad.

Podrá comunicarse información personal en las siguientes circunstancias, cuando exista una autorización o fundamento jurídico aplicable:

**Docentes e instituciones educativas:**

Cuando exista una relación educativa autorizada, podrán acceder a la información académica necesaria para desempeñar sus funciones.

La condición de docente no constituye por sí sola autorización para acceder a la información de todos los estudiantes.

**Representantes legales:**

Podrán acceder a la información correspondiente a los menores a quienes representan, conforme a sus derechos y previa verificación de su legitimación.

**Proveedores tecnológicos:**

Podrán tratar la información necesaria para prestar los servicios contratados, conforme a las condiciones y obligaciones aplicables.

**Autoridades competentes:**

Podrá suministrarse información cuando exista un requerimiento legal válido o una obligación de hacerlo.

**Otros destinatarios:**

Cualquier comunicación adicional deberá contar con una finalidad legítima y una autorización o fundamento jurídico aplicable.

La información académica, las conversaciones y los materiales privados no deberán ponerse a disposición de usuarios no autorizados.

Los controles técnicos de acceso y aislamiento de información deberán completarse y validarse antes del lanzamiento público.`
    },
    {
      title: "9. Seguridad de la información",
      content: `Aula Nativa utiliza mecanismos de autenticación, gestión de cuentas y control de acceso como parte de su arquitectura tecnológica.

La protección de los datos personales requiere medidas técnicas, humanas y administrativas apropiadas para los riesgos del tratamiento.

Entre las medidas que deben mantenerse y validarse se encuentran:

• Gestión segura de credenciales.
• Protección de las comunicaciones.
• Restricción de accesos a datos personales.
• Separación de permisos entre usuarios y aplicaciones.
• Protección de archivos y materiales educativos.
• Gestión de incidentes de seguridad.
• Conservación y recuperación segura de información.
• Revisión periódica de los controles implementados.

La existencia de mecanismos de autenticación no garantiza por sí sola que todos los accesos a la información estén correctamente autorizados.

Las medidas de seguridad deberán verificarse antes del lanzamiento público y mantenerse durante la operación del servicio.

Ningún sistema informático puede garantizar la ausencia absoluta de riesgos.

Los usuarios deben proteger sus credenciales, evitar compartir contraseñas e informar sobre accesos o actividades sospechosas mediante los canales de contacto establecidos.`
    },
    {
      title: "10. Relación con Kuneo",
      content: `Kuneo es una aplicación educativa relacionada con la marca Aula Nativa.

Aula Nativa y Kuneo utilizan una infraestructura de autenticación compartida, lo que permite que una misma identidad de usuario pueda utilizarse para acceder a ambas aplicaciones.

Sin embargo, cada aplicación dispone de funcionalidades, finalidades de tratamiento y registros propios.

**Identidad compartida:**

La existencia de una identidad de autenticación no implica automáticamente la pertenencia a ambas aplicaciones.

El acceso a Aula Nativa requiere la incorporación correspondiente y el cumplimiento de sus condiciones de acceso.

**Separación de información:**

Los datos académicos, conversaciones, materiales, preferencias y registros de progreso deberán tratarse dentro de los ámbitos autorizados de cada aplicación.

La utilización de infraestructura compartida no constituye por sí sola autorización para intercambiar datos personales entre las aplicaciones.

Cualquier futura integración que implique nuevas finalidades de tratamiento deberá evaluarse e informarse al titular y requerirá autorización adicional cuando corresponda.

**Políticas independientes:**

Esta política se aplica a Aula Nativa.

El tratamiento de datos personales relacionado específicamente con Kuneo se regirá por su propia política.

**Eliminación de información:**

La retirada de la pertenencia a Aula Nativa y la supresión de sus datos son operaciones diferentes de la eliminación de la identidad de autenticación compartida.

La eliminación de dicha identidad puede afectar el acceso a ambas aplicaciones.

Las solicitudes deberán evaluarse considerando su alcance, los datos involucrados y las consecuencias para el usuario.`
    },
    {
      title: "11. Conservación y supresión de datos",
      content: `Los datos personales deberán conservarse durante el tiempo razonable y necesario para cumplir las finalidades informadas y las obligaciones legales o contractuales aplicables.

Los criterios de conservación dependerán de la naturaleza de los datos, la finalidad del tratamiento y la relación existente con el usuario.

**Cuentas y membresías:**

La información podrá conservarse mientras exista una relación activa con la plataforma o una necesidad de conservación debidamente justificada.

**Conversaciones y registros académicos:**

Su conservación deberá responder a las finalidades educativas, las autorizaciones aplicables y las obligaciones que correspondan.

**Materiales educativos:**

La gestión de su ciclo de vida deberá considerar los archivos originales, fragmentos, embeddings y referencias asociadas.

**Registros técnicos y autorizaciones:**

Se conservarán conforme a las necesidades de seguridad, atención de solicitudes y acreditación del tratamiento.

**Supresión:**

El titular podrá solicitar la supresión de sus datos personales en los términos establecidos por la legislación aplicable.

La supresión podrá estar limitada por obligaciones legales o contractuales que requieran conservar determinada información.

Las solicitudes relacionadas con Aula Nativa deberán distinguirse de las solicitudes de eliminación de la identidad compartida con Kuneo.

Antes de la entrada en vigencia de esta política deberán establecerse los periodos de conservación aplicables, el calendario de eliminación y los procedimientos correspondientes a cada categoría de datos.

No se considerará anónima una información únicamente por haber eliminado su nombre o correo electrónico.`
    },
    {
      title: "12. Derechos de los titulares",
      content: `De conformidad con la Ley 1581 de 2012, los titulares de datos personales tienen derecho a:

• Conocer, actualizar y rectificar sus datos personales.
• Solicitar prueba de la autorización otorgada para el tratamiento, salvo las excepciones legales.
• Ser informados, previa solicitud, sobre el uso dado a sus datos personales.
• Presentar quejas ante la Superintendencia de Industria y Comercio por infracciones al régimen de protección de datos personales.
• Revocar la autorización y solicitar la supresión de sus datos en los casos previstos por la legislación aplicable.
• Acceder gratuitamente a sus datos personales objeto de tratamiento, conforme a las condiciones legales.

El ejercicio de estos derechos podrá realizarse directamente por el titular o por quien se encuentre legalmente legitimado para representarlo.

Cuando se trate de menores de edad, deberán respetarse sus derechos y las facultades de sus representantes legales.

La atención de estas solicitudes estará a cargo del responsable del tratamiento.

**Canal de atención:** institucional@aulanativa.com`
    },
    {
      title: "13. Consultas y reclamos",
      content: `Los titulares y las personas legalmente legitimadas podrán presentar solicitudes relacionadas con datos personales mediante el correo institucional@aulanativa.com.

Para facilitar la atención, la solicitud deberá incluir, según corresponda:

• Identificación del solicitante.
• Información que permita identificar la cuenta o los datos involucrados.
• Descripción de la consulta, reclamo o derecho que desea ejercer.
• Medio de contacto para recibir la respuesta.
• Información necesaria para acreditar la representación legal, cuando corresponda.

La verificación de identidad deberá ser proporcional a la naturaleza de la solicitud y al riesgo de divulgar información a personas no autorizadas.

No deberán enviarse contraseñas ni códigos de autenticación.

**Consultas:**

De conformidad con el artículo 14 de la Ley 1581 de 2012, las consultas deberán atenderse en un plazo máximo de diez (10) días hábiles contados desde su recepción.

Cuando no sea posible responder dentro de dicho plazo, se informarán los motivos de la demora y la fecha prevista de respuesta, que no podrá superar cinco (5) días hábiles adicionales.

**Reclamos:**

De conformidad con el artículo 15 de la Ley 1581 de 2012, los reclamos deberán atenderse en un plazo máximo de quince (15) días hábiles contados desde el día siguiente a su recepción.

Cuando no sea posible responder dentro de dicho plazo, se informarán los motivos de la demora y la fecha prevista de respuesta, que no podrá superar ocho (8) días hábiles adicionales.

Si el reclamo está incompleto, se solicitará su subsanación dentro de los cinco (5) días siguientes a su recepción.

Transcurridos dos meses desde el requerimiento sin que el solicitante presente la información requerida, se entenderá que ha desistido del reclamo.

Cuando quien reciba el reclamo no sea competente para resolverlo, deberá trasladarlo a quien corresponda dentro de un plazo máximo de dos (2) días hábiles e informar al interesado.

Una vez recibido el reclamo completo, deberá incorporarse en la base de datos una indicación de reclamo en trámite y su motivo, dentro del plazo legal correspondiente.

**Autoridad de control:**

Superintendencia de Industria y Comercio (SIC).
Sitio web: https://www.sic.gov.co

El titular o quien esté legitimado podrá presentar una queja ante la SIC una vez agotado el trámite de consulta o reclamo ante el responsable o encargado, conforme al artículo 16 de la Ley 1581 de 2012.`
    },
    {
      title: "14. Almacenamiento local y tecnologías similares",
      content: `Aula Nativa utiliza mecanismos tecnológicos necesarios para el funcionamiento de la aplicación.

Estos mecanismos pueden incluir almacenamiento local del navegador, gestión de sesiones y otras tecnologías relacionadas con la autenticación y la experiencia de usuario.

Sus finalidades pueden comprender:

• Mantener la sesión de autenticación.
• Conservar preferencias de funcionamiento.
• Facilitar la navegación.
• Registrar eventos técnicos y de actividad.
• Identificar problemas de funcionamiento.

Los eventos de actividad pueden estar vinculados a identificadores de usuario y, por tanto, constituir datos personales.

La eliminación o restricción del almacenamiento del navegador puede afectar determinadas funcionalidades, incluida la persistencia de la sesión.

Antes del lanzamiento público deberá verificarse el inventario de tecnologías utilizadas y actualizarse la información correspondiente.

La publicidad comportamental no forma parte de las finalidades definidas en esta política.`
    },
    {
      title: "15. Vigencia y modificaciones",
      content: `Esta versión constituye un borrador de la Política de Tratamiento de Datos Personales de Aula Nativa.

**Versión:** 0.2.0-draft.
**Fecha de revisión:** 28 de noviembre de 2026.
**Entrada en vigencia:** Pendiente de aprobación y publicación definitiva.

Las bases de datos deberán mantenerse durante el periodo necesario para las finalidades autorizadas y las obligaciones aplicables, conforme al calendario de conservación que se establezca.

La política podrá actualizarse como consecuencia de:

• Cambios normativos.
• Incorporación o modificación de funcionalidades.
• Cambios en los proveedores tecnológicos.
• Modificaciones de las finalidades del tratamiento.
• Cambios en la identificación del responsable.
• Mejoras en las medidas de protección de datos.

Los cambios sustanciales deberán comunicarse a los titulares antes de su implementación, conforme a los requisitos aplicables.

Cuando se modifiquen las finalidades del tratamiento, deberá obtenerse una nueva autorización cuando corresponda.

La versión definitiva deberá estar disponible para consulta y contar con una fecha de entrada en vigencia claramente identificada.

La consulta de esta política no constituye por sí sola una autorización para el tratamiento de datos personales.`
    }
  ];

  const parseMarkdown = (text) => {
    // Split text by ** markers
    const parts = text.split('**');
    
    return parts.map((part, index) => {
      // Odd indices are the text between ** markers (should be bold)
      if (index % 2 === 1) {
        return <strong key={index}>{part}</strong>;
      }
      // Even indices are regular text
      return part;
    });
  };

  return (
    <>
      {/* <Navbar /> */}
      <div style={{
        minHeight: 'calc(100vh - 60px)',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: isMobile ? '1.5rem 1rem' : '3rem 2rem',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Decorative Background Elements */}
        <div style={{
          position: 'absolute',
          top: '-100px',
          right: '-100px',
          width: '300px',
          height: '300px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.08)',
          pointerEvents: 'none'
        }} />
        <div style={{
          position: 'absolute',
          bottom: '-150px',
          left: '-150px',
          width: '400px',
          height: '400px',
          borderRadius: '50%',
          background: 'rgba(255,255,255,0.05)',
          pointerEvents: 'none'
        }} />

        {/* Content Container */}
        <div style={{
          maxWidth: '900px',
          margin: '0 auto',
          position: 'relative',
          zIndex: 1
        }}>
          {/* Header */}
          <div style={{
            textAlign: 'center',
            marginBottom: isMobile ? '2rem' : '3rem',
            animation: 'fadeIn 0.6s ease-out'
          }}>
            <div style={{
              display: 'inline-block',
              padding: '0',
              // background: 'rgba(255,255,255,0.15)',
              // borderRadius: '50px',
              backdropFilter: 'blur(10px)',
              // marginBottom: '1.5rem'
            }}>
              <img 
                src="/image/logos/MainLogo.png" 
                alt="Aula Nativa" 
                style={{
                  width: isMobile ? '150px' : '170px',
                  height: 'auto',
                  display: 'block'}}
                onError={(e) => e.target.style.display = 'none'}
              />
            </div>
            <h1 style={{
              fontSize: isMobile ? '28px' : '42px',
              color: 'white',
              marginBottom: '1rem',
              fontWeight: '700',
              textShadow: '0 2px 10px rgba(0,0,0,0.2)'
            }}>
              Política de Tratamiento de Datos Personales
            </h1>
            <p style={{
              fontSize: isMobile ? '16px' : '18px',
              color: 'rgba(255,255,255,0.95)',
              fontWeight: '500',
              maxWidth: '600px',
              margin: '0 auto'
            }}>
              Conoce cómo Aula Nativa trata tus datos personales, las finalidades del tratamiento y los derechos que puedes ejercer.
            </p>
          </div>

          {/* Policy Content */}
          <div style={{
            background: 'white',
            borderRadius: '20px',
            padding: isMobile ? '1.5rem' : '2.5rem',
            boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
            marginBottom: '2rem'
          }}>
            {sections.map((section, index) => (
              <div
                key={index}
                style={{
                  marginBottom: index === sections.length - 1 ? '0' : (isMobile ? '2rem' : '2.5rem'),
                  paddingBottom: index === sections.length - 1 ? '0' : (isMobile ? '2rem' : '2.5rem'),
                  borderBottom: index === sections.length - 1 ? 'none' : '2px solid #f0f0f0'
                }}
              >
                <h2 style={{
                  fontSize: isMobile ? '18px' : '22px',
                  color: '#667eea',
                  marginBottom: '1rem',
                  fontWeight: '700'
                }}>
                  {section.title}
                </h2>
                <div style={{
                  fontSize: isMobile ? '14px' : '15px',
                  color: '#4a5568',
                  lineHeight: '1.8',
                  whiteSpace: 'pre-line'
                }}>
                  {parseMarkdown(section.content)}
                </div>
              </div>
            ))}

            {/* Authorization Notice */}
            <div style={{
              marginTop: isMobile ? '2rem' : '2.5rem',
              padding: isMobile ? '1.25rem' : '1.5rem',
              background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
              borderRadius: '12px',
              border: '2px solid #93c5fd'
            }}>
              <div style={{
                display: 'flex',
                gap: '1rem',
                alignItems: 'flex-start'
              }}>
                <div
                  aria-hidden="true"
                  style={{
                    fontSize: '24px',
                    fontWeight: '700',
                    color: '#1d4ed8',
                    flexShrink: 0
                  }}
                >
                  ⓘ
                </div>
                <div>
                  <strong style={{
                    color: '#1e40af',
                    fontSize: isMobile ? '15px' : '16px',
                    display: 'block',
                    marginBottom: '0.5rem'
                  }}>
                    Información y autorización del tratamiento
                  </strong>
                  <p style={{
                    fontSize: isMobile ? '13px' : '14px',
                    color: '#1e3a8a',
                    margin: 0,
                    lineHeight: '1.6'
                  }}>
                    La consulta de esta política no sustituye la autorización
                    para el tratamiento de datos personales cuando esta sea
                    requerida. En el caso de menores de edad, deberá obtenerse
                    la autorización de su representante legal conforme a las
                    disposiciones aplicables. Esta versión de la política
                    permanece en revisión y no habilita por sí sola el
                    tratamiento de datos personales de nuevos usuarios.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Back Button */}
          <div style={{ textAlign: 'center' }}>
            <button
              onClick={() => navigate("/")}
              style={{
                padding: isMobile ? '12px 28px' : '14px 32px',
                background: 'white',
                color: '#667eea',
                border: 'none',
                borderRadius: '12px',
                fontSize: isMobile ? '15px' : '16px',
                fontWeight: '600',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                transition: 'all 0.3s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 6px 20px rgba(0,0,0,0.3)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = '0 4px 15px rgba(0,0,0,0.2)';
              }}
            >
              <span>←</span>
              <span>Volver</span>
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}