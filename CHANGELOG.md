# CHANGELOG – ProcesStudio

## 3.20.3 – Cierre QA Etapa 1: Desplazamiento Determinista al Agregar Nodos, Contención Estricto en Carril (`SubProcess [+]`) y Prueba E2E Real (`PST-207`)

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (`fix`).

**Qué cambió**
- **1. Desplazamiento efectivo al agregar desde paleta y móvil (`ProcessCanvas.tsx`):** corregida la condición de carrera en el efecto `lastCreatedNodeId` (antes llamaba `clearLastCreatedNodeId()` síncronamente fuera del `setTimeout`, cancelando su propio temporizador en el re-render siguiente). Ahora usa el mismo patrón diferido de «Corregir», espera medición DOM real del nodo (`[data-id]` / `node.measured`) y apertura del panel derecho, verifica contención dentro del carril padre y ejecuta `setViewport` conservando exactamente el zoom actual.
- **2. Área útil completa y contención en `PoolLane` (`canvasViewport.ts`, `layoutGeometry.ts`, `useCanvasStore.ts`, `MobileCanvasToolbar.tsx`, `MobilePaletteFab.tsx`):** `readCanvasUiOverlays()` descuenta ahora también `.react-flow__controls` y la barra móvil (`[data-canvas-mobile-toolbar="true"]`); `placeNodeWithoutOverlap` contempla `getNodeBottomClearance('SubProcess') = 14 px` por el marcador `[+]` y acota contra el extremo derecho del carril, expandiendo `PoolLane` dentro del mismo paso de `Ctrl+Z` si el carril queda lleno al extremo derecho.
- **3. Prueba automática E2E en navegador real (`scripts/e2e-stage1-add-nodes.mjs`, `tests-client/stage1Usability.test.ts`):** agregada verificación E2E con `playwright-core` + Chrome real a `1205×768`, `1366×768` y `390×844` agregando 6 elementos seguidos y validando por DOM `getBoundingClientRect()` visibilidad 100 %, contención en carril (incluido `SubProcess [+]`), ausencia de superposiciones, zoom constante, foco en Título y `Ctrl+Z` en 1 paso.

## 3.20.2 – Cierre QA Etapa 1: Área Visible Predictiva al Insertar, Agrupación de Escritura en Deshacer y Recalculo de Fuentes en `/compartido` (`PST-207`)

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (`fix`).

**Qué cambió**
- **1. Elementos nuevos visibles y dentro del carril al insertar desde la paleta o móvil (`canvasViewport.ts`, `layoutGeometry.ts`, `useCanvasStore.ts`, `SidebarPalette.tsx`, `MobilePaletteFab.tsx`, `ProcessCanvas.tsx`, `SubProcessBreadcrumbs.tsx`, `PublicSharedProjectView.tsx`):**
  - `computeProjectedInsertionArea` calcula el rectángulo útil **predictivo** descontando el panel derecho aunque aún esté cerrado (`DESKTOP_RIGHT_PANEL_WIDTH - DESKTOP_RIGHT_DOCK_WIDTH = 312 px` en escritorio), la franja de migas (`data-canvas-breadcrumbs="true"`), minimapa (`.react-flow__minimap`) y avisos emergentes (`[role="status"]`), priorizando hueco libre en carril dentro del área visible y luego el hueco más cercano del mismo carril.
  - Si tras el reacomodo el nodo nuevo queda fuera de vista o cubierto por un overlay, `computeViewportPanToRevealBox` desplaza el lienzo suavemente (`setViewport` con animación corta) **sin cambiar el zoom**. Se mantienen selección, apertura de Propiedades, foco en Título y `Ctrl+Z` en 1 paso.
- **2. Historial de Deshacer agrupado al escribir (`historyManager.ts`, `useProjectStore.ts`, `useCanvasStore.ts`):** `pushToHistory` fusiona snapshots consecutivos con el mismo `mergeKey` dentro de una ventana de `1500 ms` conservando el estado previo al comienzo de la ráfaga de escritura en el mismo campo.
- **3. Recalculo de `QualityCheckpointEvent` al terminar de cargar fuentes en `/compartido` (`useAdaptiveNodeTextClamp.ts`):** escucha `document.fonts.ready` y el evento `'loadingdone'` de `document.fonts` ejecutando la medición tras `requestAnimationFrame` para evitar quedar atascado en 3 líneas al abrir la vista pública.
- **Pruebas:** nuevos casos en `tests-client/stage1Usability.test.ts`.

## 3.20.1 – Cierre QA Etapa 1: Encabezado sin Solapamiento (`1024–1920 px`), `Ctrl+Z` en Título Vacío, Reapertura Panel Derecho y Ajustes (`PST-207`)

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (`fix`).

**Qué cambió**
- **1. Encabezado sin solapamiento entre `1024 px` y `1920 px` (`Header.tsx`, `UserProfileMenu.tsx`):** agregado `overflow-hidden` en el contenedor izquierdo del header y escalonamiento progresivo con proyecto abierto: oculta primero subtítulo (`>= 1760 px`), wordmark (`>= 1600 px`), badges secundarios (`>= 1680 px`), textos del menú principal (`>= 1400 px` dejando íconos con `title` y `aria-label`), y nombre/rol del perfil debajo de `1280 px`, reservando siempre `>= 120 px` al título, código, lápiz, `Salud PDF` y cuenta sin pisarse ni salirse de la pantalla.
- **2. `Ctrl+Z` / `Cmd+Z` al agregar un elemento (`Header.tsx`, `PropertiesPanel.tsx`):** marca `data-pristine-empty="true"` mientras el input de título recién enfocado siga intacto y vacío para que `Ctrl+Z` / `Cmd+Z` deshaga el nodo agregado en un solo paso; en cuanto el usuario escribe en el campo se conserva el deshacer nativo del navegador.
- **3. Botón visible para reabrir panel derecho (`EditorLayout.tsx`, `RightSidebar.tsx`):** cuando el panel derecho está cerrado en escritorio, muestra un mini-dock lateral (`w-12`) con accesos visibles y tooltips para abrir el panel, **Propiedades** o **Navegador**.
- **4. «Volver al Auditor de Calidad» fijo arriba (`PropertiesPanel.tsx`):** el banner superior y la cabecera de Propiedades quedan fijos (`shrink-0`) fuera del área scrollable (`flex-1 min-h-0 overflow-y-auto`).
- **5. Aviso emergente sin tapar el panel derecho (`App.tsx`):** en escritorio los avisos emergentes se muestran centrados en la zona inferior (`md:left-1/2 md:-translate-x-1/2 md:bottom-4`) sin cubrir los campos enfocados por «Corregir» ni la etiqueta de versión.
- **6. Elementos nuevos dentro del carril y esquivando conectores (`layoutGeometry.ts`, `useCanvasStore.ts`):** `placeNodeWithoutOverlap` considera los segmentos de las aristas existentes (`buildEdgeSegments`), detecta el carril más cercano si el cursor cayó fuera y prioriza ubicaciones libres completas dentro del carril asignado que no tapen conectores.
- **7. `QualityCheckpointEvent` consistente tras volver de subprocesos (`useAdaptiveNodeTextClamp.ts`, `adaptiveLineClamp.ts`):** unificada la medición exclusivamente con `container.clientHeight` (evitando discrepancias de redondeo con `contentRect.height` de `ResizeObserver`) más ajuste subpíxel `EPSILON_PX = 1.0` y settle por `requestAnimationFrame`.
- **Pruebas:** nuevos casos en `tests-client/stage1Usability.test.ts`.

## 3.20.0 – Etapa 1 de Usabilidad: Accesos Visibles, Menú «Proyecto», Apertura Legible, Auditor Recursivo y Navegación Fija (2026-12-28) · `PST-207`

Rama: `main`. **Sin migraciones SQL.** Incremento **MINOR** retrocompatible (`feat`).

**Qué cambió**
- **1.1 Encabezado sin recortes desde `1024 px` ([Header.tsx](src/components/layout/Header.tsx), [LogoPS.tsx](src/components/common/LogoPS.tsx)):** se eliminaron los anchos fijos (`lg:max-w-[260px]` / `min-w-[200px]`) que ocultaban el lápiz de ficha y `Salud PDF` a `1366 px`; ahora el título usa truncado elástico con tooltip manteniendo siempre visibles código, título, lápiz y `Salud PDF` y ocultando primero subtítulo del logo y badges secundarios.
- **1.2 Menú «Proyecto» agrupado (`Header.tsx`, `CommandPaletteModal.tsx`):** reemplaza los 4 botones de solo ícono por el menú desplegable **«Proyecto»** (Exportar, Permisos y participantes, Compartir link, Editar ficha y Guardar nueva versión con ícono y descripción) dejando aparte Deshacer/Rehacer y el estado de **Guardado** (`Guardado` / `Guardar` / `Guardando...`). Quita «Editar ficha» de «Herramientas» en escritorio y móvil y lo mantiene en «Proyecto», lápiz, menú `⋯` y `Ctrl+K`.
- **1.3 Apertura del lienzo legible y preferencias por usuario (`panelPreferences.ts`, `canvasViewport.ts`, `useUiStore.ts`, `useProjectStore.ts`, `ProcessCanvas.tsx`, `RightSidebar.tsx`, `SidebarPalette.tsx`):**
  - El panel derecho arranca cerrado al abrir proyectos en escritorio (recordando por usuario en `localStorage` si lo dejó abierto/cerrado, igual que el colapso de la paleta) y se abre en **Propiedades** al seleccionar un elemento.
  - Al abrir, calcula el encuadre descontando paneles visibles con zoom mínimo `0.6`: encuadra todo el flujo si cabe a `>= 0.6`, o centra el Evento de Inicio si es más ancho; **«Ajustar»** sigue mostrando todo el diagrama.
- **1.4 «Corregir» del Auditor de Calidad en todo el árbol (`qualityLinter.ts`, `QualityAuditModal.tsx`, `PropertiesPanel.tsx`):**
  - Nuevo evaluador recursivo `runProjectQualityAudit` sobre raíz + subprocesos internos (sin seguir enlaces a otros proyectos), mostrando la ruta legible (`PRC-... › SUB-01 › SUB-02`) y filtro **`Todo el proceso` / `Solo este nivel`** (puntaje global calculado sobre todo el árbol y aclarado en pantalla; **«Salud PDF»** conserva sin cambios su cálculo actual en `calculateProcessReadinessScore`).
  - **«Corregir»** cierra el Auditor, navega hasta el nivel del hallazgo, acerca la vista (`zoom >= 0.9`), abre **Propiedades**, enfoca automáticamente el campo faltante y muestra **«Volver al Auditor de Calidad»**.
- **1.5 Agregar elementos sin superposición (`layoutGeometry.ts`, `useCanvasStore.ts`, `SidebarPalette.tsx`, `MobilePaletteFab.tsx`, `ProcessCanvas.tsx`):** `placeNodeWithoutOverlap` prioriza espacio libre dentro del rectángulo visible del viewport y soporta carriles bajos sin atascos; al agregar desde paleta/móvil/drop selecciona el nodo, abre **Propiedades**, enfoca el título y permite deshacerlo con un solo `Ctrl+Z`.
- **1.6 Pantallas sin proyecto abierto (`EmptyProjectState.tsx`, `EditorLayout.tsx`, `ProcessCanvas.tsx`, `SipocMatrixView.tsx`, `RaciMatrixView.tsx`, `FlowchartView.tsx`, `TechnicalReportView.tsx`, `App.tsx`):** oculta la paleta en Lienzo sin proyecto y muestra explicación clara con botones **«Elegir proyecto»** y **«Nuevo proyecto»** en Lienzo, Manual PDF, SIPOC, RACI y Flujograma.
- **1.7 «Volver» fijo en migas (`SubProcessBreadcrumbs.tsx`, `PublicSharedProjectView.tsx`):** saca el botón **«Volver»** fuera del contenedor `overflow-x-auto` para que el desplazamiento de las migas nunca lo oculte en niveles 2 y 3 tanto en `390 px` como en `1366 px`.
- **1.8 Doble clic lento en Fin y Subproceso en `/compartido/<token>` (`PublicSharedProjectView.tsx`):** amplía la tolerancia de doble clic a `400 ms`, reubica suavemente el lienzo si `<aside>` cubriría al nodo seleccionado y agrega botón explícito **«Volver al nivel anterior»** en el panel de detalle de Fin dentro de subprocesos.
- **Pruebas:** nuevos tests unitarios en `tests-client/stage1Usability.test.ts` (zoom mínimo 0.6, preferencias por usuario, 5 inserciones seguidas sin superposición y auditoría recursiva multinivel).

## 3.19.1 – Truncado Independiente del Zoom, Doble Clic Seguro en Fin, Handles Ocultos en Vista Pública y Descripción en Control de Calidad (2026-12-28) · `PST-206`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (`fix`).

**Qué cambió**
- **Truncado adaptativo independiente del zoom y sin colapso auto-alto (`src/utils/nodeSizing.ts`, `src/utils/adaptiveLineClamp.ts`, `src/hooks/useAdaptiveNodeTextClamp.ts`, `TaskNode.tsx`, `SubProcessNode.tsx`, `QualityCheckpointNode.tsx`, `StickyNoteNode.tsx`):**
  - Se eliminó `getBoundingClientRect()` (escalado por el zoom de `.react-flow__viewport`) para medir todo en píxeles CSS locales (`clientHeight`, `offsetHeight`/`scrollHeight`, `ResizeObserver.contentRect` y `document.fonts.ready`).
  - Se agregó `hasExplicitNodeHeight(node)` para que las tarjetas de alto automático muestren el texto completo sin realimentar ni achicar su altura.
- **Doble clic seguro en Evento de Fin y Subproceso dentro de `/compartido/<token>` (`src/components/share/PublicSharedProjectView.tsx`):**
  - Demora `250 ms` la apertura del panel lateral al hacer clic sobre `SubProcess` o `EndEvent` dentro de un subproceso y cancela ese timer ante doble clic, pulsación en `[+]`, clic en el fondo o desmontaje, evitando que `<aside>` tape el segundo clic cuando el nodo está a la derecha.
- **Puntos de conexión (`<Handle>`) invisibles y no interactivos en vista pública (`TaskNode`, `SubProcessNode`, `QualityCheckpointNode`, `StartEventNode`, `EndEventNode`, `GatewayNode`, `TimerBoundaryNode`, `StickyNoteNode`):**
  - Conservan su nodo en el DOM para el trazado de aristas, pero reciben `isConnectable={!isExportRender}` y `opacity: 0; pointer-events: none` cuando `useIsExportRender()` es verdadero, sin afectar el lienzo de trabajo.
- **Descripción en Control de Calidad (`QualityCheckpointNode.tsx`):**
  - Muestra `nodeData.description` debajo del título usando `useAdaptiveNodeTextClamp` sin invadir el pie de criterio/evidencia, y quita el tope `max-h-[45%]` que cortaba el título de `QCP-01`.
- **Exportación PNG (`useAdaptiveNodeTextClamp.ts`, `ExportStage.tsx`):**
  - Agrega 3.º frame de asentamiento tras fuentes en `ExportStage.tsx` y calcula truncado con `...` literal en modo exportación estática (`isExportRender && !exportOpenSubProcess`) para evitar que `<foreignObject>` de `html-to-image` omita el glifo sintético de `-webkit-line-clamp`.
- **Mejoras UX (`src/services/imageExportService.ts`, `PublicSharedProjectView.tsx`, `SubProcessBreadcrumbs.tsx`):**
  - En el diagrama vectorial del Manual PDF se eliminó el tope fijo `Math.min(4, ...)` para aprovechar todo el alto de tarjetas altas.
  - La barra de migas de pan se desplaza horizontalmente de forma automática hasta el nivel activo (crítico en pantallas de `390 px` con 3+ niveles).
- **Pruebas:** ampliación de `tests-client/adaptiveLineClamp.test.ts` (altos variables, títulos de 1 a 3 líneas, con/sin pie, tarjetas auto-alto, invarianza bajo zooms `0.25/0.5/1/2` y diagrama SVG del Manual PDF).

## 3.19.0 – Consulta de Links Compartidos ya Creados, Marcador `[+]` en Subprocesos Públicos y Truncado Adaptativo con `...` (2026-12-28) · `PST-203`, `PST-204`, `PST-205`

Rama: `main`. **Requiere aplicar migración SQL idempotente [`db/migrations/011_project_share_links_token_encrypted.sql`](db/migrations/011_project_share_links_token_encrypted.sql) en Neon (`neondb_owner`).** Incremento **MINOR** retrocompatible (`feat`).

**Qué cambió**
- **Consulta posterior de links compartidos (`PST-203` · `db/migrations/011_project_share_links_token_encrypted.sql`, `server/config.ts`, `server/routes/shareLinks.ts`, `src/services/shareLinkService.ts`, `src/components/modals/ShareProjectModal.tsx`):**
  - Almacena `token_encrypted` cifrado con **AES-256-GCM** (`enc:v1:...`, nunca en texto plano) usando clave derivada de `SESSION_SECRET` / `SHARE_LINK_ENCRYPTION_KEY`.
  - Nuevo endpoint `GET /api/projects/:fileName/share-links/:linkId/url` (propietario y `ADMIN`, con registro de auditoría `PROJECT_SHARE_LINK_REVEALED`).
  - En **Links creados**, los links activos cifrados muestran botones **Ver link** (despliega URL completa + **Abrir** + **Copiar**) y **Copiar** directo; los links previos que solo guardaron `token_hash` muestran aviso claro invitando a revocar y regenerar si se perdió la URL.
- **Marcador BPMN `[+]` en Subprocesos dentro de `/compartido/<token>` (`PST-204` · `ExportRenderContext.ts`, `PublicSharedProjectView.tsx`, `SubProcessNode.tsx`):**
  - Propaga `onOpenSubProcess` en `ExportRenderContext` dentro de la vista pública para renderizar el botón **`[+]`** debajo de cada subproceso navegable (manteniéndolo oculto en exportaciones PNG/PDF y sin habilitar handles ni edición).
- **Truncado adaptativo por líneas completas + tres puntos `...` (`PST-205` · `src/utils/adaptiveLineClamp.ts`, `src/hooks/useAdaptiveNodeTextClamp.ts`, `TaskNode.tsx`, `SubProcessNode.tsx`, `QualityCheckpointNode.tsx`, `StickyNoteNode.tsx`):**
  - Mide en vivo mediante `useLayoutEffect` y `ResizeObserver` cuántas líneas completas de título y descripción caben en el espacio real entre cabecera y pie de la tarjeta (sin invadir badges ni cortar letras horizontalmente a mitad de renglón), aplicando `-webkit-line-clamp` exacto + `...` únicamente cuando el texto supera la altura disponible.
- **Pruebas:** nuevos casos en `tests/share-links.test.ts` (cifrado en reposo, permisos, auditoría y links heredados) y `tests-client/adaptiveLineClamp.test.ts`.

## 3.18.0 – Visualización Multinivel de Subprocesos por Doble Clic en Links Compartidos (2026-12-28) · `PST-202`

Rama: `main`. **Sin migraciones SQL.** Incremento **MINOR** retrocompatible (`feat`: nueva capacidad en vista pública de links compartidos `/compartido/<token>`).

**Qué cambió**
- **Allowlist recursivo para subprocesos internos (`server/shareAllowlist.ts`):**
  - `serializeNodes` ahora incluye recursivamente `subProcessCanvas` (`nodes` y `edges`) y `compressedSnapshot` (`nodes` e `internalEdges`) en nodos `SubProcess` del mismo proyecto hasta un tope seguro de profundidad (`MAX_SUBPROCESS_DEPTH = 6`), pasando todos los subniveles por el mismo allowlist estricto (sin `link`, correos, IDs de usuario, `fileName`, `projectId`, `documentationVault` ni `linkedOrgChartId`).
  - Los subprocesos con enlace externo omitido siguen marcándose con `hasExternalSubProcessRef: true`.
- **Navegación pura multinivel (`src/utils/sharedSubProcess.ts`):**
  - Agrega `resolveSharedGraphForPath`, `canOpenSharedSubProcess` y `countSharedSubProcessNodes` para navegar raíz y subniveles anidados en solo lectura, soportando tanto `subProcessCanvas` como `compressedSnapshot`.
- **Doble clic, migas de pan y acceso táctil en vista pública (`src/components/share/PublicSharedProjectView.tsx`):**
  - Permite entrar a un subproceso con diagrama interno haciendo **doble clic** sobre su tarjeta (`onNodeDoubleClick`) o mediante el botón **«Abrir subproceso»** en el panel lateral (adaptado a móvil/táctil).
  - Hacer doble clic sobre un **Evento de Fin** estando dentro de un subproceso sube un nivel (igual que en el editor principal).
  - Muestra barra de migas de pan solo lectura (`Volver`, inicio y ruta de niveles clickables con ajuste automático de vista `fitView`), conservando tema claro/oscuro y aislamiento total sin llamadas autenticadas.
- **Pruebas (`tests/share-links.test.ts`, `tests-client/sharedSubProcess.test.ts`):** validación de sanitización recursiva sin fugas en subprocesos, referencias externas bloqueadas y resolución de rutas multinivel y comprimidas.

## 3.17.3 – Contraste WCAG AA (>= 4.5:1) en Etiquetas de Nodos en Modo Claro y Auto-Scroll en Confirmación de Revocación (2026-12-27) · `PST-201`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (mejora de contraste en modo claro y usabilidad sobre `V 03.17.02`).

