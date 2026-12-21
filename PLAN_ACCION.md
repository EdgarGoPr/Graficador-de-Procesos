# Plan de Acción Pendiente — ProcesStudio (`V 3.15.13`)

> Documento vivo de ruta técnica sobre **lo que falta por hacer** en **ProcesStudio** (`https://graficador-de-procesos.vercel.app/`), actualizado al **21/12/2026** tras completar hasta `V 3.15.13` (`PST-158`).
> **Estado base en producción (`main`):** ya completados **Etapa 1** (`C1`, `C6`, `C4`, `C5`), **Etapa 2** (`C3`, `C2`, `U3`), **Etapa 3** (`C7`, `A1`, `A10`, `U13`) y los puntos **`A4`** y **`A5`** de **Etapa 4**.

---

## 1. Reglas Obligatorias de Trabajo y Resguardos

### 1.1. Reglas del Flujo
1. **Un solo ID por vez**, respetando el orden de etapas (**Etapa 4 → Etapa 5 → Etapa 6 → Etapa 7**).
2. **Antes de tocar código para cualquier ID**, registrar/actualizar el diagnóstico en este plan (`archivos involucrados`, `causa confirmada en el código`, `cambio mínimo propuesto` y `pantallas/exportaciones afectadas`) y esperar la **aprobación explícita de Edgar**.
3. **Cambio mínimo necesario:** no refactorizar ni renombrar código ajeno al ID ni actualizar dependencias.
4. **Sin migraciones ni alteraciones destructivas:** cualquier dato nuevo debe ser campo opcional compatible con JSON y registros existentes en producción (sin alterar ni migrar automáticamente proyectos/organigramas previos al abrirlos).
5. **Versionado, Excel y Git:** al concluir cada ID aprobado, sincronizar PATCH SemVer (`version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `scripts/generate-user-stories.cjs` + `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`), correr `npm run build` y `npm test`, y realizar `commit` + `push` automático a `origin/main`.
6. **Pruebas seguras:** probar siempre en copias `[PRUEBA]` (ej. `PRC-5356`), nunca sobre proyectos reales (`PRC-5354`, `PRC-5355`, `ORG-0003`).

### 1.2. Lo que NO se debe romper (Resguardo permanente)
- **Compatibilidad de proyectos/organigramas:** respetar formatos e importación de JSON (`03.15.00`), claves raíz (`nodes`, `edges`, `pools`, `raciOverrides`, `documentControl`, `linkedOrgChartId`, `edgeStyle`, `defaultRoutingMode`, `schemaVersion`, `projectId`, `fileName`), propiedades de nodos/conectores (`conditionText`, `slaDuration`, `operationalRisks`, etc.), campos de organigrama y todos los prefijos de códigos (`PRC-`, `ORG-`, `UO-`, `STF-`, `TSK-`, `QCP-`, `GTW-`, `PAR-`, `INI-`, `FIN-`, `CAR-`, `SUB-`, `TMR-`, `RSK-`).
- **Seguridad y administración:** no modificar login, doble factor (2FA), roles, permisos por proyecto, consola de administración ni registros de auditoría.
- **Funcionalidades validadas y diseño base:** respetar distribución SVG, flujograma sin retornos, autoguardado de borradores, deshacer/rehacer, Navegador de jerarquías, edición de conectores, subprocesos, RACI con `raciOverrides`, mapa de calor del simulador, temas claro/oscuro y tamaños fijados manualmente.
- **Funciones fuera de alcance (Anexo B — no tocar):** alta de usuarios y permisos, importación JSON, carga de documentos en generador/Bóveda, notas de voz, botones de imprimir, tour guiado y vista celular actual (salvo lo pedido puntualmente).

---

## 2. Resumen de Etapas Pendientes

| Etapa | IDs pendientes | Criterio de cierre |
| --- | --- | --- |
| **4. Control documental (cont.)** | `A3`, `A13`, `A14` | Un proceso aprobado queda en solo lectura y las salidas reflejan edición ISO y alcance del sello SHA-256 |
| **5. Archivos de salida** | `C8`, `A6`, `A9`, `A8`, `A7` | BPMN, Manual PDF (< 5 MB), PDF multi-hoja, Subprocesos en manual y Word `.docx` coinciden en contenido y abren sin errores |
| **6. Alcance para empresas** | `A2`, `A12`, `A11` | Aprobación individual de Staff con dependientes, plantilla empresa y simulador |
| **7. Usabilidad** | `U1`, `U2`, `U4`, `U5`, `U6`, `U7`, `U8`, `U9`, `U10`, `U11`, `U12`, `U14`, `U15`, `U16`, `U17`, `U18` *(solo diagnóstico)* | Aprobación individual de cada punto en el navegador |

**Total pendiente:** **27 puntos de implementación** + **1 punto de diagnóstico (`U18`)**.

---

## 3. Detalle de Lo Que Falta Hacer

### 3.1. Etapa 4 — Control Documental (Restante: `A3 → A13 → A14`)

#### `A3` · Aprobación de procesos (`D2`)
- **Problema actual:** el organigrama posee circuito de aprobación completo, mientras que en procesos `documentControl.status` es un desplegable libre dentro del manual y permite pasar a «Vigente» sin control. En el organigrama también se permite aprobar un borrador sin revisor.
- **Objetivo:**
  - Aplicar a los procesos el circuito controlado: **Borrador → En Revisión → Aprobado → Vigente**.
  - Registrar quién y cuándo revisó y aprobó (`reviewedBy*`, `approvedBy*`, timestamps).
  - Dejar en **solo lectura** un proceso Aprobado o Vigente (para editar debe crearse una nueva revisión).
  - Incorporar la decisión **D2**: opción configurable para exigir revisor distinto del autor (desactivada por defecto en documentos existentes).
- **Límites:** no alterar el estado actual de documentos ya guardados ni las dos reglas de aprobación ya existentes en el organigrama; cualquier campo nuevo debe ser opcional en `JSONB` (sin romper compatibilidad previa).
- **Criterio de aceptación:** un proceso aprobado no se puede editar sin crear una revisión; un usuario sin permiso de aprobación no puede aprobar.

#### `A13` · Edición de ISO 9001 (`D3`)
- **Problema actual:** el texto `ISO 9001:2015` está fijo en manuales y membretes.
- **Objetivo:**
  - Implementar selector configurable por proyecto (**D3**: `2015` por defecto / `2026`, publicada el 16/09/2026 con transición hasta 30/09/2029).
  - Propagar la edición elegida a todas las salidas y membretes del proyecto (PDF Manual, Reporte Técnico, PDF diagrama, Word `.docx`, etc.).
- **Límites:** proyectos existentes permanecen en `2015` sin migraciones; no agregar afirmaciones de cumplimiento normativo.
- **Criterio de aceptación:** cambiar la edición en un proyecto actualiza todas sus menciones en las exportaciones de ese proyecto.

#### `A14` · Alcance del Sello SHA-256
- **Problema actual:** el «Sello de Integridad Documental» no coincide con la huella del archivo y el manual no informa qué contenido exacto representa ni cómo verificarlo.
- **Objetivo:**
  - Auditar en el código exactamente sobre qué datos/cadena se calcula el hash SHA-256 del sello.
  - Mostrar en una línea clara junto al sello en el manual qué contenido cubre exactamente.
- **Límites:** **no** implementar herramienta ni flujo de verificación sin aprobación explícita previa.
- **Criterio de aceptación:** el manual explica en una línea precisa qué contenido representa el sello.

---

### 3.2. Etapa 5 — Archivos de Salida (`C8 → A6 → A9 → A8 → A7`)

#### `C8` · Exportador BPMN 2.0 completo
- **Problema actual:** el XML `.bpmn` omitía `BPMNEdge` (diagrama invisible), no generaba `BPMNShape` de participante, asignaba tamaño uniforme `210×120` causando solapes, exportaba temporizador como `userTask`, dejaba subprocesos vacíos y perdía plazos, sistemas, riesgos y descripciones.
- **Objetivo:**
  - Generar `BPMNEdge` con puntos de trazado (`waypoint`) para cada conector y `BPMNShape` para el participante.
  - Respetar dimensiones estándar por tipo: eventos `36×36`, compuertas `50×50`, tareas/subprocesos acordes.
  - Exportar temporizador como `intermediateCatchEvent` con `timerEventDefinition`.
  - Incluir los elementos internos de cada subproceso y exportar descripción en `documentation`.
  - Persistir plazo, sistema, riesgos y condición de punto de control en `extensionElements` con espacio de nombres (`namespace`) propio.
- **Límites:** conservar identificadores de elementos, asignación a carriles y extensión `.bpmn`.
- **Criterio de aceptación:** el XML valida contra el esquema BPMN 2.0; Compras abre en `bpmn.io` con sus 5 carriles y 24 líneas visibles sin figuras encimadas.

#### `A6` · Peso del Manual PDF (< 5 MB)
- **Problema actual:** los manuales PDF pesan decenas de megabytes (74,7 MB en Compras por una sola imagen sin comprimir de `9036×2754`).
- **Objetivo:** insertar el diagrama en el manual como vector o como imagen comprimida eficientemente manteniendo nitidez.
- **Límites:** conservar la legibilidad total del diagrama.
- **Criterio de aceptación:** Manual PDF debajo de **5 MB**, con títulos de tareas legibles al `400 %` de zoom.

#### `A9` · PDF Multi-Hoja (tiling sin cortes ni hojas vacías)
- **Problema actual:** el posterizador corta tarjetas entre páginas, produce franjas/hojas casi en blanco y exporta siempre con fondo oscuro.
- **Objetivo:**
  - Ajustar cortes entre figuras siempre que sea posible (evitando partir nodos a la mitad).
  - Descartar automáticamente franjas sin contenido real.
  - Usar fondo blanco por defecto en la impresión multi-hoja, ofreciendo la opción de conservar el fondo actual del lienzo.
- **Límites:** no modificar membrete, guías de unión, tamaño de papel ni las opciones de división existentes.
- **Criterio de aceptación:** Compras exporta sin hojas en blanco ni tarjetas cortadas.

#### `A8` · Subprocesos detallados dentro del Manual
- **Problema actual:** el manual menciona un subproceso como un paso único sin incluir su contenido interno.
- **Objetivo:** incorporar una sección por cada subproceso con su diagrama y su tabla de actividades numeradas jerárquicamente según el paso principal (ej. `SUB-01` dentro de No Conformidades).
- **Criterio de aceptación:** la actividad interna de `SUB-01` aparece documentada y diagramada dentro del manual de No Conformidades.

#### `A7` · Exportación Word real (`.docx`)
- **Problema actual:** el exportador actual genera un archivo HTML con extensión `.doc`, sin diagrama, sin plazos en la tabla de actividades ni secciones SIPOC, RACI e historial.
- **Objetivo:** generar un archivo `.docx` real y editable con tablas reales, diagrama visible, plazos, SIPOC, RACI e historial de cambios equivalente al Manual PDF.
- **Criterio de aceptación:** abre en Microsoft Word sin advertencias de formato, con tablas editables y diagrama visible.

---

### 3.3. Etapa 6 — Alcance para Empresas (`A2 → A12 → A11`)

#### `A2` · Subordinados en áreas Staff (Organigramas)
- **Problema actual:** las unidades de tipo Staff tienen deshabilitados los botones para agregar dependientes y están excluidas de las opciones de superior jerárquico.
- **Objetivo:**
  - Permitir agregar dependientes debajo de una unidad Staff y poder elegirla como superior.
  - Conservar la posición lateral y conector punteado de la unidad Staff, conectando a sus dependientes con línea normal y sin superposición en vertical, horizontal ni exportación PNG.
- **Límites:** no alterar el layout de organigramas que no tengan dependientes bajo unidades Staff.
- **Criterio de aceptación:** `STF-01` admite dos subordinados visibles sin superposición en ambas orientaciones y en PNG.

#### `A12` · Plantillas para Empresas en Organigramas
- **Problema actual:** la plantilla de organigrama carga estructura y textos de organismo público (*Mesa de Entradas*, *resoluciones*, *trámites*) y al renombrar un área queda descripción pública oculta.
- **Objetivo:**
  - Permitir elegir entre plantilla de **Empresa** y plantilla de **Organismo Público** al crear un organigrama.
  - Mantener intacta la plantilla pública; en plantilla empresa eliminar términos estatales y en la raíz evitar usar el ámbito como nombre del área.
- **Límites:** no tocar organigramas existentes ni el catálogo maestro.
- **Criterio de aceptación:** un organigrama nuevo creado con plantilla empresa no contiene términos como «Mesa de Entradas», «trámites» o «resoluciones».

#### `A11` · Simulador de Flujos realista
- **Problema actual:** el simulador toma el plazo calendárico como horas activas de trabajo (5 días = 40 h de una persona), reparte decisiones en partes iguales y computa las compuertas como cuellos de botella.
- **Objetivo:**
  - Agregar por tarea un campo opcional de **«tiempo de trabajo»** distinto del plazo de SLA.
  - Permitir definir el porcentaje de distribución por rama en decisiones.
  - Excluir las compuertas del cálculo de carga operativa.
  - Mostrar explícitamente como supuesto en el resultado cuando una tarea no tenga tiempo de trabajo cargado.
- **Límites:** no alterar ni borrar los datos de plazo (`slaDuration`) existentes.
- **Criterio de aceptación:** una tarea con 5 días de plazo y 1 hora de trabajo suma 1 hora por caso simulado.

---

### 3.4. Etapa 7 — Usabilidad (`U`, uno por vez)

| ID | Qué ocurre hoy | Qué falta implementar |
| --- | --- | --- |
| **`U1`** | Al agregar la primera figura el zoom se dispara y las siguientes quedan fuera de vista | Mantener el zoom actual y desplazar la vista únicamente si la figura agregada quedó fuera del viewport |
| **`U2`** | El minimapa del lienzo de procesos no muestra las figuras (sí en organigramas) | Renderizar figuras y carriles visibles en el minimapa de procesos |
| **`U4`** | Al borrar una tarea se corta la secuencia del flujo | Ofrecer unir automáticamente la figura anterior con la siguiente cuando tenga 1 entrada y 1 salida |
| **`U5`** | La paleta de figuras mezcla términos en inglés y español | Mostrar todos los nombres de la paleta en español manteniendo intactos los tipos internos (`nodeType`) |
| **`U6`** | Un evento de fin muestra campos propios de tarea (herramienta, plazo, SIPOC, riesgos) | Mostrar en el panel lateral únicamente los campos aplicables al tipo de nodo, sin borrar datos ya cargados |
| **`U7`** | Al crear un subordinado en el organigrama hereda el tipo del superior y dispara aviso jerárquico | Proponer por defecto el nivel jerárquico inmediato inferior |
| **`U8`** | «Sin titular» tiene mayor jerarquía visual que el nombre del área | Priorizar tipográfica y visualmente el nombre del área/unidad sobre «Sin titular» |
| **`U9`** | El PNG del organigrama incluye el borde de selección, corta nombres largos y carece de membrete | Exportar sin recuadro de selección, sin truncar nombres y con encabezado (título, versión y fecha) |
| **`U10`** | Al eliminar un área con dependientes viene marcada por defecto «borrar toda la rama» | Preseleccionar por defecto la opción de reasignar dependientes |
| **`U11`** | El encabezado oculta casi todo el título del proyecto | Mostrar al menos 25 caracteres visibles del título en pantallas `>= 1366 px` |
| **`U12`** | El menú Herramientas se abre vacío cuando no hay proyecto activo | Mostrar las opciones deshabilitadas indicando el motivo (requiere proyecto abierto) |
| **`U14`** | El listado de proyectos mostró 0 figuras en un proyecto recién editado hasta recargar a mano | Refrescar el conteo y métricas del proyecto al volver al listado |
| **`U15`** | El Navegador de jerarquías distingue tildes (`Administracion` ≠ `Administración`) | Búsqueda insensible a tildes y mayúsculas en el Navegador |
| **`U16`** | El Auditor calificó 49/100 y «No conforme» con 0 errores y solo advertencia menor | Separar las sugerencias opcionales para que no resten puntaje ni determinen no conformidad |
| **`U17`** | Los riesgos operativos no permiten indicar probabilidad ni impacto | Agregar `probabilidad` e `impacto` como campos opcionales en riesgos (compatibles con riesgos guardados) |
| **`U18`** *(solo diagnóstico)* | Botón «+» junto a una figura falló en clics automatizados pero respondió por código | Probar manualmente con mouse y pantalla táctil en producción; **solo corregir si realmente falla en interacción humana** |

---

## 4. Casos de Prueba de Referencia (Anexo A — No Modificar)
- **Proyectos base de validación en app:** `ORG-0003` (*Metalúrgica Andina S.A.*, 8 unidades), `PRC-5354` (*Compras*, vinculado a `ORG-0003`), `PRC-5355` (*No Conformidades*) y `PRC-5356` (*copia de Compras para pruebas*).
- **Métricas objetivo Compras (`A.1` / `A.2` / `A.3`):** 5 carriles, 21 figuras (`1` inicio, `11` tareas, `2` controles, `3` decisiones, `1` unión de decisión, `2` paralelas, `1` fin), `24` conectores (`2` retornos), tiempo de ciclo `10 días hábiles`, `2` controles / `0` riesgos, `19` pasos en manual, `16` filas RACI, `13` filas SIPOC.
- **No Conformidades (`A.4`):** 2 carriles, 9 elementos, 9 conectores y 1 retorno (*Documentar desvío → Analizar causa raíz*).
- **Control sin retornos (`A.5`):** debe conservar exactamente la salida actual del flujograma sin alteraciones.
