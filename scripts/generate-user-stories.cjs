const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const userStories = [
  {
    id: 'PST-001',
    modulo: 'Arquitectura & Persistencia',
    titulo: 'Arquitectura Portable USB Zero-AppData y Persistencia JSON',
    historiaUsuario: 'Como usuario de ProcesStudio, quiero que la aplicación funcione en modo portable desde cualquier pendrive o carpeta sin requerir instalación ni escribir en %APPDATA% ni en el Registro de Windows, para poder transportar y ejecutar mis proyectos de procesos en cualquier equipo corporativo de forma segura y autónoma.',
    criteriosAceptacion: '1. Los datos de sesión y caché de Electron se redirigen a MiAppProcesos_USB/data/.\n2. Todos los proyectos se guardan y leen como archivos .json en MiAppProcesos_USB/Proyectos/.\n3. Los nombres de archivo se sanitizan automáticamente en formato AAAA-MM-DD_proc-<titulo>-v<version>.json.\n4. No se deja ningún residuo en el registro de Windows ni en carpetas del usuario del sistema.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-002',
    modulo: 'Dashboard & Gestión',
    titulo: 'Panel Dashboard de Gestión de Proyectos y Carga Dinámica',
    historiaUsuario: 'Como analista de procesos, quiero un panel principal que liste todos los proyectos disponibles en la unidad USB con sus métricas clave (Lead Time, riesgos, checkpoints y fecha), para poder abrir, duplicar, crear o eliminar proyectos de forma intuitiva.',
    criteriosAceptacion: '1. Vista en cuadrícula responsiva con tarjetas de proyecto.\n2. Cálculo en tiempo real de Lead Time total (horas y días hábiles), cantidad de riesgos operativos y checkpoints QC.\n3. Botón para crear nuevo proyecto con modal guiado (título, responsable, unidad operativa).\n4. Acciones directas de duplicar, descargar JSON y eliminar proyecto.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-003',
    modulo: 'Lienzo BPMN 2.0',
    titulo: 'Pizarra de Modelado BPMN 2.0 y Tarjetas de Actividad Inteligentes',
    historiaUsuario: 'Como modelador de procesos, quiero un lienzo infinito interactivo con soporte de estándares BPMN 2.0 e ISO 19510 (eventos, tareas de usuario, servicios TI, tareas manuales y compuertas), para diagramar flujos de trabajo operativos con rigor normativo.',
    criteriosAceptacion: '1. Paleta lateral con arrastrar y soltar (Drag & Drop) de nodos BPMN al lienzo.\n2. Tarjetas con tipografía moderna, insignias de ID estándar (INI, TSK, GTW, QC), rol y sistema TI.\n3. Conexiones interactivas (Sequence Flow) con puntos de anclaje (handles) magnéticos.\n4. Panel lateral de propiedades para editar metadatos, SLAs, marco legal, entradas y salidas.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-004',
    modulo: 'Lienzo BPMN 2.0',
    titulo: 'Carriles Funcionales (Swimlanes) con Redimensionamiento y Colores',
    historiaUsuario: 'Como diseñador organizacional, quiero definir carriles funcionales (swimlanes) como tarjetas nativas que delimiten responsabilidades por área o rol, para estructurar visualmente qué departamento ejecuta cada fase del proceso.',
    criteriosAceptacion: '1. Carriles creados como nodos nativos en capa de fondo (Z-Index negativo).\n2. Botones integrados para mover carriles arriba/abajo trasladando automáticamente las tarjetas contenidas.\n3. Redimensionamiento horizontal y vertical intuitivo.\n4. Paleta de colores temáticos personalizables por carril.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-005',
    modulo: 'Lienzo BPMN 2.0',
    titulo: 'Motor de Atracción Magnética y Guías Inteligentes de Alineación',
    historiaUsuario: 'Como usuario que busca diagramas prolijos, quiero que el lienzo cuente con atracción magnética y guías visuales en tiempo real durante el arrastre, para alinear y apilar tarjetas y carriles con precisión geométrica sin esfuerzo manual.',
    criteriosAceptacion: '1. Guías visuales inteligentes (líneas de alineación vertical y horizontal) que aparecen dinámicamente al coincidir bordes o centros.\n2. Snapping magnético real que ajusta las coordenadas (X, Y) al aproximarse a una distancia umbral (16px).\n3. Acoplamiento magnético carril con carril con contacto exacto de 0px de separación.\n4. Botón de 1-clic para auto-alinear y organizar todos los carriles verticalmente.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-006',
    modulo: 'Subprocesos & Jerarquías',
    titulo: 'Compresión y Descompresión Jerárquica de Subprocesos',
    historiaUsuario: 'Como arquitecto de procesos complejos, quiero seleccionar un conjunto de actividades y comprimirlas en un Subproceso Procedimental (y descomprimirlas cuando lo requiera), para abstraer la complejidad y mantener diagramas limpios y modulares.',
    criteriosAceptacion: '1. Validación topológica estricta que exige un único punto de entrada y salida para permitir la compresión.\n2. Empaquetado de nodos y aristas internas dentro de la estructura de datos del subproceso.\n3. Modal de doble clic para visualizar y editar el contenido interno del subproceso.\n4. Acción de descompresión (Unpack) que restaura los nodos originales en el lienzo principal.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-007',
    modulo: 'Edición & Productividad',
    titulo: 'Copiar, Pegar y Duplicación Rápida con Portapapeles Inteligente',
    historiaUsuario: 'Como usuario frecuente, quiero copiar y pegar selecciones múltiples de tarjetas y conexiones mediante atajos de teclado (Ctrl+C / Ctrl+V), para acelerar la construcción de patrones de procesos repetitivos.',
    criteriosAceptacion: '1. Atajo Ctrl+C copia las tarjetas seleccionadas y sus conexiones internas al portapapeles en memoria.\n2. Atajo Ctrl+V pega los elementos con IDs únicos nuevos y un desplazamiento visual (+40px, +40px).\n3. Notificación flotante (toast) confirmando la cantidad de elementos copiados y pegados.\n4. Atajo Delete / Backspace para eliminar elementos seleccionados.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-008',
    modulo: 'Lienzo BPMN 2.0',
    titulo: 'Bloqueo y Fijación de Posición de Tarjetas y Pizarra (Modo Candado)',
    historiaUsuario: 'Como usuario que revisa o presenta diagramas, quiero fijar y bloquear tarjetas individuales o la pizarra completa, para evitar que se muevan elementos por arrastres accidentales con el ratón.',
    criteriosAceptacion: '1. Botón de candado en la barra flotante de selección y atajo Ctrl+L para fijar elementos seleccionados.\n2. Las tarjetas bloqueadas impiden el arrastre individual (draggable = false) mostrando icono de candado.\n3. Botón de bloqueo global en barra superior para navegar y hacer zoom sin alterar posiciones.\n4. Las posiciones (X, Y) se guardan con precisión exacta en el JSON y persisten al reabrir la app.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-009',
    modulo: 'Calidad ISO 9001',
    titulo: 'Generación Automática de Matriz SIPOC de Alta Dirección',
    historiaUsuario: 'Como auditor o responsable de calidad, quiero una vista dedicada que genere automáticamente la Matriz SIPOC (Proveedores, Entradas, Proceso, Salidas, Clientes) a partir del flujo modelado, para cumplir con el análisis de contexto de ISO 9001:2015.',
    criteriosAceptacion: '1. Pestaña independiente "Matriz SIPOC" en la navegación principal.\n2. Tabla de 5 columnas (Suppliers, Inputs, Process Steps, Outputs, Customers) derivada de los metadatos de las tarjetas.\n3. Identificación automática de roles precedentes como proveedores y roles sucesores como clientes.\n4. Resumen cuantitativo de entradas, salidas y actores involucrados.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-010',
    modulo: 'Calidad ISO 9001',
    titulo: 'Calculadora de Tiempos de Ciclo (Lead Time) y Plazos Legales',
    historiaUsuario: 'Como gestor administrativo, quiero que el sistema calcule automáticamente el tiempo total de ciclo en horas y días hábiles y controle los plazos perentorios de prescripción legal, para asegurar el cumplimiento de SLAs y normativas.',
    criteriosAceptacion: '1. Motor de cálculo topológico que suma tiempos de actividades en serie y ramas paralelas.\n2. Conversión automática entre horas administrativas, días hábiles y días corridos (ISO 8601).\n3. Detección de plazos fatales/perentorios con alertas visuales destacadas.\n4. Resumen ejecutivo de tiempos visible en el Dashboard y en los reportes técnicos.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-011',
    modulo: 'Calidad ISO 9001',
    titulo: 'Matriz de Riesgos Operativos y Controles Mitigantes (Cláusula 6.1)',
    historiaUsuario: 'Como oficial de cumplimiento, quiero registrar riesgos operativos asociados a cada actividad con su nivel de impacto, probabilidad y control mitigante obligatorio, para satisfacer los requisitos de gestión de riesgos de ISO 9001.',
    criteriosAceptacion: '1. Formulario en el panel de propiedades para agregar múltiples riesgos por tarea.\n2. Asignación de ID de riesgo (ej. RSK-01), probabilidad (Baja/Media/Alta) e impacto.\n3. Definición de control mitigante y sistema informático responsable.\n4. Tabla consolidada de matriz de riesgos en la ficha técnica del proceso.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-012',
    modulo: 'Calidad ISO 9001',
    titulo: 'Matriz de Decisiones y Lógica de Bifurcación (Gateways)',
    historiaUsuario: 'Como analista funcional, quiero documentar formalmente las condiciones de bifurcación de cada compuerta exclusiva y paralela, para que las reglas de negocio queden explícitas en el manual de procedimientos.',
    criteriosAceptacion: '1. Extracción automática de todas las compuertas (Gateways) del diagrama.\n2. Identificación del rol evaluador y desglose de cada opción de resolución con su texto de condición y nodo destino.\n3. Texto de condición visible sobre las flechas en el lienzo y en el flujograma.\n4. Matriz formal de decisiones tabulada en la ficha técnica.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-013',
    modulo: 'Documentación & Reportes',
    titulo: 'Documento Estructurado del Proceso y Manual Jerárquico',
    historiaUsuario: 'Como responsable de calidad, quiero una vista que presente el proceso completo como un documento formal estructurado de texto en orden jerárquico (Macroproceso -> Carriles/Roles -> Actividades detalladas), para disponer de un manual de procedimientos completo.',
    criteriosAceptacion: '1. Encabezado formal con control de documentos ISO 9001 (código, versión, fecha, objetivo y marco legal).\n2. Desglose jerárquico por carril donde cada actividad muestra ID estándar, tipo BPMN, título, descripción operativa completa, rol, sistema TI, inputs, outputs, QC y riesgos.\n3. Historial de revisiones y bloques de firmas técnicas de modelado y aprobación.\n4. Vista con diseño tipográfico formal para lectura clara.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-014',
    modulo: 'Documentación & Reportes',
    titulo: 'Impresión en PDF del Documento Técnico con Estilos Formales',
    historiaUsuario: 'Como usuario administrativo, quiero imprimir o guardar en PDF el manual estructurado de texto con saltos de página limpios y formato A4 vertical, para distribuirlo o archivarlo formalmente en la organización.',
    criteriosAceptacion: '1. Botón "Imprimir Documento en PDF" en la barra de acciones superior.\n2. Estilos CSS @media print optimizados para A4 portrait con márgenes de 1.2cm.\n3. Reglas de page-break-inside: avoid que evitan que las fichas de tareas o tablas se corten a la mitad.\n4. Encabezados de tabla repetidos automáticamente al cambiar de página.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-015',
    modulo: 'Documentación & Reportes',
    titulo: 'Impresión Gráfica del Diagrama BPMN en Formato Apaisado (Landscape)',
    historiaUsuario: 'Como modelador, quiero poder imprimir el diagrama BPMN 2.0 tal cual está diseñado en la pizarra en una hoja apaisada horizontal, para presentar el mapa gráfico a directivos en alta resolución.',
    criteriosAceptacion: '1. Selector interno en la pestaña Documento & Diagrama para alternar a "Diagrama del Proceso (Mapa Gráfico)".\n2. Renderizado interactivo con controles de zoom y ajuste de vista.\n3. Botón "Imprimir Diagrama (PDF Apaisado)" configurado con @page { size: landscape }.\n4. Ocultamiento automático de barras de herramientas y controles al imprimir.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-016',
    modulo: 'Flujograma Descendente',
    titulo: 'Pestaña Independiente de Flujograma con Auto-Layout Top-to-Bottom',
    historiaUsuario: 'Como usuario que requiere una lectura lineal simple del proceso, quiero una pestaña independiente con un flujograma descendente estructurado 100% de forma automática, para comprender la secuencia sin lidiar con la distribución manual del lienzo.',
    criteriosAceptacion: '1. Nueva pestaña "Flujograma" en la barra de navegación principal.\n2. Algoritmo determinista DAG que posiciona los eventos de inicio arriba (Y=0) y distribuye los nodos hacia abajo en capas sucesivas.\n3. Cero superposiciones: ningún nodo queda sobre otro ni se tocan entre sí.\n4. Conexiones limpias de salida inferior (bottom) a entrada superior (top).',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-017',
    modulo: 'Flujograma Descendente',
    titulo: 'Nodos Simplificados de Flujograma (Solo Título) y Conexiones sin Cruces',
    historiaUsuario: 'Como lector operativo, quiero que las tarjetas del flujograma muestren únicamente el título y el ID estándar, y que las flechas no pasen por arriba ni por abajo de los nodos, para una lectura visual limpia y despejada.',
    criteriosAceptacion: '1. Tarjetas compactas (260px x 70px) con tipografía destacada mostrando solo el Título del ítem e ID estándar.\n2. Icono semántico y geometría BPMN (óvalos redondeados para eventos, rectángulos para tareas y cajas doradas para decisiones).\n3. Enrutamiento smoothstep ortogonal que evita cruces sobre los cuerpos de las tarjetas.\n4. Enlaces de bucle / retroceso con trazado lateral punteado diferenciado en color ámbar.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-018',
    modulo: 'Flujograma Descendente',
    titulo: 'Impresión en PDF Multipágina del Flujograma Descendente',
    historiaUsuario: 'Como usuario que necesita entregar el flujograma impreso, quiero imprimirlo en PDF extendido en múltiples páginas A4 continuas si el proceso es largo, para no perder legibilidad.',
    criteriosAceptacion: '1. Botón "Imprimir en PDF (Multipágina)" en la barra superior del flujograma.\n2. Encabezado formal visible únicamente en la impresión con título del proceso, código, versión y fecha.\n3. Estilos CSS adaptados para dividir el flujo vertical a lo largo de varias páginas A4 sin cortar elementos.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-019',
    modulo: 'Interfaz & Personalización',
    titulo: 'Sistema de Temas Personalizables (Modo Oscuro, Claro y Paleta Antigravity)',
    historiaUsuario: 'Como usuario, quiero alternar entre Modo Oscuro y Modo Claro con un solo clic, y personalizar colores de fondo de pizarra y acentos, para trabajar cómodamente en diferentes condiciones de iluminación.',
    criteriosAceptacion: '1. Botón de alternancia rápida Sol/Luna en la barra superior.\n2. Modal de personalización de temas con presets (Antigravity Dark, Slate Blue, Minimal Light, Cyberpunk Neon).\n3. Selector de color de fondo del lienzo con guardado en almacenamiento local.\n4. MiniMap y guías que adaptan sus colores dinámicamente según el tema seleccionado.',
    fechaImplementacion: '2026-09-01',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-020',
    modulo: 'Packaging & Seguridad Windows',
    titulo: 'Lanzador Nativo Portable (.exe) con Manifiesto y Firma Digital Authenticode',
    historiaUsuario: 'Como usuario de Windows 10/11, quiero un ejecutable nativo (.exe) firmado digitalmente que inicie la aplicación directamente sin requerir scripts .bat ni generar advertencias bloqueantes de SmartScreen o Smart App Control, para una experiencia de usuario fluida y profesional.',
    criteriosAceptacion: '1. Ejecutable ProcesStudio.exe compilado en C# con metadatos completos (producto, versión 1.0, compañía).\n2. Manifiesto incrustado asInvoker compatible con Windows 10 y 11.\n3. Certificado digital Authenticode aplicado al binario reconocido en las propiedades del archivo.\n4. Eliminación de todos los archivos .bat para operar exclusivamente con el ejecutable nativo en MiAppProcesos_USB/.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-021',
    modulo: 'DevOps & Metodología',
    titulo: 'Cadena de Compilación Automática y Auto-Push Git tras cada Cambio',
    historiaUsuario: 'Como equipo de desarrollo, quiero que cada cambio aprobado active automáticamente la sincronización de archivos (sync-dist), la generación del backlog Excel y el push al repositorio remoto en GitHub, para mantener la máxima trazabilidad y sincronización en la nube.',
    criteriosAceptacion: '1. Script sync-dist.cjs clona automáticamente los bundles compilados a MiAppProcesos_USB/App/dist/.\n2. Script generate-user-stories.cjs mantiene actualizado el archivo HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx.\n3. Directiva permanente de Plan de Ruta previo obligatorio ante cualquier solicitud.\n4. Auto-Push automático a origin/main inmediatamente tras verificar cada funcionalidad aprobada.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-022',
    modulo: 'Packaging & Compatibilidad macOS',
    titulo: 'Lanzador Nativo Portable para macOS (ProcesStudio.app)',
    historiaUsuario: 'Como usuario del sistema operativo Apple macOS (Macbook / iMac), quiero disponer de un paquete de aplicación nativo ProcesStudio.app ejecutable con doble clic y totalmente funcional, para abrir mis proyectos de procesos JSON en macOS con la misma facilidad que en Windows.',
    criteriosAceptacion: '1. Creación del bundle oficial ProcesStudio.app con estructura estándar Contents/Info.plist y Contents/MacOS/ProcesStudio.\n2. Ejecutable nativo compatible con procesadores Intel y Apple Silicon (M1/M2/M3/M4).\n3. Resolución automática de la carpeta ../Proyectos/ para persistencia local de archivos .json.\n4. Soporte complementario del script ProcesStudio_Mac.command para ejecución por terminal.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-023',
    modulo: 'Flujograma & Impresión',
    titulo: 'Renderizador de Impresión Multipágina Vectorial para Flujograma en PDF',
    historiaUsuario: 'Como usuario administrativo, quiero que al imprimir el diagrama de flujo en PDF la salida esté perfectamente centrada, oculte la interfaz de la aplicación y se extienda a lo largo de tantas páginas A4 como sea necesario con saltos limpios sin cortar tarjetas, para obtener un documento impreso profesional y completo.',
    criteriosAceptacion: '1. Ocultamiento total de la barra de navegación Header durante la impresión mediante clase print:hidden.\n2. Motor de renderizado vectorial FlowchartPrintDocument con estructura descendente nivel por nivel.\n3. Centrado automático horizontal de cada nivel en la hoja A4 con flechas SVG continuas y etiquetas de condición.\n4. Soporte nativo de paginación vertical con reglas page-break-inside: avoid en cada bloque.\n5. Selector de Vista Paginada para previsualizar el PDF en pantalla antes de imprimir.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-024',
    modulo: 'Edición & Productividad',
    titulo: 'Sistema de Historial Deshacer (Ctrl+Z) y Rehacer (Ctrl+Y) Paso a Paso',
    historiaUsuario: 'Como usuario y modelador de procesos, quiero poder deshacer y rehacer con Ctrl+Z y Ctrl+Y (o mediante botones en la barra superior) cada uno de los movimientos y modificaciones realizadas en la sesión paso a paso, para rectificar errores o experimentar con el diagrama con total libertad y seguridad.',
    criteriosAceptacion: '1. Registro inmutable de instantáneas previas (snapshots) en una pila de historial con límite de hasta 50 estados.\n2. Captura única de estado al iniciar arrastre de tarjetas (onNodeDragStart) evitando saturación de memoria.\n3. Deshacer (Ctrl+Z) y Rehacer (Ctrl+Y / Ctrl+Shift+Z) paso a paso en movimientos, adición/eliminación de nodos, conexiones, cambios de estilo y carriles.\n4. Botones visuales Deshacer y Rehacer en la barra superior (Header) con estados activos/deshabilitados e información contextual.\n5. Aislamiento de eventos de teclado en inputs y textareas para preservar el deshacer nativo de texto.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-025',
    modulo: 'Flujograma & Impresión',
    titulo: 'Paginación Vertical y Saltos de Hoja Irrestrictos en PDF de Flujograma',
    historiaUsuario: 'Como usuario y auditor de calidad, quiero que al imprimir el Flujograma en PDF la salida se expanda de forma natural y automática a lo largo de tantas páginas A4 como demande la extensión del diagrama, para que ningún nivel o actividad sea truncado a una sola hoja por restricciones de altura o desborde del lienzo.',
    criteriosAceptacion: '1. Reseteo global de altura, posicionamiento y overflow en @media print para todos los ancestros SPA (html, body, #root, .h-screen, main, .overflow-*).\n2. Estructuración en bloques naturales independientes (.flowchart-level-block) con break-inside: avoid y page-break-inside: avoid.\n3. Contenedor de impresión dedicado (.flowchart-print-container) con ancho al 100% y visualización limpia sin solapamientos.\n4. Soporte de exportación a PDF multipágina probado y verificado tanto en navegadores como en Electron portable.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-026',
    modulo: 'Calidad ISO 9001 & Auditoría BPMN',
    titulo: 'Auditor de Calidad y Linter Topológico BPMN 2.0 / ISO 9001 con Score de Salud',
    historiaUsuario: 'Como auditor de calidad y oficial de cumplimiento, quiero una herramienta de diagnóstico en 1-clic que escanee todo el diagrama BPMN 2.0 y evalúe la completitud normativa (eventos iniciales/finales, compuertas sin salida, actividades sin rol o SLA, ciclos infinitos y controles de riesgo), asignando un puntaje de salud del 0 al 100% y permitiendo saltar directamente a la tarjeta infractora, para garantizar procesos 100% conformes y sin errores estructurales.',
    criteriosAceptacion: '1. Motor linter determinista offline que analiza nodos, conexiones, SLAs, riesgos y roles sin requerir internet.\n2. Cálculo de puntuación de salud (Health Score 0-100%) con clasificación visual (Excelente, Bueno, Regular, Crítico).\n3. Clasificación de hallazgos por severidad (Crítico / Error, Advertencia, Sugerencia).\n4. Botón "Localizar" en cada hallazgo que centra y resalta automáticamente la tarjeta en el lienzo.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-027',
    modulo: 'Lienzo & Colaboración',
    titulo: 'Notas Adhesivas (Sticky Notes / Post-its) en el Lienzo',
    historiaUsuario: 'Como analista o facilitador de talleres de procesos, quiero agregar notas adhesivas flotantes (post-its) de colores con texto libre en cualquier área de la pizarra, para registrar comentarios de reuniones, dudas operativas o recordatorios de diseño sin alterar la lógica formal del flujo BPMN.',
    criteriosAceptacion: '1. Nuevo elemento interactivo "Nota Adhesiva" arrastrable desde la paleta lateral.\n2. Edición de texto inline instantánea al hacer foco o doble clic en la nota.\n3. Selector dinámico de colores de fondo estilo post-it (amarillo, azul, verde, rosa, púrpura, naranja).\n4. Exclusión transparente del flujo de secuencia BPMN formal pero guardado persistente en el archivo JSON del proyecto.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-028',
    modulo: 'Gobernanza Organizacional',
    titulo: 'Matriz RACI Interactiva y Exportación a Excel (.xlsx)',
    historiaUsuario: 'Como gerente o líder de transformación, quiero una pestaña con la Matriz RACI (Responsable, Aprobador, Consultado, Informado) calculada automáticamente cruzando actividades y roles, con edición de celdas en tiempo real y exportación directa a Excel (.xlsx), para clarificar el gobierno de responsabilidades del proceso.',
    criteriosAceptacion: '1. Pestaña independiente "Matriz RACI" en la barra de navegación principal.\n2. Cálculo matricial automático cruzando cada actividad con los roles operativos del proceso.\n3. Interactividad para alternar asignaciones (R, A, C, I o vacío) con clic en celda.\n4. Exportación directa a hoja de cálculo Excel (.xlsx) 100% offline con formato corporativo y leyendas claras.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-029',
    modulo: 'Interoperabilidad & Exportación',
    titulo: 'Centro Unificado de Exportación Multiformato (PNG 300 DPI, SVG, BPMN 2.0 XML, Word .doc)',
    historiaUsuario: 'Como profesional de procesos, quiero un centro de exportación centralizado que me permita descargar mi proyecto en imágenes de alta resolución (PNG 300 DPI / SVG vectorial), archivo estándar XML BPMN 2.0 (ISO 19510) y manual operativo en Microsoft Word (.doc), para compartir mi trabajo con cualquier herramienta corporativa sin depender de conexión a internet.',
    criteriosAceptacion: '1. Modal unificado "Centro de Exportación" accesible desde el menú superior.\n2. Exportación a imagen PNG HD y SVG vectorial escalable sin pérdida de nitidez.\n3. Generación de archivo BPMN 2.0 XML estándar (ISO 19510) compatible con Camunda, Signavio y Bizagi.\n4. Generación y descarga de Manual de Procedimientos en formato Microsoft Word (.doc) con tablas e índice formal.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-030',
    modulo: 'Simulación & Optimización',
    titulo: 'Simulador de Procesos con Detección de Cuellos de Botella y Mapa de Calor (Heatmap)',
    historiaUsuario: 'Como ingeniero de optimización o Black Belt Lean, quiero ejecutar simulaciones de eventos discretos con diferentes volúmenes de casos y turnos de trabajo para identificar cuellos de botella y colorear un mapa de calor dinámico sobre el lienzo, para saber dónde se concentran las colas de espera y tiempos muertos.',
    criteriosAceptacion: '1. Simulador de eventos discretos con parámetros configurables (número de casos, horas diarias, capacidad de recursos).\n2. Detección automática de la actividad que representa el cuello de botella crítico y cálculo de costos y tiempos de espera.\n3. Botón "Aplicar Mapa de Calor en el Lienzo" que tiñe los nodos de verde (rápido) a rojo intenso (saturado/crítico).\n4. Botón de 1-clic para restaurar los colores originales del proyecto.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-031',
    modulo: 'Control de Versiones & Auditoría',
    titulo: 'Comparador Visual de Versiones JSON (Visual Diff Tool)',
    historiaUsuario: 'Como auditor o líder de proyecto, quiero comparar el proyecto actual con cualquier versión previa o archivo JSON externo para ver un resumen de actividades agregadas, modificadas o eliminadas y diferencias campo por campo, para auditar cambios antes de publicar una nueva versión.',
    criteriosAceptacion: '1. Modal de comparación con selector de archivo JSON de versión previa o base.\n2. Análisis comparativo instantáneo mostrando métricas de elementos añadidos, eliminados y modificados.\n3. Tabla detallada con etiquetas de colores (verde para agregados, rojo para eliminados, ámbar para modificados).\n4. Inspección expandible campo por campo destacando valor anterior vs. valor actual.',
    fechaImplementacion: '2026-09-11',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-032',
    modulo: 'Diseño & Exportación de Diagramas',
    titulo: 'Sistema de Hojas de Impresión Multi-Página (Recuadros Punteados A4/Carta/A3) y Exportación PDF',
    historiaUsuario: 'Como analista o líder de procesos, quiero configurar recuadros punteados en el lienzo que delimiten hojas de impresión en formatos estándar (A4, Carta, A3 en horizontal/vertical) pudiendo moverlos y ajustarlos a gusto, para generar un documento PDF de alta calidad que contenga todas las hojas configuradas con nomenclatura estandarizada sin hojas en blanco.',
    criteriosAceptacion: '1. Recuadros punteados interactivos en el lienzo con identificación de hoja (Hoja 1, Hoja 2, etc.), arrastre para reposicionar y tiradores en esquinas para redimensionar.\n2. Selector de formatos de hoja (A4, Carta, A3) y orientaciones (Horizontal / Vertical).\n3. Botones de acción rápida: "+ Agregar Hoja", "Auto-Encuadrar" y "Ocultar Hojas".\n4. Generación nativa en cliente de PDF multi-página mediante jsPDF sin hojas en blanco ni distorsiones.\n5. Nomenclatura automática de archivo PDF con referencia al proyecto: AAAA-MM-DD_proc-<codigo>_<titulo>_diagrama.pdf.\n6. Integración en el Centro de Exportación y en el visor de Diagrama del Proceso.',
    fechaImplementacion: '2026-09-17',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-033',
    modulo: 'Lienzo BPMN & Enrutamiento',
    titulo: 'Enrutamiento Inteligente con Evasión Automática de Obstáculos en Conexiones BPMN',
    historiaUsuario: 'Como modelador y documentador de procesos, quiero que las líneas de conexión (Sequence Flow) esquiven automáticamente cualquier tarjeta o nodo intermedio sin pasar nunca por encima ni por debajo de ellos, adaptándose en tiempo real durante el arrastre y diseño del lienzo, para mantener flujos visualmente impecables, legibles y 100% profesionales.',
    criteriosAceptacion: '1. Motor de enrutamiento ortogonal A* integrado que detecta cajas delimitadoras de tarjetas con margen de seguridad de 22px.\n2. Evasión reactiva y suave en tiempo real al arrastrar, crear o desplazar nodos y compuertas.\n3. Esquinas con redondeo ergonómico (fillets de 10px) y trayectorias sin cruces invasivos sobre elementos.\n4. Soporte unificado en lienzo interactivo y vista de impresión/exportación multi-página a PDF.\n5. Exclusión inteligente de contenedores de carril (PoolLanes) para permitir que los flujos transiten libremente por el fondo de los carriles.',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-034',
    modulo: 'Presentación & Navegación',
    titulo: 'Modo Presentación Dinámica e Interactiva tipo Prezi con Zoom Animado y Panel de Contenido Ordenado',
    historiaUsuario: 'Como expositor, auditor o analista de procesos, quiero una sección de presentación inmersiva que recorra el diagrama paso a paso con animaciones de cámara cinemáticas (zoom dinámico centrado en cada tarjeta) y un panel lateral derecho estructurado con todo el contenido del paso (responsable, SLA, sistemas TI, entradas/salidas, riesgos y normativa), para exponer y capacitar sobre los flujos de trabajo de forma clara, ordenada y profesional.',
    criteriosAceptacion: '1. Extractor de secuencia topológica automática que ordena las actividades desde el Evento de Inicio hasta el Fin respetando bifurcaciones y carriles.\n2. Animación fluida de cámara (ReactFlow setCenter con zoom 1.35) y resplandor focal (spotlight) sobre la tarjeta activa con atenuación del entorno.\n3. Panel lateral derecho estructurado con código estándar, rol, título, descripción, métricas de tiempo/SLA, sistemas TI, entradas (inputs), entregables (outputs), marco legal/ISO 9001, riesgos operativos y enlaces de navegación del flujo.\n4. Barra de reproducción flotante con controles de Inicio, Anterior, Siguiente, selector de diapositivas y modo Auto-Play con temporizador configurable.\n5. Control completo por teclado (←, →, Espacio para pausar/reanudar, Home, End, F para pantalla completa, Esc para salir y F5/Shift+P para abrir desde el lienzo).',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-035',
    modulo: 'Navegación & Experiencia de Usuario',
    titulo: 'Reestructuración y Compactación de Barra Superior con Menús Desplegables Profesionales',
    historiaUsuario: 'Como usuario de ProcesStudio en pantallas estándar o portátiles, quiero una barra superior limpia y compacta organizada en menús desplegables jerárquicos (Vistas & Matrices, Herramientas) y botones de utilidad en iconos con tooltip, para acceder a todas las 18 funcionalidades del sistema con 1 solo clic sin desborde horizontal ni necesidad de múltiples monitores.',
    criteriosAceptacion: '1. Pestañas de acceso directo para "Proyectos" y "Lienzo BPMN".\n2. Menú desplegable flotante "Vistas & Matrices" que agrupa Flujograma, Matriz SIPOC, Matriz RACI y Documento & Reporte.\n3. Menú desplegable flotante "Herramientas" que agrupa Presentación Prezi (F5), Auditor de Calidad, Simulador de Flujos, Comparador de Versiones y Navegador de Subprocesos.\n4. Grupo de utilidades compactas en formato icono con tooltip (Deshacer, Rehacer, Ver Carpeta, Temas y Modo Claro/Oscuro).\n5. Acciones principales destacadas (Exportar, Nuevo y Guardar con indicador animado de cambios pendientes).\n6. Reducción de más del 65% del ancho total de la barra con cierre automático al hacer clic afuera (click outside listener).',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-036',
    modulo: 'UI / UX & Presentación',
    titulo: 'Iconos Compactos en Encabezado, Separación de Propiedades (Contenido vs Estilo) y Visibilidad de Elementos en Presentación',
    historiaUsuario: 'Como modelador de procesos, quiero botones de acción icon-only en la barra superior, un panel lateral derecho organizado con pestañas dedicadas para Contenido/Datos y Estilo/Apariencia, y una visualización destacada y en primer plano de todos los elementos durante el modo presentación tipo Prezi, para tener una experiencia de diseño ágil, limpia y sin interferencias visuales.',
    criteriosAceptacion: '1. Los botones de Exportar, Nuevo y Guardar en la cabecera superior muestran exclusivamente sus iconos representativos con tooltips contextuales y estados de guardado/animación.\n2. El panel lateral de propiedades de nodos separa limpiamente la edición de información BPMN (ID, Título, Descripción, Rol, SLA, SIPOC, Riesgos) y personalización visual (Paletas de color, opacidad, bordes, encabezados, tipografía, orientación y bloqueo de dimensiones) mediante pestañas "Contenido & Datos" y "Estilo & Apariencia".\n3. Corrección de la jerarquía de capas (z-index y ordenamiento de nodos de fondo a primer plano: Swimlane -> Subproceso -> Tareas -> Compuertas -> Eventos) en el modo presentación tipo Prezi para garantizar que todas las tarjetas de proceso sean visibles con nitidez y resplandor activo sobre los carriles.',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-037',
    modulo: 'Sincronización & Versionado Multi-Equipo',
    titulo: 'Sistema de Versionado Inmutable Multi-Equipo (Casa/Trabajo), Agrupación de Macroprocesos y Detección Automática de Última Versión',
    historiaUsuario: 'Como usuario que modela procesos alternando entre la PC de su casa y la del trabajo mediante sincronización con Git, quiero que la aplicación guarde las nuevas versiones o revisiones como archivos inmutables independientes y agrupe automáticamente los procesos en el Gestor permitiéndome abrir con un solo clic la versión más reciente disponible, para erradicar por completo los conflictos de merge en Git y trabajar de forma transparente y segura entre múltiples dispositivos.',
    criteriosAceptacion: '1. Creación del servicio processVersionManager para cálculo de semver, normalización de claves canónicas y agrupación inteligente de archivos JSON en ProcessGroupSummary.\n2. La tarjeta de proyecto en el Dashboard agrupa todas las versiones de un mismo proceso, destacando un badge "vX.X (Última versión)", botón primario "Abrir Última Versión" y acordeón desplegable con el historial completo de archivos y revisiones.\n3. Incorporación del modal NewRevisionModal en el encabezado para guardar nuevas versiones inmutables con incremento semántico (Menor, Parche, Mayor), etiqueta de dispositivo (PC Casa, PC Trabajo, Personalizado) y descripción de cambios para trazabilidad ISO 9001.\n4. Integración del banner NewerVersionBanner en el lienzo BPMN que detecta si el archivo cargado tiene una versión más nueva sincronizada en disco y ofrece actualizarla al instante con un clic.',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-038',
    modulo: 'UI / UX & Presentación',
    titulo: 'Personalización de Color de Fondo, Trasparencia y Trama de Cuadrícula en Modo Presentación (Prezi)',
    historiaUsuario: 'Como presentador o expositor de procesos ante autoridades, quiero personalizar el color de fondo del lienzo en modo presentación (eligiendo entre presets como Negro Profundo OLED, Grafito Slate, Blanco Puro, Gris Papel, o un color HEX personalizado) y alternar el tipo de cuadrícula (puntos, líneas, cruces o liso), para adaptar la estética visual a proyectores, salas de reuniones o pantallas OLED con máxima legibilidad.',
    criteriosAceptacion: '1. Incorporación de menú desplegable con botón de paleta en la cabecera del Modo Presentación con 6 presets optimizados (OLED, Slate, Midnight, Blanco Puro, Gris Papel, Crema Cálido) y selector nativo de color HEX.\n2. Selector de trama de fondo dinámico que permite alternar entre variantes Dots, Lines, Cross y None (liso).\n3. Cálculo automático de contraste para el color de los puntos/líneas de la cuadrícula según la luminancia del fondo.\n4. Persistencia automática de la configuración de fondo en localStorage para conservar las preferencias del expositor en sesiones futuras.',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-039',
    modulo: 'Presentación & Navegación',
    titulo: 'Orden Secuencial Manual y Tiempos Individuales por Paso en Modo Presentación',
    historiaUsuario: 'Como expositor y facilitador de procesos, quiero poder definir un número de orden secuencial manual en las actividades (manteniendo el orden topológico automático por defecto) y fijar una duración específica en segundos para cada paso durante el modo Auto-Play, para adaptar el ritmo y la narrativa de la presentación a pasos complejos o introductorios sin quedar limitado a un único temporizador global.',
    criteriosAceptacion: '1. Propiedades de nodo presentationOrder (número de orden secuencial) y presentationDurationSeconds (duración en segundos) en BpmnNodeData.\n2. Extractor de secuencia topológica que prioriza los números de orden manuales cuando están definidos y utiliza el orden de flujo y geometría por defecto cuando no lo están.\n3. Panel de Propiedades del Nodo en la pestaña "Contenido & Datos" con sección dedicada "Modo Presentación (Secuencia & Tiempo)".\n4. Panel lateral del Modo Presentación con control directo en vivo para ajustar el número de orden y tiempo de permanencia del paso activo.\n5. Temporizador dinámico de Auto-Play que sincroniza automáticamente el tiempo restante con la duración individual de cada tarjeta o el tiempo base global seleccionado.\n6. Línea de tiempo con scrubber dots diferenciados para pasos con duración individual e indicador de tiempo restante vs tiempo total del paso.',
    fechaImplementacion: '2026-09-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-040',
    modulo: 'Gestión de Versiones y Repositorio / Proyectos',
    titulo: 'Exclusión de Archivos de Proyectos Locales de Git (.gitignore)',
    historiaUsuario: 'Como usuario y desarrollador de ProcesStudio, quiero que Git ignore y desindexe los archivos JSON de proyectos de procesos en la carpeta de proyectos, para evitar que el trabajo y modificaciones locales de proyectos generen cambios o conflictos innecesarios en el control de versiones del código fuente.',
    criteriosAceptacion: '1. Configuración de directivas en .gitignore para ignorar archivos en MiAppProcesos_USB/Proyectos/* y Proyectos/*.\n2. Conservación del directorio en el repositorio mediante el marcador .gitkeep.\n3. Desindexación en Git de los archivos JSON de proyectos previamente rastreados sin borrarlos del disco local (git rm --cached).\n4. Verificación de que crear o editar proyectos JSON no genere avisos en git status.\n5. Preservación física intacta de los archivos existentes en la máquina local.',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-041',
    modulo: 'Lienzo BPMN & Minimapa / UI',
    titulo: 'Navegación Interactiva por Clic en Minimapa, Representación Geométrica BPMN Fiel y Ajuste de Etiqueta Marco',
    historiaUsuario: 'Como modelador de procesos, quiero navegar por el lienzo haciendo clic o arrastrando directamente en el minimapa, ver la silueta geométrica real de cada elemento (círculos para eventos, rombos para compuertas y rectángulos para tareas) e identificar el marco legal como "Marco" en las propiedades de la tarjeta, para tener una orientación espacial precisa y una interfaz limpia.',
    criteriosAceptacion: '1. Clic en cualquier área del minimapa desplaza y centra suavemente la vista del lienzo hacia esas coordenadas (setCenter con animación).\n2. Clic directo sobre un nodo en el minimapa centra la vista en dicho nodo y lo selecciona automáticamente abriendo su panel de propiedades.\n3. Soporte para arrastre (pannable) y zoom con la rueda del ratón (zoomable) directo en el minimapa.\n4. Eventos de inicio, fin, checkpoint de calidad y temporizador se representan con silueta circular concéntrica en el minimapa.\n5. Compuertas exclusivas y paralelas se representan fielmente como rombos/diamantes.\n6. Nodos seleccionados muestran contorno activo y resplandor de alta visibilidad.\n7. La etiqueta "Marco Legal" en el panel lateral de propiedades se actualiza a "Marco".',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-042',
    modulo: 'Lienzo BPMN & Subprocesos Multinivel',
    titulo: 'Inserción en Centro de Pantalla, Subprocesos Multinivel Recursivos (N Niveles) y Estandarización Gráfica BPMN',
    historiaUsuario: 'Como modelador y arquitecto de procesos, quiero que los nuevos elementos añadidos desde la paleta aparezcan en el centro del viewport visible actual, poder ingresar recursivamente a cualquier subproceso para ver y editar su diagrama interno con su distribución original (permitiendo anidar subprocesos hasta N niveles de profundidad con navegación adelante/atrás fluida), y que todas las figuras sigan rigurosamente las normas estándar de diagramación de procesos BPMN 2.0 / ISO 5807 (marcador [+] de subproceso colapsado, eventos circulares y compuertas en rombo), para diseñar arquitecturas de procesos jerárquicas complejas con máxima ergonomía y rigor normativo.',
    criteriosAceptacion: '1. Los nuevos elementos creados desde la barra lateral se ubican dinámicamente en el centro exacto de la pantalla/viewport actual del usuario considerando el nivel de zoom y desplazamiento (pan) mediante screenToFlowPosition.\n2. Ingreso a subprocesos con doble clic sobre la tarjeta, mediante el botón estándar BPMN [+] en la base o mediante la acción explícita "Ingresar" en el pie de la tarjeta.\n3. Soporte multinivel recursivo para anidar subprocesos dentro de otros subprocesos hasta N niveles de profundidad sin restricciones de arquitectura.\n4. Al ingresar a un subproceso comprimido previamente, se restauran las tarjetas en su distribución y coordenadas relativas espaciales originales.\n5. Barra de navegación jerárquica (Breadcrumbs) superior fija en el lienzo que muestra la ruta completa de niveles (Inicio > Subproceso A > Subproceso B...), botón de retorno rápido al nivel anterior y salto directo a cualquier nivel intermedio.\n6. Plena capacidad de edición en cualquier nivel interno del subproceso: agregar actividades, conectar flechas, editar propiedades, crear nuevos subprocesos internos y eliminar elementos.\n7. Cumplimiento de estándares de modelado BPMN 2.0: marcador oficial [+] en base de subprocesos colapsados, eventos de inicio en círculo simple, eventos de fin en círculo grueso y compuertas en rombo.',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-043',
    modulo: 'Subprocesos & Jerarquías Recursivas',
    titulo: 'Aislamiento Contextual de Creación, Compresión y Edición en Subprocesos Anidados (N Niveles)',
    historiaUsuario: 'Como modelador de procesos, quiero que al crear, comprimir, descomprimir o editar subprocesos y elementos estando dentro de un subproceso, los cambios se apliquen estricta y exclusivamente en el lienzo del subproceso activo actual en vez de volcarse sobre el proceso principal raíz, para garantizar la consistencia jerárquica de diagramas anidados complejos.',
    criteriosAceptacion: '1. La acción de comprimir actividades seleccionadas en un subproceso (compressSelection) opera sobre el grafo del nivel activo (getActiveGraph) reemplazando los nodos únicamente dentro del subproceso actual mediante updateGraphForPath.\n2. La descompresión de subprocesos (decompressSubProcess) despliega las actividades directamente en el nivel donde se encuentra ubicado el nodo.\n3. La creación de nuevos subprocesos (addNode) pre-inicializa de inmediato su estructura interna subProcessCanvas y subProcessSteps con flujo estándar inicial persistido.\n4. El panel lateral de propiedades (PropertiesPanel) lee y edita los nodos y conectores del grafo activo sin importar el nivel de profundidad del subproceso.\n5. La barra de herramientas de selección (SelectionToolbar), las acciones de copiar/pegar y el modal de compresión respetan el contexto del subproceso activo.',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-044',
    modulo: 'Carriles Organizativos & Swimlanes',
    titulo: 'Personalización Integral y Gestión Dinámica de Carriles Organizativos (Swimlanes)',
    historiaUsuario: 'Como modelador y analista de procesos, quiero personalizar libremente las opciones de carriles organizativos (swimlanes), pudiendo crear nuevos carriles, editar nombres de áreas, roles responsables, sistemas TI y colores tanto desde el panel de propiedades como desde un modal centralizado de gestión, para reflejar fielmente la estructura departamental y organizativa de la institución.',
    criteriosAceptacion: '1. El selector de Carril Organizativo (Swimlane) en el panel de propiedades incluye acciones rápidas para crear nuevo carril (+ Nuevo), editar el carril activo (Editar) y acceder a la administración global (⚙ Gestionar).\n2. El menú desplegable incorpora las opciones interactivas "+ Crear nuevo carril..." y "⚙ Gestionar y reordenar carriles...".\n3. Editor rápido en línea en el panel de propiedades para modificar nombre de área, rol/puesto responsable, sistema informático y color de carril con actualización en tiempo real.\n4. Formulario en línea para crear y asignar un nuevo carril directamente a la actividad seleccionada en un solo paso.\n5. Modal integral de gestión (ManageLanesModal) con listado completo de carriles, reordenamiento vertical (subir/bajar), edición detallada, alta de nuevos carriles con selector de paleta y eliminación segura con reasignación automática de actividades.\n6. Sincronización bidireccional automática: los cambios de carriles impactan en cascada en todas las tarjetas de actividad vinculadas, en los carriles de fondo del lienzo y en las matrices SIPOC y RACI.',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-045',
    modulo: 'Generalización de Interfaz, Herramientas, Responsable y Carriles desde Cero',
    titulo: 'Transición a Herramientas, Nuevo Campo Responsable, Conservación de Marco, Plazos Activables, Carriles por Título y Experiencia Generalizada',
    historiaUsuario: 'Como usuario y modelador de procesos, quiero una experiencia generalizada libre de menciones forzadas a normas ISO o prescripciones legales, donde las tarjetas nuevas tengan campos limpios con texto de guía sutil en gris ("detrás" del cursor sin tener que borrar ejemplos previos), los proyectos comiencen con 0 carriles para crearlos únicamente por título desde cero con memoria por proceso, los plazos sean opcionales y activables con interruptor, y el concepto "Sistema TI" se denomine "Herramienta", conservando el campo "Marco" para normas o procedimientos aplicables.',
    criteriosAceptacion: '1. Sustitución transversal del término y concepto "Sistema TI" por "Herramienta" (con icono de herramienta Wrench) en paneles de propiedades, tarjetas del lienzo, paleta lateral y modales.\n2. Incorporación del nuevo campo "Responsable" en el modelo de datos, tarjeta del lienzo (con icono User) y panel de propiedades.\n3. Preservación del campo "Marco" (data.legalFramework) para encuadre normativo, procedimental o de instructivos con marcador de posición genérico.\n4. Proyectos nuevos inician con 0 carriles organizativos (lanes: []) con memoria y persistencia por proyecto en formato JSON.\n5. Creación de carriles en un solo paso solicitando únicamente el Título del carril (con paleta de color opcional) en PropertiesPanel, ManageLanesModal y SwimlaneBackground.\n6. Plazo de ejecución activable/desactivable mediante casilla interactiva con etiquetas generalizadas ("Plazo de Ejecución", "Plazo Estricto / Crítico") ocultando insignias SLA cuando está inactivo.\n7. Eliminación de todas las referencias normativas rígidas (ISO 9001, ISO 8601, ISO 19510, prescripción legal) en textos visibles de la interfaz.\n8. Textos predeterminados limpios en tarjetas y formularios: campos inicializados en vacío con texto en gris (placeholder) sin ejemplos ("ej:") permitiendo escribir inmediatamente sin necesidad de borrar.',
    fechaImplementacion: '2026-10-14',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-046',
    modulo: 'Lienzo BPMN 2.0 & Jerarquías de Proceso',
    titulo: 'Campo Link en Tarjetas, Nomenclatura Jerárquica Pxx-Nxx y Barra Permanente de Procesos Anidados',
    historiaUsuario: 'Como usuario y analista de procesos, quiero que las tarjetas posean un campo Link con botón directo para abrir enlaces web o documentación externa en el navegador, que las Service Tasks se diferencien de las User Tasks (SRV vs TSK), que todas las tarjetas utilicen una nomenclatura jerárquica con código de proceso y nivel (P01-N00-..., P02-N01-...), y que la barra superior de navegación entre procesos anidados permanezca disponible en todo momento con siglas compactas (P01N00, P02N01) que se expanden al seleccionarlas mostrando título y nivel.',
    criteriosAceptacion: '1. Nuevo campo Link en el modelo BpmnNodeData, editable en PropertiesPanel con icono, campo URL y botón de prueba rápida.\n2. Pequeño botón interactivo con icono ExternalLink en la cabecera de las tarjetas (TaskNode y SubProcessNode) que abre la URL en el navegador externo predeterminado sin seleccionar ni mover la tarjeta.\n3. Nomenclatura específica y diferenciada para tareas de servicio (SRV) frente a tareas de usuario (TSK).\n4. Nomenclaturas estructuradas por código de proceso y nivel de anidamiento: P01-N00-TSK-01 para el proceso padre, y numeración secuencial única para cada nuevo subproceso (P02-N01-TSK-01, P02-N01-SRV-01, etc.).\n5. Pre-inicialización de flujos estándar de nuevos subprocesos con la nomenclatura jerárquica correspondiente a su código y nivel.\n6. Barra de navegación superior fija y permanente en el lienzo que nunca desaparece al estar en el proceso padre.\n7. Los procesos no seleccionados se muestran con sus siglas compactas (P01N00, P02N01, P03N01...) y navegan directamente al hacer clic.\n8. El proceso seleccionado actualmente se expande mostrando su icono distintivo (Home/Layers), sigla, título y nivel (Nivel 0, Nivel 1...).\n9. Botón Volver para subir un nivel cuando se encuentra dentro de un subproceso anidado.',
    fechaImplementacion: '2026-10-15',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-047',
    modulo: 'Lienzo BPMN 2.0 & Enrutamiento de Conexiones',
    titulo: 'Punto de Control Interactivo de Contracurva en Conexiones con Snapping Magnético',
    historiaUsuario: 'Como modelador y diagramador de procesos, quiero un punto de control interactivo en el centro de las líneas de conexión que me permita manipular el lugar exacto donde realiza la contracurva (quiebre o transición vertical) tanto en el eje X como arquearla en el eje Y, para poder alinear visualmente múltiples caídas verticales que convergen en una misma tarjeta y esquivar obstáculos o tarjetas intermedias con curvas Bézier armónicas.',
    criteriosAceptacion: '1. Punto de control circular interactivo en el centro de las líneas de flujo (SequenceFlowEdge) visible al seleccionar la línea o pasar el cursor por encima.\n2. Arrastre bidireccional libre (X, Y) con cursor interactivo grab/grabbing y retroalimentación táctil/visual en tiempo real.\n3. Desplazamiento horizontal (eje X) que modula el lugar exacto de la contracurva (punto de inflexión) permitiendo alinear perfectamente las caídas verticales de múltiples líneas que ingresan a un mismo nodo.\n4. Desplazamiento vertical (eje Y) que genera un arco bicúbico C1 suave para rodear o esquivar tarjetas intermedias sin quiebres ni esquinas agudas.\n5. Snapping magnético automático en el eje X: se atrae a los puntos de contracurva de líneas vecinas a menos de 10px para facilitar una alineación visual perfecta.\n6. Restablecimiento instantáneo de curvatura automática mediante doble clic sobre el punto de control o mediante el botón "Restablecer" en el panel de propiedades.\n7. Soporte completo de historial Deshacer / Rehacer (Ctrl+Z / Ctrl+Y) antes de cada manipulación.\n8. Persistencia garantizada en el esquema JSON del proyecto (edge.data.controlPoint: { x, y }) y reflejo idéntico en las exportaciones gráficas SVG/PNG.',
    fechaImplementacion: '2026-10-16',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-048',
    modulo: 'Lienzo BPMN 2.0 & Enrutamiento de Conexiones',
    titulo: 'Rodeo Automático de Tarjetas y Ajuste Multi-Punto (1 a 4) en Conexiones',
    historiaUsuario: 'Como modelador y diagramador de procesos, quiero que las conexiones que se dirigen hacia atrás rodeen automáticamente las tarjetas sin atravesarlas, y poder definir entre 1 y 4 puntos de control en las propiedades de la conexión para manipular libremente la trayectoria de la línea en el lienzo.',
    criteriosAceptacion: '1. Rodeo automático perimetral: cuando una tarjeta se conecta hacia otra que está antes en el flujo (conexión retrógrada o bucle de retorno), la conexión rodea el exterior de las tarjetas origen, destino e intermedias por encima o por debajo con margen de seguridad sin atravesar ningún nodo.\n2. Selector de cantidad de puntos en PropertiesPanel: permite configurar 1, 2, 3 o 4 puntos de ajuste (por defecto 1 punto) con persistencia en el proyecto.\n3. Manejadores interactivos multi-punto en el lienzo (SequenceFlowEdge): se muestran de 1 a 4 puntos identificados numéricamente (1..4) al seleccionar o pasar el cursor sobre la línea.\n4. Arrastre independiente y suave: cada punto se puede desplazar en X e Y de forma independiente con cálculo de curvatura continua C1 (spline bicúbico/multicúbico Bézier).\n5. Snapping magnético por punto: alineación automática con puntos de control de conexiones vecinas a menos de 10px.\n6. Restablecimiento flexible: doble clic en el lienzo o botón "Restablecer" en el panel de propiedades para volver al trazado automático perimetral.\n7. Fidelidad idéntica en exportaciones: el motor de generación SVG (imageExportService) replica exactamente la trayectoria perimetral y los puntos de control configurados.\n8. Integración con Deshacer/Rehacer (Ctrl+Z / Ctrl+Y) y esquema de persistencia JSON en proyectos.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-049',
    modulo: 'Estandarización BPMN & Denominadores de 3 Letras',
    titulo: 'Estandarización Universal de Denominadores de 3 Letras para Todos los Nodos BPMN',
    historiaUsuario: 'Como arquitecto y modelador de procesos, quiero que cada tipo de evento, tarjeta, compuerta o ítem del proceso cuente siempre con su propio denominador estándar unívoco de exactamente 3 letras, diferenciando explícitamente eventos de inicio (INI) y fin (FIN), compuertas exclusivas (GTW) y paralelas (PAR), puntos de control de calidad (QCP), carriles (CAR) y notas adhesivas (NOT), para asegurar una nomenclatura jerárquica homogénea, predecible y sin colisiones en los códigos de identificación de todo el sistema.',
    criteriosAceptacion: '1. Diferenciación estricta de eventos: StartEvent asigna prefijo INI (ej. P01-N00-INI-01) y EndEvent asigna FIN (ej. P01-N00-FIN-01).\n2. Diferenciación de compuertas: ExclusiveGateway utiliza GTW y ParallelGateway utiliza PAR.\n3. Puntos de control de calidad estandarizados a 3 letras: QualityCheckpointEvent utiliza QCP (ej. P01-N00-QCP-01).\n4. Carriles organizacionales (Swimlanes) estandarizados a 3 letras: PoolLane utiliza CAR (ej. P01-N00-CAR-01).\n5. Notas adhesivas / Post-its estandarizadas a 3 letras: StickyNote utiliza NOT (ej. P01-N00-NOT-01).\n6. Coherencia con tareas preexistentes de 3 letras: UserTask (TSK), ServiceTask (SRV), ManualTask (MNL), TimerBoundaryEvent (TMR) y SubProcess (SUB).\n7. Generación automática y correlativa en processHierarchyService.formatHierarchicalStandardId() respetando los nuevos denominadores.\n8. Actualización de plantillas de nuevos subprocesos en useCanvasStore y proyectos predeterminados en defaultProjects.\n9. Actualización de insignias de fallback en todos los componentes visuales de nodo (StartEventNode, EndEventNode, GatewayNode, QualityCheckpointNode, SwimlaneNode, StickyNoteNode y TaskNode).\n10. Actualización de filtros de calidad en el navegador jerárquico de procesos (ProcessHierarchyNavigator).',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-050',
    modulo: 'Lienzo BPMN 2.0 & Enrutamiento de Conexiones',
    titulo: 'Posicionamiento Deslizable y Ajuste Interactivo de Etiquetas sobre la Línea de Conexión',
    historiaUsuario: 'Como modelador y diagramador de procesos, quiero poder modificar la posición de la etiqueta de cualquier conexión arrastrándola directamente en el lienzo o mediante un deslizador en el panel de propiedades, asegurando que permanezca siempre situada sobre la línea de conexión adaptándose a su curvatura o al movimiento de las tarjetas conectadas.',
    criteriosAceptacion: '1. Arrastre directo en el lienzo: la etiqueta de conexión (conditionText) cuenta con cursor interactivo grab/grabbing e icono sutil GripVertical, permitiendo arrastrarla a lo largo de la línea.\n2. Restricción estricta sobre la trayectoria: el algoritmo getClosestRatioOnSvgPath proyecta la posición del cursor directamente sobre el trazo SVG de la conexión, asegurando que la pastilla de la etiqueta se mantenga 100% sobre la línea en todo momento.\n3. Propiedad paramétrica relativa: se almacena la posición como proporción (labelPosition entre 0.05 y 0.95), garantizando que si se mueven las tarjetas o se modifica la curvatura de la línea, la etiqueta mantenga su posición relativa sobre el trazo.\n4. Control en PropertiesPanel: deslizador porcentual de posición (5% a 95%), botones de salto rápido (Inicio 20%, Centro 50%, Final 80%) y botón Centrar para restablecer la etiqueta al punto medio.\n5. Restablecimiento rápido: doble clic sobre la etiqueta en el lienzo para devolverla al centro de la línea.\n6. Integración con Deshacer/Rehacer (Ctrl+Z / Ctrl+Y) antes de cada manipulación.\n7. Fidelidad idéntica en exportaciones gráficas SVG, PNG y PDF (imageExportService y pdfDiagramExportService).\n8. Persistencia garantizada en el esquema JSON de proyectos.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-051',
    modulo: 'Lienzo BPMN 2.0 & Jerarquía de Procesos',
    titulo: 'Resaltado Progresivo en Barra de Procesos, Notas Redimensionables y Vinculación con Tarjeta',
    historiaUsuario: 'Como analista y modelador de procesos, quiero que la barra de navegación de procesos resalte en un color degradado con opacidad progresiva la ruta de anidación donde estoy parado (opacándose más hacia la raíz), y en las notas adhesivas poder redimensionar su tamaño libremente, vincularlas opcionalmente a cualquier tarjeta del diagrama mediante una línea punteada y que el campo Responsable se complete automáticamente con el asignado a dicha tarjeta vinculada, para contar con una clara orientación contextual jerárquica y una documentación contextual ágil y articulada con las actividades.',
    criteriosAceptacion: '1. Barra de navegación jerárquica (SubProcessBreadcrumbs): cálculo de distancia jerárquica de cada elemento de la ruta activa respecto al nivel actual.\n2. Resaltado cromático progresivo: el proceso actual en el que se está parado se destaca con el color de acento y fondo al 100%, mientras que los procesos contenedores/ancestros reducen proporcionalmente su opacidad hasta la raíz, dejando las ramas paralelas en tono neutral.\n3. Notas adhesivas redimensionables (StickyNoteNode): integración de NodeResizer con límites mínimos (160x110px), permitiendo ajustar libremente ancho y alto en el lienzo.\n4. Vinculación opcional con tarjeta: selector desplegable en PropertiesPanel para asociar una nota a cualquier tarjeta o ítem del proceso activo, o conexión directa entre conectores en el lienzo.\n5. Conector punteado de asociación: línea de transición discontinua (strokeDasharray: "4,4") sin punta de flecha ni obligatoriedad de asignación.\n6. Herencia automática de Responsable: el pie de la nota refleja en tiempo real el Responsable de la tarjeta asociada (o su rol funcional) y se actualiza ante cualquier modificación.\n7. Si la nota no está vinculada, permite ingresar o mostrar un responsable manual o el texto "Sin responsable".\n8. Exportación gráfica fiel: soporte de dimensiones redimensionadas y líneas punteadas de asociación en exportaciones SVG, PNG y PDF (imageExportService y pdfDiagramExportService).\n9. Persistencia de campos en el archivo de proyecto JSON (relatedNodeId y isAssociation).',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-052',
    modulo: 'Lienzo BPMN 2.0 & Enrutamiento de Conexiones',
    titulo: 'Corrección de Bucle en Conexiones Cercanas y Movimiento Suave de Nodos',
    historiaUsuario: 'Como diseñador y modelador de procesos, quiero que las conexiones entre tarjetas que se encuentran muy cerca no formen bucles o rodeos inferiores indeseados, y que el movimiento de las tarjetas al arrastrarlas sea completamente fluido, suave y sin encasillarse de forma trabada, quedando exactamente colocadas en las coordenadas donde las suelto, para diagramar con máxima precisión visual y comodidad de uso.',
    criteriosAceptacion: '1. Enrutamiento en tarjetas cercanas: las conexiones horizontales estándar (Right -> Left) con targetX > sourceX se procesan siempre como flujo directo hacia adelante sin importar la proximidad entre tarjetas.\n2. Supresión de falsos bucles retrógrados: isBackwardConnection solo se activa cuando la tarjeta destino está efectivamente situada detrás de la de origen (targetX <= sourceX).\n3. Cálculo proporcional de curvatura: los puntos de control Bezier escalan con la distancia efectiva (Math.max(4, Math.min(distance * 0.45, 140))), evitando sobrepasos o nudos cuando las tarjetas están pegadas.\n4. Movimiento fluido 60 FPS: eliminación de la atracción magnética invasiva que forzaba a las tarjetas de actividad a saltar bruscamente entre ranuras predefinidas durante el arrastre.\n5. Posicionamiento milimétrico exacto: las tarjetas quedan colocadas exactamente donde el usuario suelta el cursor del ratón.\n6. Supresión de latencia CSS: eliminación de transition-all en contenedores de nodos y desactivación de transiciones espaciales en .react-flow__node, logrando una respuesta 1:1 instantánea.\n7. Preservación del acoplamiento 0px entre carriles (PoolLane) y de las guías visuales punteadas de alineación (AlignmentGuidesOverlay).',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-053',
    modulo: 'Lienzo BPMN 2.0 & Barra de Navegación',
    titulo: 'Eliminación de Barra Flotante Superpuesta para Despeje de la Navegación de Procesos',
    historiaUsuario: 'Como usuario y diagramador de procesos, quiero que al copiar elementos o interactuar con el lienzo no aparezca una barra flotante superpuesta sobre la barra de navegación de procesos (breadcrumbs), para que el hilo jerárquico de procesos se mantenga siempre visible y despejado sin obstrucciones visuales.',
    criteriosAceptacion: '1. Desmontaje completo de SelectionToolbar: eliminación del componente flotante en ProcessCanvas, suprimiendo la barra persistente que emergía al poblar el portapapeles.\n2. Despeje total de la barra de navegación: los breadcrumbs de subprocesos (SubProcessBreadcrumbs) permanecen 100% visibles y libres de superposición en toda su extensión horizontal.\n3. Preservación integral de atajos de copiar y pegar: las combinaciones universales Ctrl+C y Ctrl+V continúan funcionando fluidamente con notificaciones toast informativas.\n4. Mantenimiento de acciones de control: las funciones de fijado, compresión de subprocesos, orientación y eliminación permanecen plenamente disponibles en el panel de propiedades lateral (PropertiesPanel) y controles superiores.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-054',
    modulo: 'Lienzo BPMN 2.0 & Enfoque de Subprocesos',
    titulo: 'Centrado Inteligente y Enfoque en Start Event al Entrar a un Subproceso',
    historiaUsuario: 'Como analista y diagramador de procesos, quiero que siempre que ingrese o navegue a un subproceso la vista del lienzo centre automáticamente el proceso lo más posible, y en caso de que el proceso sea muy largo para el nivel de zoom actual, sitúe automáticamente la primera ficha de evento de inicio (Start Event) al centro vertical y a la izquierda de la pantalla, para visualizar de forma óptima e inmediata la secuencia del flujo de trabajo.',
    criteriosAceptacion: '1. Detección automática al navegar en subprocesos: el visor ejecuta el centrado inteligente al ingresar a un subproceso o cambiar de nivel jerárquico (subProcessPath.length > 0).\n2. Exclusión de carriles organizacionales: el cálculo del cuadro delimitador del proceso (bounding box) excluye los nodos PoolLane de fondo, considerando únicamente las tarjetas operativas (tareas, compuertas, eventos y notas).\n3. Centrado suave en procesos que caben en pantalla: si el ancho del proceso cabe dentro del ancho visible de la ventana al nivel de zoom actual, la cámara se centra suavemente (setCenter) en el punto medio exacto del proceso sin alterar el zoom.\n4. Enfoque al centro a la izquierda para procesos extensos: si el proceso es más largo que el ancho disponible de la pantalla al zoom actual, la primera ficha Start Event (o el nodo más a la izquierda si no hubiese evento de inicio) se posiciona centrada en el eje Y (viewportHeight / 2) y a la izquierda en el eje X con margen visual cómodo (~140-180px).\n5. Respeto al zoom del usuario: se preserva el nivel de zoom actual del lienzo sin reducciones forzadas ni saltos abruptos.\n6. Estabilidad de edición: el efecto no interfiere ni reposiciona la cámara mientras el usuario arrastra nodos, edita propiedades o modela dentro del subproceso.\n7. Transición animada fluida: la transición de cámara se realiza con una interpolación suave (duration: 400ms).',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-055',
    modulo: 'Lienzo BPMN 2.0 & Jerarquía de Procesos',
    titulo: 'Ajuste de Colores y Alto Contraste en Textos de la Barra de Navegación de Procesos',
    historiaUsuario: 'Como analista y modelador de procesos, quiero que los textos de la barra de navegación de subprocesos resalten con nitidez y alto contraste independientemente de si uso un tema claro o un tema oscuro, diferenciando claramente el proceso activo, los procesos ancestros en la ruta jerárquica y los procesos inactivos, para leer e interactuar cómodamente con el árbol de procesos en todo momento.',
    criteriosAceptacion: '1. Detección automática de luminosidad: el componente SubProcessBreadcrumbs adapta su paleta cromática en tiempo real según el tema activo (isDark de useUiStore).\n2. Máximo contraste en modo claro (Sandpaper, Nordic Studio): los procesos ancestros muestran texto índigo profundo (#312e81) y bordes definidos (#4f46e5), eliminando textos lavanda pálidos casi invisibles.\n3. Resalte premium en proceso activo: sigla en negro azulado (text-indigo-950 font-black), título nítido (text-slate-900) e insignia de nivel en pastilla sólida de alto impacto (bg-indigo-600 text-white font-bold).\n4. Definición en procesos inactivos: texto reforzado en text-slate-700 con efecto hover text-indigo-700.\n5. Visibilidad nocturna en modo oscuro: texto índigo luminoso (#e0e7ff) en ancestros y blanco brillante en proceso activo con bordes de alta visibilidad.\n6. Botón de retorno (Volver): texto contrastado en text-slate-800 (modo claro) y text-slate-100 (modo oscuro) con bordes reforzados.\n7. Separadores chevron: visibilidad mejorada en ambas modalidades cromáticas.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-056',
    modulo: 'Lienzo BPMN 2.0 & Personalización de Tarjetas',
    titulo: 'Propagación Jerárquica Global de Estilos de Tarjeta en "Mismo tipo"',
    historiaUsuario: 'Como modelador y diseñador de procesos, quiero que al aplicar un cambio de color, tema predefinido o estilo con la opción "Mismo tipo" seleccionada, la modificación se propague a todas las tarjetas del mismo tipo en todo el proyecto, abarcando los procesos padre (nivel raíz y superiores) y los procesos anidados (subprocesos hijos y ramas paralelas), para mantener una identidad visual y taxonomía homogénea en todo el mapa de procesos corporativo.',
    criteriosAceptacion: '1. Alcance jerárquico universal para Mismo tipo: al seleccionar Mismo tipo (same_type) en el panel de propiedades, las modificaciones cromáticas se propagan por todo el árbol del proyecto (currentProject).\n2. Soporte para procesos padre: las tarjetas del mismo tipo ubicadas en la raíz o en niveles superiores adquieren inmediatamente el nuevo estilo.\n3. Soporte para subprocesos anidados: la función updateNodesDeep recorre recursivamente todos los subprocesos (subProcessCanvas.nodes) e instantáneas comprimidas (compressedSnapshot.nodes) a cualquier nivel N de profundidad.\n4. Propiedades estilísticas contempladas: color de fondo, opacidad, color de borde, color de cabecera, modo de visualización, orientación y dimensiones.\n5. Preservación de carriles: los carriles organizacionales (PoolLane) no se ven alterados ni sobreescritos por la propagación de estilos de tarjetas operativas.\n6. Ámbito individual preservado: la opción "Solo este" continúa afectando de manera exclusiva a la tarjeta seleccionada en el nivel activo.\n7. Soporte para el ámbito "Todos": la opción "Todos" actualiza todas las tarjetas operativas en todo el modelo jerárquico manteniendo homogeneidad global.\n8. Integración con Deshacer/Rehacer (Ctrl+Z / Ctrl+Y): se genera un snapshot de historial atómico para revertir o rehacer la modificación global en un solo paso.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-057',
    modulo: 'Lienzo BPMN 2.0 & Enfoque de Procesos',
    titulo: 'Centrado Inteligente y Enfoque en Start Event para Procesos Padre y Raíz',
    historiaUsuario: 'Como analista y diagramador de procesos, quiero que el centrado inteligente y enfoque en la primera ficha Start Event se aplique también al proceso principal (raíz) y al regresar a cualquier proceso padre en la jerarquía, asegurando una experiencia de visualización coherente, predecible y orientada al inicio del flujo en todos los niveles del proyecto.',
    criteriosAceptacion: '1. Cobertura universal de niveles: el efecto de centrado se activa ante cualquier cambio de nivel jerárquico, incluyendo la navegación a subprocesos hijos, el ascenso a procesos padre ("Volver") y el retorno al proceso raíz.\n2. Encuadre al inicio del flujo en procesos extensos: si el proceso padre o raíz es más ancho que la ventana al nivel de zoom actual, la primera ficha Start Event se sitúa centrada verticalmente (viewportHeight / 2) y a la izquierda de la pantalla (~140-180px) para comenzar a leer el diagrama naturalmente hacia la derecha.\n3. Centrado geométrico en diagramas breves: si el proceso padre o raíz cabe dentro de la ventana al nivel de zoom actual, la vista centra la totalidad de las tarjetas operativas de forma suave.\n4. Exclusión de carriles (PoolLane): los swimlanes de fondo no deforman el cálculo de dimensiones ni el posicionamiento del flujo operativo.\n5. Preservación estricta del zoom: el nivel de zoom configurado por el usuario no se modifica ni se resetea.\n6. Estabilidad durante el modelado: el centrado no se re-ejecuta mientras el usuario arrastra tarjetas, crea conexiones o edita propiedades dentro del mismo nivel de proceso.\n7. Carga inicial orientada: al abrir un proyecto, el proceso raíz se encuadra automáticamente de forma óptima sin necesidad de desplazamientos manuales.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-058',
    modulo: 'Lienzo BPMN 2.0 & Navegación de Subprocesos',
    titulo: 'Botón Volver a la Izquierda de P01N00 y Enfoque en Tarjeta de Subproceso Asociada',
    historiaUsuario: 'Como modelador y analista de procesos, quiero que en la barra de navegación de procesos exista un botón para "Volver" situado inmediatamente a la izquierda del botón de raíz P01N00, y que al hacer clic en él la vista regrese al proceso anterior centrándose exactamente sobre la tarjeta de subproceso asociada y seleccionándola, para retomar el contexto de diagramación de forma ágil, precisa y sin pérdidas de orientación visual.',
    criteriosAceptacion: '1. Reubicación del botón Volver: el botón se posiciona en el extremo izquierdo de la barra de navegación (SubProcessBreadcrumbs), antes del botón del proceso raíz P01N00.\n2. Estado contextual atenuado: cuando el usuario se encuentra en el proceso principal (raíz), el botón permanece deshabilitado (disabled) con tooltip explicativo para indicar que ya se está en el nivel superior.\n3. Activación al anidar: al ingresar a cualquier subproceso (Nivel 1 o superior), el botón Volver se habilita con contraste elevado y borde interactivo.\n4. Enfoque exacto en la tarjeta de subproceso asociada: al hacer clic en Volver, leaveSubProcess identifica el ID de la tarjeta contenedora en el proceso padre y la cámara se centra suavemente (setCenter, 450ms) en sus coordenadas exactas en lugar de reiniciarse en el Start Event del proceso padre.\n5. Selección y realce visual: la tarjeta de subproceso asociada queda automáticamente seleccionada (selectNode), destacando en el lienzo.\n6. Supresión de duplicidad: se elimina el botón Volver del extremo derecho de la barra de navegación jerárquica.\n7. Soporte para navegación por migas de pan: al hacer clic en un proceso ancestro mediante los breadcrumbs, también se preserva el enfoque en la tarjeta de subproceso correspondiente.',
    fechaImplementacion: '2026-10-19',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-059',
    modulo: 'Despliegue Web & Portabilidad Universal',
    titulo: 'Despliegue Web Universal en GitHub Pages y Portabilidad Multiplataforma (Zero-Config Municipal)',
    historiaUsuario: 'Como analista y modelador de procesos, quiero poder abrir ProcesStudio desde la web en cualquier computador (en el trabajo, en mi casa o desde dispositivos móviles) mediante una URL pública con HTTPS y flujo de despliegue automatizado en GitHub Pages, para modelar y auditar procesos sin depender de la red municipal, sin requerir permisos de firewall institucional y pudiendo importar/exportar proyectos JSON con total interoperabilidad.',
    criteriosAceptacion: '1. Flujo automatizado de CI/CD en GitHub Actions (.github/workflows/deploy.yml) que compila y publica en GitHub Pages tras cada commit en main.\n2. Inmunidad a restricciones de la Red Municipal: no requiere IP pública, ni puertos abiertos en routers institucionales, ni mantener encendida la PC municipal.\n3. Base URL relativa (\'./\') compatible con ejecución en Electron portable y en la raíz o subdirectorios de GitHub Pages.\n4. Soporte nativo para importar archivos JSON en el Dashboard (botón \'Importar JSON\') permitiendo subir flujos creados en cualquier PC o pendrive.\n5. Descarga y exportación ágil de proyectos JSON directamente al computador en la versión Web.\n6. Distintivo contextual dinámico en el Dashboard que indica \'Entorno Web Cloud\' o \'Entorno Portable USB\' según la plataforma de ejecución.\n7. Persistencia segura y desacoplada en localStorage con compatibilidad total con la estructura de proyectos BPMN 2.0 e ISO 9001:2015.',
    fechaImplementacion: '2026-10-20',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-060',
    modulo: 'Gestión de Proyectos & Datos Oficiales',
    titulo: 'Estandarización de Proyectos Predeterminados Oficiales (Gestión de Actas y WiseCX)',
    historiaUsuario: 'Como analista de procesos del Tribunal de Faltas y DGSTI, quiero que el sistema incluya por defecto los proyectos oficiales auténticos ("Proceso de Gestión de Actas" y "Procedimiento de Atención, Soporte y Gestión de Incidencias Técnicas - WiseCX") en lugar de datos de prueba genéricos, para que cualquier usuario o colega que acceda a la versión web o portable disponga de inmediato de los flujos de trabajo institucionales reales.',
    criteriosAceptacion: '1. Sustitución de datos demo en defaultProjects.ts por las estructuras JSON oficiales completas de "Gestión de Actas" y "WiseCX".\n2. Depuración automática en el navegador (initializeStorage) de registros obsoletos de proyectos ficticios antiguos.\n3. Inicialización inmediata con los dos procesos reales al abrir la web en cualquier equipo nuevo o al restablecer la memoria local.\n4. Integridad total de metadatos de control documental (autor: Edgar Gonzalez de Prada, códigos PRC-3517 y PRC-DGSTI-2026-001, normativas y swimlanes operativos).\n5. Conservación de los 3 archivos JSON de proyectos oficiales en la carpeta física MiAppProcesos_USB/Proyectos/.',
    fechaImplementacion: '2026-10-20',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-061',
    modulo: 'Persistencia Cloud & PostgreSQL Serverless',
    titulo: 'Persistencia Cloud en PostgreSQL Administrado (Neon Serverless) con Sincronización JSON y Fallback Híbrido',
    historiaUsuario: 'Como analista de procesos y líder de equipo, quiero que ProcesStudio soporte conexión directa a una base de datos PostgreSQL Serverless (Neon.tech) con compresión JSONB y columnas de métricas indexadas, para consultar el catálogo de procesos en tiempo real (< 2ms) desde cualquier equipo, sincronizar proyectos locales en 1 clic y mantener un respaldo offline híbrido y transparente.',
    criteriosAceptacion: '1. Integración del cliente oficial @neondatabase/serverless comunicando consultas parametrizadas sobre HTTPS sin requerir backend intermedio.\n2. Arquitectura de datos híbrida: metadatos atómicos e indexados para el Dashboard (título, código, Lead Time, riesgos y QC) y columna graph_data JSONB comprimida con TOAST para el grafo BPMN completo.\n3. Script DDL optimizado (scripts/neon_schema.sql) con extensiones uuid-ossp, pg_trgm, índices GIN y búsqueda léxica tsvector en español.\n4. Persistencia híbrida y dual-write: los proyectos se guardan localmente (USB/localStorage) y se replican automáticamente en Neon si está configurado.\n5. Modal de Base de Datos en el Dashboard con prueba de conectividad y latencia de red en tiempo real.\n6. Sincronizador masivo de 1 clic para migrar proyectos de la unidad USB y del navegador hacia la nube.\n7. Fallback resiliente: ante ausencia de internet o credenciales, la app continúa operativa en modo local sin pérdida de funcionalidad.',
    fechaImplementacion: '2026-10-21',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-062',
    modulo: 'Modelado Rápido & Experiencia de Canvas (BPMN 2.0)',
    titulo: 'Botón Quick-Add \'+\' Flotante y Menú Radial Circular de Próximo Nodo con Conexión Automática',
    historiaUsuario: 'Como modelador y analista de procesos, quiero que al seleccionar cualquier nodo operativo en el lienzo aparezca un botón \'+\' a su derecha y que al presionarlo o arrastrarlo se despliegue un menú circular con opciones de nodos BPMN para crear y conectar automáticamente el siguiente elemento del flujo con un solo gesto.',
    criteriosAceptacion: '1. Botón flotante \'+\' sincronizado en tiempo real a la derecha del nodo seleccionado mediante NodeToolbar de @xyflow/react.\n2. Exclusión automática de carriles funcionales (PoolLane) y notas adhesivas (StickyNote) para evitar interferencias.\n3. Menú radial circular de 7 opciones canónicas BPMN: Tarea de Usuario, Tarea de Servicio TI, Subproceso, Evento de Fin, Decisión Exclusiva (XOR), Bifurcación Paralela (AND) y Punto de Control de Calidad ISO.\n4. Soporte para interacción dual: clic directo para selección o arrastre con puntero/mouse con detección magnética y previsualización de etiqueta.\n5. Creación instantánea del nuevo nodo y conexión automática mediante arista SequenceFlow desde el nodo origen.\n6. Selección inmediata del nuevo nodo permitiendo modelado continuo en cadena (Fast-Flow Modeling).\n7. Registro de snapshot atómico compatible con Deshacer y Rehacer (Ctrl+Z / Ctrl+Y).',
    fechaImplementacion: '2026-10-21',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-063',
    modulo: 'Modelado Rápido & Experiencia de Canvas (BPMN 2.0)',
    titulo: 'Menú Radial Donut Sectorial (Pie Wheel), Supresión de Paneo de Lienzo y Exclusión de Eventos Fin',
    historiaUsuario: 'Como modelador de procesos BPMN, quiero que el menú rápido de agregar nodo se presente como una rueda donut de sectores continuos idéntica a la referencia de diseño, que los eventos de fin no muestren el botón "+" para respetar la norma de flujo terminado, y que al arrastrar sobre las opciones la pantalla permanezca fija sin desplazarse, para diagramar de forma rápida y sin fricción.',
    criteriosAceptacion: '1. Supresión estricta del botón "+" en nodos EndEvent (Fin de proceso).\n2. Rediseño visual en formato donut / pie wheel con sectores SVG anulares contiguos, bordes sutiles, iconos centrados y etiquetas breves.\n3. Bloqueo total de paneo del lienzo en ReactFlow mediante clases nopan nodrag y API de setPointerCapture.\n4. Detección polar matemática de ángulo y distancia para resaltar instantáneamente el sector apuntado mientras se mantiene presionado el cursor.\n5. Previsualización dinámica en el núcleo central (hub) del elemento activo.\n6. Creación y conexión inmediata del nodo al soltar el ratón sobre cualquier gajo.\n7. Modo clic simple preservado para seleccionar con tranquilidad si no se realiza arrastre.',
    fechaImplementacion: '2026-10-21',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-064',
    modulo: 'Modelado Rápido & Experiencia de Canvas (BPMN 2.0)',
    titulo: 'Centrado Geométrico Vectorial y Animación Limpia del Hub Central en Menú Radial',
    historiaUsuario: 'Como modelador de procesos, quiero que el icono y texto del elemento seleccionado en el centro de la rueda radial se mantengan perfectamente centrados con precisión milimétrica sin desviarse hacia arriba o a la izquierda, para disfrutar de una interfaz premium y visualmente impecable.',
    criteriosAceptacion: '1. Reemplazo del contenedor flotante CSS por un elemento foreignObject embebido directamente en el sistema de coordenadas nativo del SVG (CENTER=130).\n2. Creación de la animación pura @keyframes hubPop (escala 0.75 a 1.0) sin traslaciones parásitas.\n3. Alineación simétrica y equidistante del icono y del texto respecto al círculo interior de radio 44px.\n4. Centrado estable e invariable en cualquier resolución, zoom del lienzo y monitor.\n5. Preservación del botón de cierre central con interactividad pointer-events cuando ningún sector está seleccionado.',
    fechaImplementacion: '2026-10-21',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-065',
    modulo: 'Accesibilidad Visual & Renderizado Adaptativo de Nodos',
    titulo: 'Motor de Contraste Automático Adaptativo para Textos de Nodos (Blanco, Gris y Negro)',
    historiaUsuario: 'Como analista y lector de diagramas, quiero que los textos principales e informativos de todos los nodos (títulos, descripciones, detalles) ajusten su luminosidad dinámicamente según el color de fondo en tonos de Blanco, Gris o Negro, manteniendo intactos los colores de nomenclaturas y tipos, para asegurar una legibilidad y contraste óptimos bajo cualquier tema visual o personalización cromática.',
    criteriosAceptacion: '1. Creación del utilitario nodeContrast.ts con cálculo de luminosidad ponderada YIQ y alpha-blending sobre el lienzo.\n2. En fondos oscuros: títulos en Blanco (#FFFFFF), descripciones en Gris claro (#CBD5E1) y metadatos en Gris medio (#94A3B8).\n3. En fondos claros: títulos en Negro grafito (#0F172A), descripciones en Gris oscuro (#334155) y metadatos en Gris pizarra (#64748B).\n4. Exclusión estricta y preservación cromática de textos semánticos: nomenclaturas (TSK, SUB, QCP, FIN, INI, GTW), badges de tipo de actividad y botones de acción.\n5. Integración transversal en TaskNode, SubProcessNode, QualityCheckpointNode, GatewayNode, StartEventNode, EndEventNode y TimerBoundaryNode.',
    fechaImplementacion: '2026-10-21',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-066',
    modulo: 'Inteligencia Artificial & Modelado Asistido',
    titulo: 'Asistente de IA para Recomendación Jerárquica de Nodos, Bóveda Documental y Notas de Voz',
    historiaUsuario: 'Como modelador de procesos en la web, quiero solicitar sugerencias contextuales con IA desde la rueda radial de nodos para saber cuál es el próximo paso a conectar, basándose jerárquicamente en documentos cargados, audios y en el grafo actual, contando con salvaguarda preventiva "No hay sugerencias" ante fallos o desvíos informativos.',
    criteriosAceptacion: '1. Bóveda Documental (ProcessDocumentationModal) para ingresar documentación escrita, directivas globales y grabar o importar notas de voz con micrófono web (MediaRecorder).\n2. Transcripción automática de audio a texto utilizando Google Gemini 2.0 Flash Audio.\n3. Incorporación del sector "Sugerir IA" en la rueda radial (RadialNodeMenu) con icono Sparkles y cálculo angular de 8 sectores (45°).\n4. Consulta con jerarquía estricta de verdad: Nivel 1 (documentos/audios), Nivel 2 (grafo y roles actuales), Nivel 3 (prácticas BPMN acotadas).\n5. Mecanismo de salvaguarda "No hay sugerencias": si la API falla o la información se desvía del proceso real, arroja mensaje limpio sin bloquear el flujo.\n6. Tarjeta flotante AiSuggestionCard con previsualización del paso recomendado, rol, fundamento documental y botón de 1-clic para conectar e insertar el nodo con sus datos precargados.\n7. Soporte dual de API Key de Gemini: variable de entorno VITE_GEMINI_API_KEY o guardado en el navegador (localStorage) sin sistema de autenticación de usuarios.',
    fechaImplementacion: '2026-10-22',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-067',
    modulo: 'Inteligencia Artificial & Modelado Asistido',
    titulo: 'Actualización de Motor Gemini AI a 3.5 Flash y Activación de Credenciales de Producción',
    historiaUsuario: 'Como usuario de ProcesStudio, quiero que las consultas de IA y transcripciones se ejecuten sobre el modelo Google Gemini 3.5 Flash con credenciales activas, para garantizar respuestas en menos de 2 segundos, soporte multimodal y continuidad del servicio sin errores de modelos discontinuados.',
    criteriosAceptacion: '1. Configuración de API Key válida en .env (VITE_GEMINI_API_KEY) verificada con Google AI Studio.\n2. Actualización del endpoint de servicio a gemini-3.5-flash:generateContent en aiRecommendationService.ts y ProcessDocumentationModal.tsx.\n3. Latencia de respuesta optimizada (< 1.8 s) y soporte completo para transcripciones de audio y sugerencias contextuales.\n4. Prueba de conexión en tiempo real en la Bóveda Documental con confirmación visual de conexión a Gemini 3.5 Flash.',
    fechaImplementacion: '2026-10-23',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-068',
    modulo: 'Documentación & Bóveda de Procesos',
    titulo: 'Importación y Extracción Automática de Documentos PDF y Word (.docx)',
    historiaUsuario: 'Como modelador y analista de procesos, quiero cargar manuales y directivas en formato PDF y Word (.docx) directamente en la Bóveda Documental para que su texto se extraiga automáticamente y alimente el Nivel 1 de verdad de la IA sin tener que copiar y pegar texto manualmente.',
    criteriosAceptacion: '1. Creación del servicio DocumentExtractorService con soporte para .pdf, .docx, .doc, .txt, .md y .json.\n2. Extracción local y offline de documentos Word (.docx) mediante mammoth preservando títulos y estructura.\n3. Extracción local de PDFs página por página mediante pdfjs-dist con conteo de páginas y palabras.\n4. Salvaguarda multimodal OCR con Gemini 3.5 Flash en caso de PDFs escaneados o sin capa de texto seleccionable.\n5. Integración en ProcessDocumentationModal con selector de archivos ampliado, spinner de extracción y notificación de éxito.',
    fechaImplementacion: '2026-10-23',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-069',
    modulo: 'Autenticación, Roles y Solicitud de Acceso',
    titulo: 'Sistema de Autenticación con Roles (Usuario/Admin), Google Login y Solicitud de Habilitación',
    historiaUsuario: 'Como usuario de la organización, quiero acceder al sistema mediante mi correo electrónico y contraseña o a través de Google Login, y poder solicitar habilitación de cuenta al Administrador si no estoy registrado, para ingresar de forma segura a mis lienzos de procesos sin registro público descontrolado.',
    criteriosAceptacion: '1. Roles canónicos definidos: USER y ADMIN.\n2. Inicio de sesión con Email/Password con hash PBKDF2 y salt criptográfico en WebCrypto.\n3. Integración de botón oficial de Google Login mediante Google Identity Services (OAuth 2.0 / JWT credential).\n4. Eliminación de autoregistro público libre; sustitución por flujo formal "Solicitar Habilitación" donde el usuario provee nombre, e-mail y justificación.\n5. Consola del Administrador con bandeja de solicitudes pendientes para Aprobar o Rechazar con un solo clic.\n6. Semilla inicial de seguridad garantizada para primer arranque: admin@processtudio.com con privilegios de Administrador.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-070',
    modulo: 'Gestión de Contraseñas & Reseteo Centralizado Admin',
    titulo: 'Restablecimiento de Contraseña Exclusivo por Administrador con Código de 6 Dígitos y Cambio Obligatorio',
    historiaUsuario: 'Como usuario que olvidó su contraseña, quiero solicitar su restablecimiento para que el Administrador del sistema sea el único que autorice y me informe un código temporal de 6 dígitos generado por el sistema, y que al ingresar con dicho código deba obligatoriamente definir una nueva contraseña con confirmación antes de acceder al entorno de trabajo.',
    criteriosAceptacion: '1. El usuario solicita restablecimiento desde el modal de acceso ingresando su e-mail registrado.\n2. Bloqueo estricto de auto-generación de contraseña por parte del usuario: solo el Administrador puede activar el reseteo desde la Consola de Administración.\n3. Generación aleatoria criptográfica de un código numérico de 6 dígitos con expiración de 24 horas y almacenamiento seguro.\n4. El usuario no puede ingresar con su contraseña previa tras la emisión del código temporal.\n5. Al suministrar el código de 6 dígitos en el modal de acceso, la interfaz exige de forma forzosa el establecimiento de una nueva contraseña y su confirmación.\n6. Una vez cambiada la contraseña, el código temporal de 6 dígitos queda invalidado y se registra la traza en la bitácora de auditoría.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-071',
    modulo: 'Gobernanza de Proyectos & Control de Acceso Granular',
    titulo: 'Matriz de Asignación de Lienzos con Permisos Granulares (Solo Lectura, Comentarios y Editor)',
    historiaUsuario: 'Como administrador del sistema, quiero asignar y desasignar proyectos/lienzos específicos a los usuarios con permisos diferenciados de Solo Lectura, Comentarios o Editor, para que los analistas solo accedan a los procesos autorizados y con el grado exacto de intervención requerido.',
    criteriosAceptacion: '1. Matriz interactiva en la Consola de Administración para vincular usuarios y lienzos con un clic.\n2. Permiso Solo Lectura: visualización, navegación y exportación de entregables; bloqueo total de edición, arrastre de nodos y guardado.\n3. Permiso Comentarios: restringido exclusivamente a Notas Adhesivas (StickyNote); tareas, compuertas, eventos y carriles bloqueados en la paleta y en el lienzo.\n4. Permiso Editor: modelado BPMN 2.0 integral, edición de propiedades y guardado de proyectos.\n5. Filtrado dinámico en el Dashboard de Proyectos para que los usuarios con rol USER visualicen únicamente los lienzos que les fueron expresamente asignados.\n6. Distintivos visuales (badges) por nivel de permiso en las tarjetas de proyecto y cabecera de la aplicación.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-072',
    modulo: 'Concurrencia de Edición & Candados Lógicos (Soft-Locking)',
    titulo: 'Control de Edición Concurrente con Candados Lógicos (Soft-Lock) y Latidos de 60 Segundos',
    historiaUsuario: 'Como editor de procesos de negocio, quiero que el sistema me advierta si otro usuario está editando activamente el mismo lienzo en ese momento y degrade mi acceso temporalmente a Solo Lectura, para evitar sobreescrituras accidentales y pérdida de datos sin bloquear la consulta.',
    criteriosAceptacion: '1. Registro de candado activo (canvas_active_locks) en Neon DB / almacenamiento local al abrir un proyecto con permiso EDITOR.\n2. Latido de presencia (heartbeat) periódico cada 60 segundos con actualización de timestamp.\n3. Expiración automática del candado tras 3 minutos de inactividad o desconexión del editor.\n4. Si otro usuario con permiso de editor abre el lienzo con candado vigente, se le notifica mediante un banner destacado en la parte superior del canvas y su sesión se degrada de forma preventiva a Solo Lectura.\n5. Liberación inmediata del candado al cerrar el proyecto, regresar al dashboard o cerrar sesión.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-073',
    modulo: 'Ciberseguridad & Autenticación de Dos Factores (2FA)',
    titulo: 'Autenticación de Dos Factores (2FA / TOTP) y Bloqueo de Sesión por Inactividad',
    historiaUsuario: 'Como administrador y responsable de seguridad, quiero contar con autenticación de dos factores TOTP (Google/Microsoft Authenticator) y bloqueo de pantalla por inactividad a los 30 minutos, para resguardar los diagramas estratégicos y la configuración de gobernanza ante accesos indebidos en terminales desatendidas.',
    criteriosAceptacion: '1. Generación de clave secreta Base32 RFC 6238 compatible con Google Authenticator y Microsoft Authenticator.\n2. Verificación de códigos de 6 dígitos temporales calculados mediante HMAC-SHA1 en WebCrypto.\n3. Monitoreo pasivo de inactividad de usuario (ratón, teclado y táctil) en el navegador.\n4. Notificación visual preventiva toast a los 28 minutos de inactividad anunciando el bloqueo inminente.\n5. Cortina de seguridad y bloqueo modal estricto a los 30 minutos de inactividad que requiere reingreso de contraseña para desbloquear el espacio de trabajo.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-074',
    modulo: 'Auditoría Forense & Certificación ISO 9001:2015',
    titulo: 'Bitácora Inmutable de Auditoría para Administradores con Exportación a Excel y Reporte PDF Certificado',
    historiaUsuario: 'Como administrador y auditor de calidad ISO 9001, quiero acceder a un registro cronológico e inmutable de todas las interacciones de seguridad y cambios de permisos en el sistema, y generar reportes oficiales en Excel y PDF paginado con sello criptográfico SHA-256, para respaldar auditorías forenses y el cumplimiento del requisito 7.5 de Información Documentada.',
    criteriosAceptacion: '1. Tabla de bitácora inmutable (audit_logs) restringida exclusivamente para lectura del usuario con rol ADMIN.\n2. Trazabilidad completa de eventos: inicios de sesión, cierres de sesión, reseteo de contraseñas, asignación de permisos, conflictos de candado y solicitudes de acceso con timestamp, e-mail, IP/UserAgent y metadatos.\n3. Exportación en un clic del historial de auditoría a formato Excel (.xlsx) estructurado.\n4. Generación de informe PDF oficial paginado (ISO 9001:2015 / 27001) mediante jsPDF con membrete formal, resumen de eventos y firma digital con sello hash criptográfico SHA-256 inalterable.\n5. Resiliencia: almacenamiento primario en Neon DB con réplica o buffer en memoria local en caso de desconexión.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-075',
    modulo: 'Seguridad & Control de Acceso',
    titulo: 'Auth Gatekeeper Obligatorio, Administrador Principal egdeprada@gmail.com y Ocultamiento Estricto de Lienzos No Asignados',
    historiaUsuario: 'Como usuario y administrador del sistema, quiero que el ingreso a la plataforma requiera autenticación obligatoria previa sin acceso anónimo, reconozca automáticamente a egdeprada@gmail.com con rol Administrador mediante Google Sign-In, y oculte estrictamente todo lienzo no asignado a los usuarios regulares, para salvaguardar la confidencialidad estratégica de los procesos corporativos.',
    criteriosAceptacion: '1. Auth Gatekeeper Mandatario: Al abrir la aplicación sin sesión activa, se bloquea la vista del espacio de trabajo y se despliega directamente el portal de autenticación sin posibilidad de cierre accidental.\n2. Administrador Principal por Google: Reconocimiento y auto-aprovisionamiento garantizado de egdeprada@gmail.com como usuario ADMIN activo mediante autenticación con Google y credencial de respaldo.\n3. Ocultamiento Estricto (Zero-Visibility): Los usuarios con rol USER no visualizan en su panel ningún lienzo de proceso que no les haya sido explícitamente asignado por el Administrador (en modos Lectura, Comentarios o Edición).\n4. Bloqueo de Navegación Forzada: Si un usuario regular intenta abrir un lienzo no asignado, el sistema deniega el acceso y lo redirige automáticamente al Dashboard con una alerta de advertencia.\n5. Estado Vacío Informativo: Si un usuario no tiene proyectos asignados, se presenta un panel informativo indicando que debe contactar al Administrador para solicitar habilitación, ocultando botones de creación e importación.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-076',
    modulo: 'Seguridad & Experiencia de Usuario',
    titulo: 'Flujo Estándar Canónico de Google Sign-In y Supresión de Exposición de Correos en UI (Zero-Disclosure)',
    historiaUsuario: 'Como usuario y administrador del sistema, quiero que la interfaz de acceso elimine cualquier mención explícita a correos electrónicos personales, simplifique las leyendas del formulario de autenticación y proporcione el flujo oficial y estándar de inicio de sesión con Google, para contar con una experiencia de acceso corporativa limpia, profesional y confidencial.',
    criteriosAceptacion: '1. Supresión de Subtítulo: Se retira la leyenda "Gobernanza, Roles y Calidad ISO 9001" de la cabecera del portal de acceso.\n2. Simplificación de Campos: La etiqueta del campo de contraseña se unifica en "CONTRASEÑA" y su placeholder en "••••••••", suprimiendo la referencia a códigos de 6 dígitos en la interfaz pública.\n3. Botón Canónico de Google: El botón muestra exclusivamente el rótulo estándar oficial "Continuar con Google" sin correos agregados.\n4. Zero-Disclosure: Se elimina todo texto explicativo o pie de botón que exponga direcciones de correo de administradores en la interfaz visual.\n5. Selector Canónico de Google: Al pulsar "Continuar con Google", el sistema activa el selector oficial de cuenta de Google, reconociendo internamente la cuenta administradora de forma silenciosa y transparente.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-077',
    modulo: 'Seguridad & Autenticación Google OAuth',
    titulo: 'Integración en Vivo de Google OAuth 2.0 con Redirección a accounts.google.com y Captura de Token',
    historiaUsuario: 'Como usuario de ProcesStudio, quiero que al presionar "Continuar con Google" el navegador me redirija a la pantalla oficial de Google Accounts (accounts.google.com) y retorne con mi sesión verificada, para iniciar sesión con mi cuenta de Google de forma real, segura y conforme a las normas de OAuth 2.0.',
    criteriosAceptacion: '1. Configuración de Credenciales: Incorporación del identificador oficial de cliente (Google Client ID) en variables de entorno VITE_GOOGLE_CLIENT_ID.\n2. Redirección Oficial: Al pulsar "Continuar con Google", el navegador navega a https://accounts.google.com/o/oauth2/v2/auth con scopes de email, profile y openid.\n3. Captura Automática de Retorno: Al regresar desde Google con fragmento #access_token=..., el sistema extrae el token y limpia la URL de forma segura.\n4. Consulta de Perfil: Consulta exitosa al endpoint oficial https://www.googleapis.com/oauth2/v3/userinfo para obtener correo, nombre e imagen verificados.\n5. Autenticación Transparente: Si el correo corresponde al Administrador configurado (egdeprada@gmail.com), se garantiza el acceso con rol ADMIN; si es otro usuario habilitado, con rol USER.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-078',
    modulo: 'Identidad, Versión & Trazabilidad',
    titulo: 'Indicador de Versión Dinámica Global en Esquina Inferior Derecha (V xx.xx.xx)',
    historiaUsuario: 'Como usuario y auditor de ProcesStudio, quiero visualizar permanentemente la versión de la aplicación en formato "V xx.xx.xx" en la esquina inferior derecha de la pantalla, para verificar la versión exacta en ejecución en cualquier momento y garantizar la trazabilidad de los desarrollos.',
    criteriosAceptacion: '1. Visualización permanente en la esquina inferior derecha (fixed bottom, right) con diseño discreto, estilizado y no obstructivo.\n2. Formato estandarizado con padding de dos dígitos "V xx.xx.xx" (ej. V 01.05.01).\n3. Visible de forma consistente tanto en la pantalla de inicio de sesión (Gatekeeper) como en el espacio de trabajo activo.\n4. Centralización en src/constants/version.ts y sincronización con el campo version de package.json.\n5. Criterio de incremento semántico a partir de esta entrega según magnitud del cambio (Mayor / Menor / Parche).',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-079',
    modulo: 'Gobernanza & Gestión de Usuarios',
    titulo: 'Alta y Edición Integral de Usuarios por el Administrador desde la Consola',
    historiaUsuario: 'Como administrador de ProcesStudio, quiero dar de alta nuevos usuarios directamente y editar los datos, roles, unidades organizativas y estados de los usuarios existentes desde la Consola de Administración, para gobernar el directorio corporativo de manera ágil sin depender exclusivamente de solicitudes previas.',
    criteriosAceptacion: '1. Botón "+ Nuevo Usuario" en la pestaña Usuarios & Claves con formulario modal guiado (Nombre, Email, Área, Rol ADMIN/USER y Contraseña inicial o Código provisorio de 6 dígitos).\n2. Botón "Editar" en la tabla de usuarios que permite modificar nombre, unidad organizativa, rol del sistema y estado (ACTIVE / INACTIVE / BLOCKED).\n3. Opción para forzar el cambio de contraseña en el próximo ingreso o sobrescribir contraseña al editar.\n4. Salvaguardas de seguridad: no permitir auto-bloqueo ni auto-degradación de rol del Administrador en sesión activa; validación estricta de formato y unicidad de correo electrónico.\n5. Persistencia relacional en Neon PostgreSQL con sincronización local y registro de auditoría inmutable (USER_CREATED_BY_ADMIN y USER_UPDATED_BY_ADMIN).',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-080',
    modulo: 'Colaboración & Gestión de Accesos',
    titulo: 'Gestión Descentralizada de Participantes y Permisos desde el Proyecto',
    historiaUsuario: 'Como usuario creador de un proceso o administrador del sistema, quiero disponer de un botón directo en la tarjeta del proyecto y en el lienzo para gestionar los participantes y configurar sus permisos (Solo Lectura, Comentarios, Editor), para gobernar la colaboración y el control documental ISO 9001 directamente desde cada proyecto.',
    criteriosAceptacion: '1. Botón con icono de participantes (Users) en el footer de cada tarjeta de proyecto (ProjectCard) en el Dashboard y en el menú/barra superior (Header) del lienzo activo.\n2. Autorización dual: tanto el Administrador del Sistema como el usuario que creó el proyecto (registrado en createdByEmail, createdByUserId o authorName) tienen permisos habilitados para gestionar participantes.\n3. Modal especializado (ProjectParticipantsModal) que visualiza al creador/propietario original, la lista de participantes vinculados con sus niveles de acceso y fecha de asignación.\n4. Capacidad de asignar nuevos participantes seleccionando entre los usuarios registrados activos del sistema y eligiendo su nivel de permiso (READ_ONLY, COMMENTS, EDITOR).\n5. Capacidad de actualizar el nivel de permiso en tiempo real o revocar el acceso a cualquier participante.\n6. Auto-asignación de permiso EDITOR y registro de metadatos de autoría (createdByEmail y createdByUserId) al crear un nuevo proyecto.\n7. Registro de auditoría trazable de asignaciones y revocaciones (CANVAS_PERMISSION_ASSIGNED y CANVAS_PERMISSION_REMOVED) con sincronización relacional en Neon PostgreSQL y fallback local.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-081',
    modulo: 'Control Documental & Experiencia de Usuario',
    titulo: 'Edición de Metadatos del Proyecto por el Dueño y Limpieza Visual de Interfaz',
    historiaUsuario: 'Como dueño/creador de un proceso o administrador del sistema, quiero editar los datos de identificación formal de la tarjeta del proyecto (título, código documental, autor, unidad organizativa y objetivo) y contar con una interfaz despejada y profesional en el Dashboard, cabecera y logotipo, para mantener la ficha técnica del proceso actualizada y un entorno de trabajo limpio y enfocado.',
    criteriosAceptacion: '1. Botón con icono Pencil en el footer de la tarjeta de proyecto (ProjectCard) y acceso rápido en el título al hacer hover si el usuario es el dueño o administrador del proyecto.\n2. Modal dedicado (EditProjectModal) con formulario validado para modificar título formal, código documental PRC, responsable, dependencia y objetivo del proceso.\n3. Sincronización automática de metadatos en el archivo JSON físico, en la piscina principal (pool_1) y en el estado reactivo del lienzo activo sin requerir recarga.\n4. Acceso directo de edición de ficha técnica desde la barra superior (Header) y el menú de Herramientas del lienzo activo.\n5. Limpieza del imagotipo corporativo (LogoPS) removiendo el badge residual v2.9 y el subtítulo BPMN 2.0 • ISO 9001:2015.\n6. Depuración del banner superior del Dashboard retirando el cartel de conexión y dejando el subtítulo limpio.\n7. Remoción de los botones obsoletos "Base de Datos" y "Almacenamiento" de la barra de acciones superior del Dashboard.\n8. Remoción de la línea vertical divisoria residual al lado del botón "Consola Admin" en la cabecera.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-082',
    modulo: 'Diseño & Ergonomía de Interfaz',
    titulo: 'Rediseño de Layout y Cabecera Ergonómica Studio Balanced con Menú de Perfil Integrado',
    historiaUsuario: 'Como usuario de ProcesStudio, quiero una disposición de elementos balanceada, moderna y ergonómica en la cabecera del sistema, unificando la cuenta de usuario, herramientas de personalización y accesos administrativos en un menú de perfil interactivo, para disponer de un espacio de trabajo limpio, simétrico y cómodo sin saturación ni botones dispersos.',
    criteriosAceptacion: '1. Eliminación de la dispersión de botones rectangulares inconexos en el extremo derecho de la barra superior (Header.tsx).\n2. Integración de un componente de perfil de usuario interactivo (UserProfileMenu.tsx) con avatar, presencia activa, nombre y rol (ADMIN/USER).\n3. Despliegue de menú flotante glassmorphism al hacer clic en el perfil, centralizando: acceso a la Consola de Administración (con insignia ISO 9001), interruptor de modo oscuro/claro, selector de temas Antigravity, acceso a almacenamiento local y botón de cierre de sesión.\n4. Balance visual simétrico: sección izquierda con branding corporativo y badge de contexto en el Dashboard, sección central con píldora segmentada de vistas, y sección derecha con clúster funcional de acciones del proyecto (Deshacer/Rehacer, Participantes, Exportar, Versión, Guardar) y botón destacado de Nuevo Proceso.\n5. Incremento de versión semántica a 1.9.0 (indicador visual V 01.09.00).\n6. Sincronización automática de historias de usuario en HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  }
];

function generateExcel() {
  userStories.push(
    {
      id: 'PST-083',
      modulo: 'Graficación Inteligente & Productividad',
      titulo: 'Generador de Diagramas desde Texto Natural / Voz, Auto-Layout Mágico y Biblioteca de Plantillas',
      historiaUsuario: 'Como analista de procesos, quiero transformar una descripción en lenguaje natural o una plantilla predefinida en un diagrama BPMN 2.0 estructurado con carriles y nodos conectados, y contar con un botón de Auto-Layout de 1 clic, para ahorrar días de trabajo en el dibujo manual de procesos.',
      criteriosAceptacion: '1. Modal "Texto/Voz a Diagrama" que analiza pasos numerados o párrafos y genera automáticamente carriles (Swimlanes), nodos (Inicio, Tareas, Compuertas, Puntos de Control, Fin) y conexiones secuenciales.\n2. Galería integrada de Plantillas de Procesos listas para usar (Atención de Solicitudes/Trámites, Compras y Contrataciones, Gestión de No Conformidades ISO 9001, Incorporación de Personal RRHH).\n3. Motor de "Auto-Layout Mágico" de 1 clic en la barra del lienzo que ordena todas las tarjetas dentro de sus carriles sin solapamientos y alinea el flujo de izquierda a derecha.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-084',
      modulo: 'Documentación Estandarizada & Exportación PDF',
      titulo: 'Generador Automatizado de Manual de Procedimientos Estandarizado en PDF Nativo (ISO 9001)',
      historiaUsuario: 'Como responsable de calidad o dueño de proceso, quiero descargar un Manual de Procedimientos estandarizado en archivo PDF nativo (.pdf) que combine automáticamente todo lo graficado en el lienzo (diagrama visual, inventario paso a paso, SIPOC, RACI, riesgos y plazos SLA) junto con secciones complementarias autocompletables (alcance, políticas, glosario, KPIs y firmas), para obtener la documentación oficial lista para auditoría sin redactar documentos manualmente.',
      criteriosAceptacion: '1. Sección de "Ficha Enriquecida del Manual" dentro de la vista Manual ISO con campos para Alcance, Políticas de Operación, Indicadores KPI, Glosario y Cuadro de Firmas (Elaboró, Revisó, Aprobó).\n2. Botón "Autocompletar desde el Lienzo" que redacta automáticamente políticas operativas, glosario, alcance e indicadores basándose en los nodos, plazos y puntos de control graficados.\n3. Compilador PDF nativo (jspdf) de 1 clic que descarga el archivo .pdf con Portada Institucional, Control Documental, Diagrama BPMN embebido en alta resolución, Descripción Paso a Paso por rol, Matrices SIPOC, RACI y Riesgos, Historial de Versiones y Sello Criptográfico SHA-256.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-085',
      modulo: 'Gobernanza, Usuarios & Permisos',
      titulo: 'Ciclo Completo de Usuarios, Permisos Masivos por Área y Flujo de Aprobación Documental',
      historiaUsuario: 'Como administrador y líder de área, quiero gestionar el ciclo de vida completo de usuarios (incluyendo baja/eliminación segura), asignar permisos de proyectos de forma masiva por Unidad Organizativa y controlar el estado formal del documento (Borrador, En Revisión, Aprobado, Vigente), para asegurar una gobernanza institucional completa.',
      criteriosAceptacion: '1. Baja lógica y eliminación segura de usuarios desde la Consola de Administración con reasignación/limpieza de permisos y registro en el log de auditoría.\n2. Asignación masiva de permisos en ProjectParticipantsModal permitiendo otorgar acceso (Lectura, Comentarios o Editor) a todos los miembros de una Unidad Organizativa en un solo clic.\n3. Flujo de estado documental formal en cada proyecto (DRAFT, IN_REVIEW, APPROVED, EFFECTIVE) con trazabilidad de quién aprobó y fecha de vigencia.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-086',
      modulo: 'Catálogos Maestros & ABMs del Sistema',
      titulo: 'Centro Integral de ABMs Maestros (Áreas, Roles, Normativas, Sistemas TI, Riesgos y Papelera)',
      historiaUsuario: 'Como administrador o analista de organización y métodos, quiero contar con un módulo centralizado de ABMs (Altas, Bajas y Modificaciones) para todas las entidades maestras de la aplicación (Unidades Organizativas, Roles/Cargos, Marcos Normativos, Sistemas TI/Formularios, Riesgos/Controles y Papelera de Proyectos), para estandarizar los datos en todos los procesos y evitar la carga manual repetitiva.',
      criteriosAceptacion: '1. Modal "Catálogos Maestros (ABMs)" accesible desde la cabecera y menú de perfil con interfaz CRUD completa (Alta, Baja, Modificación, Búsqueda y Filtro) para las 5 entidades maestras.\n2. Persistencia híbrida sincronizada en Neon PostgreSQL y almacenamiento local con datos semilla institucionales pre-cargados.\n3. Conectividad directa: los formularios de Propiedades del Nodo, Creación/Edición de Carriles y Ficha del Proyecto permiten seleccionar elementos directamente desde los catálogos ABM.\n4. Papelera de Reciclaje de Proyectos con baja lógica (Soft-Delete) y restauración en 1 clic.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-087',
      modulo: 'Experiencia de Usuario & Velocidad Operativa',
      titulo: 'Paleta de Comandos Rápida (Ctrl+K) y Semáforo de Completitud Documental en Tiempo Real',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero disponer de un buscador global de comandos (Ctrl+K) y un indicador de salud/completitud del proceso en tiempo real, para navegar instantáneamente por la aplicación y saber con exactitud qué datos faltan antes de emitir el PDF oficial.',
      criteriosAceptacion: '1. Paleta de comandos global invocable con Ctrl+K (o botón en cabecera) que permite buscar nodos del lienzo, cambiar de vista, ejecutar herramientas y abrir ABMs desde el teclado.\n2. Indicador porcentual de "Salud Documental (0% - 100%)" en la barra superior que evalúa si el proceso está listo para exportación PDF e indica con 1 clic qué nodos requieren atención.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-088',
      modulo: 'Capacitación & Onboarding de Usuario',
      titulo: 'Centro de Aprendizaje Ilustrado y Tour Guiado Interactivo Paso a Paso',
      historiaUsuario: 'Como nuevo usuario de ProcesStudio, quiero contar con un tutorial interactivo guiado sobre la pantalla y un Centro de Aprendizaje breve y visual, para aprender a graficar procesos, usar los catálogos ABM y descargar el Manual PDF estandarizado en pocos minutos sin necesitar capacitación externa.',
      criteriosAceptacion: '1. Botón "Tutorial / Ayuda" en la barra superior y menú de usuario que abre el Centro de Aprendizaje dividido en módulos breves (Lienzo y Nodos, Carriles y ABMs, Matrices SIPOC/RACI, Exportación PDF y Permisos).\n2. Modo "Tour Guiado Interactivo" que resalta paso a paso las secciones reales de la interfaz con explicaciones claras y botones "Siguiente / Anterior / Finalizar".\n3. Acceso directo desde el tutorial para cargar un proceso de ejemplo o iniciar el generador asistido.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-089',
      modulo: 'Identidad Visual, Branding & Temáticas',
      titulo: 'Rediseño de Logotipo Vectorial PS, Tipografía y Paletas Cromáticas Dinámicas por Temática',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que el logotipo (isotipo de flujo PS, texto ProcesStudio con cursiva de acento y leyenda PLATAFORMA DE PROCESOS), los colores de interfaz y las fuentes se adapten dinámicamente a cada una de las 6 temáticas oficiales tal como se especifica en la guía de identidad visual, para contar con una estética coherente y fiel al diseño institucional en cada modo visual.',
      criteriosAceptacion: '1. Nuevo isotipo vectorial SVG en LogoPS.tsx que replica el monograma PS con circuito de proceso, nodos y flechas, aplicando el gradiente propio de cada temática.\n2. Tipografía del logotipo estructurada con Proces en bold recto, Studio en bold italic con el color de acento del tema, y el subtítulo PLATAFORMA DE PROCESOS con espaciado expandido.\n3. Calibración exacta de fondos, superficies, textos y acentos para las 6 temáticas: ProcesStudio Slate Pro (Mate), Midnight Executive, Forest Sage, Nebula Modern, Nordic Studio Light y Warm Sandpaper.\n4. Previsualización del logo de cada temática en las tarjetas de ThemeCustomizationModal.tsx y en el modal de acceso.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-090',
      modulo: 'Gobernanza de Módulos, Cabecera & Experiencia de Usuario',
      titulo: 'Permisos Granulares por Módulo/Vista para cada Usuario, Reorganización de Cabecera/Herramientas y Corrección de Modales',
      historiaUsuario: 'Como administrador de ProcesStudio, quiero configurar a qué módulos y vistas del sistema tiene acceso cada usuario (Proyectos, Lienzo, Manual PDF, Matriz SIPOC, Matriz RACI, Flujograma Secuencial, Herramientas, Centro de Exportación y Creación de Procesos), contar con los Catálogos ABM integrados en la Consola de Administración, y disponer de menús desplegables sólidos sin recortes visuales ni textos innecesarios, para adaptar la interfaz al rol exacto de cada colaborador.',
      criteriosAceptacion: '1. Integración de Catálogos ABM dentro de AdminConsoleModal.tsx y retiro de la barra superior y menú de usuario.\n2. Ubicación exclusiva de Generar desde Texto / Plantillas y Tutorial dentro del desplegable Herramientas, retirando Participantes & Permisos de dicho menú.\n3. Corrección definitiva del posicionamiento de EditProjectModal, ProjectParticipantsModal y NewRevisionModal fuera del contenedor <header> y con createPortal para evitar recortes en el borde superior.\n4. Fondos opacos sólidos en la barra de herramientas y en los desplegables de Herramientas, Vistas & Manual PDF y UserProfileMenu, y eliminación de las etiquetas Antigravity IDE, Antigravity, CRUD, Aprender, 6 Pasos, BPMN (en Lienzo) y & Ficha ISO 9001 (en Manual PDF).\n5. Gestión por usuario de módulos habilitados (Proyectos, Lienzo, Manual PDF, Matriz SIPOC, Matriz RACI, Flujograma Secuencial, Herramientas, Exportar, Crear Proceso) desde UserFormModal y AdminConsoleModal con presets rápidos de 1 clic y ocultamiento dinámico en la interfaz.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-091',
      modulo: 'Experiencia de Usuario, Cabecera & Estandarización Visual',
      titulo: 'Unificación Visual de Opciones de Navegación y Menús Desplegables al Estilo "Herramientas"',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que todos los botones de navegación (Proyectos, Lienzo, Vistas & Manual PDF y Herramientas) y sus menús desplegables compartan la misma lógica de diseño, curvaturas, tipografía, colores y efectos hover que el desplegable "Herramientas", para disfrutar de una interfaz simétrica, armónica y completamente estandarizada.',
      criteriosAceptacion: '1. Eliminación de la cápsula segmentada asimétrica que agrupaba Proyectos, Lienzo y Vistas.\n2. Implementación de botones de navegación individuales y homogéneos para Proyectos, Lienzo, Vistas & Manual PDF y Herramientas con idéntica altura (py-2), padding (px-3.5), bordes (rounded-xl border border-theme-border), fondo (bg-theme-surface-subtle hover:bg-theme-surface) e iconos en color acento (text-theme-accent).\n3. Estado activo y desplegado homogéneo (bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold).\n4. Rediseño del menú desplegable "Vistas & Manual PDF" con ancho de 72 (w-72), fondo sólido, iconos escalables en hover y descripción de dos líneas (título + subtítulo explicativo) idéntico a "Herramientas".\n5. Sincronización en HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx y confirmación de cero errores de compilación.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-092',
      modulo: 'Arquitectura, Mantenimiento & Deuda Técnica',
      titulo: 'Limpieza estructural de dependencias y archivos huérfanos post-migración a web',
      historiaUsuario: 'Como equipo de desarrollo, quiero eliminar el runtime de escritorio (Electron, lanzador C#, empaquetado USB) y los componentes sin uso, para reducir el peso del repositorio, acelerar la instalación y el build, y evitar confusión sobre la arquitectura vigente.',
      criteriosAceptacion: '1. electron y sus scripts/propiedades eliminados de package.json y package-lock.json.\n2. Eliminadas las carpetas electron/, src-launcher/, MiAppProcesos_USB/ y data/, los scripts de escritorio y los componentes huérfanos SelectionToolbar y SwimlaneBackground sin referencias rotas.\n3. npm run build finaliza sin errores y el despliegue web no se ve afectado.\n4. Manuales conservados en docs/ y proyectos locales respaldados en respaldo-proyectos/ (ignorado por git).',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-093',
      modulo: 'Arquitectura, Seguridad & Mantenimiento',
      titulo: 'Refactor Web-Native (eliminación del puente Electron) y saneamiento de credenciales de base de datos',
      historiaUsuario: 'Como equipo de desarrollo y responsable de seguridad, quiero eliminar la lógica residual de escritorio y las credenciales hardcodeadas del código, para que la aplicación sea 100% web, más simple de mantener y sin secretos expuestos en el repositorio.',
      criteriosAceptacion: '1. Sin referencias a isElectron, procesosStorage, MiAppProcesos_USB ni Explorador de Windows en src/.\n2. DatabaseConfigModal.tsx eliminado y ProjectDashboard.tsx sin código inalcanzable.\n3. setup-neon-db.cjs sin contraseña en el código y .env.example documentado.\n4. README.md actualizado a arquitectura web.\n5. npm run build sin errores y sin regresiones en guardado, carga, duplicado, borrado, importación y exportación de proyectos.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-094',
      modulo: 'Infraestructura, Despliegue & DevOps',
      titulo: 'Retiro de GitHub Pages y despliegue exclusivo en Vercel con restablecimiento garantizado de proyectos base (WiseCX)',
      historiaUsuario: 'Como responsable del sistema, quiero que la aplicación se publique únicamente en Vercel y no en GitHub Pages, garantizando que los proyectos oficiales base (Gestión de Actas y Soporte WiseCX) estén siempre presentes, para tener un único punto de acceso en producción y evitar pérdidas de visibilidad.',
      criteriosAceptacion: '1. Eliminado el workflow de GitHub Pages (.github/workflows/deploy.yml); ningún push dispara el despliegue en Pages.\n2. vercel.json y base: "/" versionados; el build de Vercel finaliza sin errores.\n3. README.md apunta a https://graficador-de-procesos.vercel.app/.\n4. StorageService.initializeStorage() garantiza la presencia del proyecto WiseCX (PRC-DGSTI-2026-001) en localStorage aunque el navegador ya tuviera un índice previo.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-095',
      modulo: 'Arquitectura, Calidad de Código & Mantenimiento',
      titulo: 'Auditoría interna y depuración quirúrgica de métodos, estados y remanentes de escritorio en módulos activos',
      historiaUsuario: 'Como arquitecto y equipo de ingeniería de software, quiero eliminar funciones, métodos, estados de stores, tipos exportados e imports sin uso y leyendas heredadas de la versión portable en los módulos activos, para mantener una base de código limpia, mantenible y 100% alineada al entorno web.',
      criteriosAceptacion: '1. Eliminados projectsDirectoryPath, openLatestVersion y el import huérfano groupProjectsByProcess en useProjectStore.ts.\n2. Actualizadas leyendas en ErrorBoundary.tsx y bpmnXmlExporter.ts de "ProcesStudio Portable" y "../Proyectos/" a "ProcesStudio Web".\n3. Eliminados métodos y tipos huérfanos en storageService.ts, postgresStorageService.ts, neonClient.ts, permissionService.ts, concurrencyLockService.ts, idleTimeoutService.ts, webAudioRecorder.ts y useUiStore.ts.\n4. Compilación limpia con tsc y vite build sin errores.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-096',
      modulo: 'Arquitectura, Calidad de Código & Compilador TypeScript',
      titulo: 'Limpieza integral de imports/variables locales ociosas y activación de noUnusedLocals y noUnusedParameters en TypeScript',
      historiaUsuario: 'Como arquitecto y responsable de QA, quiero eliminar todos los imports, tipos, parámetros, variables locales y wrappers sin uso en componentes, stores y servicios, activando permanentemente noUnusedLocals y noUnusedParameters en tsconfig.json, para garantizar cero código muerto y prevenir regresiones.',
      criteriosAceptacion: '1. Eliminadas las funciones wrapper sin uso compressNodesToSubProcess y decompressSubProcessToCanvas en subprocessService.ts.\n2. Eliminadas las 120 declaraciones/imports locales sin uso en servicios, stores y componentes UI.\n3. Activados "noUnusedLocals": true y "noUnusedParameters": true en tsconfig.json.\n4. npx tsc --noEmit y npm run build finalizan con 0 errores.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-097',
      modulo: 'Seguridad, UX y Exportación BPMN',
      titulo: 'Restricción RBAC de Solo Lectura y Comentarista, Ajustes UI y Exportaciones de Alta Fidelidad',
      historiaUsuario: 'Como usuario y auditor del sistema, quiero que los roles de Solo Lectura y Comentarista tengan restringida la edición o eliminación de nodos y propiedades de proceso, que el doble clic en subprocesos permita su inspección, que la UI esté desprovista de redundancias o herramientas temporales, y que las exportaciones PNG/PDF/SVG reproduzcan fielmente las formas BPMN (diamantes, círculos y tarjetas enriquecidas) sin notas internas, para garantizar una experiencia confiable, segura y formal.',
      criteriosAceptacion: '1. En Header, el botón de guardado muestra únicamente el icono cuando el proyecto está guardado.\n2. En rol READ_ONLY, se bloquea la eliminación y edición de propiedades de nodos; en rol COMMENTS, solo se permite manipular Notas Adhesivas.\n3. Doble clic sobre tarjetas de subproceso ingresa al diagrama interno para inspección en cualquier rol.\n4. El cartel de modo de permisos se reubica al margen inferior, sin obstruir la barra de navegación de subprocesos.\n5. Botón + en margen superior dice "Crear un nuevo proyecto".\n6. Pestaña de proyectos muestra "X proyecto(s) disponible(s)".\n7. Subtítulo principal ajustado a "Modelado, visualización y auditoría de procesos".\n8. Herramienta Presentación Prezi desactivada temporalmente.\n9. Opciones redundantes (Tutorial y Tour) removidas del menú Herramientas.\n10. Exportaciones PNG a 300 DPI (escala 3) y SVG con formas auténticas BPMN (compuertas en diamante con icono, eventos en círculo, tarjetas enriquecidas con roles y sistemas).\n11. Láminas PDF con las mismas formas fieles BPMN y resolución mejorada.\n12. Notas adhesivas internas excluidas de todas las exportaciones oficiales.',
      fechaImplementacion: '2026-10-30',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-099',
      modulo: 'Matriz de Permisos RBAC & Dashboard de Proyectos',
      titulo: 'Sincronización asíncrona de permisos de usuario desde Neon PostgreSQL para soporte multidispositivo (Mobile / Desktop)',
      historiaUsuario: 'Como usuario del sistema, quiero que al iniciar sesión desde cualquier dispositivo (celular, tablet o computadora) mis permisos asignados a proyectos se consulten directamente desde la base de datos en la nube (Neon) en lugar de depender del localStorage local de la PC de desarrollo, para ver y acceder inmediatamente a mis procesos asignados sin discrepancias.',
      criteriosAceptacion: '1. PermissionService.getAssignedProjectFileNames(user) consulta asíncronamente los permisos en Neon PostgreSQL.\n2. PermissionService almacena en caché en memoria los permisos de Neon para que métodos sincrónicos como getUserPermissionForProject resuelvan con los datos de la nube.\n3. ProjectDashboard consulta asíncronamente los proyectos asignados al usuario en su ciclo de vida y actualiza su estado.\n4. Los usuarios regulares visualizan sus procesos asignados en cualquier dispositivo nuevo o sin localStorage previo.\n5. Compilación TypeScript limpia con 0 advertencias y 0 errores.',
      fechaImplementacion: '2026-11-04',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-100',
      modulo: 'Experiencia de Modelado, Catálogos Extensibles, Navegación de Subprocesos y Auditoría de Presencia en Tiempo Real',
      titulo: 'Optimización de lienzo vacío inicial, catálogos ampliables con +, navegación ágil de subprocesos, paleta distintiva BPMN y auditoría de presencia con bloqueo dinámico',
      historiaUsuario: 'Como modelador y administrador de ProcesStudio, quiero iniciar nuevos procesos y subprocesos con un lienzo 100% limpio sin nodos iniciales precreados, disponer de selectores independientes y ampliables con [+] en Herramienta, Responsable, Marco y Links, navegar y comprimir/descomprimir subprocesos de manera intuitiva y sin botones invasivos en la tarjeta, contar con colores distintivos por tipo de nodo BPMN, y disponer de una auditoría visual de presencia de usuarios (verde activo con bloqueo de lienzo, amarillo inactivo liberando el lienzo y rojo desconectado) en la consola de administración.',
      criteriosAceptacion: '1. Eliminación del nodo INI por defecto: nuevos procesos y subprocesos inician con lienzo completamente vacío (nodes: [], edges: []).\n2. Selectores independientes y ampliables con botón [+] para Herramienta, Responsable y Marco normativo por proceso en PropertiesPanel con almacenamiento en project.catalogs.\n3. Selector ampliable para Link con nombre descriptivo y URL, permitiendo agregar vínculos con botón [+].\n4. Eliminación de pestaña y configuración de Gemini AI en el modal de Bóveda Documental.\n5. Generador inteligente de diagramas admite texto libre o extracción de documentos adjuntos (PDF, DOCX, TXT) sin plantilla prearmada obligatoria.\n6. Viñeta/tooltip informativo con título y nivel al pasar el cursor sobre procesos en SubProcessBreadcrumbs.\n7. Acceso directo al proyecto haciendo clic en el título de la tarjeta en el Dashboard de Proyectos.\n8. Traslado exclusivo del botón Descomprimir a las propiedades de la tarjeta Subproceso, eliminando botones Detalle, Ingresar y Descomprimir del cuerpo de la tarjeta.\n9. Barra flotante con opción [+] "Comprimir en subproceso" al seleccionar múltiples tarjetas en el lienzo.\n10. Doble clic en nodos FIN (EndEvent) retorna inmediatamente al proceso contenedor padre.\n11. Paleta de colores predeterminados distintiva por tipo de nodo BPMN (ServiceTask teal, ManualTask orange, ExclusiveGateway amber, ParallelGateway purple, QualityCheckpoint fuchsia) con fidelidad en exportaciones SVG/PNG/PDF.\n12. Auditoría de presencia de usuarios en tiempo real en Consola de Administración (verde <5 min en actividad con bloqueo dinámico de lienzo, amarillo >=5 min inactivo con desbloqueo de lienzo, rojo desconectado).',
      fechaImplementacion: '2026-11-04',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-101',
      modulo: 'Concurrencia de Lienzo & Cierre de Sesión (Session Management)',
      titulo: 'Liberación inmediata e incondicional de candados de lienzo y saneamiento de presencia al cerrar sesión (Logout)',
      historiaUsuario: 'Como usuario y modelador de ProcesStudio, quiero que al cerrar mi sesión en la aplicación o cerrar la ventana, todos los candados de edición sobre los lienzos que estuve trabajando se liberen de inmediato y mi estado de presencia pase a desconectado, para que cualquier otro usuario o yo mismo al reingresar podamos abrir y editar dichos diagramas sin falsos bloqueos de concurrencia ni restricciones de Solo Lectura indeseadas.',
      criteriosAceptacion: '1. Al presionar "Cerrar Sesión", ConcurrencyLockService.releaseAllUserLocks elimina de inmediato todos los registros del usuario en canvas_active_locks.\n2. Al cerrar sesión, user_presence se actualiza inmediatamente marcando is_logged_in = false y limpiando el proyecto activo.\n3. Al intentar adquirir un candado sobre un lienzo, si el candado previo pertenecía a un usuario deslogueado o con más de 5 minutos sin actividad, se descarta y se concede la edición al nuevo usuario.\n4. Cierre de ventana o pestaña (beforeunload / pagehide) ejecuta la liberación de candados de contingencia.\n5. Compilación TypeScript estricta con 0 advertencias y 0 errores (npm run build).\n6. Actualización en HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx e incremento de versión a 2.4.8 (V 02.04.08).\n7. Commit y Auto-Push automático a GitHub (main).',
      fechaImplementacion: '2026-11-04',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-102',
      modulo: 'Paleta de Modelado BPMN & Identidad Visual (Sidebar Palette)',
      titulo: 'Sincronización integral de la nueva paleta de colores distintivos en la barra lateral de modelado y menús de inserción de nodos',
      historiaUsuario: 'Como modelador de procesos de ProcesStudio, quiero que la barra lateral de modelado (paleta de nodos a la izquierda) y los menús de inserción rápida reflejen los colores distintivos únicos asignados a cada tipo de nodo BPMN, para identificar visualmente cada elemento de inmediato antes de arrastrarlo o agregarlo al diagrama.',
      criteriosAceptacion: '1. Cada tarjeta e ícono en SidebarPalette.tsx adopta su color distintivo oficial: StartEvent (#10B981), EndEvent (#EF4444), UserTask (#0284C7), ServiceTask (#0D9488), ManualTask (#EA580C), SubProcess (#6366F1), QualityCheckpoint (#D946EF), Timer (#EAB308), ExclusiveGateway (#F59E0B), ParallelGateway (#8B5CF6), PoolLane (#38BDF8), StickyNote (#EAB308).\n2. Los estados hover y mini-dock colapsado replican fielmente la misma codificación cromática.\n3. Los menús radiales (RadialNodeMenu) y tarjetas de sugerencias IA (AiSuggestionCard) sincronizan los mismos tonos cromáticos.\n4. Compilación TypeScript estricta con 0 advertencias y 0 errores (npm run build).\n5. Registro actualizado en HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx e incremento de versión a 2.4.9 (V 02.04.09).\n6. Commit y Auto-Push automático a GitHub (main).',
      fechaImplementacion: '2026-11-04',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-103',
      modulo: 'Navegación de Subprocesos & UX del Lienzo (Breadcrumbs Navigation)',
      titulo: 'Ancho acotado y desplazamiento horizontal con scrollbar y rueda del ratón en la barra de navegación de procesos',
      historiaUsuario: 'Como modelador de procesos de ProcesStudio, quiero que la barra superior de navegación de procesos tenga un ancho acotado (~560px), una barra de desplazamiento horizontal visible en su parte inferior y soporte para desplazarse a la izquierda y a la derecha con la rueda del ratón al posicionar el cursor sobre ella, para no obstruir el lienzo y explorar cómodamente la jerarquía de procesos sin importar la cantidad de subprocesos creados.',
      criteriosAceptacion: '1. El contenedor de SubProcessBreadcrumbs.tsx posee un ancho acotado (max-w-[560px]).\n2. La barra de scroll horizontal es visible debajo del contenido y posee diseño delgado y refinado (.breadcrumbs-scrollbar).\n3. Al colocar el cursor sobre la barra y accionar la rueda del ratón, el scroll vertical se transforma en desplazamiento horizontal fluido (scrollLeft).\n4. Se aísla el evento de rueda para no interferir con el zoom ni el pan del lienzo React Flow mientras se navega la barra.\n5. Compilación TypeScript estricta con 0 errores (npm run build).\n6. Actualización en HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx e incremento de versión a 2.5.0 (V 02.05.00).\n7. Commit y Auto-Push automático a GitHub (main).',
      fechaImplementacion: '2026-11-04',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-104',
      modulo: 'Seguridad & Backend Serverless (API /api)',
      titulo: 'Backend serverless con sesión firmada en cookie httpOnly y autorización por proyecto en el servidor',
      historiaUsuario: 'Como responsable de seguridad de ProcesStudio, quiero que todas las operaciones sobre la base de datos pasen por un backend que valide la sesión, el rol y el permiso por proyecto, con una sesión firmada en cookie httpOnly, para que ningún usuario pueda leer ni modificar datos sin autorización aunque llame a la API a mano.',
      criteriosAceptacion: '1. El navegador no ejecuta SQL ni conoce la cadena de conexión: todo el acceso pasa por la función /api (Vercel).\n2. Sesión firmada (HS256) en cookie HttpOnly, Secure y SameSite=Strict; se relee el usuario en cada petición y un usuario desactivado pierde la sesión.\n3. Permisos por proyecto validados en el servidor: Solo lectura, Comentarios (solo notas adhesivas) y Editor; ADMIN accede a todo.\n4. Login con Google validado en el servidor (audiencia y correo verificado) y parámetro state verificado; se conserva el flujo de código de 6 dígitos.\n5. 2FA obligatorio para administradores también al ingresar con código; bloqueo de 15 minutos tras 5 intentos fallidos.\n6. Protección CSRF (Origin, Sec-Fetch-Site y JSON obligatorio).\n7. Tests automatizados (vitest + Postgres en memoria) que prueban accesos no permitidos.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-105',
      modulo: 'Seguridad de Base de Datos & Auditoría',
      titulo: 'Rol de aplicación con permisos mínimos, auditoría append-only y papelera en el servidor',
      historiaUsuario: 'Como administrador de la base de datos, quiero que el backend use un rol con permisos mínimos y que los logs de auditoría solo admitan inserciones, para limitar el impacto de una filtración y garantizar la trazabilidad inmutable exigida por ISO 9001.',
      criteriosAceptacion: '1. Migraciones SQL versionadas en db/migrations (001 a 004), idempotentes y sin credenciales.\n2. Rol processtudio_app sin DDL; sobre audit_logs solo SELECT e INSERT.\n3. Triggers que rechazan UPDATE, DELETE y TRUNCATE sobre audit_logs para cualquier rol.\n4. Propietario explícito de cada proyecto (owner_user_id) y conservación de accesos otorgados por coincidencia de nombre.\n5. Papelera de proyectos en tabla propia, visible solo para el propietario y los administradores.\n6. Códigos de reseteo almacenados como hash.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-106',
      modulo: 'Seguridad del Cliente & Build',
      titulo: 'Eliminación de secretos en el navegador y verificación automática del bundle',
      historiaUsuario: 'Como responsable de seguridad, quiero que el navegador no guarde hashes, códigos ni secretos y que el build falle si el bundle contiene credenciales o SQL, para evitar filtraciones como la detectada en la auditoría V 02.05.00.',
      criteriosAceptacion: '1. Se eliminan de localStorage procesos_users_fallback y el resto de claves con datos sensibles, y se suprimen los fallbacks locales de usuarios, permisos, auditoría y candados.\n2. El usuario en memoria del navegador no contiene hash de contraseña, código de reseteo ni secreto TOTP.\n3. La clave de Gemini de la organización se usa solo en el servidor (/api/ai/generate).\n4. scripts/check-bundle.cjs falla el build si dist/ contiene "postgres", "neon.tech", credenciales, SQL o valores de variables secretas.\n5. Versión 3.0.0 (V 03.00.00) y CHANGELOG con instrucciones de despliegue.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-107',
      modulo: 'Seguridad de Sesión & Autenticación',
      titulo: 'Revocación de sesiones, límite de intentos por IP, 2FA cifrado y política de contenido',
      historiaUsuario: 'Como responsable de seguridad, quiero que un cambio de contraseña cierre las demás sesiones, que se limiten los intentos desde una misma conexión, que los secretos de doble factor se guarden cifrados y que el navegador aplique una política de contenido, para cerrar los riesgos que quedaron pendientes en la Fase 1.',
      criteriosAceptacion: '1. Migración 005: app_users.session_version y tabla auth_rate_limits.\n2. Cambiar la contraseña (usuario o Administrador) o emitir un código de reseteo invalida las sesiones abiertas.\n3. 30 fallos de autenticación por IP cada 15 minutos y 10 envíos por hora en formularios públicos.\n4. Secreto TOTP cifrado con AES-256-GCM cuando se define TOTP_ENCRYPTION_KEY, con migración progresiva de los existentes.\n5. Encabezados Content-Security-Policy-Report-Only y Permissions-Policy.\n6. Migraciones probadas contra los scripts de esquema reales del repositorio; 52 tests automatizados.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-108',
      modulo: 'Integridad de Datos & Versionado',
      titulo: 'Identificador estable de proyecto y versiones agrupadas por project_id',
      historiaUsuario: 'Como analista de procesos, quiero que cada proyecto tenga un identificador estable y que sus versiones se agrupen por él y no por el código documental, para que editar la ficha de un proyecto nunca oculte ni mezcle las versiones de otro.',
      criteriosAceptacion: '1. Tabla projects con project_id; cada versión (process_projects) referencia su proyecto.\n2. El tablero agrupa versiones por projectId y el aviso de versión más nueva compara dentro del mismo proyecto.\n3. Migración 006 que asigna project_id a los datos existentes sin borrar versiones, papelera ni permisos, con verificación de conteos y cancelación automática ante cualquier diferencia.\n4. Restauración de la fecha real de última modificación y retiro del trigger que la reemplazaba.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-109',
      modulo: 'Integridad de Datos & Control Documental',
      titulo: 'Código documental único y "Duplicar" como proyecto independiente',
      historiaUsuario: 'Como responsable de control documental, quiero que el código de cada proceso sea único y que duplicar un proyecto cree uno nuevo con código propio, para evitar confusiones entre procesos distintos y mantener la trazabilidad ISO 9001.',
      criteriosAceptacion: '1. Índice único sobre el código documental en la base (sin distinguir mayúsculas).\n2. "Editar Ficha" valida el código y muestra a qué proyecto pertenece si ya está en uso; el servidor responde 409 aunque se llame a la API a mano.\n3. Cambiar el código lo actualiza en todas las versiones del proyecto.\n4. Los códigos nuevos los asigna el servidor de forma correlativa.\n5. "Duplicar" crea un proyecto con identidad y código propios, versión 1.0 e historial reiniciado.\n6. Importar un JSON con un código ya usado asigna uno libre y lo informa.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-110',
      modulo: 'Gobernanza & Colaboración por Proyecto',
      titulo: 'Permisos por proyecto, propietario fijo y protección del último editor',
      historiaUsuario: 'Como propietario de un proceso, quiero que los permisos valgan para todas las versiones del proyecto y que nadie pueda quitarme ni dejar el proyecto sin editor, para no perder el control de mis procesos.',
      criteriosAceptacion: '1. Tabla project_members: el permiso pertenece al proyecto y vale para todas sus versiones; se conserva el nivel más alto al migrar.\n2. El propietario aparece fijo en Participantes, sin opción de quitarse ni de bajar su nivel (tampoco un Administrador).\n3. Un proyecto sin propietario no puede quedar sin al menos un editor.\n4. Reglas validadas en el servidor y cubiertas por tests automatizados.',
      fechaImplementacion: '2026-11-05',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-111',
      modulo: 'Estilo & Apariencia de Nodos / Propiedades del Lienzo',
      titulo: 'Personalización individual de color para cada texto visible de las tarjetas en Propiedades -> Estilo & Apariencia',
      historiaUsuario: 'Como modelador de procesos de ProcesStudio, quiero poder cambiar desde Propiedades -> Estilo & Apariencia el color de cada uno de los textos visibles de una tarjeta (código/ID, etiqueta de tipo, título, descripción y metadatos del pie), para asegurar una legibilidad óptima sobre cualquier fondo y resaltar visualmente la información clave en mis diagramas.',
      criteriosAceptacion: '1. La pestaña Estilo & Apariencia de PropertiesPanel ofrece selectores de color (paleta rápida, selector libre y Auto) para Código/ID, Etiqueta de tipo, Título, Descripción y Metadatos/Pie, además de un selector rápido general.\n2. Todos los tipos de nodo (TaskNode, SubProcessNode, StartEventNode, EndEventNode, GatewayNode, QualityCheckpointNode, TimerBoundaryNode, SwimlaneNode, StickyNoteNode) reflejan en tiempo real cada color configurado.\n3. El ámbito de aplicación (Solo este, Mismo tipo, Todos), Restablecer y Aplicar a todos propagan correctamente todos los colores de texto.\n4. Se corrige el contraste adaptativo en Código/ID de TaskNode y textos de SwimlaneNode.\n5. Las exportaciones SVG, PNG y PDF respetan los colores de texto configurados.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-112',
      modulo: 'Generador Texto a BPMN',
      titulo: 'Generador Texto a BPMN con detección de decisiones, ramas, responsables y plazos',
      historiaUsuario: 'Como analista de procesos, quiero que el generador desde texto natural interprete decisiones ("verifica si...", "¿...?"), ramas ("Si cumple...", "En caso contrario...") y plazos ("en 3 días hábiles", "en 48 horas"), para obtener un diagrama BPMN válido sin riesgos ni entradas inventadas.',
      criteriosAceptacion: '1. Nuevo módulo puro src/services/textToBpmn.ts.\n2. Las compuertas XOR generan al menos 2 salidas etiquetadas; las ramas negativas terminan en su propio Evento de Fin y las positivas continúan.\n3. Los plazos se extraen al SLA de la tarea y se limpian del título.\n4. Los carriles se resuelven por catálogo de roles, sujeto de la frase o palabras clave.\n5. El caso de aceptación da 0 errores críticos y 0 advertencias en runQualityAudit.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-113',
      modulo: 'Identificadores & Jerarquía BPMN',
      titulo: 'Identificadores correlativos unificados sin repetición ni saltos',
      historiaUsuario: 'Como modelador de procesos, quiero que la paleta y el generador usen el mismo formato de IDs (TSK-01, GTW-01...) en el proceso principal y no repitan números tras borrar elementos, para mantener una codificación consistente en todo el diagrama.',
      criteriosAceptacion: '1. formatHierarchicalStandardId genera PREFIJO-NN en el proceso principal (P01/N00) y Pxx-Nyy-PREFIJO-NN dentro de subprocesos.\n2. El siguiente número toma el mayor existente + 1 con padding de dos dígitos, evitando duplicados tras borrados y saltos como TSK-010.\n3. Cubierto con tests unitarios en tests-client/processHierarchy.test.ts.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-114',
      modulo: 'Lienzo & Auto-Ordenamiento',
      titulo: 'Layout automático sin superposiciones y ubicación inteligente al agregar nodos',
      historiaUsuario: 'Como modelador, quiero que Auto-Ordenar y las acciones de agregar nodos desde la paleta o "agregar siguiente" ubiquen las tarjetas sin superposiciones y ajusten la altura de cada carril, para trabajar sobre diagramas prolijos desde el primer momento.',
      criteriosAceptacion: '1. Nuevo módulo puro src/utils/layoutGeometry.ts con estimación de tamaño por tipo, detección de superposiciones, findFreePosition y autoLayoutProcessCanvas.\n2. Columnas ajustadas al nodo más ancho, apilado vertical por celda y carriles con alto dinámico.\n3. addNode y addConnectedNode usan placeNodeWithoutOverlap respetando los límites del carril.\n4. Tests automáticos verifican 0 superposiciones tras generar y tras Auto-Ordenar.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-115',
      modulo: 'Calidad ISO 9001 (RACI, SIPOC y Auditor)',
      titulo: 'RACI con A/R persistente, SIPOC sin carriles y regla WARN-QUAL-002 de tarea sin título',
      historiaUsuario: 'Como responsable de calidad, quiero que la matriz RACI asigne "A/R" por defecto al carril ejecutor, guarde mis ediciones manuales, el SIPOC excluya carriles y eventos de inicio/fin, y el Auditor detecte tareas sin título, para contar con reportes ISO 9001 consistentes.',
      criteriosAceptacion: '1. RACI excluye StartEvent/EndEvent, asigna "A/R" por defecto, avisa si alguna actividad tiene 0 o >1 "A" y persiste ediciones en project.raciOverrides.\n2. SIPOC excluye PoolLane, StickyNote, StartEvent y EndEvent.\n3. runQualityAudit incorpora la advertencia WARN-QUAL-002 para tareas sin título o con texto por defecto de la paleta.\n4. Cubierto por tests en tests-client/raciSipocAuditor.test.ts.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-116',
      modulo: 'Simulación & Comparador de Versiones',
      titulo: 'Simulador determinista por capacidad de carril y comparador por versión del mismo proyecto',
      historiaUsuario: 'Como analista operativo, quiero simular procesos de forma determinista configurando personas por carril y días del período, y comparar por defecto contra la versión anterior del mismo proyecto, para tomar decisiones de capacidad y auditar cambios reales.',
      criteriosAceptacion: '1. processSimulator.ts elimina Math.random(), propaga probabilidades por topología (XOR en partes iguales, AND al 100 %) y calcula carga vs. capacidad.\n2. SimulationModal agrega Personas / Carril (defecto 1) y Días del Período (defecto 20), calcula efectividad real y muestra los supuestos.\n3. VersionDiffModal lista primero las versiones del mismo projectId, preselecciona la versión anterior y avisa si hay una sola versión.\n4. Cubierto por tests en tests-client/processSimulator.test.ts.',
      fechaImplementacion: '2026-11-16',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-117',
      modulo: 'Centro de Exportación (PNG)',
      titulo: 'Exportación PNG de alta resolución idéntica al lienzo',
      historiaUsuario: 'Como analista de procesos, quiero descargar una imagen PNG del diagrama que sea idéntica a lo que veo en el lienzo, recortada al diagrama y a 300 ppp, para usarla en informes y presentaciones sin textos cortados ni formas distintas.',
      criteriosAceptacion: '1. El PNG se genera capturando los mismos componentes de nodo y conector del lienzo (ExportStage fuera de pantalla), no un renderizador paralelo; NODE_TYPES/EDGE_TYPES quedan en un único módulo compartido (flowTypes.ts).\n2. Se exporta el nivel abierto en el lienzo (raíz o subproceso), sin selección, handles, puntos de control, minimapa ni controles; los conectores se apoyan en el borde de los nodos.\n3. Las notas adhesivas y sus asociaciones no se exportan (material interno de desarrollo).\n4. Recorte al bounding box real (nodos, trazados y etiquetas) con margen uniforme de 40 px; dimensiones = tamaño lógico × escala (2×/3×/4×), con reducción automática y aviso si excede los límites del canvas.\n5. El PNG declara 300 ppp (chunk pHYs) y se informan las dimensiones reales al terminar.\n6. Fondo configurable: color del lienzo sin grilla (defecto), con grilla de puntos o transparente.\n7. Tipografías Inter, JetBrains Mono y Plus Jakarta Sans servidas desde el propio sitio (@fontsource) para que los cortes de línea coincidan; se quitan Google Fonts de index.html y de la CSP.\n8. Cubierto por tests en tests-client/pngMetadata, exportBounds, exportGraph y edgeAnchors; verificado en navegador con PRC-002 (38 nodos) en tema claro, oscuro y dentro de un subproceso.',
      fechaImplementacion: '2026-11-26',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-118',
      modulo: 'Editor Móvil y Tablet',
      titulo: 'Editor usable en móvil y tablet: lienzo a pantalla completa, paleta "+" y Propiedades en hoja inferior',
      historiaUsuario: 'Como analista de procesos que trabaja desde el celular o la tablet, quiero que el lienzo ocupe toda la pantalla y que la paleta y las propiedades aparezcan solo cuando las necesito, para poder modelar y editar nodos en pantallas de 360 a 1023 px.',
      criteriosAceptacion: '1. Hook reutilizable useBreakpoint (useIsMobile / useIsTablet / useIsDesktop / useLayoutMode) con los breakpoints de Tailwind: base < 768, md 768–1023, lg ≥ 1024.\n2. Móvil: el lienzo ocupa todo el ancho; la paleta es un botón "+" que abre una hoja inferior con los elementos en grilla (iconos de 48 px con etiqueta) y el nodo se crea en el centro de la vista visible, con los mismos permisos de Solo Lectura y Comentarios.\n3. Móvil: Propiedades y Navegador en una hoja inferior con anclajes al 40 % y 90 %, asa para arrastrar, botón Cerrar siempre visible y cierre con gesto hacia abajo.\n4. Al tocar un nodo o conector se abre la pestaña Propiedades (en todos los tamaños); en móvil y tablet la vista se centra en el nodo dentro de la zona que el panel no tapa.\n5. Tablet: paleta y panel derecho superpuestos al lienzo, uno solo a la vez, con barra flotante de 44 px (Paleta, Navegador, Propiedades).\n6. Escritorio sin cambios visuales; 100dvh en lugar de 100vh, sin desplazamiento horizontal y campos editables en iOS.\n7. Cubierto por tests en tests-client/responsiveLayout.test.ts y verificado en navegador a 376×812, 768×1024 y 1440×900.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-119',
      modulo: 'Header y Navegación Móvil',
      titulo: 'Header responsive con menú hamburguesa y Deshacer/Rehacer en la barra del lienzo',
      historiaUsuario: 'Como usuario que trabaja desde el celular o la tablet, quiero un header que entre en la pantalla y un menú con todas las opciones, para acceder a proyectos, vistas, herramientas, exportación, permisos, versiones y mi cuenta sin que nada quede fuera de la pantalla.',
      criteriosAceptacion: '1. Móvil (< 768 px): el header muestra isotipo, título corto del proyecto (código y versión), botón Guardar de 44 px y botón ☰; nada queda fuera del ancho de pantalla en 360, 390 y 430 px.\n2. El menú ☰ es una hoja lateral con etiquetas visibles y filas de 48 px: Proyectos, Lienzo, Buscar, las 4 vistas, Exportar, Permisos, Editar ficha, Nueva versión, Nuevo proyecto, las herramientas y la sección de Usuario (consola de administración, tutoriales, tour, tema y cerrar sesión).\n3. El menú respeta los mismos permisos que el header de escritorio y se cierra al elegir una opción.\n4. Deshacer y Rehacer están en la barra flotante del lienzo en móvil y tablet.\n5. Tablet: botones de solo ícono de 44 px con etiqueta accesible; entre 1024 y 1279 px la etiqueta "Vistas & Manual PDF" se acorta a "Vistas".\n6. El bloque del título del proyecto se trunca en escritorio, así el menú de usuario nunca queda fuera del header (antes desbordaba con un proyecto abierto).\n7. Verificado en navegador a 360, 390, 430, 768, 1024, 1280 y 1440 px, con usuario administrador y de solo lectura.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-120',
      modulo: 'Lienzo Táctil',
      titulo: 'Lienzo táctil: gestos, encuadre legible, minimapa ocultable, controles de 44 px y modo Conectar',
      historiaUsuario: 'Como analista de procesos que modela desde una pantalla táctil, quiero hacer zoom y moverme con los dedos, ver el diagrama legible al abrirlo y conectar nodos tocándolos, para modelar sin mouse ni precisión de píxel.',
      criteriosAceptacion: '1. Pellizco = zoom, dos dedos o un dedo sobre el fondo = paneo; el doble toque no hace zoom en pantallas chicas.\n2. Al abrir, encuadre automático con un zoom mínimo legible de 35 % por debajo de escritorio; se puede alejar hasta 10 %. En escritorio sigue igual (20 %).\n3. Minimapa oculto por defecto por debajo de escritorio, con botón Mostrar/Ocultar en la barra del lienzo (140×100 px); en escritorio siempre visible.\n4. Controles de zoom de 44×44 px por debajo de escritorio o con puntero táctil.\n5. Handles con zona táctil de 44 px y radio de conexión de 40 px en pantallas táctiles.\n6. Modo Conectar: tocar origen (queda resaltado) y luego destino crea la secuencia con la misma validación de permisos; aviso visible y botón Listo; se apaga al salir del lienzo o sin permiso de edición.\n7. Celular en horizontal: la barra del lienzo pasa a ser una fila y el aviso baja para no tapar nodos.\n8. Verificado en navegador a 390×844, 844×390, 768×1024 y 1440×900.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-121',
      modulo: 'Accesibilidad Táctil / Lista de Proyectos',
      titulo: 'Áreas táctiles de 44 px, textos legibles y lista de proyectos adaptada a celular',
      historiaUsuario: 'Como usuario que trabaja desde el celular o la tableta, quiero botones fáciles de tocar, textos legibles y una lista de proyectos con acciones claras, para usar ProcesStudio sin errores de toque ni zoom involuntario.',
      criteriosAceptacion: '1. En paneles de Propiedades, Navegador y lista de proyectos, por debajo de escritorio o con puntero táctil, todo control mide al menos 44 px de alto (los de solo ícono también 44 px de ancho).\n2. Ningún texto de esos paneles queda por debajo de 12 px en pantallas táctiles.\n3. En celular los campos de texto, selectores y áreas de texto usan 16 px para evitar el zoom automático de iOS.\n4. Lista de proyectos en celular: tarjetas a todo el ancho, buscador "Buscar proyectos" completo, botón grande "Abrir" y menú "⋯" con respaldo JSON, Duplicar, Editar ficha, Participantes y Eliminar según permisos, siempre dentro de la pantalla.\n5. El aviso emergente aparece arriba en celular para no tapar la hoja inferior, con botón de cierre de 44 px.\n6. Sin scroll horizontal; escritorio sin cambios.\n7. Verificado en navegador a 360×740 y 768×1024.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-122',
      modulo: 'Formularios Móviles',
      titulo: 'Formularios a pantalla completa en celular con botones fijos abajo',
      historiaUsuario: 'Como usuario que completa formularios desde el celular, quiero que cada formulario ocupe toda la pantalla con los campos en una columna y los botones principales siempre a mano, para cargar datos sin pelear con ventanas recortadas ni teclados que tapan acciones.',
      criteriosAceptacion: '1. En celular (< 768 px) los modales de Iniciar sesión, Nuevo proyecto, Editar ficha, Nueva versión, Participantes, Exportar y Paleta de comandos ocupan toda la pantalla (100dvh) sin bordes redondeados.\n2. Campos en una sola columna con la etiqueta arriba.\n3. La barra de acciones principales queda fija al pie, respeta el área segura del dispositivo y sus botones miden al menos 48 px.\n4. Cabecera fija con botón Cerrar de 44 px; el cuerpo desplaza por su cuenta.\n5. Controles de al menos 44 px y campos de 16 px dentro de los formularios.\n6. En tableta y escritorio los formularios se ven igual que antes (tarjeta centrada); los máximos de altura usan dvh.\n7. Verificado en navegador a 360×740, 430×932 y 1440×900.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-123',
      modulo: 'Generador Texto a BPMN',
      titulo: 'Analizador por etapas de alta precisión: roles, títulos en infinitivo, tipos, XOR/AND, bucles, SLA y herramientas',
      historiaUsuario: 'Como analista de procesos, quiero pegar la descripción de un procedimiento en español y obtener carriles, tareas, compuertas y conectores correctos, para no tener que corregir a mano el diagrama generado.',
      criteriosAceptacion: '1. Carriles sin palabras sueltas ("El", "En", "Fin"), sin conectores ("Luego, …") ni verbos ("Mesa de Entradas: Recibe"); los alias se fusionan y los roles a mitad de oración se detectan.\n2. Títulos con verbo en infinitivo + objeto (máx. 8 palabras), sin rol, artículos, destinatarios ni conectores.\n3. Tipos por léxico: Service (el sistema/automático), User, Manual (acción física), Punto de Control (controla/verifica/inspecciona), Temporizador (se espera), Subproceso, Inicio con disparador y Fin con nombre.\n4. XOR con pregunta afirmativa y salidas Sí/No; N vías con "¿Nivel de …?" y unión; "pasa directo a X" no termina en un fin; bucles "vuelve al paso N / a <acción>" como conexión hacia atrás; paralelo AND con división y unión.\n5. SLA en horas, días hábiles/corridos, semanas y meses; herramienta solo si el texto la nombra; sin responsables inventados.\n6. Los 3 casos de prueba reales dan 100 % en carriles, tipos, conexiones y etiquetas, con 0 errores y 0 advertencias del Auditor.\n7. Casos borde: texto vacío, un solo paso, sin rol (hereda y avisa), bucle a un paso inexistente (avisa y continúa).\n8. El Auditor deja de marcar como "Compuerta con única salida" a las compuertas de unión.\n9. Sin cambios en el esquema JSON ni en el deshacer.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-124',
      modulo: 'Generador Texto a BPMN',
      titulo: 'Vista previa editable, validación del diagrama y opciones Reemplazar / Agregar',
      historiaUsuario: 'Como analista de procesos, quiero revisar y corregir carriles y pasos detectados antes de aplicarlos y elegir si reemplazan o se suman al diagrama actual, para no perder mi trabajo ni aceptar un diagrama con errores sin verlo.',
      criteriosAceptacion: '1. "Analizar texto" muestra una vista previa sin tocar el lienzo: resumen, advertencias, carriles y pasos (número del texto, tipo, título, carril, SLA, herramienta, "rol inferido" y salidas de cada decisión).\n2. Los carriles se pueden renombrar y fusionar, y el carril de cada tarea se puede cambiar; al asignarlo a mano desaparece el aviso de rol inferido.\n3. La validación fusiona carriles alias, quita los vacíos y avisa de inicio faltante o múltiple, elementos huérfanos, elementos que no llegan a un fin y decisiones con menos de 2 salidas o sin etiquetas.\n4. "Reemplazar diagrama" pide confirmación si el lienzo tiene figuras.\n5. "Agregar al diagrama" ubica el fragmento a la derecha sin mover lo existente, reutiliza carriles por nombre, agrega los nuevos al final y genera ids y códigos únicos y correlativos, sin superposiciones.\n6. Cada aplicación se deshace con un solo Ctrl+Z; el esquema JSON no cambia.\n7. En celular la vista previa ocupa la pantalla completa con las acciones fijas al pie.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-125',
      modulo: 'Auditor de Calidad / Salud PDF',
      titulo: 'Salud PDF refleja los errores del Auditor y nueva regla ERR-TOP-005 "Bucle sin salida"',
      historiaUsuario: 'Como responsable de calidad, quiero que el indicador Salud PDF baje cuando el Auditor encuentra errores estructurales, para no publicar un manual con un diagrama que no cierra.',
      criteriosAceptacion: '1. El Auditor marca como crítico ERR-TOP-005 cuando desde uno o más elementos no se alcanza ningún Evento de Fin; se informa una vez y lista los elementos.\n2. Las ramas muertas siguen informándose solo como ERR-TOP-004, sin duplicarse en ERR-TOP-005.\n3. Salud PDF pasa de 6 a 8 controles: suma "sin errores críticos del Auditor" y "sin advertencias de topología/BPMN".\n4. Con algún error crítico el puntaje queda topeado en 60 % y el tooltip muestra primero ese error.\n5. El indicador es verde desde 80 %, ámbar desde 50 % y rojo por debajo.\n6. Los diagramas generados desde texto de los 3 casos de prueba dan 100 %; los proyectos de ejemplo no presentan falsos positivos.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-126',
      modulo: 'Generador Texto a BPMN',
      titulo: 'Modo IA opcional (Gemini) con esquema estricto, validación y fallback al analizador local',
      historiaUsuario: 'Como analista de procesos, quiero poder usar la IA para interpretar textos poco estructurados, para obtener un diagrama aunque la redacción no siga el formato que entiende el analizador local, sin perder la validación ni la vista previa.',
      criteriosAceptacion: '1. El interruptor "Usar IA (Gemini)" aparece solo si el servidor tiene la IA configurada y está apagado por defecto (bandera TEXT_TO_BPMN_AI_ENABLED).\n2. La IA se consulta por el servidor con respuesta JSON y esquema estricto (carriles, nodos con tipo permitido, título, carril, paso, plazo, herramienta; conexiones con etiqueta).\n3. La respuesta se valida: se rechazan tipos inválidos, ids repetidos, tareas sin título, referencias inexistentes, falta de inicio o fin, nodos sueltos y bucles sin salida.\n4. Se fusionan alias de carriles, se normalizan con el catálogo y los nodos sin carril válido heredan el del predecesor con aviso.\n5. El resultado pasa por la misma validación y vista previa, que indica si vino de la IA o del analizador local.\n6. Ante error, 25 s sin respuesta, respuesta cortada o inválida se usa el analizador local con un aviso que explica el motivo.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-127',
      modulo: 'Generador Texto a BPMN',
      titulo: 'Pantalla "Comandos de Carga" con guía estructurada ([ ]), ejemplos ({ }) y ejemplo práctico integrador',
      historiaUsuario: 'Como analista de procesos, quiero acceder desde "Texto a BPMN" a una pantalla "Comandos de Carga" con todos los comandos soportados, sus formatos con campos a completar entre [ ] y ejemplos con valores entre { }, para redactar procedimientos sin errores y que tanto el analizador local como la IA integrada los interpreten correctamente.',
      criteriosAceptacion: '1. Botón "Comandos de Carga" en el Paso 1 del modal "Texto a BPMN" que abre la pantalla de guía preservando el texto y título cargados al regresar al editor.\n2. Catálogo centralizado (commandsCatalog.ts) con las 5 reglas de oro, los 13 comandos (Inicio, Tarea de usuario, SLA/Herramientas, Punto de control, Tarea de servicio, Tarea manual, Subproceso, Temporizador, Decisión binaria, Decisión N vías, Bucle, Paralelo y Fin) y el ejemplo práctico integrador de 14 pasos.\n3. Resaltado visual diferenciado de [campos a completar] en las plantillas y {valores completados} en cada ejemplo individual e integrador.\n4. Buscador instantáneo y filtros por categoría (Estructura, Tareas y Eventos, Decisiones y Flujo, Atributos).\n5. Acciones rápidas para copiar o insertar plantillas por comando y cargar el ejemplo integrador limpio (sin llaves) directamente en el editor.\n6. Tests unitarios (textToBpmnCommands.test.ts) que validan los 13 comandos, el helper stripExampleBraces y confirman que el ejemplo integrador produce los 10 tipos BPMN, bucle, SLAs, herramientas y 0 advertencias.',
      fechaImplementacion: '2026-12-03',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-128',
      modulo: 'Organigramas Organizacionales (Backend & DB)',
      titulo: 'Modelo independiente de organigramas, migración 007 y API REST con permisos compartidos',
      historiaUsuario: 'Como arquitecto organizacional, quiero persistir y gestionar organigramas por oficina en tablas propias independientes de los proyectos BPMN, para mantener la estructura orgánica separada de los flujos de trabajo.',
      criteriosAceptacion: '1. Migración idempotente db/migrations/007_org_charts.sql con tablas org_charts y org_chart_members, RLS y permisos para processtudio_app.\n2. API en server/routes/orgCharts.ts con códigos correlativos ORG-0001, lectura compartida, edición restringida a propietario/editores/ADMIN, duplicación, miembros y proyectos vinculados.\n3. Suite tests/org-charts.test.ts cubriendo CRUD, permisos, migración e independencia.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-129',
      modulo: 'Organigramas Organizacionales (Layout & Dashboard)',
      titulo: 'Motor puro de layout jerárquico TB/LR, store dedicado y Panel de Organigramas',
      historiaUsuario: 'Como analista organizacional, quiero un panel independiente de Organigramas y un motor automático que ordene árboles verticales u horizontales con unidades Staff sin superposiciones, para administrar múltiples oficinas fácilmente.',
      criteriosAceptacion: '1. Módulo puro orgChartLayout.ts con soporte TB/LR, bandas Staff laterales, prevención de ciclos y códigos correlativos UO/STF/CRG.\n2. Store useOrgChartStore.ts con autoguardado y permiso modular ORG_CHARTS.\n3. OrgChartDashboard.tsx y NewOrgChartModal.tsx con creación en blanco, plantilla estándar o importación desde ORG_UNITS.\n4. Tests en tests-client/orgChartLayout.test.ts.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-130',
      modulo: 'Organigramas Organizacionales (Editor Visual)',
      titulo: 'Editor visual de organigramas, sub-organigramas de detalle, editores y exportación PNG/JSON',
      historiaUsuario: 'Como diseñador organizacional, quiero editar unidades, cargos, titulares, dotación, staff y enlaces a sub-organigramas en un lienzo visual interactivo y exportarlo en PNG a 300 ppp o JSON, para documentar cada oficina.',
      criteriosAceptacion: '1. OrgChartEditor.tsx, OrgUnitNode.tsx y OrgChartPropertiesPanel.tsx sobre @xyflow/react.\n2. Acciones rápidas de agregar subordinado, staff, par, reasignar superior sin ciclos y salto a sub-organigrama de detalle.\n3. Gestión de editores (OrgChartMembersModal.tsx) y exportación PNG 300 ppp y JSON.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-131',
      modulo: 'Integración Organigramas ↔ Proyectos',
      titulo: 'Vinculación opcional de proyectos y carriles con oficinas del organigrama',
      historiaUsuario: 'Como modelador de procesos, quiero vincular opcionalmente un proyecto o sus carriles con unidades de un organigrama y ver desde cada oficina qué procesos están asociados, sin que sea obligatorio tener ambos.',
      criteriosAceptacion: '1. Campos opcionales linkedOrgChartId en ProcessProjectFile y orgChartId/orgNodeId en LaneDefinition (100 % retrocompatibles).\n2. Selector de organigrama de referencia en NewProjectModal y EditProjectModal, y vinculación de carriles en ManageLanesModal.\n3. Pestaña Procesos en OrgChartPropertiesPanel para abrir procesos vinculados directo al lienzo.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-132',
      modulo: 'Organigramas Organizacionales (Release V 3.6.0)',
      titulo: 'Verificación integral, documentación de historias y publicación V 3.6.0',
      historiaUsuario: 'Como responsable de producto, quiero validar la compilación, la suite completa de tests y actualizar las historias y el CHANGELOG de la versión 3.6.0, para dejar listo el despliegue.',
      criteriosAceptacion: '1. npm run build (tsc cliente/servidor, vite build, check-bundle y Excel de historias) en verde.\n2. npm test completo (servidor y cliente) sin fallos.\n3. CHANGELOG.md, package.json, package-lock.json y version.ts sincronizados en 3.6.0.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-133',
      modulo: 'Organigramas Organizacionales (Editor Visual)',
      titulo: 'Jerarquía visual en tarjetas: oficina en encabezado, titular en negro y cargo debajo',
      historiaUsuario: 'Como usuario de Organigramas, quiero que cada tarjeta muestre la oficina o unidad en el encabezado junto al código, el nombre de la persona en negrita negra y el cargo debajo, para identificar rápidamente quién ocupa cada puesto.',
      criteriosAceptacion: '1. OrgUnitNode.tsx muestra node.name en la cabecera junto al código de unidad.\n2. El texto principal en negrita negra renderiza node.holderName (con fallback "Sin titular").\n3. La línea inferior muestra node.roleTitle (con fallback al tipo de unidad) y la dotación.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-134',
      modulo: 'Organigramas Organizacionales (QA P0 · Integridad)',
      titulo: 'Modal accesible de eliminación, Undo/Redo 50 pasos, validaciones, contadores sin reutilización y reglas jerárquicas',
      historiaUsuario: 'Como responsable de diseño organizacional, quiero contar con confirmación accesible al eliminar, deshacer/rehacer completo, validaciones de nombre/código único sin reutilización y reglas estructurales, para mantener la integridad del organigrama sin pérdidas accidentales.',
      criteriosAceptacion: '1. OrgChartDeleteModal.tsx reemplaza window.confirm, confirma siempre, permite eliminar rama o reasignar hijos y deja la selección vacía.\n2. Historial de 50 pasos en orgChartHistory.ts / useOrgChartStore.ts con atajos y botones en barra sin limpiarse al autoguardar.\n3. Validación de nombre obligatorio, códigos únicos, trim() en cliente/servidor y codeCounters persistentes.\n4. Staff sin subordinados/pares, cargo "Asesor/a", exclusión de superiores inválidos, avisos de estructura y prevención de ciclos A->B->A.\n5. Tests en orgChartHistory.test.ts, orgChartLayout.test.ts y tests/org-charts.test.ts.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-135',
      modulo: 'Organigramas Organizacionales (QA P1 · Diseño y Visualización)',
      titulo: 'Disposición lateral Staff sin cruces, orientación reversible, React Flow en tema oscuro, tooltips y toasts',
      historiaUsuario: 'Como diseñador de organigramas, quiero que las asesorías Staff nunca tapen conectores, que cambiar orientación sea reversible con ajuste automático de vista y que los controles/minimapa respeten el tema oscuro en español, para trabajar con claridad visual.',
      criteriosAceptacion: '1. orgChartLayout.ts + OrgConnectorEdge ubican Staff lateral a mitad de nivel en TB/LR sin cruzar troncos ni aristas.\n2. positionsByDirection conserva posiciones por orientación + fitView animado (padding 0.15) + centrado en nodos nuevos.\n3. Controls con tooltips en español (Acercar, Alejar, Ajustar vista, Bloquear edición) y MiniMap oscuro coloreado por unidad.\n4. line-clamp-2 + title en tarjetas, encabezado ampliado y toast por encima del VersionBadge.\n5. Tests de geometría y reversibilidad en orgChartLayout.test.ts y orgChartHistory.test.ts.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-136',
      modulo: 'Organigramas Organizacionales (QA P2 · Control Documental ISO)',
      titulo: 'Control de documentos ISO 9001/45001, versionado automático, flujo de aprobación, historial y rol Revisor/Aprobador',
      historiaUsuario: 'Como responsable de Calidad, quiero un control documental completo en Organigramas con estados Borrador/En Revisión/Aprobado/Vigente, bloqueo tras aprobación, versionado automático mayor.menor, historial restaurable y rol Revisor/Aprobador, para cumplir ISO 9001/45001.',
      criteriosAceptacion: '1. Migración 008_org_chart_governance.sql agrega rol APPROVER y tabla org_chart_revisions con backfill idempotente.\n2. Versión solo lectura mayor.menor unificada (v1.0) en ficha, dashboard y encabezado.\n3. Solo APPROVER/propietario/ADMIN aprueban; APPROVED y EFFECTIVE bloquean edición hasta "Crear nueva revisión".\n4. Historial de revisiones con vista previa (OrgChartRevisionModal) y restauración en nuevo borrador.\n5. OrgChartMembersModal con rol APPROVER, sin desborde horizontal y cierre con Escape/backdrop.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-137',
      modulo: 'Organigramas Organizacionales (QA P3 · Búsqueda, Móvil, Accesibilidad y Calidad)',
      titulo: 'Buscador global y por titular, navegación móvil < lg, breadcrumbs de sub-organigrama, teclado, accesibilidad y validador de calidad',
      historiaUsuario: 'Como usuario de Organigramas en escritorio o teléfono, quiero buscar unidades y titulares globalmente, navegar por sub-organigramas y teclado, usar un panel adaptado debajo de lg con controles de 44 px y validar la calidad de datos, para operar ágilmente y sin errores.',
      criteriosAceptacion: '1. GET /api/org-charts/search-index + indexación en CommandPaletteModal y OrgChartDashboard con salto y centrado al nodo.\n2. Delete/Escape/Flechas, drag-to-reparent con confirmación, handles ocultos no conectables y fix de carrera tras Subordinado.\n3. Breadcrumbs de sub-organigramas con botón Volver al origen y sin autoselección de raíz.\n4. Menú ⋯ y BottomSheet por debajo de lg con botones >= 44 px sin scroll horizontal.\n5. aria-label completo, htmlFor/id, y validador orgChartQuality.ts + OrgChartQualityModal.tsx con tests.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-138',
      modulo: 'Lienzo BPMN · Conectores y Enrutamiento (QA Regresión P0)',
      titulo: 'Conectores con agarre compensado por zoom, drag directo, 2–4 puntos relativos, trazado Ortogonal/Curvo, reconexión BPMN y Auto-Ordenar seguro',
      historiaUsuario: 'Como analista BPMN, quiero moldear conectores directamente con el mouse a cualquier zoom, elegir trazado ortogonal o curvo con puntos relativos y reconectar extremos sin ensuciar el estado al seleccionar, para modelar diagramas precisos y limpios.',
      criteriosAceptacion: '1. Puntos >= 14 px visibles y 24 px de hit-area compensados por 1/zoom, visibles en hover.\n2. pointerdown sobre la línea crea y arrastra en 1 gesto con setPointerCapture y 1 snapshot Undo; doble clic quita un punto.\n3. 2/3/4 puntos distribuidos a 1/(n+1) sin encimar y ordenados origen -> destino.\n4. Trazado ORTHOGONAL (defecto BPMN) y CURVED (Catmull-Rom centrípeto) por conector y proyecto.\n5. Almacenamiento en relativeControlPoints con migración de legados, modal de Auto-Ordenar, onReconnect BPMN y selección sin dirty state.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-139',
      modulo: 'Organigramas & Diseño Adaptativo < lg (QA Regresión P1)',
      titulo: 'Gobernanza ISO 9001 7.5.2, superior no recomendado, MiniMap, detector Levenshtein y hojas móviles por debajo de lg',
      historiaUsuario: 'Como responsable de calidad o usuario en celular/tablet, quiero que el autoguardado no cree versiones espurias, la aprobación pida confirmación y motive controles ISO, el MiniMap muestre todos los nodos, Validar detecte tipeos y toda la interfaz < lg use hojas inferiores sin desborde, para operar con rigor normativo en cualquier dispositivo.',
      criteriosAceptacion: '1. Selector Depende de mantiene superior heredado Staff/Puesto como "(no recomendado)" (caso UO-07).\n2. Autoguardado no versiona; solo cambios de estado o "Guardar versión" con motivo; "Crear nueva revisión" limpia motivo; horas 24 h; migración 009.\n3. Modal OrgChartApproveModal con motivo obligatorio, control de avisos abiertos, preventSelfApproval y sin autocompletar "Revisado por".\n4. En Aprobado/Vigente solo siguen activos Validar, PNG, JSON y Nueva revisión.\n5. MiniMap con width/height/initialWidth/initialHeight; Validar + diccionario/Levenshtein; Header sin solapes; BottomSheet y menú "⋯" debajo de lg en 360/390/768 px.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-140',
      modulo: 'Lienzo BPMN, Auditor de Calidad y Matrices SIPOC/RACI (QA Regresión P2)',
      titulo: 'Ajustar vista con margen 0.1, colocación libre en centro, Auditor con entradas/rulos/cruces, SIPOC sin compuertas y toast Deshacer',
      historiaUsuario: 'Como analista de procesos, quiero que Ajustar vista encuadre todo sin recortes, la paleta ubique el nodo en centro libre con el código del proyecto, el Auditor detecte faltas de entrada y cruces, las tablas no partan códigos y eliminar muestre Deshacer, para cerrar la auditoría QA sin regresiones.',
      criteriosAceptacion: '1. fitView padding 0.1 y minZoom 0.1 en ProcessCanvas y FlowchartView.\n2. Paleta ubica cerca del centro libre, selecciona el nodo y respeta esquema de código del proyecto; panel conector muestra "Sin título".\n3. Auditor explica carriles/notas excluidos y emite ERR-TOP-006 y WARN-FLOW-001/002.\n4. SIPOC excluye compuertas de decisión y SIPOC/RACI aplican whitespace-nowrap en columna ID.\n5. Eliminar nodos en el Lienzo muestra toast "Nodo eliminado · Deshacer".',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-141',
      modulo: 'Lienzo BPMN, Conectores Ortogonales/Curvos y Exportación PDF/PNG',
      titulo: 'Estilo de conectores por proyecto (curvo heredado / ortogonal nuevo), excepciones, separación de tramos y exportación fiel',
      historiaUsuario: 'Como diseñador de procesos, quiero que mis diagramas existentes conserven su trazado curvo y puntos de ajuste intactos al abrirlos, que los proyectos nuevos usen Ortogonal por defecto con líneas separadas, poder definir excepciones por conector o aplicar un estilo global con confirmación y deshacer, y que tanto el PNG como las Láminas del Manual PDF reflejen el trazado exacto.',
      criteriosAceptacion: '1. Proyectos previos a v03.13 sin edgeStyle migran a edgeStyle="curved" conservando sus puntos de control con 0 px de desvío en pantalla; proyectos nuevos arrancan en "orthogonal".\n2. Editar Ficha y Panel de Propiedades permiten alternar el estilo, mostrar "Hereda del proyecto (Curvo/Ortogonal)", usar "Volver al del proyecto" y ejecutar "Aplicar estilo a todos los conectores" con confirmación y Undo.\n3. En modo Ortogonal se reparten múltiples salidas/entradas por lado del nodo y se separan corredores compartidos entre 8 y 12 px.\n4. Abrir o crear un proyecto vacía la selección previa.\n5. PNG, Manual PDF completo y Láminas del Manual PDF respetan el estilo del proyecto y las excepciones por conector.',
      fechaImplementacion: '2026-12-09',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-142',
      modulo: 'Centro de Exportación (PNG)',
      titulo: 'Inicialización no controlada de ExportStage para nodos sin measured y saneamiento de jerarquía',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero poder descargar la imagen PNG de cualquier proceso (incluidos diagramas sin medidas guardadas o con subprocesos sin abrir) sin que falle con el timeout "El diagrama tardó demasiado en prepararse para exportar".',
      criteriosAceptacion: '1. ExportStage monta ReactFlow con defaultNodes y defaultEdges para que ResizeObserver aplique los cambios dimensions y dispare nodesInitialized.\n2. document.fonts.ready cuenta con espera acotada de seguridad.\n3. prepareGraphForExport excluye descendientes de nodos ocultos y limpia parentId huérfanos.\n4. Cubierto con tests automatizados en tests-client/exportGraph.test.ts y versión V 03.14.01.',
      fechaImplementacion: '2026-12-18',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-143',
      modulo: 'Centro de Exportación (PNG)',
      titulo: 'Anclaje exacto de conectores en compuertas rotadas y re-medición limpia en exportación PNG',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que al descargar la imagen PNG todas las líneas queden perfectamente conectadas al borde de tarjetas, eventos y rombos de decisión igual que en pantalla, sin tramos flotando ni superpuestos.',
      criteriosAceptacion: '1. snapToNodeBorder ajusta compuertas rotadas 45° a las caras exactas del rombo (cx ± 16√2, cy ± 16√2).\n2. prepareGraphForExport reinicia measured previo para evitar desfases entre el tamaño guardado y el renderizado en ExportStage.\n3. SequenceFlowEdge respalda toBox con n.width / n.height.\n4. Cubierto por tests en edgeAnchors.test.ts y exportGraph.test.ts y versión V 03.14.02.',
      fechaImplementacion: '2026-12-18',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-144',
      modulo: 'Lienzo y Exportación PNG',
      titulo: 'Soporte retrocompatible y normalización de conectores smartStep hacia SequenceFlowEdge',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que los diagramas generados con Texto a BPMN usen SequenceFlowEdge tanto en el lienzo como en la exportación PNG y PDF para que todas las líneas anclen al 0 px de tarjetas, eventos y compuertas.',
      criteriosAceptacion: '1. EDGE_TYPES (flowTypes.ts y ProcessPresentationModal.tsx) registra smartStep: SequenceFlowEdge.\n2. textToBpmn/build.ts emite type: "sequenceFlow".\n3. prepareGraphForExport y migrateProjectEdgeControlPoints normalizan aristas heredadas "smartStep" a "sequenceFlow" sin alterar edgeStyle ni trayectorias.\n4. Validado con tests en exportGraph.test.ts y edgeControlPoints.test.ts.',
      fechaImplementacion: '2026-12-18',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-145',
      modulo: 'Centro de Exportación (PDF Multi-Hoja)',
      titulo: 'Exportación PDF multi-hoja fiel como mosaico/póster de la imagen PNG para imprimir y unir',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero descargar el PDF dividido en varias hojas usando exactamente la misma imagen fiel del diagrama con escala uniforme y marcas de corte para imprimirlas y juntarlas borde con borde.',
      criteriosAceptacion: '1. pngExportService expone renderDiagramToCanvas como fuente única para PNG y PDF.\n2. computePosterTiles divide la imagen en columnas x filas sin superposición ni estiramiento de hojas parciales y con escala mm/px uniforme.\n3. ExportCenterModal permite elegir papel, cantidad de hojas o división automática, membrete y guías de unión.\n4. Validado con pdfPosterTiling.test.ts y verificación visual en Chrome (V 03.15.00).',
      fechaImplementacion: '2026-12-18',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-146',
      modulo: 'Flujograma Secuencial (C1)',
      titulo: 'Orden jerárquico correcto del flujograma secuencial en procesos con retornos',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que el flujograma secuencial excluya las aristas de retorno al calcular niveles y las distinga tanto en el lienzo interactivo como en la vista paginada para mantener el orden real del proceso.',
      criteriosAceptacion: '1. detectFlowchartBackEdges identifica retornos por DFS desde StartEvent y los excluye solo del cálculo de rangos.\n2. En el lienzo interactivo los retornos se dibujan como línea ámbar punteada sin cruzar las tarjetas y sin variar procesos sin retornos.\n3. FlowchartPrintDocument comparte computeFlowchartLayout e indica cada retorno con texto "Vuelve a ...".\n4. Verificado en flowchartLayout.test.ts con casos A.3, A.4 y A.5 (V 03.15.01).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-147',
      modulo: 'Reportes, RACI, Manual y Listado (C6)',
      titulo: 'Unificación de métricas, secuencia sin carriles/uniones, RACI sin paralelos y plazos en español',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que el listado, la vista previa, el manual PDF, la RACI y el Word cuenten las mismas etapas, controles, riesgos y tiempo de ciclo y muestren los plazos en español limpio.',
      criteriosAceptacion: '1. generateTechnicalReport excluye PoolLane, StickyNote y compuertas de unión, cuenta QualityCheckpointEvent y omite títulos vacíos de compuertas.\n2. computeRaciMatrix excluye ParallelGateway, compuertas de unión y decisiones sin título.\n3. Tiempo de ciclo unificado con D1 (8 h = 1 día hábil hacia arriba) y formatSlaDurationEs en español.\n4. Validado con processMetricsC6.test.ts sobre caso Compras A.3 (V 03.15.02).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-148',
      modulo: 'Documentación, SIPOC, RACI y Exportación (C4)',
      titulo: 'Reemplazo de rellenos automáticos por «Sin definir», sugerencias aceptables y aviso pre-exportación',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que todo dato no cargado aparezca como «Sin definir», que los textos automáticos funcionen solo como sugerencias aceptables en Datos Complementarios, que la RACI deje vacías las demás áreas y que antes de exportar Manual PDF o Word me avise qué datos faltan sin bloquear la descarga.',
      criteriosAceptacion: '1. SIPOC, Reporte, Vista Previa, Manual PDF y Word muestran «Sin definir» ante faltantes y conservan datos cargados.\n2. RACI solo asigna A/R por defecto al carril dueño y deja vacías las demás celdas.\n3. Sugerencias de objetivo, alcance, políticas, KPIs y firmantes visibles solo en Datos Complementarios & Firmas.\n4. Modal accesible lista datos faltantes al exportar Manual PDF o Word permitiendo continuar (V 03.15.03).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-149',
      modulo: 'Manual PDF ISO 9001 (C5)',
      titulo: 'Matrices SIPOC y RACI tabulares sin cortes, RACI apaisada por bloques y firmantes completos',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que las matrices SIPOC y RACI y el cuadro de firmas del Manual PDF se muestren en tablas legibles sin recortes ni glifos rotos, pasando automáticamente a apaisado si hay muchas áreas, para poder imprimir y presentar el manual sin información truncada.',
      criteriosAceptacion: '1. SIPOC se exporta en tabla de 6 columnas con texto multilínea, sin el glifo ➔ y con cabecera repetida por página.\n2. RACI muestra todas las áreas y filas en columnas: vertical hasta 4 áreas, apaisado desde 5 y dividido en bloques repitiendo ID y Actividad en matrices anchas.\n3. Cuadro de firmas ajusta su altura con wrap completo sin truncar nombres ni cargos, y encabezado/pie foliado respeta la orientación de cada hoja.\n4. Verificado con pdfTableLayoutC5.test.ts sobre casos de 4 y 10 áreas (V 03.15.04).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-150',
      modulo: 'Lienzo BPMN y Auto-Ordenar (C3)',
      titulo: 'Ancho máximo automático de 320 px con salto de línea, tamaños reales y resguardo del carril',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que al usar Auto-Ordenar o agregar elementos con + ninguna figura quede encimada ni sobre el encabezado del carril, manteniendo mis tamaños y posiciones manuales intactos al abrir proyectos guardados.',
      criteriosAceptacion: '1. Tarjetas de tarea, subproceso y control acotadas automáticamente a 320 px (D4) con salto de línea, respetando tamaños manuales.\n2. Auto-Ordenar y + calculan ubicaciones con las dimensiones reales medidas en memoria sin ensuciar el estado guardado al abrir.\n3. Evento de inicio y nodos nuevos respetan los 256 px del encabezado del carril horizontal.\n4. Validado con layoutGeometry.test.ts y Ctrl+Z restaurable (V 03.15.05).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-151',
      modulo: 'Conectores y Exportación PNG/PDF (C2)',
      titulo: 'Puntas de flecha visibles en el destino heredando el color del conector',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que todo conector de flujo de secuencia muestre una punta de flecha clara en el extremo destino con el mismo color de la línea y sin quedar tapada por los círculos de conexión, tanto en el lienzo como en PNG y PDF multi-hoja.',
      criteriosAceptacion: '1. Todos los conectores no asociativos dibujan punta de flecha orientada al destino en curvo, ortogonal y retornos.\n2. Hereda color del tema claro/oscuro, estado seleccionado o color personalizado.\n3. Despejada del círculo de conexión en lienzo y apoyada en el borde real en PNG y PDF multi-hoja.\n4. Validado con edgeArrowheadC2.test.ts incluyendo caso de 24 conectores (V 03.15.06).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-152',
      modulo: 'Exportación PNG/PDF y Lienzo (U3)',
      titulo: 'Etiquetas de decisión completas y carriles sin controles interactivos al exportar',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que al exportar PNG o PDF multi-hoja las etiquetas cortas («Sí», «No») se lean enteras sin truncarse y los carriles no incluyan los íconos de edición ni candado, para entregar diagramas limpios y presentables.',
      criteriosAceptacion: '1. Etiquetas «Sí», «No» y condiciones largas renderizan completas sin «...» ni clase truncate.\n2. SwimlaneNode omite candado, rotación y lápiz bajo ExportRenderContext conservándolos en el lienzo interactivo.\n3. Validado con exportStageU3.test.ts (V 03.15.07).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-153',
      modulo: 'Generador Texto a BPMN (C7)',
      titulo: 'Reconocimiento de áreas compuestas con «y» por prioridad, títulos sin deformar y vista previa editable',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que el generador reconozca nombres de áreas con «y» según prioridad (organigrama, carriles, catálogo, «:»), sin crear tareas falsas ni deformar títulos, y me permita editar títulos o quitar pasos en la vista previa manteniendo el flujo unido.',
      criteriosAceptacion: '1. Áreas compuestas («Compras y Abastecimiento», «Administración y Finanzas») no se parten ni generan tareas fantasma.\n2. Prioridad organigrama vinculado → carriles → catálogo → «:», ignorando tildes y mayúsculas y conservando el nombre original.\n3. A.1 y A.2 generan 5 carriles, 21 figuras y 24 conectores (2 retornos) sin títulos deformados.\n4. Vista previa permite renombrar pasos y quitar pasos conservando conectores (V 03.15.08).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-154',
      modulo: 'Organigrama, Carriles y Generador (A1)',
      titulo: 'Selector de organigrama en + Nuevo carril, vínculo exacto desde texto y sugerencias en Responsable',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero vincular carriles a unidades del organigrama también desde + Nuevo, que Texto → BPMN vincule solo por nombre exacto avisando si alguno queda suelto, y que Responsable me sugiera titulares y cargos sin quitarme el texto libre.',
      criteriosAceptacion: '1. + Nuevo carril y Personalizar en PropertiesPanel ofrecen organigramas y unidades del organigrama vinculado.\n2. En Texto → BPMN solo vincula carriles con coincidencia exacta (sin tildes ni mayúsculas) y avisa los no vinculados.\n3. En Compras vincula 4/5 carriles dejando Calidad sin vincular por llamarse Asesoría Legal y Calidad en el organigrama.\n4. Responsable permite texto libre sugiriendo titulares y cargos del organigrama vinculado (V 03.15.09).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-155',
      modulo: 'Generador Texto a BPMN & IA (A10)',
      titulo: 'Aviso explícito y botón de reintento en vista previa cuando la IA devuelve 503',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que si el servicio de IA responde 503 al generar un diagrama me avise en la vista previa que se usó el analizador local y me permita reintentar sin perder mi texto.',
      criteriosAceptacion: '1. Si /api/ai/generate responde 503, se usa el analizador local y aparece el aviso "La IA no respondió. Se usó el analizador local." con el detalle.\n2. Botón visible "Reintentar con IA" en vista previa que reintenta con el texto preservado.\n3. Diagnóstico documentado de la causa de 503 en server/routes/misc.ts.\n4. Validado con textToBpmnAi.test.ts (V 03.15.10).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-156',
      modulo: 'Generador Texto a BPMN (U13)',
      titulo: 'Abrir el generador vacío al crear o cambiar de proyecto',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero que el generador Texto a Diagrama se abra vacío al crear o abrir un proyecto nuevo para que no aparezca arrastrado el texto del proyecto anterior.',
      criteriosAceptacion: '1. Al cambiar de proyecto activo (nuevo proyecto o apertura de otro), TextToDiagramModal reinicia inputText, customTitle, loadedFileName, draft, aiFallbackError y estado de confirmación.\n2. Dentro del mismo proyecto conserva el borrador si se cierra y reabre el modal.\n3. Validado en tests-client/textToBpmnAi.test.ts (V 03.15.11).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-157',
      modulo: 'Control Documental & Versiones (A4)',
      titulo: 'Motivo obligatorio de cambio al guardar versión sin referencias a equipos ni Git',
      historiaUsuario: 'Como responsable de calidad, quiero que al guardar una nueva versión de proceso sea obligatorio ingresar el motivo del cambio y no aparezcan referencias a PC Casa, PC Trabajo ni Git, para que el control de cambios del manual refleje exactamente lo modificado.',
      criteriosAceptacion: '1. NewRevisionModal elimina Origen/Equipo (PC Casa, PC Trabajo, Personalizado) y toda alusión a Multi-Equipo o Git.\n2. Tanto el modal como saveProjectAsNewRevision impiden guardar si falta motivo o solo hay espacios.\n3. El motivo recortado queda registrado en revisionHistory y aparece en el control de cambios del manual sin afectar el historial previo ni los incrementos.\n4. Validado con tests-client/revisionReasonA4.test.ts (V 03.15.12).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-158',
      modulo: 'Control Documental & Comparador de Versiones (A5)',
      titulo: 'Versiones guardadas congeladas frente al autoguardado y comparador con conectores, etiquetas, carriles y RACI',
      historiaUsuario: 'Como responsable de calidad, quiero que toda nueva versión guardada quede congelada mientras continúo editando un borrador identificado como tal, y que el comparador muestre conectores, etiquetas, carriles y RACI además de tareas.',
      criteriosAceptacion: '1. Guardar nueva versión congela la instantánea (isFrozenVersion) con rechazo HTTP 409 ante sobrescritura y conserva la edición sobre el borrador (isWorkingDraft).\n2. Encabezado, historial de tarjetas y selector de comparación identifican Borrador y Congelada.\n3. VersionDiffModal y compareProjects detectan y muestran conectores agregados/eliminados/modificados, etiquetas, carriles y RACI.\n4. Validado en frozenVersionsDiffA5.test.ts y project-identity.test.ts (V 03.15.13).',
      fechaImplementacion: '2026-12-21',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-159',
      modulo: 'Control Documental & Aprobación de Procesos (A3)',
      titulo: 'Circuito Borrador → Revisión → Aprobado → Vigente, solo lectura y opción de revisor D2',
      historiaUsuario: 'Como responsable de calidad, quiero que los procesos sigan un circuito controlado de revisión y aprobación con registro de usuario y fecha, solo lectura al aprobar y opción configurable de exigir revisor distinto del autor (D2), impidiendo que usuarios sin permiso aprueben.',
      criteriosAceptacion: '1. TechnicalReportView reemplaza el select libre por botones de transición y ProcessApproveModal con motivo obligatorio.\n2. Solo ADMIN, propietario o EDITOR designado en approverUserIds pueden aprobar o marcar Vigente (403 Forbidden en caso contrario).\n3. En APPROVED o EFFECTIVE, lienzo, ficha EditProjectModal, campos del manual y PUT en servidor quedan en solo lectura hasta pulsar "Crear nueva revisión".\n4. Regla configurable D2 (requireReviewerDistinctFromAuthor, desactivada por defecto) exige revisión por usuario distinto del autor antes de aprobar.\n5. Validado en tests/project-identity.test.ts y tests-client/processApprovalA3.test.ts (V 03.15.14).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-160',
      modulo: 'Control Documental & Exportaciones (A13)',
      titulo: 'Edición configurable de ISO 9001 (2015 por defecto / 2026) por proyecto',
      historiaUsuario: 'Como analista de calidad, quiero poder elegir entre ISO 9001:2015 e ISO 9001:2026 en cada proyecto sin alterar los proyectos ya guardados, para que todas las vistas y exportaciones reflejen la edición elegida.',
      criteriosAceptacion: '1. Campo opcional iso9001Edition en JSON con valor por defecto 2015 en proyectos existentes.\n2. Selectores D3 en NewProjectModal, EditProjectModal y TechnicalReportView.\n3. Propagación dinámica en pdfFullManualExportService, pdfDiagramExportService, docxExportService y Vista Previa sin afirmaciones de cumplimiento.\n4. Validado con tests-client/iso9001EditionA13.test.ts (V 03.15.15).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-161',
      modulo: 'Exportación & Manual PDF (A14)',
      titulo: 'Aclaración en una línea del alcance real del Sello SHA-256 en el Manual PDF',
      historiaUsuario: 'Como responsable de calidad, quiero leer junto al Sello de Integridad Documental SHA-256 qué datos exactos del proyecto representa, para entender por qué difiere de la huella del archivo PDF descargado.',
      criteriosAceptacion: '1. Manual PDF imprime en una línea bajo el hash que cubre código, versión, título, cantidad de nodos y conectores y fecha de actualización del proyecto (no del archivo PDF).\n2. Se conserva sin cambios la fórmula del hash y no se agrega verificador externo.\n3. Validado en tests-client/manualSealA14.test.ts (V 03.15.16).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-162',
      modulo: 'Exportación BPMN 2.0 XML (C8)',
      titulo: 'Exportador BPMN 2.0 completo con BPMNEdge, Participante, tamaños estándar, subproceso, temporizador y extensionElements',
      historiaUsuario: 'Como modelador de procesos, quiero que el archivo .bpmn exportado sea válido según ISO/IEC 19510 y abra en bpmn.io con sus carriles, líneas, tamaños estándar, subprocesos internos, temporizadores y metadatos de ProcesStudio.',
      criteriosAceptacion: '1. Emite BPMNShape para Participant_1, carriles horizontales y figuras estándar (eventos 36×36, compuertas 50×50, tareas 120×80 sin solapes).\n2. Emite BPMNEdge con waypoints por cada sequenceFlow.\n3. Temporizador como intermediateCatchEvent + timerEventDefinition; SubProcess con elementos internos; documentation + extensionElements (namespace processtudio).\n4. Validado con Compras (5 carriles, 21 nodos, 24 líneas) y No Conformidades en bpmnXmlExporterC8.test.ts (V 03.15.17).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-163',
      modulo: 'Manual de Procedimientos PDF (A6)',
      titulo: 'Compresión del Manual PDF (< 5 MB) conservando nitidez al 400 %',
      historiaUsuario: 'Como usuario de calidad, quiero descargar el Manual PDF en un archivo liviano menor a 5 MB sin perder nitidez en el diagrama embebido al hacer zoom al 400 %, para poder compartirlo y archivarlo fácilmente.',
      criteriosAceptacion: '1. Instancia jsPDF creada con compress: true (createManualPdfDocument).\n2. Imagen del diagrama embebida con compresión FlateDecode lossless MEDIUM mediante embedDiagramImageInPdf.\n3. Escala de rasterización acotada de forma segura hasta 4800×3200 con computeSafeRasterScale y fondo opaco.\n4. Validado en manualPdfSizeA6.test.ts debajo de 5 MB (V 03.15.18).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-164',
      modulo: 'PDF Multi-Hoja / Póster (A9)',
      titulo: 'Cortes entre figuras, descarte de hojas vacías y fondo blanco por defecto',
      historiaUsuario: 'Como usuario operativo, quiero exportar el PDF multi-hoja sobre fondo blanco por defecto (con opción de conservar el actual), sin que corte tarjetas a la mitad ni imprima hojas vacías.',
      criteriosAceptacion: '1. computePosterTiles ajusta cortes fuera de figuras funcionales (snapCutOutsideIntervals) y descarta franjas sin contenido recalculando foliado y guías (relinkPosterTiles).\n2. sliceHasVisibleContent filtra cortes vacíos antes de agregar páginas al PDF.\n3. backgroundMode="white" por defecto usando ExportStage claro sin alterar el tema de la app y con opción "Actual del lienzo" en ExportCenterModal.\n4. Validado en pdfPosterTiling.test.ts (V 03.15.19).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-165',
      modulo: 'Manual de Procedimientos PDF (A8)',
      titulo: 'Sección por subproceso con diagrama y actividades numeradas según el paso principal',
      historiaUsuario: 'Como auditor de calidad, quiero que el Manual PDF incluya una subsección por cada subproceso con su diagrama interno y sus actividades numeradas según el paso principal, para no perder trazabilidad de SUB-01.',
      criteriosAceptacion: '1. extractSubProcessManualSections recorre subProcessCanvas, compressedSnapshot y subProcessSteps.\n2. Cada subproceso aparece en 4.<paso> con su diagrama embebido comprimido y actividades <paso>.1, <paso>.2.\n3. Validado en subProcessManualA8.test.ts (V 03.15.20).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-166',
      modulo: 'Exportación Word Real .docx (A7)',
      titulo: 'Paquete OOXML .docx editable con diagrama, plazos SLA, subprocesos, SIPOC, RACI e historial',
      historiaUsuario: 'Como usuario de calidad, quiero descargar el Manual en formato .docx real y editable con diagrama visible, tablas de actividades con plazos, subprocesos, SIPOC, RACI e historial sin advertencias al abrir en Word.',
      criteriosAceptacion: '1. Constructor OOXML puro (docxPackageBuilder.ts) generando archivo ZIP .docx estándar ECMA-376.\n2. Incluye diagrama principal y subprocesos embebidos en word/media/, tablas editables con SLA, SIPOC, RACI, riesgos, historial y firmas.\n3. Validado con mammoth en docxRealExportA7.test.ts sin errores de apertura (V 03.15.21).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-167',
      modulo: 'Organigramas — Unidades Staff (A2)',
      titulo: 'Subordinados en áreas Staff con layout sin superposición en TB, LR y PNG',
      historiaUsuario: 'Como responsable organizacional, quiero agregar áreas dependientes debajo de una unidad Staff y elegirla como superior manteniendo su conector punteado lateral, para modelar gerencias o direcciones con equipos asesores.',
      criteriosAceptacion: '1. canBeParentUnit admite STAFF (manteniendo bloqueado POSITION).\n2. Botones de subordinados habilitados en OrgUnitNode y OrgChartPropertiesPanel.\n3. layoutOrgChartNodes ubica subárboles bajo Staff sin solapes en TB, LR ni PNG sin alterar organigramas sin hijos en Staff.\n4. Validado en orgChartLayout.test.ts (V 03.15.22).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-168',
      modulo: 'Organigramas — Plantillas (A12)',
      titulo: 'Plantilla de Empresa vs Organismo Público sin términos estatales y raíz sin ámbito',
      historiaUsuario: 'Como usuario empresarial, quiero elegir una plantilla de Empresa al crear un organigrama sin textos de organismos públicos ni usar el ámbito como nombre de la raíz, manteniendo intacta la plantilla pública.',
      criteriosAceptacion: '1. buildOrgChartTemplateNodes incorpora plantilla company sin Mesa de Entradas, trámites ni resoluciones.\n2. Plantilla Organismo Público (standard) y catálogo ABM conservados sin cambios.\n3. NewOrgChartModal separa ámbito de la raíz y ofrece selector Empresa / Organismo Público.\n4. Validado en orgChartLayout.test.ts (V 03.15.23).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-169',
      modulo: 'Simulador de Flujos (A11)',
      titulo: 'Tiempo de trabajo real por tarea, porcentaje por rama XOR y exclusión de compuertas',
      historiaUsuario: 'Como analista operativo, quiero cargar un tiempo real de trabajo independiente del plazo SLA y porcentajes de bifurcación XOR sin que las compuertas generen cuellos de botella, para simular cargas realistas.',
      criteriosAceptacion: '1. Campo opcional workTimeHours en BpmnNodeData prioritario sobre slaDuration sin modificar SLA.\n2. Campo opcional branchProbabilityPercent en conectores XOR.\n3. Compuertas excluidas del cálculo de carga y cuellos de botella.\n4. Supuestos visibles en SimulationModal cuando falta workTimeHours; validado en processSimulator.test.ts (V 03.15.24).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-170',
      modulo: 'Usabilidad del Lienzo y Paleta (U1, U2, U4, U5, U6)',
      titulo: 'Control de zoom al crear nodos, minimapa visible, puenteo al eliminar, paleta en español y panel según tipo',
      historiaUsuario: 'Como modelador de procesos, quiero una paleta en español, que agregar nodos no dispare el zoom, ver las figuras en el minimapa, poder unir anterior y siguiente al borrar una tarea y ver solo campos aplicables en eventos de inicio/fin.',
      criteriosAceptacion: '1. maxZoom=1 en fitView inicial y paneo sin cambiar zoom si lastCreatedNodeId queda fuera de vista (U1).\n2. Minimapa con initialWidth/initialHeight estimados y bgColor temático (U2).\n3. Botón de unión directa en aviso cuando un nodo borrado tiene 1 entrada y 1 salida (U4).\n4. Etiquetas de PALETTE_GROUPS 100 % en español sin tocar nodeType (U5).\n5. Ocultamiento no destructivo de campos de tarea en StartEvent/EndEvent (U6) (V 03.15.25).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-171',
      modulo: 'Organigramas y Encabezado (U7, U8, U9, U10, U11, U12)',
      titulo: 'Subordinado jerárquico automático, prioridad tipográfica, PNG con membrete sin cortes, borrado seguro y menú contextualizado',
      historiaUsuario: 'Como usuario de Organigramas y ProcesStudio, quiero que los subordinados propongan el nivel inferior, que destaque el nombre del área, exportar PNG limpio con membrete, preseleccionar reasignación al borrar y ver título y herramientas claras en el encabezado.',
      criteriosAceptacion: '1. getNextSubordinateUnitKind propone Dirección→Gerencia→Área→Oficina→Puesto sin alertas falsas (U7).\n2. Tarjeta de unidad prioriza nombre del área sobre "Sin titular" (U8).\n3. PNG exportado oculta recuadro de selección, evita truncados midiendo altura real y agrega membrete con código, versión y fecha (U9).\n4. OrgChartDeleteModal preselecciona reasignar cuando existen dependientes (U10).\n5. Título de proyecto >= 25 caracteres visibles en >= 1366 px y menú Herramientas con ítems deshabilitados informativos si no hay proyecto abierto (U11, U12) (V 03.15.26).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-172',
      modulo: 'Métricas de Listado, Navegador, Auditor y Riesgos (U14, U15, U16, U17)',
      titulo: 'Sincronización de conteo en dashboard, búsqueda sin tildes, sugerencias no punitivas en Auditor y probabilidad/impacto en riesgos',
      historiaUsuario: 'Como usuario de ProcesStudio, quiero ver el conteo actualizado al volver al dashboard, buscar en el Navegador sin importar tildes, que las sugerencias no penalicen el puntaje del Auditor y cargar probabilidad e impacto en riesgos.',
      criteriosAceptacion: '1. syncProjectSummaryInList, flushPendingAutoSave y refresh al montar ProjectDashboard mantienen actualizado nodeCount (U14).\n2. matchesProcessHierarchyQuery ignora tildes y mayúsculas en Navegador de jerarquías (U15).\n3. Sugerencias opcionales no restan puntos ni califican No Conforme con 0 críticos en runQualityAudit (U16).\n4. Selectores opcionales de probabilidad e impacto al crear/editar riesgos manteniendo compatibilidad con riesgos previos (U17) (V 03.15.27).',
      fechaImplementacion: '2026-12-22',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-173',
      modulo: 'Usabilidad del Lienzo — Botón Radial «+» (U18)',
      titulo: 'Apertura estable con clic y toque en el botón radial «+» sin alterar el gesto de arrastre',
      historiaUsuario: 'Como modelador de procesos, quiero que un clic de mouse o un toque en el botón «+» de una figura abra el menú radial y lo deje abierto para elegir el próximo elemento, sin que se cierre en el mismo clic y manteniendo el gesto de arrastrar.',
      criteriosAceptacion: '1. Helper quickAddRadialInteraction.ts evita el doble toggle entre onPointerDown y onClick en clics y toques táctiles.\n2. Primer clic/toque deja el menú abierto; segundo clic lo cierra; onPointerCancel limpia el estado.\n3. El gesto de mantener apretado y arrastrar a un sector sigue conectando el nodo y no reabre el menú en click.\n4. Se corrige el orden de useMemo en RadialNodeMenu.tsx y se validan todos los escenarios en tests-client/quickAddNodeToolbarU18.test.ts (V 03.15.28).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-174',
      modulo: 'Layout y Generador Texto a BPMN (C3, D4)',
      titulo: 'Tope real de 320 px en tarjetas automáticas y cero superposiciones al generar desde texto',
      historiaUsuario: 'Como analista de procesos, quiero que al generar un diagrama desde texto ninguna tarjeta automática supere 320 px ni se encime con otras figuras, respetando los tamaños fijados manualmente por el usuario.',
      criteriosAceptacion: '1. hasExplicitNodeWidth (nodeSizing.ts) distingue node.width/style.width fijados por el usuario de initialWidth/measured.width inyectados por React Flow v12.\n2. TaskNode, QualityCheckpointNode y SubProcessNode aplican efectivamente max-w-[320px] con descripción en varias líneas salvo redimensionamiento manual.\n3. estimateNodeSize ajusta la altura envuelta a 18 px por línea.\n4. Generación directa con A.1, A.2 y A.5 valida 0 superposiciones y ancho <= 320 px en tests-client/layoutGeometry.test.ts (V 03.15.29).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-175',
      modulo: 'Exportación SVG, Manual PDF y Word (A6, A7)',
      titulo: 'Dimensiones reales por figura y anclajes exactos de conectores en SVG, Manual PDF y Word',
      historiaUsuario: 'Como analista de procesos, quiero que el diagrama exportado en SVG y embebido en el Manual PDF y Word (.docx) dibuje cada figura con su ancho y alto reales y conecte todas las flechas exactamente en los bordes y puntas de rombo sin textos encimados.',
      criteriosAceptacion: '1. resolveSvgNodeBox usa measuredSizes del lienzo vivo -> node.measured/width/style -> estimateNodeSize en lugar del fallback fijo 210x120.\n2. resolveSvgAnchorPoint conecta cada flecha en el borde exacto de tarjetas, circunferencia de eventos (incluyendo TimerBoundaryEvent como círculo punteado) y puntas exactas del rombo en compuertas, con marcadores refX="9" del color del conector.\n3. El cartel de compuertas queda contenido dentro del ancho real de la compuerta sin invadir figuras vecinas y el texto de tarjetas se envuelve proporcionalmente a su tamaño real.\n4. ExportCenterModal, TechnicalReportView y CommandPaletteModal propagan measuredNodeSizes a SVG, Manual PDF y Word (.docx), validado en tests-client/svgDiagramGeometryA6.test.ts (V 03.15.30).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-176',
      modulo: 'Integridad Documental & Datos Faltantes (C4, E1)',
      titulo: 'Eliminación de textos automáticos residuales y aviso para objetivo automático heredado',
      historiaUsuario: 'Como analista de procesos, quiero que el lienzo, las exportaciones y los formularios no inventen textos que nadie cargó (como "Sistema Informático", "Sistema de Gestión", cargos de firma o probabilidad/impacto preseleccionados) y que los objetivos automáticos heredados se señalen para confirmar sin borrarlos.',
      criteriosAceptacion: '1. SwimlaneNode oculta la etiqueta de sistema cuando está vacía (lienzo, PNG y PDF multi-hoja) y deja opcional el campo en edición.\n2. buildDocxManualPackage usa "Sin definir" en cargos de firma de Elaboró/Revisó/Aprobó sin cargar.\n3. topologicalSort usa el sistema de la tarea o "Sin definir" en riskMatrix (nunca "Sistema de Gestión").\n4. El formulario de alta de riesgos en PropertiesPanel inicia Probabilidad e Impacto en "Sin definir".\n5. Decisión E1: isLegacyAutoGeneratedObjective marca en Datos Complementarios el objetivo automático heredado como "Texto automático sin confirmar" con opción de confirmar y lo agrega al aviso de faltantes al exportar sin borrar datos existentes (V 03.15.31).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-177',
      modulo: 'Exportación Word / BPMN & Persistencia de Autoguardado (C4, E1)',
      titulo: 'Evaluación individual de probabilidad e impacto sin valores inventados y sincronización de autoguardado al reabrir',
      historiaUsuario: 'Como analista de procesos, quiero que el Manual Word, el BPMN XML y los subprocesos muestren "Sin definir" cuando falta probabilidad o impacto sin inventar MEDIUM/HIGH, y que confirmar cambios y volver rápido a Proyectos nunca pierda el guardado pendiente.',
      criteriosAceptacion: '1. formatDocxRiskSeverity en docxExportService.ts muestra "Sin definir" si faltan ambos, conserva el valor real si falta solo uno y mantiene ambos si fueron cargados (sin traducir aún al español).\n2. bpmnXmlExporter.ts y subprocessService.ts no inyectan probability="MEDIUM" ni impact="MEDIUM"/"HIGH" en riesgos sin valorar.\n3. El botón Proyectos de escritorio (Header.tsx) y CommandPaletteModal disparan flushPendingAutoSave y openProject() aguarda el timer de 800 ms o el POST en vuelo antes de cargar desde el servidor.\n4. Los 4 escenarios de severidad en Word y BPMN XML quedan cubiertos en tests-client/missingDataC4.test.ts (V 03.15.32).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-178',
      modulo: 'Matriz RACI & Exportaciones PDF / Word / Excel (C5)',
      titulo: 'Encabezados de columnas RACI con área primero y cargo en PDF, Word, Excel y pantalla',
      historiaUsuario: 'Como analista de procesos con proyectos vinculados a un organigrama, quiero que todas las columnas de la matriz RACI en pantalla, Manual PDF, Word y Excel muestren el nombre del área primero junto con el cargo, para distinguir claramente unidades distintas que comparten el mismo puesto.',
      criteriosAceptacion: '1. formatRaciColumnLabel coloca siempre el área primero y el cargo debajo/entre paréntesis si difiere, sin repetir texto cuando coinciden.\n2. Manual PDF (planRaciTableBlocks y subtítulo de bloques), Word (.docx), Excel (buildRaciExcelHeaders / exportRaciMatrixToExcel) y pantalla (RaciMatrixView) muestran área primero.\n3. No se alteran asignaciones RACI, raciOverrides ni la división en bloques horizontales del PDF.\n4. Validado con áreas distintas que comparten "Responsable de Unidad" en tests-client/pdfTableLayoutC5.test.ts (V 03.15.33).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-179',
      modulo: 'Métricas, Manual en Pantalla, Flujograma y Word (C6)',
      titulo: 'Conteo unificado en listado, compuertas de unión sin «Sin Título», riesgos en español y numeración corrida',
      historiaUsuario: 'Como analista de procesos, quiero que el listado muestre siempre el mismo conteo funcional que el manual sin modificar proyectos viejos, que las compuertas de unión no aparezcan como «Sin Título», que la severidad de riesgos esté en español y que las secciones se numeren de corrido.',
      criteriosAceptacion: '1. GET /projects calcula nodeCount funcional al vuelo desde graph_data -> nodes sin alterar proyectos guardados en BD (21 en Compras, 11 en No Conformidades).\n2. Las compuertas de unión (GTW-03, PAR-02) se excluyen de las fichas del manual en pantalla y muestran «Unión» en el flujograma interactivo y paginado.\n3. formatRiskSeverityEs traduce Probabilidad/Impacto a español («Media / Alto», «Sin definir») en vista previa del manual y en Word.\n4. Las secciones condicionales de la vista previa y del Word se numeran de corrido sin saltar de 3 a 5 (V 03.15.34).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-180',
      modulo: 'Conteo Unificado y Condiciones Previas del Manual PDF (C6)',
      titulo: 'Conteo único en vista previa, portada PDF y navegador + resolución de condiciones previas a través de compuertas de unión',
      historiaUsuario: 'Como analista de procesos, quiero que el listado, la vista previa, el Manual PDF, el Word y el navegador muestren exactamente la misma cantidad de elementos (incluyendo uniones y excluyendo carriles) y que las condiciones previas del PDF citen las actividades reales en lugar de compuertas de unión ausentes de las fichas.',
      criteriosAceptacion: '1. TechnicalReportView, portada del Manual PDF (pdfFullManualExportService.ts) y ProcessHierarchyNavigator usan computeUnifiedProcessStats / report.totalElementsCount (21 en Compras, 11 en No Conformidades) sin volver a mostrar GTW-03 ni PAR-02 en las fichas.\n2. collectEffectivePredecessors en topologicalSort.ts atraviesa compuertas de unión (incluyendo cadenas y ciclos con protección anti-bucle) citando solo actividades reales en precedingConditions.\n3. Las condiciones previas que no provienen de uniones permanecen idénticas.\n4. Validado en tests-client/processMetricsC6.test.ts y tests-client/pdfTableLayoutC5.test.ts (V 03.15.35).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-181',
      modulo: 'Manual PDF y Manual Word — Matriz de Riesgos y Estructura (A7)',
      titulo: 'Incorporación de Matriz de Riesgos Operativos en el Manual PDF y alineación de las 8 secciones entre PDF y Word',
      historiaUsuario: 'Como analista de calidad ISO 9001, quiero que el Manual PDF incluya la Matriz de Riesgos Operativos con ID, actividad, riesgo, probabilidad, impacto y control mitigante, y que el Manual PDF y el Word tengan exactamente las mismas secciones en el mismo orden.',
      criteriosAceptacion: '1. computeRiskTableColumns y pdfFullManualExportService renderizan la Sección 7 (Matriz de Riesgos Operativos) con 6 columnas exactas (ID, Actividad, Riesgo, Probabilidad, Impacto, Control Mitigante) en español sin inventar valores.\n2. Manual PDF y Manual Word (.docx) comparten exactamente las mismas 8 secciones (1..8) en el mismo orden, ubicando subprocesos como 4.1, 4.2... dentro de la Sección 4.\n3. En No Conformidades, RSK-01 y su control mitigante aparecen en ambos documentos.\n4. Validado en tests-client/pdfTableLayoutC5.test.ts, missingDataC4.test.ts y processMetricsC6.test.ts (V 03.15.36).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-182',
      modulo: 'Manual PDF, Word y Matriz RACI — Subprocesos y Títulos (A7, A8)',
      titulo: 'Numeración correlativa 4.1/4.2 de subprocesos, texto único «Sin definir» y salto conjunto en PDF',
      historiaUsuario: 'Como analista de procesos, quiero que los subprocesos en PDF y Word se numeren correlativamente desde 4.1 conservando la referencia al paso principal, que los elementos sin título muestren siempre «Sin definir» y que el título de un subproceso no quede huérfano al final de una página del PDF.',
      criteriosAceptacion: '1. extractSubProcessManualSections asigna 4.1, 4.2... con contador propio conservando (Paso N · SUB-XX) tanto en PDF como en Word.\n2. Paso a paso PDF, Word y Matriz RACI (pantalla/PDF/Word/Excel) muestran "Sin definir" en nodos sin título (como SUB-01 y TMR-01).\n3. En el Manual PDF, el encabezado del subproceso reserva espacio conjunto para título + descripción + diagrama/primera ficha para no quedar huérfano.\n4. Validado en tests-client/subProcessManualA8.test.ts y tests-client/pdfTableLayoutC5.test.ts (V 03.15.37).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-183',
      modulo: 'Exportación PDF Multi-Hoja (A9)',
      titulo: 'Descarte de hojas sin figuras ni conectores puente e identificación persistente de carriles en PDF multi-hoja',
      historiaUsuario: 'Como analista de procesos que imprime diagramas en PDF multi-hoja, quiero que no se impriman hojas vacías sin figuras ni conectores necesarios y que todos los carriles mantengan su nombre legible incluso cuando las primeras columnas de una fila se descartan.',
      criteriosAceptacion: '1. pngExportService muestrea segmentos reales de cada conector SVG (edgeSegmentBoxesPx) y captura bandas verticales de carriles (laneBandsPx) sin modificar el PNG.\n2. computePosterTiles descarta hojas sin figuras ni trazos reales y poda hojas sin figuras en extremos/esquinas (< 2 vecinos), preservando hojas puente con conectores entre figuras.\n3. drawTileLaneOverlays repite el nombre y color del carril en el borde izquierdo de toda hoja donde el encabezado nativo quedó fuera, sin duplicarlo en columna 1 ni alterar membrete, guías, papel ni división.\n4. Validado en tests-client/pdfPosterTiling.test.ts (V 03.15.38).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-184',
      modulo: 'Exportación PDF Multi-Hoja (A9)',
      titulo: 'Margen dedicado a la izquierda para etiquetas de carril (sin tapar contenido) y color propio de cada carril',
      historiaUsuario: 'Como analista de procesos que imprime diagramas en PDF multi-hoja, quiero que las etiquetas de carril en hojas de continuación vayan en un margen propio a la izquierda del diagrama con el color real de cada carril, para leer todos los textos completos y conservar la misma escala en todas las hojas.',
      criteriosAceptacion: '1. computePosterTiles reserva un margen izquierdo dedicado (8 mm) descontado del ancho útil antes de calcular cortes y escala cuando hay > 1 columna, manteniendo exactamente el mismo mmPerPixel en todas las hojas (A4 horizontal/vertical, A3 y 2/3/4 columnas) y sin descontar en 1 hoja o 1 columna.\n2. drawTileLaneOverlays confina todas las etiquetas al corredor izquierdo [marginMm .. diagramXMm - 1.5], sin superponerse nunca con tarjetas, rombos o textos del diagrama ni en alturas < 24 mm.\n3. resolvePoolLaneColorHex toma customHeaderBgColor || customBgColor || customBorderColor || "#38BDF8", reflejando en cada franja el color propio del encabezado de la hoja 1.\n4. Se preserva todo lo aprobado (sin hojas vacías, sin duplicar en col 1, foliado correlativo, guías de unión, fondo blanco, membrete, pie y PNG intacto). Validado en tests-client/pdfPosterTiling.test.ts (V 03.15.39).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-185',
      modulo: 'Organigramas — Exportación PNG (U9)',
      titulo: 'PNG del organigrama sin recuadro de selección y códigos de unidad en una sola línea',
      historiaUsuario: 'Como analista organizacional, quiero que al exportar un organigrama a PNG no aparezca el recuadro ni el anillo de la unidad seleccionada y que códigos como UO-02 o STF-01 se muestren completos en una sola línea dentro de su etiqueta.',
      criteriosAceptacion: '1. Al exportar PNG, OrgChartEditor aplica .ps-export-stage (transition: none !important; outline: none !important) y quita foco activo antes de capturar.\n2. resolveOrgUnitCardVisualState en OrgUnitNode suprime borde acentuado, anillo ring-2, shadow-xl, hover y transition-all durante la exportación, generando el mismo PNG con o sin unidad seleccionada.\n3. ORG_UNIT_CODE_BADGE_CLASS fuerza inline-flex items-center whitespace-nowrap leading-none en los códigos y toCanvas embebe fuentes woff2 (getFontEmbedCSS + skipAutoScale), evitando cortes "UO-" / "02" y desbordes.\n4. Validado en tests-client/orgChartExportU9.test.ts (V 03.15.40).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-186',
      modulo: 'Organigramas — Exportación PNG (U9)',
      titulo: 'Precarga de fuentes del membrete PNG del organigrama antes de dibujar en canvas',
      historiaUsuario: 'Como analista organizacional, quiero que el primer PNG que exporto tras recargar la página salga con la misma tipografía correcta en el membrete que los siguientes, sin bloquear la descarga si alguna fuente demora o falla.',
      criteriosAceptacion: '1. buildOrgChartHeaderFontSpecs unifica pesos y tamaños exactos del membrete (Inter 700/500 y JetBrains Mono 600/700).\n2. ensureOrgChartHeaderFontsLoaded solicita cada fuente con document.fonts.load() antes de composeOrgChartCanvasWithHeader con timeout máximo de 2000 ms y tolerancia a fallos.\n3. El primer y segundo PNG tras recargar la página tienen tipografía idéntica en el membrete (salvo hora de emisión), conservando sin cambios la limpieza de selección y las etiquetas de códigos.\n4. Validado en tests-client/orgChartExportU9.test.ts (V 03.15.41).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-187',
      modulo: 'Editor de Procesos — Panel de Propiedades (U6)',
      titulo: 'Propiedades del carril mostrando solo datos propios del carril sin borrar datos guardados',
      historiaUsuario: 'Como analista de procesos, quiero que al seleccionar un carril en el lienzo el panel de Propiedades muestre solo los datos propios del carril y oculte los campos exclusivos de tareas, para editar carriles con claridad sin perder datos existentes.',
      criteriosAceptacion: '1. getNodePropertyVisibility("PoolLane") oculta Modo Presentación, Carril Organizativo, Marco, Link Web, Plazo de Ejecución, Tiempo de Trabajo (Simulador), Matriz SIPOC y Riesgos Operativos.\n2. Para PoolLane el panel muestra Propiedades del Carril, ID, Título del Carril, Descripción, Rol/Cargo Responsable, Herramienta/Sistema TI, acceso a Gestionar carriles y Estilo & Apariencia.\n3. No se borran ni migran datos ya guardados; tareas, controles de calidad, subprocesos, eventos y compuertas no cambian.\n4. Validado en tests-client/nodePropertiesVisibilityU6.test.ts (V 03.15.42).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-188',
      modulo: 'Dashboard — Modal Nuevo Proyecto (UX Responsive)',
      titulo: 'Modal «Nuevo Proyecto» desplazable con encabezado y botones siempre visibles en pantallas bajas',
      historiaUsuario: 'Como usuario en pantallas bajas o móviles, quiero que el modal «Nuevo Proyecto» tenga scroll interno y mantenga visibles el encabezado y los botones Cancelar y Crear Proyecto, para poder crear proyectos en 862×535 y 390×844.',
      criteriosAceptacion: '1. NewProjectModal aplica flex flex-col max-h-[calc(100dvh-2rem)] en el panel, shrink-0 en el encabezado y pie, y overflow-y-auto flex-1 min-h-0 en el cuerpo de campos.\n2. El botón Crear Proyecto y el encabezado permanecen accesibles en 862×535 y 390×844 igual que en Nuevo Organigrama (V 03.15.42).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-189',
      modulo: 'Barra Superior — Menú Herramientas (UX Responsive)',
      titulo: 'Menú Herramientas por encima del panel inferior de Propiedades en tablet (862 px)',
      historiaUsuario: 'Como analista trabajando en pantallas de 862 px con el panel inferior de Propiedades abierto, quiero que el menú Herramientas se despliegue por encima del panel para poder usar Comparar Versiones, Navegador y Editar Ficha sin que los clics caigan en el panel.',
      criteriosAceptacion: '1. Header eleva su stacking context de z-30 a z-[45], quedando por encima de BottomSheet (z-40) y por debajo de modales (z-50).\n2. Los desplegables de Herramientas y Vistas incorporan max-h-[calc(100dvh-4.5rem)] overflow-y-auto para no recortarse en pantallas bajas (V 03.15.42).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-190',
      modulo: 'Control de Versiones — Banner de Versión Reciente',
      titulo: 'Supresión de aviso confuso tras guardar versión propia y distinción explícita Borrador / Congelada',
      historiaUsuario: 'Como analista de procesos, quiero que al guardar una nueva versión congelada no aparezca un aviso confuso ofreciéndome cargar la versión congelada recién creada y que cuando corresponda el aviso identifique claramente si se trata del Borrador o de una versión Congelada.',
      criteriosAceptacion: '1. saveProjectAsNewRevision sincroniza el updatedAt del borrador con el del servidor y registra la instantánea recién creada en selfSavedSnapshotFileNames, manteniendo al usuario editando en el borrador sin aviso.\n2. detectNewerVersionAvailable no sugiere desde el borrador instantáneas congeladas de igual o menor versión ni instantáneas recién guardadas por el mismo usuario.\n3. NewerVersionBanner resetea isDismissed al cambiar de proyecto y muestra etiqueta explícita Borrador o Congelada con acción acorde (Abrir Borrador / Cargar Versión Congelada).\n4. Validado en tests-client/frozenVersionsDiffA5.test.ts (V 03.15.42).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-191',
      modulo: 'Control de Versiones y Concurrencia — Apertura y Creación de Proyectos',
      titulo: 'Restablecimiento de modo edición y candado POST /api/locks al abrir borradores o crear proyectos tras ver una versión congelada',
      historiaUsuario: 'Como analista de procesos, quiero que al pulsar «Abrir Borrador», crear un proyecto nuevo, importar un JSON o abrir un proyecto desde el buscador tras haber visto una versión congelada, el lienzo vuelva a abrirse en modo edición con su candado (y en solo lectura con aviso si otra persona ya lo edita).',
      criteriosAceptacion: '1. openProject invoca acquireCanvasLock cuando el proyecto no es solo lectura y el llamador no resolvió el candado previamente, cubriendo Abrir Borrador, importar JSON, buscador Ctrl+K y tour sin tocar los textos del aviso.\n2. createNewProject adquiere candado de edición y restablece EDITOR tras guardar el proyecto nuevo, incluso después de abrir una versión congelada.\n3. Si otro editor tiene el candado del borrador, mantiene READ_ONLY y muestra el aviso de conflicto; si se cambia de archivo, acquireCanvasLock libera el candado anterior.\n4. Validado en tests-client/frozenVersionsDiffA5.test.ts (V 03.15.43).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-192',
      modulo: 'Concurrencia de Candados y Buscador Rápido (Ctrl+K)',
      titulo: 'Desduplicación de POST/DELETE /api/locks y etiqueta Borrador / Congelada en el buscador rápido',
      historiaUsuario: 'Como analista de procesos, quiero que al abrir o cambiar de proyecto se envíe un único POST o DELETE de candado sin duplicados y que el buscador rápido Ctrl+K distinga claramente entre Borrador y versión Congelada.',
      criteriosAceptacion: '1. PresenceService sincroniza lockedProjectFileName con useAuthStore (syncLockState), evitando el segundo POST /api/locks al abrir proyectos editables desde Cargar, Abrir Borrador, Nuevo Proyecto, Importar JSON y Ctrl+K.\n2. stopPresenceHeartbeat limpia lockedProjectFileName sincrónicamente antes del await, reduciendo de 3 a 1 el DELETE /api/locks al cambiar de versión y manteniendo intactos el heartbeat (60 s), la liberación por inactividad y al salir.\n3. CommandPaletteModal (Ctrl+K) muestra la píldora Borrador o Congelada junto a cada proceso y permite buscar por esos términos.\n4. Validado en tests-client/frozenVersionsDiffA5.test.ts (V 03.15.44).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-193',
      modulo: 'Concurrencia de Candados y Buscador Rápido (Ctrl+K)',
      titulo: 'Candado único al abrir desde el listado sin DELETE intermedio y búsqueda multi-término en Ctrl+K',
      historiaUsuario: 'Como analista de procesos, quiero que al abrir un proyecto o crear uno nuevo desde el listado se envíe un único POST /api/locks sin un DELETE intermedio que pueda desbloquear el proyecto por carrera, y poder combinar nombre y estado en el buscador Ctrl+K.',
      criteriosAceptacion: '1. PresenceService.stopPresenceHeartbeat solo libera el candado cuando targetProject es no nulo y coincide con lockedProjectFileName, evitando que el cleanup del listado (null) suelte el candado recién adquirido.\n2. Abrir desde listado ("Cargar", clic en tarjeta, "Nuevo Proyecto") envía exactamente 1 POST y 0 DELETE; salir al listado o cerrar pestaña envía 1 DELETE; pasar de proyecto A a B envía 1 DELETE (A) y 1 POST (B).\n3. CommandPaletteModal evalúa todos los términos separados por espacio, permitiendo búsquedas combinadas como "Compras congelada".\n4. Validado en tests-client/frozenVersionsDiffA5.test.ts (V 03.15.45).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-194',
      modulo: 'Concurrencia de Candados — Ciclo de Vida Dashboard / Lienzo',
      titulo: 'Eliminación definitiva de DELETE+POST en apertura de otro/nuevo proyecto desde listado y bloqueo contra re-adquisición en transiciones',
      historiaUsuario: 'Como analista de procesos, quiero que al abrir cualquier proyecto (el mismo, otro distinto o uno nuevo) desde el listado siempre se envíe exactamente 1 POST y 0 DELETE, y que al cambiar de proyecto con Ctrl+K un latido de presencia nunca vuelva a tomar el candado del proyecto cerrado.',
      criteriosAceptacion: '1. App.tsx depende de activePresenceProjectFileName/Title calculados según activeView === CANVAS y PresenceService.startPresenceHeartbeat nunca suelta un candado por transición con null.\n2. acquireCanvasLock deshabilita lockEligibility antes de liberar el candado anterior y sendPresencePing libera cualquier candado tardío si el proyecto activo cambió durante el await.\n3. Secuencia automática abrir A -> listado -> abrir B -> listado -> crear C -> Ctrl+K a A validada en tests-client/frozenVersionsDiffA5.test.ts (V 03.15.46).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-195',
      modulo: 'Dashboard de Proyectos y Organigramas — Vista de Lista',
      titulo: 'Selector Tarjetas / Lista persistente y tablas compactas ordenables en Proyectos y Organigramas',
      historiaUsuario: 'Como usuario con muchos proyectos y organigramas, quiero alternar entre vista de Tarjetas y una vista de Lista compacta y ordenable que conserve mis acciones, historial de versiones y permisos, para recorrer muchos elementos sin desplazarme tanto.',
      criteriosAceptacion: '1. Selector accesible Tarjetas / Lista (aria-label, aria-pressed, teclado) junto al buscador en Proyectos y Organigramas, con Tarjetas por defecto sin cambios y preferencia independiente en localStorage con fallback silencioso.\n2. Proyectos muestra las 10 columnas requeridas en filas <= 56 px con ordenamiento (aria-sort + flecha), historial desplegable "N versiones" con Cargar, Abrir + menú "⋯" con los mismos permisos que la tarjeta, y 1 solo POST /api/locks al abrir.\n3. Organigramas muestra las 7 columnas requeridas en filas <= 56 px con ordenamiento por código/nombre/estado/unidades y las mismas acciones y permisos.\n4. En < 768 px ambas listas muestran filas compactas de 2 líneas sin scroll horizontal, funcionando en modo claro y oscuro y sin volver a pedir datos al servidor al cambiar de vista. Validado en tests-client/dashboardListView.test.ts (V 03.16.00).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-196',
      modulo: 'Dashboard de Proyectos y Organigramas — Vista de Lista (Pulido Visual)',
      titulo: 'Menú flotante "⋯" medido dentro del viewport, anchos de 10 columnas sin recortes, fecha corta y filas móviles de 2 líneas con área táctil de 44 px',
      historiaUsuario: 'Como usuario de la vista de lista en escritorio (1149×714) y móvil (390×844), quiero que el menú "⋯" nunca se salga de la pantalla en las últimas filas, que códigos y fechas se lean completos sin solapamientos y que las filas móviles sean de 2 líneas con botones cómodos de 44 px.',
      criteriosAceptacion: '1. FloatingActionMenu mide su alto real con useLayoutEffect, abre hacia arriba si no entra abajo, aplica max-height con scroll si no entra en ningún lado y respeta 8 px de margen, cerrándose al desplazar la página o redimensionar.\n2. En Proyectos (1149 px) las 10 columnas entran sin scroll horizontal ni recortes: códigos completos (incluso PRC-001-2026), "N versiones" sin encimarse con "Mi permiso", fecha corta DD/MM/AA HH:mm con fecha larga en title y botón "⋯" completo dentro del borde.\n3. En < 768 px Proyectos usa 2 líneas compactas y Organigramas amplía "Abrir" y "⋯" a 44 px.\n4. Validado en tests-client/dashboardListView.test.ts (V 03.16.01).',
      fechaImplementacion: '2026-12-24',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-197',
      modulo: 'Dashboard de Proyectos y Organigramas — Vista de Lista (Portal y Móvil)',
      titulo: 'Portal sin margen heredado en menú "⋯", fecha móvil completa con varias versiones y área táctil ampliada en "N v."',
      historiaUsuario: 'Como usuario de la vista de lista en escritorio y móvil, quiero que el menú "⋯" no herede márgenes del contenedor padre (margin-top 0px) en ninguna fila visible, y que en móvil (390 px) las filas con varias versiones muestren la fecha completa y un botón "N v." fácil de tocar sin agrandar la fila ni invadir "Abrir".',
      criteriosAceptacion: '1. FloatingActionMenu se renderiza mediante createPortal en document.body con margin: 0 (!m-0), midiendo alto real incluidos bordes y conservando cierre con Escape, clic afuera, scroll y resize; margin-top calculado = 0px en Proyectos y Organigramas.\n2. En cualquier fila visible (arriba, medio y abajo) en 1149×714 y 390×844 el menú queda a >= 8 px de los bordes y no tapa su botón.\n3. En Proyectos móvil (< 768 px) las filas con varias versiones muestran DD/MM/AA completo (con fecha larga en title) y el botón "N v." amplía su área táctil a 40 px de alto sin aumentar el alto de la fila ni invadir "Abrir".\n4. Validado en tests-client/dashboardListView.test.ts (V 03.16.02).',
      fechaImplementacion: '2026-12-26',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-198',
      modulo: 'Compartir Proyecto por Link — Vista Pública de Solo Visualización',
      titulo: 'Creación y revocación de links públicos de solo visualización (/compartido/<token>) con hash SHA-256, allowlist y rate limit por IP',
      historiaUsuario: 'Como propietario de un proyecto o Administrador, quiero generar y revocar links públicos de solo visualización (de una versión congelada o del contenido actual, con vencimiento configurable) para que terceros sin cuenta puedan ver el diagrama y el detalle de sus nodos sin editar ni acceder al resto de la aplicación.',
      criteriosAceptacion: '1. Acción "Compartir link de visualización" disponible en tarjeta, vista lista y proyecto abierto solo para propietario y ADMIN, validado estrictamente en el servidor.\n2. Tabla independiente project_share_links (migración 010) guardando únicamente hash SHA-256 de token criptográfico de 192 bits (mostrado una única vez) sin alterar proyectos guardados.\n3. Endpoint público GET /api/public/shared/:token con allowlist estricto (sin correos, IDs, participantes, permisos, fileName ni otras versiones), rate limit por IP, Cache-Control: no-store, no-referrer, noindex y mensaje uniforme "Este link no está disponible" ante inexistente, vencido, revocado o eliminado.\n4. Vista pública /compartido/<token> (con rewrite de Vercel) sin llamadas a /api/locks, /api/presence ni /api/projects, con zoom/pan/pinch/ajuste a pantalla, detalle seguro de nodos en texto plano y subprocesos no navegables.\n5. Validado end-to-end en tests/share-links.test.ts (V 03.17.00).',
      fechaImplementacion: '2026-12-26',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-199',
      modulo: 'Compartir Proyecto por Link — Estabilidad, Logs y Estados de Error',
      titulo: 'Logs sanitizados de errores en servidor, separación de estados en ShareProjectModal, distinción 404/500 en vista pública y etiqueta sin recorte en lista',
      historiaUsuario: 'Como administrador y usuario de links compartidos, quiero que el servidor registre errores reales sin exponer tokens, que el modal de compartir no afirme datos vacíos cuando falla la carga, que la vista pública distinga 404 de errores 500/red con botón Reintentar y que el menú "⋯" muestre "Compartir link" sin cortarse.',
      criteriosAceptacion: '1. Router y rutas share-links registran pgCode/mensaje real en consola del servidor enmascarando el token (/public/shared/[redacted] y prefijo de hash), devolviendo 500 genérico sin tapar fallos con listas vacías.\n2. ShareProjectModal separa estados loading/error/ready: ante error muestra "No se pudo cargar la información" con "Reintentar", deshabilita "Crear link" y no afirma ausencia de versiones congeladas ni links.\n3. PublicSharedProjectView mantiene "Este link no está disponible" para 404 y muestra "No se pudo cargar en este momento. Probá de nuevo." con botón "Reintentar" para 500 o error de red.\n4. En vista Lista el menú "⋯" muestra "Compartir link" con title/aria-label "Compartir link de visualización" sin alterar margen ni posición del portal. Validado en tests/share-links.test.ts y tests-client/shareLinkPath.test.ts (V 03.17.01).',
      fechaImplementacion: '2026-12-26',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-200',
      modulo: 'Compartir Proyecto por Link — Vista Pública (Tema Claro, Fecha Móvil y Confirmación)',
      titulo: 'Aplicación completa de variables de tema claro/oscuro aisladas en /compartido/<token>, fecha visible en 390 px y confirmación antes de revocar',
      historiaUsuario: 'Como visitante de un link compartido o administrador de links, quiero poder alternar entre modo claro y oscuro legibles sin afectar el tema de la app principal, ver la fecha del proyecto también en celular (390 px) y confirmar antes de revocar un link para evitar bajas accidentales.',
      criteriosAceptacion: '1. PublicSharedProjectView aplica todas las variables CSS (--theme-*) con applyThemeToDocument usando PRESET_THEMES[antigravity-light/dark], persiste en ps_public_share_theme (fallback seguro si localStorage falla), se conserva al recargar y nunca modifica procesos_theme_id.\n2. Modo claro y oscuro legibles en encabezado, etiquetas, nodos, panel de detalle, controles y pantallas de error/no disponible.\n3. Fecha visible en 390 px (DD/MM/AA, fecha larga en title) sin scroll horizontal ni recortes.\n4. Revocar solicita confirmación explícita aclarando que el link deja de funcionar y no se puede reactivar. Validado en tests-client/shareLinkPath.test.ts (V 03.17.02).',
      fechaImplementacion: '2026-12-26',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-201',
      modulo: 'Nodos BPMN y Modal de Links Compartidos — Contraste Modo Claro y Auto-Scroll',
      titulo: 'Contraste WCAG AA (>= 4.5:1) en etiquetas de todos los tipos de nodo en modo claro sin alterar modo oscuro, y desplazamiento automático al confirmar revocación',
      historiaUsuario: 'Como lector de diagramas en modo claro (incluyendo /compartido/<token>) y administrador de links compartidos, quiero que las etiquetas de todos los tipos de nodo sean plenamente legibles (>= 4.5:1) sin modificar el modo oscuro, y que al pulsar Revocar el modal se desplace para mostrar la confirmación completa.',
      criteriosAceptacion: '1. User Task, Service Task, Manual Task, Subproceso, CONTROL, TMR/ESTRICTO, INI, FIN, GTW, PAR, QC y RIESGO usan tonos -800 en modo claro (>= 4.5:1 WCAG AA) conservando sin cambios sus clases dark:* en modo oscuro.\n2. En ShareProjectModal, pulsar Revocar desplaza suavemente el cuerpo del modal para mostrar completo el cuadro de confirmación.\n3. Validado matemáticamente con fórmula WCAG 2.1 en tests-client/shareLinkPath.test.ts (V 03.17.03).',
      fechaImplementacion: '2026-12-27',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-202',
      modulo: 'Links Compartidos — Visualización Multinivel de Subprocesos',
      titulo: 'Navegación por doble clic y migas de pan dentro de subprocesos en la vista pública /compartido/<token>',
      historiaUsuario: 'Como lector de un link compartido de solo visualización, quiero poder hacer doble clic sobre los subprocesos del proyecto para recorrer su diagrama interno con botón Volver y ruta de niveles manteniendo el aislamiento de solo lectura.',
      criteriosAceptacion: '1. server/shareAllowlist.ts serializa recursivamente subProcessCanvas y compressedSnapshot (tope 6 niveles) usando el allowlist estricto sin filtrar links externos, correos, IDs ni secretos.\n2. src/utils/sharedSubProcess.ts resuelve nodos y conexiones por nivel (raíz y anidados).\n3. PublicSharedProjectView permite entrar por doble clic en SubProcess (o botón Abrir subproceso en móvil), subir por doble clic en EndEvent o barra de migas con botón Volver y ajusta fitView en cada nivel.\n4. Validado en tests/share-links.test.ts y tests-client/sharedSubProcess.test.ts (V 03.18.00).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-203',
      modulo: 'Links Compartidos — Consulta Posterior de Links ya Creados',
      titulo: 'Cifrado AES-256-GCM en BD y consulta/copia/apertura bajo demanda en ShareProjectModal',
      historiaUsuario: 'Como propietario o Administrador de un proyecto, quiero poder volver a ver, copiar y abrir un link compartido activo desde Links creados sin tener que revocarlo y generar otro.',
      criteriosAceptacion: '1. Migración 011 agrega token_encrypted NULL sin afectar proyectos ni links heredados.\n2. POST /share-links guarda token_encrypted (AES-256-GCM) además de token_hash.\n3. GET /share-links/:linkId/url solo accesible a propietario y ADMIN valida estado activo, audita PROJECT_SHARE_LINK_REVEALED y devuelve sharePath.\n4. ShareProjectModal muestra Ver link / Copiar / Abrir en links nuevos y aviso honesto en links previos sin copia cifrada (V 03.19.00).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-204',
      modulo: 'Links Compartidos — Marcador [+] en Subprocesos Públicos',
      titulo: 'Renderizado e interacción del botón [+] debajo de tarjetas de subproceso en /compartido/<token>',
      historiaUsuario: 'Como lector de un link compartido, quiero ver y pulsar el signo [+] debajo de cada subproceso navegable al igual que en el lienzo de trabajo para entrar a su diagrama interno.',
      criteriosAceptacion: '1. ExportRenderContext propaga onOpenSubProcess en PublicSharedProjectView.\n2. SubProcessNode renderiza el botón [+] únicamente en lienzo interactivo y vista pública cuando existe diagrama interno, manteniéndolo oculto en exportaciones PNG/PDF (V 03.19.00).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-205',
      modulo: 'Tarjetas BPMN — Truncado Adaptativo por Líneas Completas',
      titulo: 'Cálculo dinámico de líneas disponibles con tres puntos (...) sin cortar textos a la mitad en lienzo y vista pública',
      historiaUsuario: 'Como modelador y lector de diagramas, quiero que las tarjetas muestren todas las líneas de texto completas para las que haya espacio real y terminen con tres puntos (...) cuando no entren completas.',
      criteriosAceptacion: '1. computeAdaptiveLineClamps y useAdaptiveNodeTextClamp miden la altura útil libre sin invadir cabeceras ni pies ni recalcular en exceso.\n2. TaskNode, SubProcessNode, QualityCheckpointNode y StickyNoteNode (solo lectura) evitan cortes verticales a mitad de línea y recalculan al redimensionar con NodeResizer.\n3. Validado en tests-client/adaptiveLineClamp.test.ts (V 03.19.00).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-206',
      modulo: 'Lienzo, Vista Pública y Exportaciones — Correcciones QA',
      titulo: 'Truncado independiente del zoom, doble clic seguro en Fin, handles ocultos en /compartido, descripción en QCP y mejoras PDF/PNG/migas',
      historiaUsuario: 'Como usuario y lector de diagramas, quiero que las tarjetas conserven exactamente las mismas líneas y puntos suspensivos en cualquier zoom y PNG, que el doble clic en Fin vuelva siempre al nivel padre y que los handles permanezcan ocultos en vista pública.',
      criteriosAceptacion: '1. useAdaptiveNodeTextClamp mide solo en px CSS locales (offsetHeight/clientHeight/ResizeObserver + document.fonts.ready) sin getBoundingClientRect y hasExplicitNodeHeight evita truncar/encoger tarjetas auto-alto.\n2. PublicSharedProjectView demora 250 ms la apertura del panel al pulsar SubProcess o EndEvent en subprocesos y cancela ante doble clic.\n3. Los 8 nodos ocultan handles con opacity:0, pointer-events:none e isConnectable={false} cuando isExportRender es true.\n4. QualityCheckpointNode renderiza descripción y título completo sin max-h-[45%], ExportStage/PNG emite ... literal, imageExportService elimina tope de 4 líneas y las migas hacen scroll al nivel activo.\n5. Validado en tests-client/adaptiveLineClamp.test.ts (V 03.19.01).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    },
    {
      id: 'PST-207',
      modulo: 'Usabilidad Etapa 1 — Encabezado, Menú Proyecto, Lienzo, Auditor Multinivel y Navegación',
      titulo: 'Accesos visibles sin recortes, menú Proyecto agrupado, apertura zoom >= 0.6, Auditor recursivo con Corregir y Volver fijo',
      historiaUsuario: 'Como usuario de ProcesStudio en escritorio y móvil, quiero ver siempre el código/nombre y acciones del proyecto sin botones cortados, abrir diagramas a zoom legible, insertar nodos en espacio libre enfocados en título y navegar/auditar subprocesos sin trabas.',
      criteriosAceptacion: '1. Header sin solapamiento de 1024 a 1920 px con título >= 120 px, menú Proyecto agrupado, estado de Guardado aparte y Editar ficha quitado de Herramientas.\n2. Apertura del lienzo con panel derecho cerrado por defecto (mini-dock visible para reabrirlo y preferencia por usuario) y zoom mínimo 0.6 encuadrando Inicio.\n3. runProjectQualityAudit recorre todo el árbol interno, filtra Todo el proceso / Solo este nivel y Corregir navega, acerca, enfoca el campo y fija arriba Volver al Auditor sin taparse con avisos.\n4. Agregar elementos calcula área visible predictiva (panel derecho, migas, minimapa, controles, barra móvil y avisos), espera medición DOM y panea sin cambiar zoom, garantiza contención total en carril (incluso extremo derecho y [+] de SubProcess), agrupa escritura en Undo y QCP recalcula fuentes.\n5. Botón Volver fijo en migas de Lienzo y /compartido, doble clic lento 400 ms, tests en stage1Usability.test.ts y E2E Chrome real (V 03.20.00–V 03.20.03).',
      fechaImplementacion: '2026-12-28',
      estado: 'Implementado / Producción'
    }
  );
  console.log('📊 Generando archivo Excel de Historias de Usuario...');

  // Create worksheet data
  const headers = [
    'ID',
    'Módulo / Componente',
    'Título del Desarrollo',
    'Historia de Usuario (User Story)',
    'Criterios de Aceptación (Acceptance Criteria)',
    'Fecha de Implementación',
    'Estado'
  ];

  const rows = userStories.map(story => [
    story.id,
    story.modulo,
    story.titulo,
    story.historiaUsuario,
    story.criteriosAceptacion,
    story.fechaImplementacion,
    story.estado
  ]);

  const worksheetData = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

  // Column widths
  worksheet['!cols'] = [
    { wch: 12 },  // ID
    { wch: 26 },  // Módulo
    { wch: 38 },  // Título
    { wch: 65 },  // Historia de Usuario
    { wch: 75 },  // Criterios de Aceptación
    { wch: 22 },  // Fecha
    { wch: 24 }   // Estado
  ];

  // Create workbook
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Historias de Usuario');

  // Paths
  const rootPath = path.resolve(__dirname, '../HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx');

  // Write files
  XLSX.writeFile(workbook, rootPath);
  console.log(`✓ Archivo generado en raíz: ${rootPath}`);


  console.log(`✅ Total de Historias de Usuario registradas: ${userStories.length}`);
}

generateExcel();