**Qué cambió**
- **Contraste >= 4.5:1 en modo claro para todas las etiquetas de tipo e identificadores de nodos BPMN (sin modificar el modo oscuro `dark:*`):**
  - `TaskNode.tsx`: **User Task** (`text-sky-800 dark:text-sky-400`, ~6.9:1), **Service Task** (`text-teal-800 dark:text-teal-400`, ~7.0:1), **Manual Task** (`text-orange-800 dark:text-orange-400`, ~6.8:1), y etiquetas `QC` (`text-emerald-800 dark:text-emerald-400`) y `RIESGO` (`text-amber-800 dark:text-amber-400`).
  - `SubProcessNode.tsx`: **Subproceso** (`text-indigo-800 dark:text-indigo-300`, ~8.8:1) e identificador `SUB`.
  - `QualityCheckpointNode.tsx`: **CONTROL** (`text-fuchsia-800 dark:text-fuchsia-400`, ~7.8:1), código `QCP` y encabezados.
  - `TimerBoundaryNode.tsx`: identificador `TMR`, ícono y **ESTRICTO** (`text-amber-800 dark:text-amber-400`).
  - `StartEventNode.tsx` (`INI`, `text-teal-800 dark:text-teal-400`), `EndEventNode.tsx` (`FIN`, `text-rose-800 dark:text-rose-400`) y `GatewayNode.tsx` (`GTW` `text-amber-800 dark:text-amber-400`, `PAR` `text-purple-800 dark:text-purple-400`).
- **Auto-scroll en confirmación de revocación (`src/components/modals/ShareProjectModal.tsx`):**
  - Al pulsar «Revocar», el cuerpo desplazable del modal se desplaza suavemente para asegurar que el bloque completo de confirmación (`role="alertdialog"`) quede 100% visible con margen inferior.
- **Tests (`tests-client/shareLinkPath.test.ts`):** verificación matemática WCAG 2.1 (`>= 4.5:1`) para los 10 pares color/fondo de etiquetas de nodos en modo claro.

## 3.17.2 – Tema Claro Completo en Vista Pública, Fecha Móvil y Confirmación al Revocar Links (2026-12-26) · `PST-200`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (ajustes visuales y de usabilidad sobre `V 03.17.01`).

**Qué cambió**
- **Modo claro y oscuro completos en `/compartido/<token>` (`src/components/share/PublicSharedProjectView.tsx`, `src/services/shareLinkService.ts`):**
  - Causa corregida: `useUiStore` inyectaba variables inline oscuras (`--theme-bg`, `--theme-surface`, `--theme-text`, etc.) en `<html>`, y al alternar en la vista pública solo se cambiaba la clase `.light` sin reaplicar las variables CSS.
  - Ahora aplica el juego completo de variables del tema mediante `applyThemeToDocument(PRESET_THEMES['antigravity-light' | 'antigravity-dark'].colors)` en `useLayoutEffect` (cubriendo encabezado, etiquetas, nodos, panel de detalle, controles y pantallas de carga, 404 y error 500), con botón de tema también en las pantallas de error/no disponible.
  - Persiste la elección únicamente en `ps_public_share_theme` (con fallback silencioso si `localStorage` no está disponible), manteniéndose al recargar sin alterar nunca la preferencia de tema de la app principal (`procesos_theme_id`).
- **Fecha visible en móvil (`390 px`) en el encabezado público (`PublicSharedProjectView.tsx`):**
  - Muestra la fecha corta `DD/MM/AA` en `< 640 px` (y `DD/MM/AA HH:mm` en escritorio, ambas con la fecha larga en `title`) en un encabezado compacto de 2 líneas sin desplazamiento horizontal ni recortes.
- **Confirmación explícita antes de revocar (`src/components/modals/ShareProjectModal.tsx`):**
  - El botón «Revocar» despliega una confirmación inline («¿Revocar este link? El link dejará de funcionar de inmediato y no se puede reactivar.» con botones «Cancelar» y «Sí, revocar») antes de ejecutar el `DELETE`.
- **Tests (`tests-client/shareLinkPath.test.ts`):** cobertura de persistencia aislada del tema público, no interferencia con `procesos_theme_id`, fallback sin `localStorage` y paletas completas claro/oscuro.

## 3.17.1 – Correcciones de Manejo de Errores, Logs Sanitizados y Estados de Carga en Links Compartidos (2026-12-26) · `PST-199`

Rama: `main`. **Requiere tener aplicada la migración `db/migrations/010_project_share_links.sql` en Neon (`neondb_owner`).** Incremento **PATCH** (correcciones sobre `V 03.17.00`).

**Qué cambió**
- **Logs estructurados en servidor sin exponer tokens (`server/router.ts`, `server/routes/shareLinks.ts`):**
  - Registra el error real de PostgreSQL (`pgCode`, `message` y pista explícita ante `42P01` tabla ausente / `42501` falta de `GRANT`) en el log del servidor, enmascarando `/public/shared/<token>` como `/public/shared/[redacted]` y usando solo prefijo de hash SHA-256 (sin escribir nunca el token completo ni exponer el detalle técnico al cliente). No oculta el error devolviendo listas vacías.
- **Separación estricta de estados en `ShareProjectModal` (`src/components/modals/ShareProjectModal.tsx`):**
  - Separa `loading`, `error` y `ready` (vacío vs cargado): si falla la carga muestra `"No se pudo cargar la información"` con botón `"Reintentar"`, deshabilita `"Crear link de visualización"` y no afirma falsamente que faltan versiones congeladas ni links.
  - Afirma `"Este proyecto todavía no tiene versiones congeladas guardadas."` y `"Todavía no hay links compartidos"` únicamente cuando el servidor respondió OK. Si existen versiones congeladas, selecciona `"Una versión congelada"` por defecto con su selector.
- **Distinción de `404` vs `500`/red en la vista pública (`src/components/share/PublicSharedProjectView.tsx`, `src/services/shareLinkService.ts`):**
  - `404` mantiene `"Este link no está disponible"`.
  - `500` o error de red muestra `"No se pudo cargar en este momento. Probá de nuevo."` con botón `"Reintentar"` y sin datos del proyecto.
- **Texto del menú `"⋯"` en vista Lista (`src/components/dashboard/ProjectListView.tsx`, `src/components/common/FloatingActionMenu.tsx`):**
  - Usa `"Compartir link"` visible (sin recorte) conservando `"Compartir link de visualización"` en `title` y `aria-label`, sin modificar margen ni posición del portal (`V 03.16.02`).
- **Tests (`tests/share-links.test.ts`, `tests-client/shareLinkPath.test.ts`):** prueba de tabla ausente (`42P01`) verificando log sin token completo y `500` seguro, más clasificación de errores `404`/`500`/`0`/`429`.

## 3.17.0 – Entrega 2: Compartir Proyecto por Link de Solo Visualización (2026-12-26) · `PST-198`

Rama: `main`. **Requiere ejecutar migración SQL `db/migrations/010_project_share_links.sql` una vez en Neon (`neondb_owner`).** Incremento **MINOR** (nueva funcionalidad retrocompatible `feat`).

**Qué cambió**
- **Migración independiente (`db/migrations/010_project_share_links.sql`):** nueva tabla `project_share_links` con FK `ON DELETE CASCADE` a `projects`, almacenamiento exclusivo del hash SHA-256 (`token_hash`) y permisos mínimos para `processtudio_app`, sin alterar el formato de los proyectos guardados.
- **API de administración y endpoint público seguro (`server/routes/shareLinks.ts`, `server/shareAllowlist.ts`, `server/rateLimit.ts`, `server/app.ts`, `server/node-adapter.ts`, `server/routes/projects.ts`):**
  - `GET /api/projects/:fileName/share-links`, `POST /api/projects/:fileName/share-links` y `DELETE /api/projects/:fileName/share-links/:linkId` restringidos en servidor a propietario del proyecto y `ADMIN` (`canManageProject`), con token criptográfico de **192 bits** (`randomBytes(24).toString('base64url')`) mostrado una única vez y auditoría en `audit_logs`.
  - `GET /api/public/shared/:token` (solo `GET`, sin sesión): rate limit por IP (`public-shared`), validación en cada pedido de revocación, vencimiento y existencia activa (si se elimina el proyecto o la versión congelada, sus links se invalidan de inmediato), respuesta uniforme `404` `"Este link no está disponible"` para inexistente/vencido/revocado/eliminado, serializador estricto por lista de campos permitidos (sin correos, IDs de usuario, participantes, permisos, `fileName`, `projectId` ni otras versiones) y cabeceras `Cache-Control: no-store`, `Referrer-Policy: no-referrer` y `X-Robots-Tag: noindex, nofollow, noarchive`.
  - Endpoints existentes (`/api/projects`, `/api/locks`, `/api/presence`) intactos y con sesión obligatoria.
- **Modal de creación y administración (`src/components/modals/ShareProjectModal.tsx`, `src/services/shareLinkService.ts`):**
  - Nueva acción «Compartir link de visualización» en `ProjectCard`, `ProjectListView` y `Header` (proyecto abierto), visible únicamente para propietario y `ADMIN`.
  - Elección entre «Una versión congelada» (por defecto si existe) o «Siempre el contenido actual» con explicación en una línea, vencimiento `7 / 30 (defecto) / 90 días` o sin vencimiento, botón «Copiar link» con aviso de muestra única y leyenda pública, listado y botón «Revocar» con efecto inmediato.
- **Vista pública `/compartido/<token>` (`src/components/share/PublicSharedProjectView.tsx`, `src/App.tsx`, `vercel.json`):**
  - Rewrite de Vercel `/compartido/:token -> /index.html` con cabeceras `no-store`, `no-referrer` y `noindex`, más `<meta>` equivalentes y detección temprana en `App.tsx` antes de `initializeAuth` y `PresenceService` (0 llamadas a `/api/locks`, `/api/presence` ni `/api/projects`).
  - Etiqueta «Solo visualización», metadatos básicos, pan/zoom/pinch/ajustar a pantalla reutilizando `NODE_TYPES`/`EDGE_TYPES` en modo de solo lectura (`ExportRenderContext`), detalle de cada nodo en texto plano seguro y subprocesos bloqueados para no navegar a otros proyectos.
- **Tests (`tests/share-links.test.ts`):** pruebas end-to-end en `PGlite` de permisos, entropía/hash, allowlist sin fugas, `FROZEN` vs `CURRENT`, revocación, vencimiento, borrado, rate limit por IP y vigencia de `401` en rutas privadas.

## 3.16.2 – Portal sin Margen en Menú «⋯» y Ajustes Móviles de Fecha y Área Táctil «N v.» (2026-12-26) · `PST-197`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (ajustes de presentación sobre `V 03.16.01`).

**Qué cambió**
- **Menú flotante «⋯» en portal (`createPortal` en `document.body`) y `margin: 0` garantizado (`src/components/common/FloatingActionMenu.tsx`, `src/utils/dashboardListView.ts`, `ProjectListView.tsx`, `OrgChartListView.tsx`):**
  - Causa corregida: al renderizarse dentro del fragmento de `ProjectListView` y `OrgChartListView`, heredaba `margin-top: 16px` (`space-y-4` en `ProjectDashboard.tsx`) y `24px` (`space-y-6` en `OrgChartDashboard.tsx`), desplazando el menú fuera del borde inferior o tapando su botón al abrir hacia arriba.
  - Ahora se monta mediante `createPortal(..., document.body)` con `margin: 0` (`!m-0`), mide el alto real incluyendo bordes (`borderTopWidth + borderBottomWidth`), respeta siempre `>= 8 px` de margen contra todos los bordes y `6 px` de separación del botón en cualquier fila visible, y mantiene el cierre con `Escape`, clic afuera, scroll de página, resize y toggle directo en el botón disparador.
- **Fecha completa en móvil con varias versiones (`src/components/dashboard/ProjectListView.tsx`, `src/utils/dashboardListView.ts`):**
  - En `< 768 px`, las filas con más de una versión muestran la fecha en formato corto `DD/MM/AA` (`formatListDateOnly`, ej. `24/12/26`) con `whitespace-nowrap` y la fecha larga completa en `title`, evitando recortes a `390 px` sin scroll horizontal y conservando 2 líneas.
- **Área táctil ampliada de «N v.» en móvil (`src/components/dashboard/ProjectListView.tsx`):**
  - El botón «N v.» mantiene su píldora visual compacta dentro de un área clickeable/táctil ampliada a `40 px` de alto (`-mt-[13px] -mb-[9px] pt-[13px] pb-[9px]`) sin aumentar la altura de la fila (`60 px`) ni invadir el botón «Abrir».
- **Tests (`tests-client/dashboardListView.test.ts`):** barrido exhaustivo de `computeFloatingMenuPosition` en todas las posiciones verticales visibles de `1149×714` y `390×844`, más pruebas de `formatListDateOnly`.

## 3.16.1 – Ajustes de Presentación de la Vista de Lista en Proyectos y Organigramas (2026-12-24) · `PST-196`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (ajustes visuales de la Entrega 1 sobre `V 03.16.00`).

**Qué cambió**
- **Menú flotante «⋯» medido dinámicamente (`src/components/common/FloatingActionMenu.tsx`, `src/utils/dashboardListView.ts`):** elimina `animate-fadeIn`/`translateY(-100%)` (que forzaba la apertura hacia abajo), mide el alto real con `useLayoutEffect`, abre hacia arriba cuando no cabe debajo del botón, aplica `max-height` con scroll interno si no entra completo en ningún lado, respeta `8 px` de margen en todos los bordes y cierra al desplazar la página o redimensionar (sin cerrarse al desplazarse dentro del propio menú). Aplicado en Proyectos y Organigramas (escritorio y móvil).
- **Redistribución de las 10 columnas de Proyectos a `1149 px` sin scroll horizontal ni recortes (`src/components/dashboard/ProjectListView.tsx`, `src/components/dashboard/ProjectDashboard.tsx`):**
  - Código completo sin truncado (`w-[116px]`, incluso códigos largos como `PRC-001-2026`).
  - `Versión y estado` en 2 líneas compactas dentro de los `52 px` de fila (evitando cualquier superposición entre «N versiones» y «Mi permiso»).
  - Fecha corta `DD/MM/AA HH:mm` completa (`formatListDateShort`) con fecha larga en `title` (`formatListDateLong`).
  - Botón «⋯» completamente dentro del borde derecho de la tabla (`pr-3`).
- **Móvil `< 768 px` (`ProjectListView.tsx`, `OrgChartListView.tsx`):**
  - Proyectos estrictamente en 2 líneas compactas (Línea 1: código + título; Línea 2: versión, estado, fecha corta y `N v.` compacto sin inflar la fila por `.ps-touch`), con «Abrir» y «⋯» a la derecha.
  - Organigramas con área táctil ampliada a `44 px` en «Abrir» y «⋯».
- **Tests (`tests-client/dashboardListView.test.ts`):** cobertura de `computeFloatingMenuPosition` (arriba, abajo, clamp `maxHeight` y márgenes de `8 px`) y `formatListDateShort`/`formatListDateLong`.

## 3.16.0 – Entrega 1: Vista de Lista Compacta y Ordenable en Proyectos y Organigramas (2026-12-24) · `PST-195`

Rama: `main`. **Sin migraciones SQL.** Incremento **MINOR** (nueva funcionalidad retrocompatible `feat`).

**Qué cambió**
- **Selector accesible «Tarjetas / Lista» (`src/components/common/ViewModeToggle.tsx`, `src/utils/dashboardListView.ts`):** agregado junto al buscador en Proyectos y en Organigramas, con soporte de teclado (`role="group"`, `aria-label`, `aria-pressed`), vista Tarjetas por defecto sin cambios y persistencia independiente en `localStorage` con fallback silencioso a Tarjetas ante error.
- **Vista de Lista en Proyectos (`src/components/dashboard/ProjectListView.tsx`, `src/components/dashboard/ProjectDashboard.tsx`):**
  - 10 columnas en escritorio (`Código`, `Título` + unidad organizacional, `Versión y estado`, `Mi permiso`, `Autor`, `Nodos`, `Lead Time`, `QC / Riesgos`, `Última modificación`, `Acciones`), con filas de hasta `56 px` de alto, truncado con `title` completo y ordenamiento por encabezados (`aria-sort` + flecha de sentido).
  - Clic en fila/título abre mediante el mismo `handleOpen` de la tarjeta (1 `POST /api/locks` y 0 `DELETE`), clics en acciones aislados (`stopPropagation`), botón `Abrir` visible + menú flotante `⋯` con exactamente las mismas acciones y permisos que `ProjectCard`, e indicador `N versiones` desplegable debajo con el historial completo y botón `Cargar`.
  - Vista compacta de dos líneas en `< 768 px` sin scroll horizontal y contraste adaptado a modo claro y oscuro.
- **Vista de Lista en Organigramas (`src/components/orgchart/OrgChartListView.tsx`, `src/components/orgchart/OrgChartDashboard.tsx`):**
  - 7 columnas (`Código`, `Nombre` + organización y oficina, `Versión`, `Estado`, `Unidades`, `Mi permiso`, `Acciones`), ordenamiento por código/nombre/estado/unidades con `aria-sort`, `Abrir` + menú `⋯` con los mismos permisos de la tarjeta y vista móvil `< 768 px` de dos líneas.
- **Sin recargas ni pérdida de búsqueda:** cambiar entre Tarjetas y Lista conserva el término buscado y no vuelve a consultar al servidor.
- **Tests (`tests-client/dashboardListView.test.ts`):** cobertura de persistencia/fallback de `localStorage`, ordenamiento de Proyectos y Organigramas y `aria-sort`.

## 3.15.46 – Cierre Definitivo de Candados desde el Listado y en Transiciones `C → A` (2026-12-24) · `PST-194`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre definitivo de concurrencia de candados sobre `V 03.15.45`).

**Qué cambió**
- **Sin `DELETE` ni segundo `POST` al abrir otro proyecto o crear uno nuevo desde el listado (`src/App.tsx`, `src/services/presenceService.ts`):**
  - El `useEffect` de presencia en `App.tsx` ahora depende de `activePresenceProjectFileName` y `activePresenceProjectTitle` (derivados según `activeView === 'CANVAS'`), evitando re-dispararse con `null` cuando `currentProject` se actualiza en memoria antes de cambiar a `'CANVAS'`.
  - `PresenceService.startPresenceHeartbeat` deja de liberar candados en transiciones hacia `null`; la liberación ocurre únicamente para el proyecto que se deja (`releaseCanvasLock`, `acquireCanvasLock`, `stopPresenceHeartbeat` al desmontar/cerrar pestaña e inactividad > 5 min).
- **Sin re-adquisición tardía del proyecto anterior al cambiar con `Ctrl+K` (`src/store/useAuthStore.ts`, `src/services/presenceService.ts`):**
  - `acquireCanvasLock` desactiva `PresenceService.setLockEligibility(false)` y `syncLockState(null)` **antes** de liberar el candado anterior y consultar permisos del nuevo proyecto, cerrando la ventana donde un latido de presencia podía volver a tomar el candado del proyecto saliente.
  - `sendPresencePing` verifica que el proyecto activo siga vigente tras `await acquireLock(...)` y libera inmediatamente cualquier candado tardío si el usuario ya cambió de proyecto.
- **Tests (`tests-client/frozenVersionsDiffA5.test.ts`):** prueba automática completa para la secuencia `abrir A → listado → abrir B → listado → crear C → Ctrl+K a A` (incluyendo render intermedio en listado y ping de presencia durante la transición `C → A`). Sin cambios en el buscador `Ctrl+K`, el modo Editor ni los textos del aviso.

## 3.15.45 – Candado Único al Abrir desde el Listado y Búsqueda Multi-Término en `Ctrl+K` (2026-12-24) · `PST-193`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre definitivo de concurrencia de candados sobre `V 03.15.44`).

**Qué cambió**
- **1 solo `POST /api/locks` y 0 `DELETE` al abrir desde el listado (`src/services/presenceService.ts`):** `stopPresenceHeartbeat` ahora exige `targetProject` no nulo coincidente con `lockedProjectFileName` para liberar el candado. Así, el cleanup del efecto del listado (`activeProjectFileName = null`) nunca suelta el candado recién adquirido al abrir con «Cargar», clic en tarjeta o «Nuevo Proyecto», eliminando el `DELETE` + segundo `POST` y evitando la carrera en el servidor. Se mantienen intactos: 1 `DELETE` al salir al listado o cerrar pestaña, 1 `DELETE` + 1 `POST` al pasar de un proyecto a otro, y el heartbeat periódico.
- **Búsqueda combinada por múltiples términos en `Ctrl+K` (`src/components/modals/CommandPaletteModal.tsx`):** el filtro divide la consulta por espacios y exige que todos los términos coincidan en título, categoría o metadatos (p. ej. `"Compras congelada"` o `"Compras borrador"`), sin modificar las etiquetas visuales, el modo Editor ni los textos del aviso.
- **Tests (`tests-client/frozenVersionsDiffA5.test.ts`):** cobertura explícita para la secuencia Dashboard → Abrir proyecto (1 `POST`, 0 `DELETE`), cambio directo A → B (1 `DELETE` A, 1 `POST` B) y salida/cierre de pestaña (1 `DELETE`).

## 3.15.44 – Desduplicación de `POST`/`DELETE /api/locks` y Etiqueta «Borrador» / «Congelada» en Buscador Rápido `Ctrl+K` (2026-12-24) · `PST-192`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (mejoras menores sobre `V 03.15.43`).

**Qué cambió**
- **Un único `POST /api/locks` por apertura y un único `DELETE /api/locks` al cambiar/salir (`src/services/presenceService.ts`, `src/store/useAuthStore.ts`):**
  - `PresenceService` reemplaza el booleano `isCurrentlyLockedByMe` por `lockedProjectFileName: string | null` sincronizado vía `syncLockState(...)` desde `useAuthStore` al adquirir o liberar candados.
  - Al abrir un proyecto editable («Cargar», «Abrir Borrador», «Nuevo Proyecto», buscador o importar JSON), `startPresenceHeartbeat` detecta que el archivo ya está bloqueado y no dispara un segundo `POST /api/locks`.
  - Al cambiar de versión o cerrar pestaña, `lockedProjectFileName` se limpia sincrónicamente antes del `await` y `startPresenceHeartbeat` solo limpia su intervalo previo sin re-liberar candados ya liberados, eliminando los `DELETE` repetidos y preservando el heartbeat periódico (60 s), la liberación por inactividad y la liberación al salir.
- **Distinción «Borrador» / «Congelada» en el buscador rápido `Ctrl+K` (`src/components/modals/CommandPaletteModal.tsx`):** cada proceso muestra su píldora **`Borrador`** o **`Congelada`** (y permite filtrar por ambos términos), conservando intactos el modo edición tras congelada y los textos del aviso.
- **Tests (`tests-client/frozenVersionsDiffA5.test.ts`):** cobertura verificando exactamente 1 `POST /api/locks` al abrir + iniciar presencia y exactamente 1 `DELETE /api/locks` al cambiar a una versión congelada.

## 3.15.43 – Cierre Ajuste 13: Restablecimiento de Edición y Candado (`POST /api/locks`) al Abrir Borradores o Crear Proyectos tras Ver Versiones Congeladas (2026-12-24) · `PST-191`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 13 tras validación en producción de `V 03.15.42`).

**Qué cambió**
- **Resolución centralizada de permisos y candado en `openProject` y `createNewProject` (`src/store/useProjectStore.ts`):**
  - Al abrir un proyecto editable (`!isProcessReadOnly`) desde cualquier vía —aviso «Abrir Borrador», importar JSON, buscador rápido (`Ctrl+K`) o tour interactivo—, `openProject` invoca automáticamente `acquireCanvasLock` (`GET /access` + `POST /api/locks`), restableciendo `currentCanvasPermission: 'EDITOR'` (o manteniendo `'READ_ONLY'` con aviso si otro usuario está editando el borrador).
  - Al crear un proyecto nuevo (`createNewProject`), adquiere automáticamente su candado de edición y restablece `'EDITOR'` aunque previamente se hubiera abierto una versión congelada.
- **Liberación limpia de candado anterior y prevención de duplicados (`src/store/useAuthStore.ts`, `src/components/dashboard/ProjectDashboard.tsx`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/modals/CommandPaletteModal.tsx`):**
  - `acquireCanvasLock` libera cualquier candado previo de otro archivo antes de adquirir el nuevo; `ProjectDashboard.handleOpen` y `OrgChartPropertiesPanel.handleOpenLinkedProject` pasan `{ lockAlreadyResolved: true }` para no duplicar peticiones; y `CommandPaletteModal` solo cambia a `CANVAS` si `openProject` devolvió `true`.
- **Sin cambios en el aviso ni sus textos:** `NewerVersionBanner.tsx` se mantiene intacto.
- **Tests (`tests-client/frozenVersionsDiffA5.test.ts`):** cobertura para Caso 1 (abrir congelada → abrir borrador restaura `EDITOR` con candado; con conflicto mantiene `READ_ONLY` + aviso) y Caso 2 (abrir congelada → crear proyecto nuevo restaura `EDITOR` con candado).

## 3.15.42 – Cierre Plan QA: Propiedades del Carril (`U6`), Modal «Nuevo Proyecto» Desplazable, Menú Herramientas sobre Panel Inferior y Aviso de Versión Sin Falsos Positivos (2026-12-24) · `PST-187`..`PST-190`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajustes 10, 11, 12 y 13 — cierre completo de las Etapas 3 y 4 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Ajuste 10 (`U6` · `PST-187`) — Propiedades del carril (`src/utils/nodePropertiesVisibility.ts`, `src/components/layout/PropertiesPanel.tsx`):** al seleccionar un `PoolLane` se muestran únicamente los datos propios del carril (`ID`, `Título del Carril`, `Descripción`, `Rol / Cargo Responsable`, `Herramienta / Sistema TI`, botón `Gestionar y reordenar carriles` y pestaña `Estilo & Apariencia`), ocultando Modo Presentación, Carril Organizativo, Marco, Link Web, Plazo de Ejecución, Tiempo de Trabajo, SIPOC y Riesgos Operativos **sin borrar datos guardados** y sin modificar tareas, controles ni subprocesos.
- **Ajuste 11 (`PST-188`) — Modal «Nuevo Proyecto» desplazable (`src/components/modals/NewProjectModal.tsx`):** adopta la estructura `flex flex-col max-h-[calc(100dvh-2rem)]` con encabezado fijo (`shrink-0`), cuerpo desplazable (`overflow-y-auto flex-1 min-h-0`) y pie siempre visible (*Cancelar* / *Crear Proyecto*), garantizando usabilidad completa en pantallas bajas (`862×535`) y móviles (`390×844`).
- **Ajuste 12 (`PST-189`) — Menú Herramientas sobre panel inferior (`src/components/layout/Header.tsx`):** eleva `<header>` de `z-30` a `z-[45]` (por encima de `BottomSheet` `z-40` y por debajo de modales `z-50`) y agrega `max-h-[calc(100dvh-4.5rem)] overflow-y-auto` a los menús desplegables de *Herramientas* y *Vistas* para que *Comparar Versiones*, *Navegador* y *Editar Ficha* respondan con el panel inferior abierto en `862 px`.
- **Ajuste 13 (`PST-190`) — Aviso de versión sin falsos positivos y distinción Borrador/Congelada (`src/services/processVersionManager.ts`, `src/store/useProjectStore.ts`, `src/components/canvas/NewerVersionBanner.tsx`):** `saveProjectAsNewRevision` sincroniza el `updatedAt` del borrador con el reloj real del servidor y registra la instantánea recién guardada en `selfSavedSnapshotFileNames`; `detectNewerVersionAvailable` excluye instantáneas recién guardadas por el mismo usuario y fotos congeladas de versión `<=` al borrador activo; y `NewerVersionBanner` etiqueta explícitamente **`Borrador`** o **`Congelada`** con CTA acorde (`Abrir Borrador` / `Cargar Versión Congelada`).
- **Tests (`tests-client/nodePropertiesVisibilityU6.test.ts`, `tests-client/frozenVersionsDiffA5.test.ts`):** cobertura para visibilidad de propiedades de carriles vs actividades y detección/etiquetado de versiones recientes.

## 3.15.41 – Cierre Ajuste 9: Precarga de Fuentes del Membrete PNG del Organigrama en la Primera Exportación (`U9` · 2026-12-24) · `PST-186`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 9 tras validación en producción de `V 03.15.40`).

**Qué cambió**
- **Precarga explícita de fuentes para el `<canvas>` del membrete (`src/utils/orgChartExport.ts`, `src/components/orgchart/OrgChartEditor.tsx`):** `buildOrgChartHeaderFontSpecs` unifica las especificaciones exactas de peso y tamaño del membrete (`Inter` 700 y 500, `"JetBrains Mono"` 600 y 700) y `ensureOrgChartHeaderFontsLoaded` las precarga en paralelo mediante `document.fonts.load()` con tope de espera de `2000 ms` antes de invocar `composeOrgChartCanvasWithHeader`. Así el primer PNG tras recargar la página sale con la misma tipografía `Inter` / `JetBrains Mono` que los siguientes (salvo la hora de emisión), y nunca bloquea la descarga si una fuente falla o demora.
- **Sin cambios en lo ya aprobado:** se mantienen intactas la supresión del recuadro de selección, las etiquetas de códigos en una sola línea, el PNG de procesos y el PDF multi-hoja.
- **Tests (`tests-client/orgChartExportU9.test.ts`):** cobertura para `buildOrgChartHeaderFontSpecs` y `ensureOrgChartHeaderFontsLoaded` (invocación por cada peso/tamaño, tolerancia a rechazos y corte por timeout).

## 3.15.40 – PNG de Organigrama sin Recuadro de Selección y con Códigos en Una Sola Línea (`U9` · 2026-12-24) · `PST-185`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 9 del diagnóstico QA del 24/12/2026 — Etapa 3).

**Qué cambió**
- **Exportación PNG limpia sin recuadro de selección ni transiciones a medio terminar (`src/components/orgchart/OrgChartEditor.tsx`, `src/components/orgchart/OrgUnitNode.tsx`, `src/utils/orgChartExport.ts`):** al exportar PNG se aplica `.ps-export-stage` sobre el contenedor del lienzo (cortando transiciones, animaciones y `outline`), se quita el foco activo (`blur()`) y `resolveOrgUnitCardVisualState` fuerza `transition-none` sin borde acentuado, anillo `ring-2` ni estado `hover` durante la captura. El PNG resulta visualmente idéntico haya o no una unidad seleccionada (y conserva la selección en pantalla al terminar).
- **Códigos de unidad siempre en una sola línea sin desborde (`src/components/orgchart/OrgUnitNode.tsx`, `src/components/orgchart/OrgChartEditor.tsx`):** `ORG_UNIT_CODE_BADGE_CLASS` agrega `inline-flex items-center whitespace-nowrap leading-none` a la etiqueta del código (`UO-02`, `STF-01`, `CRG-01`…), se añade `whitespace-nowrap` a las píldoras de procesos vinculados y dotación, y `handleExportPng` embebe las fuentes `woff2` con `getFontEmbedCSS` + `skipAutoScale: true` para evitar diferencias de métricas monoespaciadas en `html-to-image`.
- **Tests (`tests-client/orgChartExportU9.test.ts`):** cobertura para paridad visual con/sin selección durante exportación PNG y una sola línea en etiquetas de código.

## 3.15.39 – Cierre Ajuste 8: Margen Propio para Etiquetas de Carril y Color Real por Carril en PDF Multi-Hoja (`A9` · 2026-12-24) · `PST-184`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 8 tras validación en producción de `V 03.15.38`).

**Qué cambió**
- **Margen izquierdo dedicado descontado antes de cortar y escalar (`src/utils/pdfPosterTiling.ts`):** `computePosterTiles` agrega `laneGutterMm` (`DEFAULT_LANE_GUTTER_MM = 8 mm`) y lo descuenta de `slotWidthMm` cuando el mosaico tiene más de 1 columna (`cols > 1`), antes de calcular `naturalMmPerPixel`, `xCuts` y `mmPerPixel`. Todas las hojas (columna 1 y continuaciones) conservan exactamente la misma escala física para unirse borde con borde, y el diagrama de las hojas de continuación arranca desplazado en `marginMm + 8 mm`. En 1 hoja o 1 columna no descuenta margen.
- **Etiqueta confinada al margen propio sin tapar tarjetas ni texto (`src/services/pdfDiagramExportService.ts`):** `drawTileLaneOverlays` dibuja cada etiqueta vertical estrictamente en el corredor `[8 mm .. 14,5 mm]` (con `1,5 mm` de aire antes del borde del diagrama y la línea punteada de unión en `16 mm`), eliminando la superposición anterior sobre `GTW-01`, `TSK-11`, `TSK-05`, `TSK-06` y `TSK-10`, e incluso la pastilla horizontal invasiva para carriles bajos (`< 24 mm`).
- **Color propio de cada carril (`src/utils/pdfPosterTiling.ts`, `src/services/pngExportService.ts`, `src/services/pdfDiagramExportService.ts`):** `resolvePoolLaneColorHex` toma el color real del carril (`customHeaderBgColor || customBgColor || customBorderColor || '#38BDF8'`), coincidiendo con el encabezado de la hoja 1 en lugar de caer siempre en `#38BDF8`, y tiñe barra de acento, borde y fondo suave de cada franja manteniendo alto contraste.
- **Tests (`tests-client/pdfPosterTiling.test.ts`):** cobertura para margen dedicado sin superposición, escala uniforme en A4 horizontal, A4 vertical, A3 horizontal/vertical y 2/3/4 columnas, y resolución de color real por carril.

## 3.15.38 – PDF Multi-Hoja sin Hojas Vacías y con Identificación de Carriles en Todas las Hojas (`A9` · 2026-12-24) · `PST-183`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 8 del diagnóstico QA del 24/12/2026 — inicio Etapa 3).

**Qué cambió**
- **Muestreo exacto de trazos reales de conectores y bandas de carril (`src/services/pngExportService.ts`):** `sampleSvgEdgePathSegmentsPx` muestrea puntos reales sobre cada `.react-flow__edge-path` (`getPointAtLength`) en lugar de usar el rectángulo envolvente completo del conector, evitando que conectores en «L» o retornos mantengan hojas vacías; además captura `laneBandsPx` para los carriles horizontales sin alterar la exportación PNG.
- **Poda de hojas sin figuras ni conectores puente (`src/utils/pdfPosterTiling.ts`):** `computePosterTiles` conserva únicamente hojas con figuras funcionales o conectores reales y poda iterativamente cualquier hoja sin figuras en esquinas o extremos (menos de 2 vecinos ortogonales sobrevivientes), recalculando foliado y guías de unión.
- **Nombres de carril siempre visibles (`src/utils/pdfPosterTiling.ts`, `src/services/pdfDiagramExportService.ts`):** `computeTileLaneOverlays` y `drawTileLaneOverlays` dibujan una etiqueta compacta con barra de color y nombre de carril sobre el borde izquierdo de cada hoja de continuación donde el encabezado nativo del carril quedó fuera (p. ej. Gerencia General, Administración y Finanzas, y Calidad en la fila 2 de Compras), sin duplicarlo en la columna 1 ni modificar escala, membrete, guías, papel ni opciones de división.
- **Tests (`tests-client/pdfPosterTiling.test.ts`):** cobertura para poda de hojas vacías/extremos, preservación de hojas puente y generación de etiquetas de carril en hojas de continuación.

## 3.15.37 – Cierre Ajuste 7: Subprocesos Correlativos (`4.1`, `4.2`…), Título Unificado «Sin definir» y Encabezado No Huérfano en PDF (`A7`, `A8` · 2026-12-24) · `PST-182`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 7 tras validación en producción de `V 03.15.36`).

**Qué cambió**
- **Numeración correlativa propia para subprocesos (`src/services/pdfFullManualExportService.ts`):** `extractSubProcessManualSections` usa un contador correlativo independiente (`4.1`, `4.2`…; `4.1.1` si hay anidación) en lugar del número de paso principal, conservando `(Paso 2 · SUB-01)` y la numeración jerárquica de pasos internos (`2.1`, `2.2`…) tanto en PDF como en Word.
- **Texto único `Sin definir` para elementos sin título (`pdfFullManualExportService.ts`, `docxExportService.ts`, `raciCalculator.ts`):** unifica el fallback para nodos sin título (como `SUB-01` o `TMR-01`) en el paso a paso del PDF (`PASO 2 [SUB-01] — Sin definir`), en Word y en la Matriz RACI (reemplazando `Actividad sin título` y títulos vacíos).
- **Anti-huérfano de encabezados de subproceso en Manual PDF (`pdfFullManualExportService.ts`):** antes de dibujar `4.X. Subproceso…`, reserva espacio conjunto para el título + descripción + diagrama interno (o primera actividad interna), pasando título y contenido juntos a la página siguiente cuando no entran al final de la hoja.
- **Tests (`tests-client/subProcessManualA8.test.ts`, `tests-client/pdfTableLayoutC5.test.ts`):** cobertura para numeración `4.1`/`4.2` con `(Paso 2 · SUB-01)` y unificación de `Sin definir` en PDF y Word.

## 3.15.36 – Matriz de Riesgos en Manual PDF y Secciones Unificadas (1 a 8) entre PDF y Word (`A7` · 2026-12-24) · `PST-181`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 7 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Matriz de Riesgos Operativos en el Manual PDF (`src/utils/pdfTableLayout.ts`, `src/services/pdfFullManualExportService.ts`):** se incorporó `computeRiskTableColumns` y la **Sección 7. Matriz de Riesgos Operativos** con las 6 columnas exactas (`ID`, `Actividad`, `Riesgo`, `Probabilidad`, `Impacto`, `Control Mitigante`), valores en español (`Baja`/`Media`/`Alta`, `Bajo`/`Medio`/`Alto` o `Sin definir` individual) y ajuste multi-línea sin cortes.
- **Mismas 8 secciones y orden exacto en Manual PDF y Manual Word (`.docx`) (`src/services/docxExportService.ts`, `src/services/pdfFullManualExportService.ts`):**
  1. Objetivo, Alcance Operativo y Marco Normativo
  2. Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)
  3. Mapa Gráfico del Proceso (Diagrama BPMN 2.0)
  4. Descripción Secuencial Paso a Paso de Actividades del Proceso *(con subprocesos como `4.1`, `4.2`… preservando `A8`)*
  5. Matriz SIPOC del Proceso
  6. Matriz de Asignación de Responsabilidades (RACI)
  7. Matriz de Riesgos Operativos (6 columnas exactas)
  8. Control de Cambios y Cuadro de Firmas *(+ Sello Criptográfico en PDF)*
- **Tests (`tests-client/pdfTableLayoutC5.test.ts`, `tests-client/missingDataC4.test.ts`, `tests-client/processMetricsC6.test.ts`):** validación de las 8 secciones en orden idéntico en PDF y Word y de la presencia de `RSK-01` con su probabilidad, impacto y control mitigante en español.

## 3.15.35 – Cierre Ajuste 6: Conteo Unificado (21) en Vista Previa, Portada PDF y Navegador + Condiciones Previas sin Compuertas de Unión (`C6` · 2026-12-24) · `PST-180`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 6 tras validación en producción de `V 03.15.34`).

**Qué cambió**
- **Conteo único de elementos en toda la app (`TechnicalReportView.tsx`, `pdfFullManualExportService.ts`, `ProcessHierarchyNavigator.tsx`):** la vista previa del manual, la portada del Manual PDF (`Elementos BPMN`) y el Navegador de Jerarquía ahora usan la misma función única `computeUnifiedProcessStats` (`report.totalElementsCount`, todos los elementos menos carriles y notas, **incluyendo uniones**), logrando exactamente `21` en Compras y `11` en No Conformidades en listado, vista previa, PDF y Word, mientras las uniones (`GTW-03`, `PAR-02`) siguen excluidas de las fichas del manual.
- **Condiciones previas sin compuertas de unión (`src/services/topologicalSort.ts`):** `collectEffectivePredecessors` atraviesa recursivamente cualquier compuerta de unión excluida (incluyendo cadenas de uniones y protegiendo contra ciclos por retornos) para citar únicamente las actividades reales previas (p. ej. `TSK-06` y `TSK-08` en vez de `GTW-03`; `TSK-10` y `TSK-12` en vez de `PAR-02`) en el paso a paso del Manual PDF.
- **Tests (`tests-client/processMetricsC6.test.ts`, `tests-client/pdfTableLayoutC5.test.ts`):** cobertura para el conteo en portada del PDF, resolución de condiciones previas sobre `GTW-03`/`PAR-02`, uniones encadenadas y protección contra ciclos.

## 3.15.34 – Conteo Unificado en Listado, Sin «Sin Título», Riesgos en Español y Numeración Corrida (`C6` · 2026-12-24) · `PST-179`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 6 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Conteo unificado en el listado de proyectos sin modificar proyectos existentes (`server/routes/projects.ts`):** `GET /projects` calcula al vuelo `nodeCount` sobre `graph_data -> 'nodes'` usando `computeMetrics` (excluyendo `PoolLane` y `StickyNote`), corrigiendo proyectos guardados antes de `C6` (p. ej. `PRC-5354` y `PRC-5356` pasan a mostrar `21` nodos en el listado igual que en el manual, sin modificar registros en BD).
- **Eliminación de «Sin Título» en compuertas de unión (`topologicalSort.ts`, `TechnicalReportView.tsx`, `flowchartLayout.ts`, `FlowchartNode.tsx`, `FlowchartPrintDocument.tsx`):** `getJoinGatewayNodeIds` excluye las compuertas de unión (`GTW-03`, `PAR-02`) de las fichas jerárquicas del manual en pantalla, y `resolveProcessNodeDisplayTitle` muestra `Unión` en el flujograma interactivo y paginado.
- **Severidad de riesgos en español (`operationalRiskHelpers.ts`, `TechnicalReportView.tsx`, `docxExportService.ts`):** `formatRiskSeverityEs` muestra `Media / Alto` (y `Baja`/`Alta`, `Bajo`/`Medio` o `Sin definir` por campo individual según `C4`) tanto en la vista previa del manual como en Word `.docx`.
- **Numeración corrida de secciones (`TechnicalReportView.tsx`, `docxExportService.ts`):** en la vista previa y en el Manual Word `.docx` las secciones se numeran de corrido sin saltos (p. ej. `3 → 4` en vez de `3 → 5`) cuando no existen riesgos o subprocesos.
- **Tests (`tests-client/processMetricsC6.test.ts`, `tests-client/missingDataC4.test.ts`, `tests-client/flowchartLayout.test.ts`):** cobertura para compuertas de unión, severidad en español y numeración continua en Word.

## 3.15.33 – Encabezados RACI con Área y Cargo en PDF, Word, Excel y Pantalla (`C5` · 2026-12-24) · `PST-178`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 5 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Helper único `formatRaciColumnLabel` (`src/utils/pdfTableLayout.ts`):** titula cada columna RACI colocando siempre el **área primero** y el cargo debajo o entre paréntesis cuando difieren (`Área\n(Cargo)` en tablas PDF/Word y `Área (Cargo)` en Excel y subtítulos de bloques PDF), evitando columnas duplicadas cuando varias unidades vinculadas a un organigrama comparten el mismo cargo (p. ej. `Responsable de Unidad`) y sin duplicar el nombre cuando área y cargo coinciden.
- **Manual PDF, Word, Excel y pantalla unificados (`pdfFullManualExportService.ts`, `docxExportService.ts`, `raciCalculator.ts`, `RaciMatrixView.tsx`):** todas las vistas y exportaciones nombran cada columna con área primero sin alterar asignaciones, `raciOverrides` ni la partición en bloques del PDF.
- **Tests (`tests-client/pdfTableLayoutC5.test.ts`):** cobertura para PDF, Word `.docx` y encabezados Excel con dos áreas distintas que comparten el cargo `Responsable de Unidad`.

## 3.15.32 – Cierre Ajuste 4: Sin `MEDIUM` Inventado en Riesgos (Word / BPMN / Subprocesos) y Flush Seguro al Reabrir (`C4`, `E1` · 2026-12-24) · `PST-177`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (cierre del Ajuste 4 tras validación en producción de `V 03.15.31`).

**Qué cambió**
- **Matriz de Riesgos en Word sin `MEDIUM` inventado (`src/services/docxExportService.ts`):** `formatDocxRiskSeverity(probability, impact)` evalúa probabilidad e impacto por separado (sin traducir aún `LOW`/`MEDIUM`/`HIGH`, reservado al Ajuste 6): ambos ausentes → `Sin definir`; uno ausente → conserva el real y pone `Sin definir` en el faltante; ambos presentes → muestra exactamente los cargados.
- **Eliminación de defaults `MEDIUM`/`HIGH` en BPMN XML y subprocesos (`src/services/bpmnXmlExporter.ts`, `src/services/subprocessService.ts`):** los riesgos sin valorar ya no exportan `probability="MEDIUM"` / `impact="MEDIUM"` ni inyectan `MEDIUM`/`HIGH` al convertir o descomprimir `step.risk`.
- **Cierre de condición de carrera en autoguardado al volver a Proyectos / reabrir (`src/components/layout/Header.tsx`, `src/components/modals/CommandPaletteModal.tsx`, `src/store/useProjectStore.ts`):** el botón **Proyectos** de escritorio y la paleta de comandos ahora vacían el autoguardado pendiente (`handleGoToDashboard` / `flushPendingAutoSave`), y `openProject()` espera cualquier timer de 800 ms o `POST` en vuelo antes de leer el proyecto del servidor, asegurando que confirmaciones recientes (como `objectiveConfirmed`) nunca se pierdan al reabrir rápido.
- **Tests (`tests-client/missingDataC4.test.ts`):** cobertura explícita para los 4 escenarios de severidad en Word (sin valorar, solo probabilidad, solo impacto y ambos) más verificación en BPMN XML.

## 3.15.31 – Eliminación de Textos Automáticos Residuales y Control de Objetivo Heredado (`C4`, `E1` · 2026-12-24) · `PST-176`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 4 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Carriles sin «Sistema Informático» inventado (`src/components/canvas/custom-nodes/SwimlaneNode.tsx`):** se oculta la etiqueta inferior de herramienta cuando el carril no tiene sistema cargado (evitando que salga «Sistema Informático» en lienzo, PNG y PDF multi-hoja) y el campo en el modal de edición del carril queda opcional sin fallback inventado.
- **Cuadro de firmas de Word alineado con PDF (`src/services/docxExportService.ts`):** los cargos de Elaboró, Revisó y Aprobó sin definir muestran `«Sin definir»` en lugar de «Analista de Procesos», «Revisor Técnico» y «Autoridad Competente».
- **Matriz de riesgos sin «Sistema de Gestión» inventado (`src/services/topologicalSort.ts`):** `riskMatrix` usa `n.data.itSystem?.trim() || 'Sin definir'`.
- **Alta de riesgos iniciando en «Sin definir» (`src/components/layout/PropertiesPanel.tsx`):** los selectores de Probabilidad e Impacto del formulario para registrar un riesgo arrancan en `""` (`Sin definir`) en lugar de preseleccionar Media / Alto.
- **Objetivo automático heredado — Decisión `E1` (`src/types/project.ts`, `src/services/pdfFullManualExportService.ts`, `src/components/report/TechnicalReportView.tsx`):** sin borrar ni migrar proyectos anteriores, `isLegacyAutoGeneratedObjective` detecta el objetivo automático previo («Ejecutar de manera controlada y auditable…»), lo marca como `«Texto automático sin confirmar»` con botón `«Confirmar texto»` en *Datos Complementarios & Firmas* y lo incluye en la lista de datos faltantes antes de exportar PDF y Word.
- **Tests (`tests-client/missingDataC4.test.ts`):** cobertura para firmas Word, `riskMatrix`, riesgos sin valores preseleccionados y detección/confirmación de objetivo heredado (`E1`).

## 3.15.30 – Dimensiones Reales y Anclajes Exactos en SVG, Manual PDF y Word (`A6`, `A7` · 2026-12-24) · `PST-175`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 3 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Dimensiones reales por figura en `generateProcessSvg` (`src/services/imageExportService.ts`):** se reemplaza el fallback fijo `210 × 120` por `resolveSvgNodeBox(node, measuredSizes)` (prioridad `measuredSizes` del lienzo vivo → `node.measured` / `node.width` / `node.style.width` → `estimateNodeSize`), y se propagan las medidas reales del lienzo desde `ExportCenterModal.tsx`, `TechnicalReportView.tsx` y `CommandPaletteModal.tsx` hacia descarga **SVG**, **Manual PDF** (`pdfFullManualExportService.ts`) y **Word `.docx`** (`docxExportService.ts`).
- **Anclajes exactos sobre bordes, circunferencias y puntas de rombo (`resolveSvgAnchorPoint`, `resolveSvgGatewayGeometry`):** cada conector arranca y termina exactamente sobre el borde visual real de su figura (borde de tarjeta, circunferencia en eventos `StartEvent`/`EndEvent`/`TimerBoundaryEvent` y puntas exactas del rombo en compuertas), evitando desplazamientos en puertos puntuales, ajustando el marcador de flecha (`refX="9"`) con el color de cada conector y pasando las cajas reales al enrutador ortogonal/curvo.
- **Compuertas, temporizadores y texto sin solapamientos:** el cartel inferior de compuertas queda estrictamente contenido dentro del ancho real de la compuerta sin invadir tarjetas vecinas (p. ej. `GTW-01` vs. `TSK-04`), `TimerBoundaryEvent` se dibuja como círculo punteado ámbar con ícono de reloj y SLA, y el corte de título/descripción/pie en tarjetas se adapta al ancho y alto reales.
- **Tests (`tests-client/svgDiagramGeometryA6.test.ts`):** cobertura sobre `resolveSvgNodeBox`, `resolveSvgGatewayGeometry`, `resolveSvgAnchorPoint`, renderizado de temporizadores/compuertas/tarjetas y verificación integral sobre el caso Compras (`A.1`).

## 3.15.29 – Tope Real de 320 px en Tarjetas Automáticas y Cero Encimamientos al Generar desde Texto (`C3`, `D4` · 2026-12-24) · `PST-174`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 2 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Detección real de ancho manual vs. automático (`src/utils/nodeSizing.ts`, `TaskNode.tsx`, `QualityCheckpointNode.tsx`, `SubProcessNode.tsx`):** en `@xyflow/react` v12 la prop `width` incluye `initialWidth` y `measured.width`, lo que hacía que `hasExplicitWidth` fuera siempre `true` e impidiera aplicar `max-w-[320px]`. Ahora `hasExplicitNodeWidth` inspecciona `nodeLookup` y solo desactiva el tope de `320 px` cuando el usuario fijó `node.width` (vía `NodeResizer`) o `node.style.width`, preservando intactos los tamaños manuales y proyectos existentes.
- **Estimación de alto envuelto (`src/utils/layoutGeometry.ts`):** se ajustó el alto estimado por línea (`18 px`) en `estimateNodeSize` para que los diagramas recién generados desde texto salgan con 0 superposiciones sin necesidad de ejecutar Auto-Ordenar aparte.
- **Tests (`tests-client/layoutGeometry.test.ts`):** cobertura para `hasExplicitNodeWidth`, tope ≤ 320 px y 0 superposiciones inmediatas en generación directa desde texto (A.1, A.2 y A.5).

## 3.15.28 – Corrección del Botón Radial «+» en Figuras del Lienzo (`U18` · 2026-12-24) · `PST-173`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** (Ajuste 1 del diagnóstico QA del 24/12/2026).

**Qué cambió**
- **Coordinación puntero/clic en botón «+» (`U18` · `src/utils/quickAddRadialInteraction.ts`, `QuickAddNodeToolbar.tsx`, `tests-client/quickAddNodeToolbarU18.test.ts`):** evita que `onPointerDown` + `onClick` abran y cierren la rueda radial en el mismo clic o toque. El primer clic/toque deja el menú abierto, un segundo clic lo cierra, se agrega manejo de `onPointerCancel` y teclado, y se conserva intacto el gesto de mantener y arrastrar hacia un sector.
- **Orden de hooks en `RadialNodeMenu.tsx`:** se movió `useMemo` antes del retorno condicional `if (!isOpen) return null` para cumplir las *Rules of Hooks* de React.

## 3.15.27 – Cierre Etapa 7: Conteo al Volver al Listado, Búsqueda sin Tildes, Auditoría y Riesgos Opcionales (`U14`–`U17` · 2026-12-22) · `PST-172`

Rama: `main`. **Sin migraciones SQL (Regla 6).** Incremento **PATCH** cerrando todas las implementaciones de la **Etapa 7 — Usabilidad** (`fix`).

**Qué cambió**
- **Listado de proyectos sincronizado (`U14` · `src/store/useProjectStore.ts`, `Header.tsx`, `ProjectDashboard.tsx`, `tests-client/projectSummarySyncU14.test.ts`):** `syncProjectSummaryInList` actualiza al instante `nodeCount`, `leadTime`, riesgos y checkpoints usando `computeUnifiedProcessStats`, `flushPendingAutoSave` persiste cualquier cambio pendiente al volver a **Proyectos** y `ProjectDashboard` refresca la lista al montar.
- **Búsqueda insensible a tildes en Navegador (`U15` · `src/utils/orgChartProjectSuggestions.ts`, `src/utils/processHierarchySearch.ts`, `ProcessHierarchyNavigator.tsx`, `tests-client/processHierarchy.test.ts`):** `matchesProcessHierarchyQuery` reutiliza `foldText` para buscar por título, código, rol o carril sin distinguir tildes ni mayúsculas.
- **Sugerencias separadas en Auditor de Calidad (`U16` · `src/services/qualityLinter.ts`, `QualityAuditModal.tsx`, `tests-client/raciSipocAuditor.test.ts`):** las sugerencias opcionales ya no restan puntos ni disparan `No Conforme para Auditoría` cuando no existen errores críticos (`criticalCount === 0`).
- **Probabilidad e Impacto en Riesgos Operativos (`U17` · `src/types/process.ts`, `src/utils/operationalRiskHelpers.ts`, `PropertiesPanel.tsx`, `tests-client/operationalRiskU17.test.ts`):** `probability` e `impact` quedan opcionales en `OperationalRiskConfig` y editables al registrar o modificar riesgos en tarjetas sin alterar riesgos heredados.

## 3.15.26 – Jerarquía y Exportación PNG de Organigramas, Borrado Seguro, Título Visible y Menú Herramientas (`U7`–`U12` · 2026-12-22) · `PST-171`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 7 — Usabilidad** (`fix`).

**Qué cambió**
- **Subordinado con nivel inmediato inferior (`U7` · `src/services/orgChartLayout.ts`, `useOrgChartStore.ts`, `OrgChartEditor.tsx`, `OrgChartPropertiesPanel.tsx`):** `getNextSubordinateUnitKind` propone el nivel inmediato inferior (`Dirección → Gerencia → Área → Oficina → Puesto`, y `Área / Depto.` para Staff) evitando heredar el mismo tipo y disparar advertencias de jerarquía.
- **Jerarquía visual en tarjetas de Organigrama (`U8` · `OrgUnitNode.tsx`):** prioriza tipográfica y visualmente el nombre del área/unidad (`text-[13px] font-extrabold text-theme-text`) por encima del subtítulo de titular / `Sin titular`.
- **PNG de Organigrama limpio y con membrete (`U9` · `src/utils/orgChartExport.ts`, `OrgChartEditor.tsx`, `OrgUnitNode.tsx`, `tests-client/orgChartExportU9.test.ts`):** oculta el recuadro de selección y los botones rápidos, desactiva el truncado (`line-clamp-2`/`truncate`) midiendo la altura real de las tarjetas para no cortar nombres largos, y compone un membrete superior con título, organización, código, versión unificada, estado y fecha 24h.
- **Modal de eliminación de unidad seguro por defecto (`U10` · `OrgChartDeleteModal.tsx`, `orgChartLayout.ts`):** preselecciona `Reasignar dependientes` cuando la unidad tiene dependientes (`getDefaultOrgDeleteMode`).
- **Título visible en encabezado (`U11` · `Header.tsx`):** amplía y asegura el ancho mínimo del bloque de título (`xl:min-w-[250px]`, `xl:max-w-md 2xl:max-w-xl`) con `title` completo para mostrar al menos 25 caracteres en pantallas `>= 1366 px`.
- **Menú Herramientas informativo sin proyecto abierto (`U12` · `Header.tsx`):** muestra las herramientas de proceso deshabilitadas indicando `"Requiere un proyecto abierto"` en lugar de desplegar un menú vacío.

## 3.15.25 – Usabilidad del Lienzo, Minimapa, Paleta en Español, Puenteo al Eliminar y Panel Contextual (`U1`, `U2`, `U4`, `U5`, `U6` · 2026-12-22) · `PST-170`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 7 — Usabilidad** (`fix`).

**Qué cambió**
- **Zoom y encuadre al crear figuras (`U1` · `ProcessCanvas.tsx`, `useCanvasStore.ts`):** `fitViewOptions` acota `maxZoom: 1` para evitar zoom excesivo en la primera figura y el canvas conserva el zoom actual desplazando la vista únicamente si el nuevo nodo (`lastCreatedNodeId`) queda fuera del viewport.
- **Minimapa visible (`U2` · `ProcessCanvas.tsx`, `CustomMiniMapNode.tsx`):** aporta `initialWidth`/`initialHeight` estimados por tipo (`estimateNodeSize`), `bgColor` acorde al tema y tamaños mínimos visibles en carriles y figuras.
- **Puenteo al eliminar tareas secuenciales (`U4` · `src/utils/flowStitching.ts`, `useCanvasStore.ts`, `useUiStore.ts`, `App.tsx`, `tests-client/flowStitchingU4.test.ts`):** cuando el nodo borrado tiene 1 entrada y 1 salida, el aviso ofrece el botón **Unir anterior → siguiente** junto a **Deshacer**.
- **Paleta 100 % en español (`U5` · `paletteItems.ts`):** traduce todas las etiquetas visibles (`Evento de Inicio`, `Evento de Fin`, `Tarea de Usuario`, `Tarea de Servicio`, `Tarea Manual`, `Subproceso`, `Control de Calidad`, `Decisión Exclusiva (XOR)`, `Compuerta Paralela (AND)`) manteniendo intactos los tipos `nodeType`.
- **Panel lateral filtrado por tipo (`U6` · `PropertiesPanel.tsx`):** oculta herramienta, marco, enlace, plazo SLA, tiempo de trabajo, SIPOC y riesgos en `StartEvent`/`EndEvent` sin borrar datos ya guardados.

## 3.15.24 – Simulador de Flujos Realista: Tiempo de Trabajo por Tarea, Porcentaje por Rama XOR y Compuertas sin Carga (`A11` · 2026-12-22) · `PST-169`

Rama: `main`. **Sin migraciones SQL (Regla 6).** Incremento **PATCH** cerrando la **Etapa 6 — Alcance para Empresas** (`fix`) para modelar cargas reales de trabajo sin alterar los plazos SLA existentes.

**Qué cambió**
- **Modelo (`src/types/process.ts`, `src/components/layout/PropertiesPanel.tsx`):** agrega `workTimeHours?: number` opcional en tareas ("Tiempo de Trabajo (Simulador)" en horas/caso, independiente del plazo SLA) y `branchProbabilityPercent?: number` opcional en conectores salientes de compuertas exclusivas XOR.
- **Motor del simulador (`src/services/processSimulator.ts`):** prioriza `workTimeHours` sobre `slaDuration`, excluye compuertas de decisión/paralelas de la carga y cuellos de botella, pondera las bifurcaciones XOR según porcentajes configurados y lista en `missingWorkTimeTasks` las tareas que recurrieron a supuesto por no tener tiempo de trabajo cargado.
- **UI (`src/components/simulation/SimulationModal.tsx`):** muestra claramente la exclusión de compuertas y un aviso explícito con el listado de tareas que usaron SLA o 2 h por defecto.
- **Tests (`tests-client/processSimulator.test.ts`):** validación de tarea con 5 días SLA + 1 h de trabajo, 0 carga en compuertas, reparto 80 % / 20 % y reporte de supuestos.

## 3.15.23 – Plantilla de Empresa vs Organismo Público en Organigramas (`A12` · 2026-12-22) · `PST-168`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 6 — Alcance para Empresas** (`fix`) para permitir crear organigramas empresariales limpios sin términos estatales manteniendo intacta la plantilla pública.

**Qué cambió**
- **Plantilla `'company'` (`src/services/orgChartLayout.ts`):** `buildOrgChartTemplateNodes` suma el modo `'company'` (`Gerencia General`, `Asesoría Legal y Calidad`, `Comercial y Atención al Cliente`, `Administración y Finanzas`, `Operaciones y Producción`) libre de términos como *Mesa de Entradas*, *trámites* o *resoluciones*, conservando `'standard'` sin cambios.
- **Selector en creación (`src/components/orgchart/NewOrgChartModal.tsx`):** permite elegir **Plantilla de Empresa** o **Plantilla de Organismo Público**, además de Catálogo ABM y En blanco; y evita usar `scopeUnit` como nombre de la unidad raíz.
- **Tests (`tests-client/orgChartLayout.test.ts`):** verificación de ausencia de términos estatales en plantilla empresa y preservación de la plantilla pública.

## 3.15.22 – Unidades Staff con Subordinados sin Superposición en Vertical, Horizontal y PNG (`A2` · 2026-12-22) · `PST-167`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 6 — Alcance para Empresas** (`fix`) para admitir dependientes debajo de áreas Staff conservando su ubicación lateral y conector punteado.

**Qué cambió**
- **Reglas de parentesco (`orgChartLayout.ts`, `useOrgChartStore.ts`, `OrgChartEditor.tsx`, `server/routes/orgCharts.ts`):** `canBeParentUnit` habilita las unidades `STAFF` como superiores jerárquicos (solo `POSITION` queda excluido) y elimina la advertencia/bloqueo de Staff con hijos.
- **Botones de árbol (`OrgChartPropertiesPanel.tsx`, `OrgUnitNode.tsx`):** habilita **Subordinado**, **Staff / Asesor** y **Par (mismo nivel)** en las tarjetas y panel de unidades Staff.
- **Layout recursivo (`orgChartLayout.ts`):** `layoutOrgChartNodes` mide y posiciona recursivamente subárboles bajo unidades Staff tanto en `TB` como en `LR` con línea normal hacia sus dependientes, manteniendo intacta la distribución de organigramas sin hijos en Staff.
- **Tests (`tests-client/orgChartLayout.test.ts`):** valida `canBeParentUnit` y `STF-01` con 2 subordinados sin solapes en `TB` y `LR`.

## 3.15.21 – Exportador Word Real `.docx` con Diagramas, Tablas Editables, Subprocesos, SIPOC, RACI e Historial (`A7` · 2026-12-22) · `PST-166`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** cerrando la **Etapa 5 — Archivos de salida** (`fix`) para generar un paquete OOXML `.docx` real en lugar de un HTML disfrazado como `.doc`.

**Qué cambió**
- **Constructor OOXML puro (`src/utils/docxPackageBuilder.ts`):** generador ZIP/OOXML ECMA-376 sin dependencias externas (`buildZipArchive`, `wParagraph`, `wImageParagraph`, `wTable`, `styles.xml`, `document.xml.rels`).
- **Manual `.docx` completo (`src/services/docxExportService.ts`):** `buildDocxManualPackage` y `downloadDocxManual` generan un `.docx` real (`Manual_<codigo>_<titulo>.docx`) con ficha documental, diagrama principal embebido, tabla de actividades con plazos SLA, subprocesos `A8` con diagrama y numeración jerárquica, matrices SIPOC, RACI y Riesgos, historial de cambios y firmas (manteniendo `buildDocxManualHtml` por compatibilidad).
- **UI (`src/components/export/ExportCenterModal.tsx`):** tarjeta actualizada a `.DOCX` con descarga asíncrona y estado de carga.
- **Tests (`tests-client/docxRealExportA7.test.ts`):** validación de firma ZIP (`PK`) y lectura completa con `mammoth` comprobando tablas editables, imagen embebida, plazos, SIPOC, RACI, historial y subprocesos.

## 3.15.20 – Subprocesos Detallados con Diagrama y Numeración Jerárquica en el Manual PDF (`A8` · 2026-12-22) · `PST-165`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 5** (`fix`) para documentar y diagramar automáticamente el contenido interno de cada subproceso dentro del Manual PDF.

**Qué cambió**
- **Extractor jerárquico de subprocesos (`src/services/pdfFullManualExportService.ts`):** agrega `extractSubProcessManualSections(project)` soportando `subProcessCanvas`, `compressedSnapshot` y `subProcessSteps` (recursivo), ordenados según el paso del proceso principal (`4.<paso>`) y con actividades numeradas `<paso>.1`, `<paso>.2`, etc.
- **Renderizado en Manual PDF:** debajo de la Sección 4 incorpora una subsección por cada subproceso con su propio diagrama comprimido (`embedDiagramImageInPdf`, < 5 MB) y el detalle completo de sus actividades internas.
- **Tests (`tests-client/subProcessManualA8.test.ts`):** verificación de `SUB-01` (con `subProcessCanvas`) y subprocesos por `subProcessSteps`.

## 3.15.19 – PDF Multi-Hoja Inteligente sobre Fondo Blanco, sin Cortes de Figuras ni Hojas Vacías (`A9` · 2026-12-22) · `PST-164`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 5** (`fix`) para mejorar la exportación del diagrama en PDF multi-hoja sin alterar membrete, guías de unión, papel ni opciones de división.

**Qué cambió**
- **Cortes entre figuras y descarte de franjas vacías (`src/utils/pdfPosterTiling.ts`, `src/services/pngExportService.ts`, `src/services/pdfDiagramExportService.ts`):** `computePosterTiles` recibe las cajas de figuras y contenido (`nodeBoxesPx`, `contentBoxesPx`) para ajustar los cortes fuera de nodos mediante `snapCutOutsideIntervals` y descartar franjas/hojas vacías (`relinkPosterTiles` y chequeo raster `sliceHasVisibleContent`), recalculando foliado correlativo y referencias reales de unión (`joinRightPage`, `joinBottomPage`).
- **Fondo blanco por defecto con opción de conservar el actual (`ExportRenderContext.ts`, `ExportStage.tsx`, `useUiStore.ts`, `ExportCenterModal.tsx`, `PrintFrameOverlay.tsx`, `ProcessDiagramPrintView.tsx`):** modo `'white'` predeterminado que aplica paleta clara y fondo `#FFFFFF` dentro de `.ps-export-stage` sin modificar el tema de la app, más el selector **Fondo** (`Blanco (por defecto)` / `Actual del lienzo`) en el Centro de Exportación.
- **Tests (`tests-client/pdfPosterTiling.test.ts`):** pruebas unitarias para evitar partir tarjetas funcionales y descartar franjas sin contenido real.

## 3.15.18 – Manual PDF Comprimido (< 5 MB) con Imagen Nítida al 400 % (`A6` · 2026-12-22) · `PST-163`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 5** (`fix`) para reducir drásticamente el peso del Manual PDF sin sacrificar legibilidad al `400 %` de zoom.

**Qué cambió**
- **Compresión PDF y flujo de imagen sin pérdida (`src/services/pdfFullManualExportService.ts`):** se activó `compress: true` en `createManualPdfDocument()` para comprimir todas las páginas/tablas y se incorporó `embedDiagramImageInPdf()` usando compresión `FlateDecode` (`MEDIUM`) en lugar de `'NONE'` (evitando decodificar PNG en MB de píxeles RGB crudos).
- **Límite seguro de rasterización (`src/services/imageExportService.ts`):** `renderProjectToPngDataUrl` aplica `computeSafeRasterScale()` con tope `4800×3200` (superando los `650 DPI` en hoja A4 para mantener títulos legibles al `400 %`) y rellena fondo opaco `#0F172A` antes de rasterizar el SVG.
- **Tests (`tests-client/manualPdfSizeA6.test.ts`):** validación de escala acotada, detección de formato y generación de PDF comprimido por debajo de `5 MB`.

## 3.15.17 – Exportador BPMN 2.0 Completo con BPMNEdge, Participante, Temporizador, Subprocesos y Metadatos (`C8` · 2026-12-22) · `PST-162`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 5** (`fix`) para que el archivo `.bpmn` valide contra BPMN 2.0 y abra completo en `bpmn.io`.

**Qué cambió**
- **Diagrama DI completo (`src/services/bpmnXmlExporter.ts`):** agrega `<bpmndi:BPMNShape id="Participant_1_di" isHorizontal="true">`, carriles horizontales, tamaños estándar centrados (`36×36` eventos, `50×50` compuertas, `120×80` tareas/subprocesos sin solapes) y un `<bpmndi:BPMNEdge>` con `<di:waypoint>` ortogonales reales y etiqueta por cada `sequenceFlow`.
- **Semántica BPMN 2.0 y metadatos propios (`xmlns:processtudio`):** exporta `TimerBoundaryEvent` como `intermediateCatchEvent` con `timerEventDefinition`, incluye elementos internos de `SubProcess` con su diagrama secundario (`BPMNDiagram`), agrega `<bpmn:documentation>` por figura y `<bpmn:extensionElements>` con plazo, sistema, entradas/salidas, punto de control y riesgos, excluyendo `StickyNote` para evitar referencias rotas.
- **Tests (`tests-client/bpmnXmlExporterC8.test.ts`):** validación completa del caso Compras (`5` carriles, `21` nodos `0` solapes, `24` `BPMNEdge`) y No Conformidades (`SUB-01` interno y temporizador).

## 3.15.16 – Aclaración de Alcance del Sello SHA-256 en el Manual PDF (`A14` · 2026-12-22) · `PST-161`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** cerrando la **Etapa 4** (`fix`) para documentar junto al Sello de Integridad Documental exactamente qué contenido cubre el hash SHA-256.

**Qué cambió**
- **Aclaración junto al sello (`src/services/pdfFullManualExportService.ts`):** se extrajeron `buildManualSealPayload` y `MANUAL_SEAL_SCOPE_NOTE`, agregando una línea clara dentro del recuadro del sello explicando que representa el SHA-256 de código, versión, título, cantidad de nodos y conectores y fecha de actualización del proyecto (y no del archivo PDF binario), sin modificar la fórmula actual del hash ni agregar verificación.
- **Tests (`tests-client/manualSealA14.test.ts`):** verificación del payload exacto de 6 campos y ajuste en una sola línea sobre A4 vertical.

## 3.15.15 – Edición Configurable de ISO 9001 (`2015` / `2026`) por Proyecto (`A13` · 2026-12-22) · `PST-160`

Rama: `main`. **Sin migraciones SQL (Regla 6).** Incremento **PATCH** de la **Etapa 4** (`fix`) para permitir seleccionar la edición de ISO 9001 por proyecto (`2015` por defecto / `2026`) y reflejarla en todas las salidas.

**Qué cambió**
- **Modelo y helpers (`src/types/project.ts`, `src/services/processVersionManager.ts`, `src/store/useProjectStore.ts`):** agrega `iso9001Edition?: '2015' | '2026'` opcional en `ProjectDocumentControl` y `ProjectSummary`, junto con `resolveIso9001Edition`, `formatIso9001Label` y `syncIso9001LegalBasis`. Los proyectos existentes sin este campo conservan `'2015'`.
- **Selectores D3 (`NewProjectModal.tsx`, `EditProjectModal.tsx`, `TechnicalReportView.tsx`, `ProjectCard.tsx`, `server/routes/projects.ts`):** selector **"Edición ISO 9001"** al crear, editar ficha o completar datos del manual (respetando solo lectura), sincronizado con el marco normativo del proyecto.
- **Propagación a salidas (`pdfFullManualExportService.ts`, `pdfDiagramExportService.ts`, `docxExportService.ts`, `TechnicalReportView.tsx`):** membretes, pies de página, leyenda RACI, sección de firmas y encabezados Word usan dinámicamente la edición elegida sin agregar afirmaciones de cumplimiento.
- **Tests (`tests-client/iso9001EditionA13.test.ts`):** cobertura de valor por defecto `2015`, cambio a `2026`, preservación de normas previas y salidas HTML/PDF.

## 3.15.14 – Circuito de Aprobación de Procesos, Solo Lectura al Aprobar y Regla D2 (`A3` · 2026-12-22) · `PST-159`

Rama: `main`. **Sin migraciones SQL (Regla 6).** Incremento **PATCH** de la **Etapa 4** (`fix`) para aplicar a los procesos el circuito controlado **Borrador → En Revisión → Aprobado → Vigente** sin alterar documentos existentes ni el módulo de organigramas.

**Qué cambió**
- **Modelo y reglas (`src/types/project.ts`, `src/services/processVersionManager.ts`):** agrega campos opcionales de auditoría y reglas (`reviewedByUserId`, `reviewedAt`, `approvedByUserId`, `approvedAt`, `approvalChangeReason`, `requireReviewerDistinctFromAuthor` [**D2**, desactivado por defecto en existentes], `preventSelfApproval` y `approverUserIds`) junto a `canUserApproveProcess`, `validateProcessApproval` e `isProcessReadOnly`.
- **Seguridad en servidor (`server/routes/projects.ts`):** `PUT /api/projects/:fileName` valida transiciones (bloqueando pasar de Borrador directo a Vigente), exige permiso de aprobador (`ADMIN`, propietario o `EDITOR` designado en `approverUserIds`), valida motivo y regla D2, registra quién y cuándo aprobó y bloquea toda edición sobre procesos `APPROVED`/`EFFECTIVE` con `403 Forbidden`. Suma `POST /api/projects/:fileName/new-revision` para congelar la versión aprobada/vigente y abrir un nuevo Borrador.
- **Interfaz y solo lectura (`TechnicalReportView.tsx`, `ProcessApproveModal.tsx`, `EditProjectModal.tsx`, `Header.tsx`, `ProcessCanvas.tsx`, `ProjectCard.tsx`, `useProjectStore.ts`, `useAuthStore.ts`):** reemplaza el desplegable libre de estado por barra de gobernanza y modal de aprobación, aplica solo lectura integral en `APPROVED`/`EFFECTIVE` y habilita **"Crear nueva revisión"**.
- **Tests (`tests/project-identity.test.ts`, `tests-client/processApprovalA3.test.ts`):** verificación completa de permisos de aprobación, regla D2, bloqueo tras aprobación, promoción a Vigente y creación de nueva revisión.

## 3.15.13 – Versiones Guardadas Congeladas, Edición sobre Borrador y Comparador Completo (`A5` · 2026-12-21) · `PST-158`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 4** (`fix`) para inmovilizar cada versión guardada, mantener la edición activa sobre el borrador e incorporar conectores, etiquetas, carriles y RACI en el comparador.

**Qué cambió**
- **Versiones congeladas y borrador identificado (`src/types/project.ts`, `src/store/useProjectStore.ts`, `src/store/useAuthStore.ts`):** `saveProjectAsNewRevision` genera una instantánea independiente con `isFrozenVersion: true` y mantiene la edición en el archivo **borrador** (`isWorkingDraft: true`). Abrir una versión congelada la deja en Solo Lectura y bloquea `setProjectData`/`saveCurrentProject`.
- **Respaldo en servidor (`server/routes/projects.ts`):** `PUT /api/projects/:fileName` rechaza con `409 Conflict` cualquier intento de sobrescribir una fila con `isFrozenVersion === true`, y `GET /api/projects` expone `isFrozenVersion` e `isWorkingDraft` desde `graph_data` sin cambios de esquema SQL ni alteración de versiones previas.
- **Indicadores visuales (`Header.tsx`, `ProjectCard.tsx`, `ProcessCanvas.tsx`):** distintivos **Borrador** y **Congelada** en encabezado, historial de versiones y barra inferior.
- **Comparador completo (`src/types/diff.ts`, `src/services/projectDiffService.ts`, `src/components/diff/VersionDiffModal.tsx`):** `compareProjects` compara conectores (agregados, eliminados y cambios de etiqueta `conditionText`, origen/destino o tipo), carriles y asignaciones RACI (`computeRaciMatrix`), y `VersionDiffModal` renderiza las 4 secciones con totales globales.
- **Tests (`tests-client/frozenVersionsDiffA5.test.ts`, `tests/project-identity.test.ts`):** flujo completo de congelado/borrador, bloqueo `409` en servidor y comparación de conectores, etiquetas, carriles y RACI.

## 3.15.12 – Motivo Obligatorio de Cambio y Eliminación de Referencias a Equipos/Git al Guardar Versión (`A4` · 2026-12-21) · `PST-157`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 4** (`fix`) para exigir motivo explícito al registrar una nueva versión y quitar referencias a equipos personales y a Git.

**Qué cambió**
- **Validación compartida de motivo (`src/services/processVersionManager.ts`):** `validateRevisionReason` recorta espacios y exige una descripción no vacía antes de registrar una versión.
- **Modal limpio de nueva versión (`src/components/modals/NewRevisionModal.tsx`):** elimina el selector de equipo (`PC Casa`, `PC Trabajo`, `Personalizado`), referencias a `Multi-Equipo`, `desde equipo` y `Git`, agrega soporte de cierre con `Escape`, etiqueta accesible `htmlFor` y marca obligatorio el campo **"Motivo del cambio (Control de Cambios) *"**.
- **Resguardo en el store (`src/store/useProjectStore.ts`):** `saveProjectAsNewRevision` valida `validateRevisionReason`, elimina el texto autogenerado al quedar vacío y mantiene intactos el esquema de incrementos (`minor`/`patch`/`major`) y el historial ya guardado.
- **Tests (`tests-client/revisionReasonA4.test.ts`):** validación de rechazo sin motivo, guardado con recorte en `revisionHistory` y ausencia de menciones a equipos/Git en el diálogo.

## 3.15.11 – Generador Texto a BPMN Vacío al Crear o Abrir Otro Proyecto (`U13` · 2026-12-21) · `PST-156`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** cerrando la **Etapa 3** (`fix`) para que el generador no conserve el texto, título ni vista previa del proyecto anterior cuando se crea o abre otro proyecto.

**Qué cambió**
- **Aislamiento de estado por proyecto (`src/components/modals/TextToDiagramModal.tsx`):** `resolveProjectGeneratorKey` y `shouldResetGeneratorForProject` detectan cambios de proyecto activo (`projectId` / `createdAt` / `fileName`) y reinician `customTitle`, `inputText`, `loadedFileName`, `draft`, `draftSource`, `aiFallbackError`, `showCommandsGuide` y `confirmReplace`, manteniendo el borrador solo mientras se trabaja dentro del mismo proyecto.
- **Tests (`tests-client/textToBpmnAi.test.ts`):** verificación de estabilidad de clave ante guardados del mismo proyecto y reinicio al cambiar o crear un proyecto nuevo.

## 3.15.10 – Aviso Explícito y Reintento en Vista Previa ante Error 503 del Servicio de IA (`A10` · 2026-12-21) · `PST-155`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 3** (`fix`) para informar explícitamente cuando `/api/ai/generate` falla o devuelve `503` y ofrecer un botón de reintento conservando el texto.

**Qué cambió**
- **Detalle HTTP en `generateDraftWithAi` (`src/services/textToBpmn/ai.ts`):** conserva el código HTTP (`503`, `429`, `502`) cuando el backend rechaza o satura la llamada a `gemini-3.5-flash` (falta de `GEMINI_API_KEY` o doble fallo `429`/`503` tras el reintento en `server/routes/misc.ts`).
- **Banner visible y reintento (`src/components/modals/TextToDiagramModal.tsx`):** agrega `AiFallbackBanner` en Paso 2 con el texto *"La IA no respondió. Se usó el analizador local."*, detalle del error y botón **"Reintentar con IA"** preservando `inputText` intacto y manteniendo el respaldo automático del analizador local.
- **Tests (`tests-client/textToBpmnAi.test.ts`):** simulación de `ApiError(503)`, verificación de respaldo local con el texto preservado y renderizado del banner con botón de reintento.

## 3.15.9 – Vinculación con Organigrama en Alta Rápida de Carriles, Generación por Nombre Exacto y Sugerencias en Responsable (`A1` · 2026-12-21) · `PST-154`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 3** (`fix`) para unificar la vinculación a unidades de organigrama en ambos formularios y en Texto → BPMN y sugerir titulares/cargos en Responsable.

**Qué cambió**
- **Formulario rápido `+ Nuevo` y edición inline de carril (`src/components/layout/PropertiesPanel.tsx`):** ofrece selector opcional *"Vincular desde Organigrama"* (igual que `ManageLanesModal`), preseleccionando el organigrama vinculado al proyecto y guardando `orgChartId`, `orgNodeId`, `orgNodeCode` y `orgNodeName`.
- **Vinculación exacta desde Texto → BPMN (`src/services/textToBpmn/roles.ts`, `build.ts`, `flow.ts`, `TextToDiagramModal.tsx`):** los carriles generados se vinculan automáticamente al organigrama vinculado únicamente ante coincidencia exacta de nombre insensible a mayúsculas y tildes; los no coincidentes quedan sin vincular con aviso explícito en vista previa y al aplicar, sin tocar carriles existentes ni proyectos sin organigrama.
- **Sugerencias en Responsable con texto libre (`src/utils/orgChartProjectSuggestions.ts`, `PropertiesPanel.tsx`):** `Responsable` admite escritura libre directa con `<datalist>` sugerido por `buildResponsibleSuggestions` (titulares y cargos del organigrama vinculado priorizando la unidad del carril + responsables del proyecto).
- **Tests (`tests-client/orgChartProjectLinkA1.test.ts`):** cobertura del caso Compras (`4/5` vinculados y aviso en *Calidad*), conservación de carriles existentes y sugerencias deduplicadas.

## 3.15.8 – Reconocimiento de Áreas con «y» por Prioridad, Títulos Limpios y Vista Previa Editable en Texto a BPMN (`C7` · 2026-12-21) · `PST-153`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 3** (`fix`) para que el generador local reconozca áreas compuestas sin partirlas ni deformar títulos y permita editar o quitar pasos en la vista previa.

**Qué cambió**
- **Reconocimiento priorizado de áreas (`src/services/textToBpmn/roles.ts`, `flow.ts`, `TextToDiagramModal.tsx`):** `mergePrioritizedRoleCatalog` combina fuentes en orden **organigrama vinculado → carriles del proyecto → catálogo → texto a la izquierda de `:`**, comparando insensible a mayúsculas y tildes (`fold`) y conservando el nombre original. `splitSegments` y `leadingSubject` ya no parten `"Compras y Abastecimiento"` ni `"Administración y Finanzas"` ni crean tareas falsas sin acción, manteniendo la separación cuando `"y"` une dos acciones o responsables distintos.
- **Títulos sin deformaciones (`src/services/textToBpmn/lexicon.ts`, `action.ts`):** `participlePhrase` y `looksLikeVerb` evitan tomar sustantivos tras artículo (`un área`) como verbo (`"Necesidad de compra detectada"` en vez de *"Detecta areada..."*), y `buildTitle` limpia adjetivos inmediatos de destinatarios omitidos (*"a proveedores aprobados"*).
- **Vista previa editable (`src/services/textToBpmn/lint.ts`, `TextToDiagramModal.tsx`):** `renameDraftNodeTitle` y `removeDraftStep` permiten editar el título de cada paso y quitar pasos manteniendo la continuidad de conectores y etiquetas.
- **Tests (`tests-client/textToBpmnCases.test.ts`, `textToBpmnPreview.test.ts`):** cobertura de los casos **A.1** y **A.2** completos (`5` carriles, `21` figuras, `24` conectores, `2` retornos del Anexo A.3), prioridad de fuentes y edición/borrado en vista previa.

## 3.15.7 – Etiquetas Completas sin Truncamiento (`Sí`/`No`) y Carriles sin Íconos de Edición en PNG/PDF (`U3` · 2026-12-21) · `PST-152`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** cerrando la **Etapa 2** (`fix`) para que las etiquetas cortas no se corten en PNG/PDF y los carriles exporten sin botones interactivos.

**Qué cambió**
- **Etiquetas de conectores sin truncamiento (`src/components/canvas/custom-edges/SequenceFlowEdge.tsx`):** se quitó la clase `truncate` (`text-overflow: ellipsis`) en las etiquetas de condición agregando `width: max-content` y `maxWidth` amplio (`240 px` en exportación, `180 px` en lienzo) con envoltura limpia (`whitespace-normal break-words`), evitando el recorte de `"Sí"` / `"No"` a `"S…"` / `"N…"`.
- **Carriles limpios en exportación (`src/components/canvas/custom-nodes/SwimlaneNode.tsx`):** el componente consulta `useIsExportRender()` y omite los botones de candado, rotar orientación y editar atributos cuando `ExportStage` genera PNG o PDF multi-hoja, conservándolos intactos en el lienzo interactivo.
- **Tests (`tests-client/exportStageU3.test.ts`):** verificación de renderizado SSR bajo `ExportRenderContext` para etiquetas y exclusión de controles del carril.

## 3.15.6 – Puntas de Flecha Vectoriales Visibles y con Color Heredado en Lienzo, PNG y PDF Multi-Hoja (`C2` · 2026-12-21) · `PST-151`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 2** (`fix`) para mostrar la punta direccional en el destino de todo conector de flujo de secuencia en lienzo, PNG y PDF multi-hoja.

**Qué cambió**
- **Cálculo geométrico de punta de flecha (`src/utils/edgeArrowhead.ts`):** `extractPathArrivalVector` y `computeArrowheadPath` calculan el punto final y tangente de llegada de cualquier trazado SVG (curvo o ortogonal, avance o retorno) con respaldo por `targetPosition` y retroceso configurable (`tipBackoffPx`).
- **Renderizado unificado en `SequenceFlowEdge.tsx`:** todo conector no asociativo (`!data?.isAssociation`, existentes o creados a mano) dibuja su punta vectorial heredando dinámicamente el color del conector (`defaultStroke` en tema claro/oscuro, selección y color personalizado), despejada `2 px` del círculo `<Handle>` en el lienzo y apoyada en el borde real de la figura en exportaciones PNG y PDF multi-hoja.
- **Tests (`tests-client/edgeArrowheadC2.test.ts`):** validación sobre trazados curvos, ortogonales, retornos hacia atrás, casos degenerados y flujo de 24 conectores.

## 3.15.5 – Ancho Máximo `320 px` (`D4`) con Salto de Línea, Medición Real en Auto-Ordenar y `+`, y Resguardo del Encabezado de Carril (`C3` · 2026-12-21) · `PST-150`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** de la **Etapa 2** (`fix`) para evitar tarjetas encimadas o sobre el rótulo del carril al auto-ordenar o conectar elementos con `+`.

**Qué cambió**
- **Tope automático `320 px` y texto multilínea (`TaskNode.tsx`, `SubProcessNode.tsx`, `QualityCheckpointNode.tsx`):** las tarjetas sin ancho fijado manualmente quedan acotadas a `max-w-[320px]` (`D4`) y envuelven título y descripción en múltiples líneas sin recortes laterales ni perder los tamaños manuales fijados por el usuario.
- **Dimensiones reales sin ensuciar el proyecto (`useCanvasStore.ts`):** `onNodesChange` captura las mediciones `dimensions` de React Flow en memoria (`measuredNodeSizes`) para `addNode`, `addConnectedNode` (`+`) y Auto-Ordenar (`Header.tsx`, `CommandPaletteModal.tsx`), guardando cambios en el nodo únicamente ante redimensionamiento explícito con `NodeResizer`.
- **Encabezado del carril y distribución sin solapes (`layoutGeometry.ts`):** `LAYOUT.laneHeaderWidth` se ajustó a `296 px` (superando los `256 px` del banner `w-64` de `SwimlaneNode`), `estimateNodeSize` usa tamaños medidos o estima líneas bajo `D4`, y `placeNodeWithoutOverlap` resguarda la zona del encabezado horizontal/vertical al agregar elementos o usar `+`.
- **Tests (`tests-client/layoutGeometry.test.ts`):** cobertura de tope `320 px`, tamaños manuales, resguardo de encabezado e integración `autoLayoutProcessCanvas` sin superposiciones.

## 3.15.4 – Matrices SIPOC y RACI Tabulares, Orientación Apaisada Adaptativa y Firmantes sin Cortes en Manual PDF (`C5` · 2026-12-21) · `PST-149`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por refactorización tabular de las secciones SIPOC, RACI, Firmantes y foliado adaptable en el Manual PDF ISO 9001 (`fix`).

**Qué cambió**
- **Helpers puros de diagramación (`src/utils/pdfTableLayout.ts`):** `sanitizePdfText` reemplaza flechas Unicode fuera de WinAnsi (`➔`, `→`) evitando glifos rotos en `jsPDF`; `computeSipocTableColumns`, `planRaciTableBlocks`, `computeWrappedRowHeight` y `computeSignatureCardsHeight` calculan anchos, bloques horizontales y alturas multilínea.
- **Matriz SIPOC tabular (`src/services/pdfFullManualExportService.ts`):** reemplaza la línea concatenada truncada en `splitLine[0]` por una tabla de 6 columnas (`ID`, `Proveedor`, `Entrada`, `Actividad`, `Salida`, `Cliente`) con ajuste de texto completo, alto dinámico y repetición de encabezado al cambiar de página.
- **Matriz RACI tabular y apaisada adaptativa (`src/services/pdfFullManualExportService.ts`):** hasta 4 áreas se dibuja en A4 vertical y desde 5 áreas pasa automáticamente a A4 apaisado (`landscape`); si excede 6 áreas se divide en bloques horizontales balanceados repitiendo siempre `ID` y `Actividad`, volviendo luego a vertical para Control de Cambios y Firmas.
- **Firmantes y foliado por página (`src/services/pdfFullManualExportService.ts`):** elimina los recortes `.substring(0, 28)` y `.substring(0, 32)` en firmas usando tarjetas de alto dinámico con `splitTextToSize`, y adapta encabezado y pie foliado al ancho y alto real de cada página (`getWidth()` / `getHeight()`).
- **Tests (`tests-client/pdfTableLayoutC5.test.ts`):** verificación unitaria y de integración real con `jsPDF` para SIPOC, 4 y 10 áreas RACI, regreso a vertical, firmantes largos y ausencia de `➔`.

## 3.15.3 – Reemplazo de Datos Inventados por «Sin definir», Sugerencias Explícitas y Aviso Pre-Exportación (`C4` · 2026-12-21) · `PST-148`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por reemplazo de textos ficticios por `"Sin definir"`, separación de sugerencias documentales bajo aceptación del usuario, celdas RACI vacías por defecto y aviso previo antes de exportar Manual PDF o Word (`fix`).

**Qué cambió**
- **«Sin definir» en faltantes (`sipocEngine.ts`, `topologicalSort.ts`, `docxExportService.ts`, `pdfFullManualExportService.ts`, `TechnicalReportView.tsx`):** se eliminaron los rellenos automáticos (*"Requisitos y antecedentes de etapa previa"*, *"Acto administrativo / Registro en sistema"*, *"Sistema Interno"*, *"Sistema General"*, *"GDE"*, *"Inmediato..."*, *"365 Días Corridos"*, *"Pase a siguiente etapa"*, *"Recepción inicial..."*, *"Conforme normativa general"*, firmantes ficticios y objetivo prefabricado al crear/generar proyectos), reemplazándolos por **"Sin definir"** y manteniendo intactos los datos cargados.
- **Sugerencias separadas del documento real (`pdfFullManualExportService.ts`, `TechnicalReportView.tsx`):** el alcance, políticas, KPIs (`95%` / `90%`), objetivo sugerido y firmantes propuestos pasan a mostrarse únicamente en la pestaña **«Datos Complementarios & Firmas»** identificados como **«Sugerencia automática»**, entrando al documento solo cuando el usuario los acepta o edita.
- **Matriz RACI (`raciCalculator.ts`):** por defecto solo marca **`A/R`** para el carril responsable y deja vacías las demás celdas (conservando todos los `raciOverrides`).
- **Aviso previo de datos faltantes (`MissingDataWarningModal.tsx`, `ExportCenterModal.tsx`, `TechnicalReportView.tsx`, `CommandPaletteModal.tsx`):** `analyzeManualMissingData` lista los datos sin cargar antes de descargar Manual PDF o Word y permite volver o exportar igual.
- **Tests (`missingDataC4.test.ts`, `raciSipocAuditor.test.ts`):** verificación completa de `"Sin definir"`, RACI, separación de sugerencias, generador sin objetivo inventado y detector de faltantes.

## 3.15.2 – Métricas Unificadas, Exclusión de Carriles/Uniones y Plazos en Español (`C6` · 2026-12-21) · `PST-147`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por unificación del conteo de etapas, filas RACI, controles QC, tiempo de ciclo (`D1`) y formato español de plazos (`fix`).

**Qué cambió**
- **Cálculo único y plazos en español (`src/services/leadTimeCalculator.ts`):** `computeUnifiedProcessStats` y `calculateTotalLeadTime` aplican la regla `D1` (`8 h = 1 día hábil` redondeando hacia arriba) excluyendo carriles, notas y SLAs deshabilitados (`enabled === false`); `formatSlaDurationEs` formatea `"24 horas"`, `"5 días hábiles"`, `"2 días hábiles"` sin unidades técnicas (`HOURS`/`BUSINESS_DAYS`) ni sufijos ISO (`(PT24H)`).
- **Secuencia sin carriles ni compuertas de unión (`src/services/topologicalSort.ts`):** `generateTechnicalReport` excluye `PoolLane`, `StickyNote` y compuertas de unión (`in > 1 && out <= 1`) de `chronologicalSteps` (`19` pasos en Compras), cuenta controles `QualityCheckpointEvent` (`2` QC) y omite títulos vacíos de compuertas en `decisionGateways` y condiciones previas.
- **Matriz RACI (`src/services/raciCalculator.ts`):** excluye `ParallelGateway`, compuertas de unión y decisiones sin título manteniendo las decisiones con título (`16` filas en Compras).
- **Vistas y exportaciones alineadas (`TechnicalReportView.tsx`, `pdfFullManualExportService.ts`, `docxExportService.ts`, `server/routes/projects.ts`):** la Vista Previa, el Manual PDF, el Word y el Listado comparten las mismas métricas (`21` elementos, `19` etapas, `10` días hábiles / `80` horas, `2` QC, `0` riesgos en Compras).
- **Tests (`tests-client/processMetricsC6.test.ts`):** validación integral de los valores esperados en Compras A.3 y regla `D1`.

## 3.15.1 – Flujograma Secuencial con Detección de Retornos (`C1` · 2026-12-21) · `PST-146`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por corrección del cálculo de niveles del flujograma secuencial ante ciclos/retornos (`fix`).

**Qué cambió**
- **Detección de retornos (`src/services/flowchartLayout.ts`):** `detectFlowchartBackEdges` identifica mediante recorrido DFS desde `StartEvent` las aristas de retorno y las excluye únicamente del cálculo de rangos/capas, evitando que los lazos desplacen nodos tempranos al final o al `FIN` al medio.
- **Líneas de retorno diferenciadas (`src/components/flowchart/FlowchartNode.tsx`, `flowchartLayout.ts`):** las aristas de retorno se trazan por corredores laterales (`return-left-*` / `return-right-*`, punteadas en ámbar `#F59E0B`) sin atravesar tarjetas intermedias y sin alterar en nada los procesos sin retornos.
- **Vista Paginada unificada (`src/components/flowchart/FlowchartPrintDocument.tsx`, `FlowchartView.tsx`):** reutiliza `computeFlowchartLayout` (eliminando el cálculo duplicado) e indica en las tarjetas origen cada retorno con texto claro (`"Vuelve a TSK-XX"`).
- **Tests (`tests-client/flowchartLayout.test.ts`):** cobertura de *No Conformidades (A.4)*, *Compras (A.3)* y *Control sin retornos (A.5)*.

## 3.15.0 – PDF Multi-Hoja Fiel como Mosaico / Póster y Soporte de Conectores `smartStep` (2026-12-18) · `PST-144` · `PST-145`

Rama: `main`. **Sin migraciones SQL.** Incremento **MINOR** retrocompatible por el nuevo motor de exportación PDF en mosaico/póster basado en la imagen real del PNG y la corrección/normalización de aristas `smartStep` heredadas (`feat` / `fix`).

**Qué cambió**
- **Normalización y soporte de conectores `smartStep` (`flowTypes.ts`, `ProcessPresentationModal.tsx`, `textToBpmn/build.ts`, `exportGraph.ts`, `edgeControlPoints.ts` · `PST-144`):**
  - El generador Texto-a-BPMN emitía aristas con `type: 'smartStep'` que no estaban registradas en `EDGE_TYPES`, haciendo que React Flow cayera en `BezierEdge` nativo y omitiera `SequenceFlowEdge` + `snapToNodeBorder` al exportar PNG.
  - Se registró `smartStep: SequenceFlowEdge` en `EDGE_TYPES`, se corrigió `build.ts` para emitir `type: 'sequenceFlow'`, y se normaliza `'smartStep'` → `'sequenceFlow'` en `prepareGraphForExport` y `migrateProjectEdgeControlPoints` conservando intacto `edgeStyle` (`'curved'` en proyectos previos) y trayectorias existentes.
- **Renderizado unificado PNG + PDF Multi-Hoja en Mosaico (`pngExportService.ts`, `pdfDiagramExportService.ts`, `pdfPosterTiling.ts` · `PST-145`):**
  - Se extrajo `renderDiagramToCanvas` para reutilizar exactamente la misma imagen rasterizada fiel (`ExportStage` + `html-to-image`) tanto en PNG HD como en PDF multi-hoja, reemplazando el SVG artesanal inexacto (`generateFrameSvg`).
  - Nuevo algoritmo `computePosterTiles` que divide el diagrama completo en hojas continuas a escala física uniforme (`mm/px` idéntica en todas las páginas, sin estirar la última hoja ni perder/duplicar píxeles), con recortes PNG sin pérdida, marcas de corte y guías de unión borde-a-borde (`<- Unir con H1` / `Unir con H2 ->`), y soporte fiel para recuadros manuales (`PrintFrameOverlay`).
- **Opciones en el Centro de Exportación y Vistas (`ExportCenterModal.tsx`, `PrintFrameOverlay.tsx`, `ProcessDiagramPrintView.tsx`):**
  - Selectores de papel (`A4 Horizontal`, `A4 Vertical`, `A3 Horizontal`, `Carta Horizontal`), división (`Automática (mosaico para unir)`, `2`/`3`/`4` hojas de ancho o recuadros manuales), membrete técnico y guías de unión, respetando siempre el tema y `edgeStyle` activos.
- **Tests (`exportGraph.test.ts`, `edgeControlPoints.test.ts`, `pdfPosterTiling.test.ts`):** cobertura sobre normalización `smartStep`, `EDGE_TYPES`, teselado multi-hoja uniforme y verificación visual en Chrome.

## 3.14.2 – Alineación Exacta de Conectores y Compuertas en Exportación PNG (2026-12-18) · `PST-143`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por ajuste geométrico de conectores sobre compuertas y re-medición limpia en la exportación PNG (`fix`).

**Qué cambió**
- **Anclaje sobre caras del rombo en compuertas (`edgeAnchors.ts`):** `snapToNodeBorder` ahora calcula los puntos medios exactos de las aristas rotadas `45°` de `ExclusiveGateway` y `ParallelGateway` (`cx ± 16√2, cy ± 16√2`) en lugar de omitir las compuertas, eliminando el espacio flotante afuera del rombo al ocultar los handles en la exportación.
- **Re-medición limpia garantizada (`exportGraph.ts`, `SequenceFlowEdge.tsx`):** `prepareGraphForExport` limpia cualquier `measured` previo desactualizado para que `ExportStage` mida con `ResizeObserver` las dimensiones reales de cada tarjeta y `toBox` usa fallback seguro (`n.measured?.width ?? n.width ?? 0`).
- **Tests y verificación visual (`edgeAnchors.test.ts`, `exportGraph.test.ts`):** cobertura de anclaje en compuertas rotadas y limpieza de `measured`, verificada además con captura PNG real en Chrome.

## 3.14.1 – Corrección de Timeout en Exportación PNG (`ExportStage`) (2026-12-18) · `PST-142`

Rama: `main`. **Sin migraciones SQL.** Incremento **PATCH** por corrección de error en exportación PNG para diagramas con nodos sin dimensiones pre-medidas (`fix`).

**Qué cambió**
- **Medición real de nodos en `ExportStage.tsx`:** el escenario de exportación ahora utiliza `defaultNodes={nodes}` y `defaultEdges={edges}` (modo no controlado) para que React Flow aplique las actualizaciones de tipo `dimensions` emitidas por `ResizeObserver` y dispare `nodesInitialized` incluso en diagramas cuyos nodos aún no tenían `measured` guardado (como proyectos heredados, generados por Texto a BPMN o subprocesos sin abrir). Además se acota la espera de `document.fonts.ready` a un máximo de `3 s`.
- **Saneamiento de padres ocultos y huérfanos en `exportGraph.ts`:** `prepareGraphForExport` excluye hijos cuyos nodos padre tengan `hidden: true` y limpia referencias `parentId` huérfanas que impedían completar la inicialización.
- **Tests (`exportGraph.test.ts`):** cobertura sobre saneamiento de padres ocultos/huérfanos e inicialización de nodos sin `measured`.

## 3.14.0 – Remediación Conectores del Lienzo: Estilo por Proyecto, Herencia/Excepciones, Tramos Ortogonales y Exportación Fiel (2026-12-09) · `PST-141`

Rama: `fix/conectores-edge-style`. **Sin migraciones SQL** (migración automática transparente en cliente). Incremento **MINOR** retrocompatible por incorporación del campo `edgeStyle` por proyecto, acción global reversible y separación ortogonal de puertos/corredores (`fix` / `feat`).

**Qué cambió**
- **Compatibilidad retroactiva de proyectos previos (`edgeControlPoints.ts`, `project.ts`, `useProjectStore.ts`):** se agrega `edgeStyle: 'curved' | 'orthogonal'` en la ficha del proyecto (*Herramientas → Editar Ficha del Proceso*). Los proyectos existentes creados antes de esta versión (como *PRC-002-2026*) conservan `edgeStyle: 'curved'` automáticamente, mientras que únicamente los proyectos **nuevos** nacen en `'orthogonal'`.
- **Puntos relativos sin desvío visual (`edgeControlPoints.ts`, `process.ts`, `SequenceFlowEdge.tsx`):** `migrateProjectEdgeControlPoints` estima anclajes según tipo/tamaño real de nodo y `sourceHandle`/`targetHandle` guardando `migratedAnchor`; mientras los nodos de origen y destino no se desplacen, se conservan exactamente las coordenadas originales (`0 px` de desvío en pantalla).
- **Herencia, excepción individual y aplicar a todos (`PropertiesPanel.tsx`, `EditProjectModal.tsx`, `ApplyEdgeStyleConfirmModal.tsx`, `historyManager.ts`):** cada conector sin estilo propio muestra *"Hereda del proyecto (Curvo / Ortogonal)"*; al elegir uno propio actúa como excepción con botón **"Volver al del proyecto"**. Nueva acción **"Aplicar estilo a todos los conectores"** con modal accesible de confirmación (`role="dialog"`, `Escape`) y deshacer completo (`Ctrl+Z` restaura `edgeStyle`, `defaultRoutingMode` y excepciones individuales).
- **Separación de líneas y puertos múltiples ortogonales (`smartRouting.ts`, `SequenceFlowEdge.tsx`):** `computeOrthogonalEdgeLayoutHints` reparte múltiples salidas/entradas sobre un mismo lado de nodo y separa tramos ortogonales que comparten corredor con un desplazamiento de `10 px` (rango `8–12 px`).
- **Selección limpia al cambiar de proyecto (`useCanvasStore.ts`, `useProjectStore.ts`):** `clearSelection()` vacía `selectedNodeId`, `selectedNodeIds`, `selectedEdgeId` y `subProcessPath` al abrir o crear proyectos.
- **Láminas del Manual PDF y PNG (`pdfDiagramExportService.ts`, `imageExportService.ts`, `ExportStage.tsx`, `pngExportService.ts`, `ExportCenterModal.tsx`):** propagación de `edgeStyle` en `ExportRenderContext` y unificación de `generateFrameSvg` / `generateProcessSvg` con `getSmartEdgePath` y hints ortogonales idénticos al lienzo.

## 3.13.0 – Regresión QA (P2): Ajustar Vista, Paleta, Auditor de Calidad, Matrices y Aviso Deshacer (2026-12-09) · `PST-140`

Rama: `fix/regresion-qa-3-10`. **Acumula la migración `db/migrations/009_org_chart_fixes.sql` de la fase P1** (ejecutar en Neon antes de desplegar `main`). Incremento **MINOR** por reglas nuevas de auditoría topológica/geométrica, cambio de criterio en SIPOC, acción directa en notificaciones y ajustes de vista (`feat`).

**Qué cambió**
- **Ajustar vista con margen `0.1` (`ProcessCanvas.tsx`, `FlowchartView.tsx`):** `fitViewOptions` con `padding: 0.1` y `minZoom={0.1}` tanto en el Lienzo BPMN como en el botón **Ajustar** del Flujograma para encuadrar todos los nodos visibles del nivel sin recortar los costados ni dejar huecos innecesarios.
- **Paleta y panel del conector (`SidebarPalette.tsx`, `processHierarchyService.ts`, `PropertiesPanel.tsx`):** al agregar un elemento desde la paleta se coloca en el primer lugar libre cercano al centro visible de la vista sin superposiciones, queda seleccionado y respeta el formato correlativo del proyecto (`P01-N00-TSK-xx` cuando la raíz usa ese esquema o `TSK-xx` en el esquema corto); si un extremo conectado no tiene título, el panel muestra `"Sin título"`.
- **Auditor de Calidad (`qualityLinter.ts`, `QualityAuditModal.tsx`):** el pie del informe aclara el desglose entre nodos BPMN evaluados y nodos del nivel excluidos (carriles y notas adhesivas); nueva regla crítica **`ERR-TOP-006`** para tareas/elementos sin flujo de entrada; nuevas advertencias **`WARN-FLOW-001`** (conectores con rulo/retroceso) y **`WARN-FLOW-002`** (trayectorias que se cruzan).
- **Matrices SIPOC y RACI (`sipocEngine.ts`, `SipocMatrixView.tsx`, `RaciMatrixView.tsx`):** exclusión de compuertas (`ExclusiveGateway`, `ParallelGateway`) en las etapas principales del SIPOC y columnas de código con `whitespace-nowrap min-w-[130px]` para no partir códigos largos.
- **Aviso al eliminar en el Lienzo (`useCanvasStore.ts`, `useUiStore.ts`, `App.tsx`):** eliminar uno o más nodos muestra el toast interactivo **`Nodo eliminado · Deshacer`** consistente con el módulo de Organigramas.

## 3.12.0 – Regresión QA (P1): Organigramas, Gobernanza ISO 9001, MiniMap, Levenshtein y Móvil < lg (2026-12-09) · `PST-139`

Rama: `fix/regresion-qa-3-10`. **Requiere ejecutar la migración `db/migrations/009_org_chart_fixes.sql` en Neon.** Incremento **MINOR** por reglas de aprobación ISO, detector ortográfico Levenshtein y refactor de hojas móviles debajo de `lg` (`feat`).

**Qué cambió**
- **Migración `009_org_chart_fixes.sql`:** inicializa políticas ISO (`preventSelfApproval`, `blockApprovalWithWarnings`) sin alterar organigramas previamente aprobados sin aprobador explícito.
- **Versionado sin ruido de autoguardado (`server/routes/orgCharts.ts`, `useOrgChartStore.ts`, `OrgChartPropertiesPanel.tsx`):** el autoguardado (`isAutoSave: true`) ya no crea revisiones ni sube versión; solo se versiona al cambiar de estado o pulsar **Guardar versión** con motivo obligatorio; *Crear nueva revisión* limpia `Motivo del cambio`; fechas y horas en formato de 24 h (`formatOrgDateTime24h`).
- **Aprobación ISO 9001 7.5.2 y solo lectura (`OrgChartApproveModal.tsx`, `OrgChartEditor.tsx`, `OrgChartPropertiesPanel.tsx`):** *"Revisado por"* ya no se autocompleta con el autor; aprobar solicita confirmación, motivo obligatorio y advierte (o bloquea según configuración) ante avisos abiertos o autoaprobación; en *Aprobado* / *Vigente* se deshabilitan **Nueva Raíz**, **Horizontal/Vertical** y **Auto-Ordenar**.
- **Dependencia jerárquica, MiniMap y centrado (`OrgChartPropertiesPanel.tsx`, `OrgChartEditor.tsx`):** si un nodo hereda un superior no recomendado (Staff o Puesto/Cargo), el selector conserva su selección marcada `(no recomendado)` con aviso; nodos con dimensiones explícitas (`width`/`height`/`initialWidth`/`initialHeight`) para renderizar rectángulos en el MiniMap; centrado y zoom determinista al abrir resultados del buscador o Validar.
- **Validador Levenshtein e interfaz (`orgChartQuality.ts`, `Header.tsx`, `EditorLayout.tsx`, `MobileCanvasToolbar.tsx`, modales):** detección de errores de tipeo en cargos y unidades mediante diccionario en español + Levenshtein (`"Empelado"` vs `"Empleado"`); encabezado truncado sin solaparse con el menú; espacio fijo para errores en campos; `aria-label` en botones `×` de modales y hojas deslizables inferiores (`BottomSheet`) + menú **`⋯`** para Organigramas y Lienzo por debajo de `lg` (`360`, `390`, `768 px`).

## 3.11.0 – Regresión QA (P0): Conectores Interactivos, Modo Ortogonal y Trayectorias Relativas (2026-12-09) · `PST-138`

Rama: `fix/regresion-qa-3-10`. **Sin migraciones de base.** Incremento **MINOR** por nuevas capacidades de enrutamiento ortogonal/curvo, puntos relativos con migración retrocompatible, reconexión BPMN y modal de Auto-Ordenar (`feat`).

**Qué cambió**
- **Agarre y gesto unificado en conectores (`SequenceFlowEdge.tsx`, `edgeControlPoints.ts`):** puntos de ajuste con hit-area de `24 px` y punto visible de `14 px` compensados por zoom (`1/zoom`), visibles al pasar el cursor incluso sin seleccionar; `pointerdown` directo sobre cualquier tramo de la línea crea o agarra el punto y lo arrastra en el mismo gesto (`setPointerCapture`, `nodrag nopan`, 1 paso en historial); doble clic sobre un punto lo elimina individualmente.
- **Puntos múltiples sin encimar y tipo de trazado (`smartRouting.ts`, `PropertiesPanel.tsx`, `EditProjectModal.tsx`):** distribución automática a `1/(n+1)…` sin superposición al elegir 2, 3 o 4 puntos ordenados origen → destino; modos `ORTHOGONAL` (ángulo recto con esquinas redondeadas, predeterminado en BPMN) y `CURVED` (Catmull-Rom centrípeto sin rulos) configurables por conector y en ficha del proyecto, con respaldo en exportación SVG/PDF (`imageExportService.ts`).
- **Coordenadas relativas y migración idempotente (`useProjectStore.ts`, `edgeControlPoints.ts`):** almacenamiento en `relativeControlPoints` para acompañar nodos arrastrados, cambios de carril y Auto-Ordenar; migración transparente al abrir proyectos con `controlPoints`/`controlPoint` absolutos heredados.
- **Modal en Auto-Ordenar y reconexión BPMN (`AutoLayoutPromptModal.tsx`, `Header.tsx`, `CommandPaletteModal.tsx`, `useCanvasStore.ts`, `ProcessCanvas.tsx`):** al auto-ordenar con trayectorias personalizadas ofrece *Conservar trayectorias personalizadas (ajustadas a la nueva posición)* o *Restablecer todas a automático*; soporte de reconexión de extremos (`edgesReconnectable` + `onReconnect`) validando reglas BPMN.
- **Estado de guardado limpio (`useCanvasStore.ts`):** seleccionar un nodo o conector (y cambios `select` / `dimensions`) actualiza solo el estado visual sin ensuciar `hasUnsavedChanges`.

## 3.10.0 – Organigramas QA (P3): Búsqueda Global, Móvil, Accesibilidad y Validador de Calidad (2026-12-09) · `PST-137`

Rama: `fix/organigramas-qa`. **Sin nuevas migraciones** (acumula la migración `008_org_chart_governance.sql` de la fase P2). Incremento **MINOR** por nuevas capacidades de búsqueda, accesibilidad, interacción móvil y auditoría de datos (`feat`).

**Qué cambió**
- **Búsqueda global y por titular/unidad (`server/routes/orgCharts.ts`, `CommandPaletteModal.tsx`, `OrgChartDashboard.tsx`):** nuevo endpoint `GET /api/org-charts/search-index` y campo `searchText` en `GET /api/org-charts`; la paleta global (`Ctrl+K` / lupa) indexa unidades, titulares, cargos y códigos de todos los organigramas y al elegir un resultado abre, selecciona y centra el nodo correspondiente.
- **Interacción en el lienzo y sub-organigramas (`OrgChartEditor.tsx`, `OrgUnitNode.tsx`, `useOrgChartStore.ts`):**
  - `Suprimir` / `Retroceso` solicitan confirmación mediante el modal accesible; `Escape` limpia la selección; flechas (`↑`/`↓`/`←`/`→`) y `Tab` navegan jerárquicamente por el árbol.
  - Arrastrar una unidad sobre otra válida permite reasignar su superior tras confirmación; los *handles* engañosos se ocultan (`isConnectable={false}`) y se corrige la condición de carrera tras `Subordinado` / `Staff` / `Par`.
  - Ruta de navegación (*breadcrumbs*) entre sub-organigramas (`ORG-0001 › UO-01 › ORG-0002`) con botón **Volver al origen**, y apertura sin autoselección automática de la raíz.
- **Experiencia móvil y tablet (`< lg`, 360 / 390 / 768 px):** panel lateral como hoja inferior (`BottomSheet`), acciones secundarias agrupadas en menú **`⋯`**, lienzo al 100 % del ancho y objetivos táctiles mínimos de `44 px`.
- **Accesibilidad (`aria-label`, `htmlFor`/`id`):** etiquetas descriptivas completas en nodos, botones y muestras de color, y asociaciones explícitas `<label htmlFor>` en todos los formularios del módulo.
- **Validador de Calidad (`orgChartQuality.ts`, `OrgChartQualityModal.tsx`):** botón **Validar** en la barra con informe navegable que detecta titulares o dotaciones faltantes, duplicados o espacios extra, errores ortográficos frecuentes en cargos, Staff con subordinados, niveles desordenados y múltiples raíces.

## 3.9.0 – Organigramas QA (P2): Control Documental ISO 9001/45001, Estados y Versionado (2026-12-09) · `PST-136`

Rama: `fix/organigramas-qa`. **Requiere ejecutar la migración `db/migrations/008_org_chart_governance.sql` en Neon.** Incremento **MINOR** por control documental completo ISO 9001 7.5 / ISO 45001 7.5 retrocompatible (`feat`).

**Qué cambió**
- **Migración `008_org_chart_governance.sql`:** amplía `org_chart_members` con el rol `APPROVER` (*Revisor/Aprobador*) y crea la tabla inmutable `org_chart_revisions` con RLS, permisos para `processtudio_app` y *backfill* automático de organigramas previos.
- **Versionado automático `mayor.menor` y Ficha ISO (`server/routes/orgCharts.ts`, `OrgChartPropertiesPanel.tsx`):** versión de solo lectura unificada (`v1.0`) en encabezado, dashboard y ficha; sube menor al guardar en *Borrador*/*En Revisión*, sube mayor al *Aprobar*; incorpora *Elaborado por*, *Revisado por*, *Aprobado por* (usuario + fecha de servidor), *Fecha de vigencia* y *Motivo del cambio*.
- **Flujo de estados y bloqueo (`DRAFT → IN_REVIEW → APPROVED → EFFECTIVE`):** solo `APPROVER` / propietario / `ADMIN` pueden aprobar; en *Aprobado* y *Vigente* el lienzo y panel pasan a solo lectura; el botón **Crear nueva revisión** genera un borrador manteniendo el historial aprobado.
- **Historial de versiones (`OrgChartRevisionModal.tsx`):** lista cronológica con fecha, autor, estado y motivo, vista previa de unidades y restauración controlada en nuevo borrador.
- **Editores y Revisores (`OrgChartMembersModal.tsx`):** rol `APPROVER`, arreglo del desborde horizontal del botón *Agregar*, cierre con `Escape` y clic afuera, y selector depurado a roles de escritura/aprobación.

## 3.8.0 – Organigramas QA (P1): Disposición Staff, Tema Oscuro React Flow y Vistas (2026-12-09) · `PST-135`

Rama: `fix/organigramas-qa`. **Sin migraciones de base.** Incremento **MINOR** por mejoras de diseño, layout y experiencia visual retrocompatibles (`feat`).

**Qué cambió**
- **Disposición lateral limpia del Staff (`orgChartLayout.ts`, `OrgChartEditor.tsx`):** en Vertical (`TB`) y Horizontal (`LR`), las unidades Staff quedan ubicadas al costado de su superior y a mitad de camino hacia el siguiente nivel mediante conectores ortogonales personalizados (`orgConnector`) con línea punteada, sin cruzar nunca la línea troncal ni tapar aristas de hijos.
- **Orientación reversible y cámara inteligente (`positionsByDirection`, `useOrgChartStore.ts`):** cambiar Vertical ↔ Horizontal guarda y restaura las posiciones de cada orientación sin perder ajustes manuales; `fitView` animado (padding `0.15`) tras Auto-Ordenar, cambiar orientación o Nueva Raíz; y centrado automático en nodos recién creados fuera de pantalla.
- **Tema oscuro coherente en React Flow (`src/styles/index.css`, `OrgChartEditor.tsx`):** corrección del alcance `.light` (`html.light, :root.light`) para no blanquear controles; controles con tooltips y `aria-label` en español (*Acercar*, *Alejar*, *Ajustar vista*, *Bloquear edición*) y `MiniMap` oscuro con color identificador por unidad.
- **Legibilidad y toasts (`OrgUnitNode.tsx`, `Header.tsx`, `App.tsx`):** nombres de unidad con hasta 2 líneas (`line-clamp-2`) y tooltips `title` completos en tarjetas y encabezado ampliado; toasts desplazados a `md:bottom-12` para no tapar el indicador de versión.

## 3.7.0 – Organigramas QA (P0): Integridad, Undo/Redo, Modal Eliminar y Reglas (2026-12-09) · `PST-134`

Rama: `fix/organigramas-qa`. **Sin migraciones de base.** Incremento **MINOR** por remediación de integridad y nuevas capacidades retrocompatibles (`feat`).

**Qué cambió**
- **Modal accesible de confirmación al eliminar (`OrgChartDeleteModal.tsx`):** reemplaza `window.confirm` con `role="dialog"`, foco atrapado y cierre con `Escape`; solicita confirmación siempre (mostrando código y nombre), ofrece eliminar toda la rama o reasignar dependientes a otra unidad válida, y deja la selección vacía (`selectedNodeId = null`).
- **Historial Undo / Redo de 50 pasos (`orgChartHistory.ts`, `useOrgChartStore.ts`, `OrgChartEditor.tsx`):** soporta `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` / `Ctrl+Y` y botones visibles en barra cubriendo crear, editar, mover, cambiar de superior, eliminar, Auto-Ordenar y orientación, sin perder historial tras autoguardado.
- **Validaciones, `trim()` y contadores persistentes (`codeCounters`):** nombre obligatorio (`aria-invalid` + indicador en nodo), códigos únicos case-insensitive, `trim()` en cliente y backend (`PUT`/`POST`), y contadores persistentes por prefijo (`UO`/`STF`/`CRG`) que nunca reutilizan códigos eliminados.
- **Reglas estructurales y sub-organigramas:** `Staff` sin subordinados ni pares de línea y cargo `"Asesor/a"` por defecto; exclusión de `STAFF`/`POSITION`/descendientes en *Depende jerárquicamente de* con etiquetas enriquecidas (`UO-10 — Datos · F. Martínez (Empleado)`); avisos no bloqueantes (> 1 raíz o jerarquía igual/menor); y bloqueo de ciclos `A → B → A` o autorreferencias en sub-organigramas.

## 3.6.1 – Ajuste visual en tarjetas de Organigrama (2026-12-09) · `PST-133`

Rama: `main`. **Sin migraciones de base.** Incremento **PATCH** por ajuste visual (`fix`).

**Qué cambió**
- **Tarjetas de unidad en el editor de Organigramas (`OrgUnitNode.tsx`):**
  - El encabezado superior junto al código (`UO-01`) ahora muestra el **nombre de la oficina / unidad** en lugar de la etiqueta genérica `"Dirección"` / `"Asesoría / Staff"`.
  - El texto principal en negrita negra muestra el **nombre del titular** (`holderName`, o `"Sin titular"`).
  - La línea inferior muestra el **cargo** (`roleTitle`, con respaldo al tipo de unidad si estuviera vacío) junto a la dotación.

## 3.6.0 – Módulo Independiente de Organigramas Organizacionales (2026-12-09) · `PST-128` a `PST-132`

Rama: `feat/organigramas`. Incremento **MINOR** por nueva funcionalidad mayor retrocompatible (`feat`).

**Qué cambió**
- **Módulo independiente "Organigramas" (`ORG_CHARTS`):**
  - Acceso directo desde el encabezado (**Organigramas**) y menú móvil, sin necesidad de abrir un proyecto BPMN.
  - Listado propio (`OrgChartDashboard.tsx`) con búsqueda, tarjetas por código correlativo (`ORG-0001`), importación/exportación JSON, duplicación y eliminación controlada.
  - Creación guiada (`NewOrgChartModal.tsx`) desde plantilla estándar (Dirección + Staff + 3 áreas), nodo en blanco o importación inicial desacoplada desde el Catálogo de Unidades (`ORG_UNITS`).
- **Editor visual jerárquico (`OrgChartEditor.tsx`, `OrgUnitNode.tsx`, `OrgChartPropertiesPanel.tsx`):**
  - Construido sobre `@xyflow/react` con motor de layout puro (`src/services/orgChartLayout.ts`): orientación **Vertical (`TB`)** y **Horizontal (`LR`)**, unidades asesoras **Staff** laterales con línea punteada, detección de ciclos al reasignar superior y 0 superposiciones.
  - Alta rápida de unidades subordinadas, staff y pares; edición de tipo, código, cargo, titular, dotación, color, funciones y enlace opcional a **sub-organigrama de detalle** de una oficina.
  - Gestión de participantes/editores (`OrgChartMembersModal.tsx`): lectura compartida para la organización y edición restringida a propietario, editores asignados o `ADMIN`.
  - Exportación en **PNG de alta resolución (300 ppp)** y JSON.
- **Conexión opcional con Proyectos y Carriles (`PST-131`):**
  - `ProcessProjectFile.linkedOrgChartId` y `LaneDefinition.orgChartId` / `orgNodeId` opcionales y 100 % retrocompatibles.
  - Selector de organigrama de referencia en *Nuevo Proyecto* y *Editar Ficha*, y vinculación de carriles a oficinas/cargos en *Gestionar Carriles* (`ManageLanesModal.tsx`).
  - Pestaña **Procesos** en el editor de organigramas con los proyectos/carriles vinculados a cada oficina y apertura directa al lienzo.
- **Base de datos y Backend (`db/migrations/007_org_charts.sql`, `server/routes/orgCharts.ts`):**
  - Nuevas tablas `org_charts` y `org_chart_members` con RLS, permisos para `processtudio_app` y trazabilidad en `audit_logs`.

**Despliegue:** correr `db/migrations/007_org_charts.sql` en Neon **antes** de mergear `feat/organigramas` a `main`.

## 3.5.0 – Pantalla "Comandos de Carga" en Texto a BPMN (2026-12-03) · `PST-127`

Rama: `main`. **Sin migraciones de base** ni cambios en el formato JSON de los proyectos. Incremento **MINOR** por nueva funcionalidad retrocompatible (`feat`).

**Qué cambió**
- **Opción "Comandos de Carga" en "Texto a BPMN" (`TextToDiagramModal.tsx`):** nuevo botón en el Paso 1 que abre una pantalla de referencia dedicada sin perder el texto ni el título cargados al regresar al editor.
- **Guía interactiva estructurada (`TextToBpmnCommandsView.tsx` y `src/services/textToBpmn/commandsCatalog.ts`):**
  - leyenda de formatos y 5 reglas de oro compatibles con el analizador local y la IA integrada (Gemini);
  - 13 comandos con plantilla resaltada con campos a completar entre `[ ]` y ejemplo individual con valores entre `{ }`;
  - buscador instantáneo, filtros por categoría y acciones rápidas para copiar o insertar plantillas;
  - ejemplo práctico integrador de 14 pasos con carga directa al editor sin llaves `{ }`.
- **Directiva permanente de versionado:** registrada la regla #4 en `AGENTS.md` y `.agents/rules/directivas.md` para asignar nueva versión SemVer (`MAJOR` / `MINOR` / `PATCH`) tras cada cambio según su tipo.

**Tests:** 185 en verde (3 nuevos en `tests-client/textToBpmnCommands.test.ts`).

## 3.4.0 – Generador "Texto a BPMN" de alta precisión (2026-12-03) · `PST-123` a `PST-126`

Rama: `main`. **Sin migraciones de base** ni cambios en el formato JSON de los proyectos. Cada aplicación del generador se deshace con un solo Ctrl+Z.

**Qué cambió**
- **Analizador por etapas (`PST-123`, `src/services/textToBpmn/`):**
  - normalización y conectores;
  - roles: "Rol: acción", catálogo ABM y sujeto antes del verbo, con fusión de alias;
  - títulos en infinitivo de hasta 8 palabras;
  - tipos por léxico: User, Service, Manual, Punto de control, Temporizador y Subproceso;
  - flujo de control: XOR de 2 y N vías con preguntas afirmativas y Sí/No, AND con división y unión, bucles "vuelve al paso N", uniones e inicio/fin con nombre;
  - SLA y herramienta, solo si el texto los nombra.
- **Vista previa y validación (`PST-124`):**
  - antes de tocar el lienzo se muestran carriles (renombrar o fusionar), pasos (tipo, carril editable, SLA, herramienta, "rol inferido") y advertencias de validación;
  - "Reemplazar diagrama" pide confirmación;
  - "Agregar al diagrama" ubica el fragmento a la derecha sin mover lo existente y reutiliza los carriles por nombre.
- **Salud PDF y Auditor (`PST-125`):**
  - Salud PDF pasa de 6 a 8 controles: suma "sin errores críticos del Auditor" y "sin advertencias de topología/BPMN";
  - con un error crítico, el puntaje queda topeado en 60 %;
  - nueva regla `ERR-TOP-005` "Bucle sin salida";
  - las compuertas de unión ya no se marcan como "única salida".
- **Modo IA opcional (`PST-126`):** Gemini, a través del servidor, devuelve JSON con esquema estricto. La respuesta se valida y pasa por la misma vista previa. El interruptor está apagado por defecto y solo aparece si el servidor tiene la IA configurada. Ante cualquier falla se usa el analizador local con un aviso.

**Precisión sobre los 3 textos de prueba** (antes → ahora):

| Caso | Carriles | Tipos (con carril) | Conexiones | Etiquetas |
|---|---|---|---|---|
| 1 (numerado) | 6/7, +2 de más → 7/7 | 12/19 → 19/19 | 10/21 → 21/21 | 0/6 → 6/6 |
| 2 (prosa) | 2/4, +3 de más → 4/4 | 11/11 → 11/11 | 9/10 → 10/10 | 0/2 → 2/2 |
| 3 (Rol: tarea) | 4/4, +5 de más → 4/4 | 11/15 → 15/15 | 12/17 → 17/17 | 0/5 → 5/5 |

Los 3 dan 0 errores y 0 advertencias del Auditor, y Salud PDF 100 %.

**Pendiente de prueba con la clave real de Gemini:** el modo IA se probó con respuestas simuladas y con el fallback en el navegador.

**Tests:** 108 en `tests-client/` (63 nuevos).

## 3.3.0 – Experiencia móvil y táctil (2026-12-03) · `PST-118` a `PST-122`

Rama: `main`. **Sin migraciones de base** ni cambios en el formato JSON de los proyectos ni en la lógica de negocio.

**Qué cambió**
- **Breakpoints (`src/hooks/useBreakpoint.ts`):** `useIsMobile`, `useIsTablet`, `useIsDesktop` y `useLayoutMode` (celular < 768 px, tableta < 1024 px, escritorio).
- **Editor en celular y tableta (`PST-118`, `EditorLayout.tsx`):**
  - **celular:** lienzo a pantalla completa; botón "+" con una grilla de elementos que crea el nodo en el centro visible; Propiedades y Navegador en una hoja inferior (40 % / 90 %) que se arrastra, se cierra deslizando hacia abajo y tiene un botón Cerrar.
  - **tableta:** un solo panel lateral superpuesto a la vez.
  - **tocar un nodo** abre Propiedades y lo centra sobre el área visible.
- **Encabezado (`PST-119`):** menú hamburguesa en celular con todas las acciones según permisos. Deshacer y Rehacer quedan en la barra del lienzo en celular y tableta.
- **Lienzo táctil (`PST-120`):** encuadre legible al abrir (zoom mínimo de 35 %), minimapa ocultable, controles de 44 px, zona táctil ampliada en los handles y modo "Conectar" (tocar origen y luego destino).
- **Accesibilidad táctil y lista de proyectos (`PST-121`):** controles de 44 px y textos de al menos 12 px en los paneles táctiles; campos de 16 px en celular; tarjetas con un botón "Abrir" grande y un menú "⋯" para las acciones secundarias.
- **Formularios (`PST-122`):** en celular, 7 formularios a pantalla completa, en una columna, con la barra de acciones fija abajo y respetando el área segura.
- **Base:** `100dvh` en lugar de `100vh`, `viewport-fit=cover` y sin scroll horizontal.

**Pendiente de prueba en un dispositivo real:** pellizco y paneo con dos dedos (no se pueden simular en el navegador automatizado).

**Tests:** 45 en `tests-client/` (11 nuevos: modo de layout, snap de la hoja inferior y centrado sobre el área visible).

## 3.2.0 – Fase 3: Lógica de modelado y métricas (2026-11-16) · `PST-112` a `PST-116`

Rama: `fase-3-modelado`. **Sin migraciones de base**: publicación directa.

**Qué cambió**
- **Generador "Texto a BPMN" (`src/services/textToBpmn.ts`):**
  - Clasifica frases en tareas, decisiones (`verifica/evalúa/controla/... si`, `¿...?`) y ramas (`Si cumple`, `Si no cumple`, `En caso contrario`, con o sin coma).
  - Todas las ramas salen de la misma compuerta XOR (mínimo 2 salidas etiquetadas); las negativas cierran en su propio Evento de Fin y las positivas continúan el flujo.
  - Extrae plazos (`en 3 días hábiles`, `en 48 horas`) al SLA de la tarea y limpia el texto del título.
  - Resuelve carriles por catálogo de roles, sujeto de la frase o palabras clave, y elimina datos inventados (riesgos y entradas genéricas).
- **Identificadores unificados (`processHierarchyService.ts`):**
  - `formatHierarchicalStandardId` usa `PREFIJO-NN` (`TSK-01`, `GTW-01`...) en el proceso principal (`P01`/`N00`) y conserva `Pxx-Nyy-PREFIJO-NN` en subprocesos.
  - Toma el mayor número existente + 1 para no repetir IDs tras borrar nodos y corregir saltos como `TSK-010`.
- **Layout sin superposiciones (`src/utils/layoutGeometry.ts` + `useCanvasStore.ts`):**
  - `autoLayoutProcessCanvas` calcula columnas según el nodo más ancho, apila celdas con su alto real y expande dinámicamente la altura de cada carril.
  - `addNode` y `addConnectedNode` ("agregar siguiente") usan `placeNodeWithoutOverlap` / `findFreePosition` respetando los límites del carril.
- **RACI (`raciCalculator.ts`, `RaciMatrixView.tsx`):**
  - Excluye eventos de inicio/fin, asigna `"A/R"` por defecto al carril responsable, alerta sobre actividades con `0` o más de un `"A"` y persiste las ediciones manuales en `project.raciOverrides`.
- **SIPOC (`sipocEngine.ts`):**
  - Excluye `PoolLane`, `StickyNote`, `StartEvent` y `EndEvent` de las filas de etapas.
- **Auditor (`qualityLinter.ts`):**
  - Nueva regla `WARN-QUAL-002` ("Tarea sin título") para tareas con título vacío o texto por defecto de la paleta.
- **Simulador determinista (`processSimulator.ts`, `SimulationModal.tsx`):**
  - Elimina `Math.random()`. Reparte casos en XOR en partes iguales y envía el 100 % por ramas paralelas (`AND`).
  - Incorpora **Personas / Carril** (por defecto `1`) y **Días del Período** (por defecto `20` hábiles), calcula utilización, efectividad real limitada por saturación, tiempo de ciclo esperado (`h / caso`) y muestra los supuestos en la vista.
- **Comparador (`VersionDiffModal.tsx`):**
  - Lista primero las versiones del mismo `projectId`, preselecciona por defecto la versión anterior del mismo proyecto y avisa si hay una sola versión.

**Tests:** 91 en total (17 nuevos en `tests-client/` + 74 del servidor).

## 3.1.0 – Fase 2: Integridad de datos (2026-11-05) · `PST-108`, `PST-109`, `PST-110`

Rama: `fase-2-integridad`.

**Qué cambió**
- **Identificador estable de proyecto (`project_id`):** las versiones se agrupan por proyecto y ya no por código documental. Editar el código de un proyecto ya no oculta a otro.
- **Código documental único entre proyectos distintos**, garantizado por la base y validado en "Editar Ficha" con un mensaje claro: *"El código PRC-3517 ya pertenece al proyecto «…»"*. Si se cambia el código, se actualiza en todas las versiones del proyecto sin alterar sus fechas.
- **Códigos nuevos:** los asigna el servidor de forma correlativa y sin repetir (`PRC-0001`, …), en lugar del número al azar que generaba el navegador.
- **"Duplicar"** crea un proyecto nuevo e independiente: identidad y código propios, versión 1.0 e historial reiniciado con la nota "Creado como copia de …". No arrastra participantes.
- **Importar un JSON** con un código ya usado: se le asigna un código libre y se avisa.
- **Permisos por proyecto:** valen para todas las versiones del proyecto.
- **Participantes:** el propietario aparece fijo, sin opción de quitarse ni de bajar su nivel. Un proyecto sin propietario no puede quedar sin editor. Ambas reglas las valida el servidor.
- **Papelera:** al restaurar una versión borrada antes de la Fase 2, también se recuperan los permisos que tenía.
- **Fecha de última modificación:** se restaura la fecha real. Las migraciones de la Fase 1 la habían reemplazado sin querer, a través de un trigger de la base que se retira.

**Migración `006_project_identity.sql`**
- Crea `projects` y `project_members`, y agrega `project_id` a versiones y papelera.
- Agrupa las versiones existentes por código exacto y propietario. Una copia "-CPY" queda como proyecto aparte.
- Pasa los permisos de versión a proyecto con el nivel más alto. La tabla de permisos anterior queda intacta.
- **No borra nada.** Compara los conteos de versiones, papelera y permisos al inicio y al final; si algo cambia, se cancela entera.

**Tests:** 74 (14 nuevos).

**Despliegue:**
1. Rama de prueba en Neon y `APP_DATABASE_URL` de Preview apuntando a ella.
2. Correr la 006 en esa rama y probar en el Preview.
3. Correr la 006 en `main` de Neon.
4. Merge a `main`.

La migración 006 tiene que correr **antes** del despliegue, porque el servidor ya usa las tablas nuevas.

## 3.0.3 – 2026-11-05 · cierre de la Fase 1
- La Content-Security-Policy pasa a modo obligatorio. La prueba de uso general en producción no mostró avisos `[Report Only]`.
- Despliegue completo: migraciones 001–005 aplicadas, variables de servidor cargadas en Vercel, contraseña de `neondb_owner` rotada y clave de Gemini regenerada.

## 3.0.2 – 2026-11-05 · respuesta de IA cortada
- La sugerencia de IA fallaba con `Unterminated string in JSON`. El límite de 1024 tokens se agotaba porque el modelo razona antes de responder, y el JSON llegaba cortado. El problema era anterior a la Fase 1.
- El límite de salida pasa a 8192 tokens. Se unen todas las partes de texto de la respuesta, el JSON se extrae de forma tolerante y, si igual llega incompleto, se muestra un mensaje claro.

## 3.0.1 – 2026-11-05 · limpieza del navegador e IA
- Al iniciar, la app borra las copias de proyectos que guardaban versiones anteriores en el navegador (`procesos_studio_proj_*` y `procesos_studio_project_index`). Antes se verificó que los 4 proyectos están en la base.
- La IA usa solo la clave del servidor (`GEMINI_API_KEY`). Se eliminó la clave personal en el navegador y se borra `procesos_gemini_api_key`.
- Si Gemini está saturado (429/503), el servidor reintenta una vez; si sigue saturado, muestra *"El servicio de IA está saturado en este momento. Reintentá en unos minutos."*
- La función `/api` puede durar hasta 30 s. La CSP limita `connect-src` a `'self'`.
- Tests: 60.

## 3.0.0 (cierre de Fase 1) – 2026-11-05 · `PST-107`

Pendientes de seguridad de la Fase 1 resueltos desde el código:
- **Revocación de sesiones:** columna `app_users.session_version`. Cambiar la contraseña (el propio usuario o el Administrador) o emitir un código de reseteo invalida las sesiones abiertas. Si el Administrador cambia su propia contraseña, conserva la sesión actual.
- **Límite por IP** (tabla `auth_rate_limits`): 30 fallos de login, 2FA o cambio de contraseña cada 15 min; 10 envíos por hora en los formularios públicos (solicitud de acceso y de reseteo). Se suma al bloqueo por cuenta.
- **Secreto TOTP cifrado** (AES-256-GCM) si se define `TOTP_ENCRYPTION_KEY`. Los secretos existentes se cifran solos en el siguiente ingreso con 2FA. Sin la clave, un secreto cifrado no se puede validar: el servidor falla cerrado.
- **Encabezados:** `Content-Security-Policy-Report-Only` y `Permissions-Policy`. La CSP no bloquea todavía: ver "Cómo probar".
- **Migración nueva:** `005_sessions_rate_limit.sql`.
- **Variable de conexión:** el backend usa `APP_DATABASE_URL`, porque la integración Vercel‑Neon ya carga `DATABASE_URL` con `neondb_owner`. Si la cadena que recibe usa `neondb_owner`, el backend no arranca.
- **Importante:** el backend lee `session_version`, así que la migración 005 tiene que estar aplicada **antes** de desplegar esta versión.
- **Credenciales:** la contraseña de `neondb_owner` sirve solo para correr las migraciones. No se carga en Vercel ni en `.env`.
- **Tests:** 55 en total. Ahora las migraciones también se prueban contra los scripts reales del repo (`scripts/neon_schema.sql` + `scripts/auth_schema.sql`), con CHECKs, FKs, RLS, trigger y búsqueda full-text.


## 3.0.0 – Fase 1: Seguridad (2026-11-05) · `PST-104`, `PST-105`, `PST-106`

Remediación de los hallazgos críticos de la auditoría de V 02.05.00. Rama: `fase-1-seguridad`.

### Qué cambió

**Backend nuevo (`api/` + `server/`)**
- El navegador ya no se conecta a la base: todas las consultas pasan por una única función serverless de Vercel (`api/index.ts`). `vercel.json` reescribe `/api/*` hacia ella (el plan Hobby limita la cantidad de funciones).
- Cada endpoint valida la sesión del lado del servidor y relee al usuario: si se lo desactiva o elimina, pierde el acceso en la petición siguiente.
- Permisos por proyecto en el servidor: Solo lectura, Comentarios y Editor. Con Comentarios, el servidor solo acepta cambios en las notas adhesivas. Un ADMIN puede hacer todo.
- Eliminar un proyecto queda reservado al propietario o a un ADMIN. Antes podía hacerlo cualquier editor.
- Al guardar una nueva versión, el servidor exige permiso de editor sobre la versión de origen y traslada los participantes.
- Proxy de IA (`/api/ai/generate`): la clave de Gemini de la organización (`GEMINI_API_KEY`) queda solo en el servidor. La clave personal que cada usuario carga en la Bóveda sigue funcionando igual que antes.

**Sesión y autenticación**
- La sesión es una cookie firmada (HS256), `HttpOnly; Secure; SameSite=Strict`, con 8 h de vida. Ya no hay token en `localStorage`.
- Login con Google: el servidor valida el token contra Google (audiencia = `GOOGLE_CLIENT_ID`, correo verificado). El navegador verifica el parámetro `state`.
- Código de 6 dígitos: se mantiene. Ahora se guarda hasheado y abre una sesión restringida que solo permite cambiar la contraseña.
- 2FA: el desafío ya no recibe el id del usuario desde el navegador. También se exige al ingresar con código de 6 dígitos.
- 5 intentos fallidos (contraseña, código o TOTP) bloquean la cuenta durante 15 minutos.
- Protección CSRF: `SameSite=Strict`, verificación de `Origin` y `Sec-Fetch-Site`, y JSON obligatorio en las peticiones que modifican datos.
- Se eliminó la contraseña fija `Admin123*` y la promoción a ADMIN según el correo, que hacía el navegador. El administrador inicial se define con `BOOTSTRAP_ADMIN_EMAIL`.
- Ya no se aceptan contraseñas guardadas en texto plano.

**Navegador**
- Al iniciar, la app borra `procesos_users_fallback` (que tenía el hash de la contraseña del admin) y las demás claves con datos sensibles: `procesos_auth_user`, `procesos_auth_token`, `procesos_access_requests_fallback`, `procesos_permissions_fallback`, `procesos_audit_logs_fallback`, `procesos_active_locks_fallback` y `procesos_local_presence_cache`.
- Se eliminaron los "fallbacks" locales de usuarios, permisos, auditoría y candados.
- El usuario que recibe el navegador ya no incluye hash, código de reseteo ni secreto TOTP.
- La papelera pasó al servidor. Antes guardaba proyectos completos dentro de los catálogos, legibles por cualquier usuario. Ahora cada usuario ve solo sus proyectos borrados; el ADMIN ve todos.
- Los catálogos maestros se editan solo con rol ADMIN. Los demás usuarios los leen.

**Base de datos (`db/migrations/`)**
- `001_schema_consolidation.sql`:
  - Crea `user_presence` y `app_master_catalogs`, que antes creaba el navegador.
  - Agrega a `app_users` las columnas `failed_login_attempts`, `locked_until` y `reset_code_hash`, y hashea los códigos vigentes.
  - Agrega `process_projects.owner_user_id`.
  - Crea `process_project_trash` y mueve la papelera fuera del catálogo.
  - Quita la FK de `audit_logs.user_id`.
- `002_preserve_name_based_access.sql`: quien hoy era editor por coincidencia de nombre con el autor pasa a ser propietario (si es una única coincidencia) o recibe un permiso EDITOR explícito.
- `003_app_role.sql`: crea el rol `processtudio_app`, sin DDL. Tiene SELECT/INSERT/UPDATE/DELETE en las tablas operativas y solo SELECT/INSERT en `audit_logs`.
- `004_audit_append_only.sql`: triggers que rechazan UPDATE, DELETE y TRUNCATE sobre `audit_logs` para cualquier rol, incluido el dueño.

**Build y tests**
- `npm run build:ci` (el que usa Vercel): typecheck del cliente y del servidor, `vite build` y `scripts/check-bundle.cjs`. Este último falla si `dist/` contiene `postgres`, `neon.tech`, `neondb_owner`, contraseñas `npg_…`, claves `AIza…`, SQL o el valor de alguna variable secreta.
- `npm test`: 41 tests (vitest + Postgres en memoria con el esquema actual y las 4 migraciones). Cubren:
  - accesos sin sesión o con cookie alterada;
  - USER sin permiso que intenta leer, guardar, borrar o autoasignarse permisos;
  - Solo lectura, Comentarios y Editor;
  - endpoints de administración;
  - 2FA y bloqueo por intentos;
  - CSRF;
  - migraciones y su idempotencia;
  - `audit_logs` append-only y permisos del rol de aplicación.
- `npm run dev:local`: levanta la app con la API real sobre una base en memoria con usuarios de prueba. No toca Neon.

### Despliegue (en este orden)

1. **Correr las migraciones** con el rol dueño (consola SQL de Neon o `psql`), en orden: `001` → `002` → `003` → `004` → `005`. Son idempotentes.
2. **Dar contraseña al rol de aplicación** (no está en ningún archivo):
   ```sql
   ALTER ROLE processtudio_app WITH LOGIN PASSWORD '<contraseña larga y aleatoria>';
   ```
3. **Variables de entorno en Vercel** (Production y Preview, *sin* prefijo `VITE_`):

   | Variable | Valor |
   | :--- | :--- |
   | `APP_DATABASE_URL` | Cadena de conexión con `processtudio_app`. No usar `DATABASE_URL`: la integración de Neon la ocupa con el rol dueño |
   | `SESSION_SECRET` | 32+ caracteres aleatorios: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
   | `GOOGLE_CLIENT_ID` | El Client ID de OAuth (el mismo que `VITE_GOOGLE_CLIENT_ID`) |
   | `BOOTSTRAP_ADMIN_EMAIL` | Correo del administrador principal |
   | `GEMINI_API_KEY` | Opcional: clave de Gemini de la organización |
   | `TOTP_ENCRYPTION_KEY` | Recomendado: 32+ caracteres aleatorios para cifrar los secretos 2FA (no cambiarla después) |
   | `ALLOWED_ORIGIN` | Opcional: dominios adicionales, separados por coma |

   **Borrar** `VITE_NEON_DATABASE_URL` y `VITE_GEMINI_API_KEY` de Vercel. Se puede mantener `VITE_GOOGLE_CLIENT_ID`, porque es público.
4. **Desplegar primero en Preview** y probar con un ADMIN y un USER. Ver "Cómo probar".
5. **Promover a producción.**
6. **Rotar la contraseña de `neondb_owner`** en Neon. La actual quedó publicada en el bundle de V 02.05.00 y hay que considerarla comprometida. Si la clave de Gemini estuvo en `VITE_GEMINI_API_KEY`, regenerarla también.

### Cómo probar
- En DevTools → Application → Local Storage no debe quedar ninguna clave `procesos_users_fallback`, `procesos_auth_*` ni `*_fallback`.
- En DevTools → Application → Cookies, `ps_session` debe aparecer marcada como HttpOnly y Secure.
- En DevTools → Network no debe haber peticiones a `neon.tech`: todo va a `/api/...`.
- Con un USER sin permisos, `fetch('/api/projects/<archivo de otro>')` desde la consola debe responder 404, y `fetch('/api/audit')` debe responder 403.
- En la consola del navegador no deberían aparecer avisos `[Report Only] Refused to …`. Si aparecen, pasámelos: una vez limpia, la CSP pasa a obligatoria cambiando el encabezado a `Content-Security-Policy`.
- Recorrer como siempre: proyectos, lienzo, generador desde texto, Manual PDF, SIPOC, RACI, flujograma, auditor, simulador, comparador, bóveda, exportaciones, consola de administración y logs.

### Pendiente / conocido
- **Fase 2:** los permisos y las versiones siguen identificados por nombre de archivo y agrupados por código documental.
- El proxy de IA acepta peticiones de hasta ~4,5 MB (límite de Vercel). Para PDFs escaneados muy grandes conviene usar la clave personal de la Bóveda.
- `scripts/setup-neon-db.cjs` ahora lee `NEON_OWNER_DATABASE_URL`. Para cambios de esquema conviene usar `db/migrations/`.
