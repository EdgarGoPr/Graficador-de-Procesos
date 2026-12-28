# Plan de Acción Pendiente — ProcesStudio (`V 3.15.27`)

> Documento vivo de ruta técnica de **ProcesStudio** (`https://graficador-de-procesos.vercel.app/`), actualizado al **22/12/2026** tras completar **toda la hoja de ruta pendiente** hasta `V 3.15.27` (`PST-172`).
> **Estado base en producción (`main`):** **Etapas 4, 5, 6 y 7 completas (`A2`–`A14`, `C8`, `U1`–`U17`)**, más el diagnóstico documentado de **`U18`**.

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
| **4. Control documental** | ✅ Completada (`A4`, `A5`, `A3`, `A13`, `A14`) | Un proceso aprobado queda en solo lectura, con edición ISO y alcance del sello aclarados |
| **5. Archivos de salida** | ✅ Completada (`C8`, `A6`, `A9`, `A8`, `A7`) | BPMN, Manual PDF (< 5 MB), PDF multi-hoja, Subprocesos en manual y Word `.docx` coinciden en contenido y abren sin errores |
| **6. Alcance para empresas** | ✅ Completada (`A2`, `A12`, `A11`) | Staff con dependientes, plantilla empresa y simulador realista |
| **7. Usabilidad** | ✅ Completada (`U1`, `U2`, `U4`, `U5`, `U6`, `U7`, `U8`, `U9`, `U10`, `U11`, `U12`, `U14`, `U15`, `U16`, `U17`) + diagnóstico `U18` | Validación manual en navegador y `U18` (mouse/táctil) |

**Total pendiente:** **0 puntos de implementación** (`U18` queda diagnosticado para prueba manual con mouse y pantalla táctil sin modificar el código).

---

## 3. Detalle de Lo Que Falta Hacer

### 3.1. Etapa 4 — Control Documental (✅ Completa)

- ✅ `A4` (`V 3.15.12`), `A5` (`V 3.15.13`), `A3` (`V 3.15.14`), `A13` (`V 3.15.15`) y `A14` (*Alcance del Sello SHA-256*, `V 3.15.16` · `PST-161`).

---

### 3.2. Etapa 5 — Archivos de Salida (✅ Completa)

- ✅ `C8` (`V 3.15.17`), `A6` (`V 3.15.18`), `A9` (`V 3.15.19`), `A8` (`V 3.15.20`) y `A7` (*Exportador Word real `.docx`*, `V 3.15.21` · `PST-166`).

---

### 3.3. Etapa 6 — Alcance para Empresas (✅ Completa)

- ✅ `A2` (`V 3.15.22`), `A12` (`V 3.15.23`) y `A11` (*Simulador de Flujos realista*, `V 3.15.24` · `PST-169`).

---

### 3.4. Etapa 7 — Usabilidad (`U`, ✅ Completa en `V 3.15.25`–`V 3.15.27`)

- ✅ Completados en `V 3.15.25` (`PST-170`): **`U1`**, **`U2`**, **`U4`** ([flowStitchingU4.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/flowStitchingU4.test.ts)), **`U5`** y **`U6`**.
- ✅ Completados en `V 3.15.26` (`PST-171`): **`U7`**, **`U8`**, **`U9`** ([orgChartExportU9.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/orgChartExportU9.test.ts)), **`U10`**, **`U11`** y **`U12`**.
- ✅ Completados en `V 3.15.27` (`PST-172`): **`U14`** ([projectSummarySyncU14.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/projectSummarySyncU14.test.ts)), **`U15`** ([processHierarchy.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/processHierarchy.test.ts)), **`U16`** ([raciSipocAuditor.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/raciSipocAuditor.test.ts)) y **`U17`** ([operationalRiskU17.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/operationalRiskU17.test.ts)).

#### Diagnóstico `U18` *(sin edición de código — pendiente solo de prueba humana en navegador)*
- **Archivo analizado:** [QuickAddNodeToolbar.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/QuickAddNodeToolbar.tsx) (`L72–L125`).
- **Causa técnica encontrada:** El botón «+» abre el menú radial (`isRadialOpen = true`) exclusivamente dentro de `onPointerDown` (con `e.preventDefault()`, `e.stopPropagation()` y `setPointerCapture`), y **no define manejador `onClick`**.
- **Por qué falló en clics automatizados pero respondió por código:** un `.click()` sintético o automatizado que no dispara previamente un evento `pointerdown` no activa `onPointerDown`, mientras que un clic humano de mouse o toque real en pantalla táctil sí dispara `pointerdown`. **No se modificó código** según lo solicitado: probar con mouse y pantalla táctil reales; si responde bien, queda cerrado sin cambios (y si falla en algún dispositivo táctil, bastaría agregar respaldo con teclado/click sin interferir el arrastre).

---

## 4. Casos de Prueba de Referencia (Anexo A — No Modificar)
- **Proyectos base de validación en app:** `ORG-0003` (*Metalúrgica Andina S.A.*, 8 unidades), `PRC-5354` (*Compras*, vinculado a `ORG-0003`), `PRC-5355` (*No Conformidades*) y `PRC-5356` (*copia de Compras para pruebas*).
- **Métricas objetivo Compras (`A.1` / `A.2` / `A.3`):** 5 carriles, 21 figuras (`1` inicio, `11` tareas, `2` controles, `3` decisiones, `1` unión de decisión, `2` paralelas, `1` fin), `24` conectores (`2` retornos), tiempo de ciclo `10 días hábiles`, `2` controles / `0` riesgos, `19` pasos en manual, `16` filas RACI, `13` filas SIPOC.
- **No Conformidades (`A.4`):** 2 carriles, 9 elementos, 9 conectores y 1 retorno (*Documentar desvío → Analizar causa raíz*).
- **Control sin retornos (`A.5`):** debe conservar exactamente la salida actual del flujograma sin alteraciones.

---

## 5. Ajustes Pendientes del Diagnóstico QA (`24/12/2026`, base `V 03.15.27`)

> **Regla de ejecución:** un solo ajuste por vez, en orden estricto (Etapa 1 → 2 → 3 → 4), sin tocar los 29 puntos marcados como «Cumple» ni migrar proyectos existentes al abrirlos. Antes de editar código en cada ajuste, se documenta diagnóstico y cambio mínimo y se espera aprobación explícita de Edgar.

### 5.1. Orden de trabajo (Ajustes 1 a 13)

| Etapa | Ajuste | ID / Referencia | Resumen | Estado |
| --- | :---: | --- | --- | --- |
| **1** | **1** | `U18` (`PST-173`) | Botón «+» radial de las figuras: clic/toque abre y cierra en el mismo evento | ✅ **Implementado (`V 3.15.28`)** |
| **1** | 2 | `C3` / `D4` (`PST-174`) | Figuras encimadas al generar desde texto (máximo 320 px + mismo cálculo que Auto-Ordenar) | ✅ **Implementado (`V 3.15.29`)** |
| **1** | 3 | `A6` / `A7` (`PST-175`) | Diagrama mal dibujado en SVG, Manual PDF y Word (usar ancho/alto reales) | ✅ **Implementado (`V 3.15.30`)** |
| **2** | 4 | `C4` / `E1` (`PST-176`, `PST-177`) | Eliminar textos automáticos residuales + manejo de objetivo heredado (`E1`) | ✅ **Implementado (`V 3.15.32`)** |
| **2** | 5 | `C5` (`PST-178`) | Columnas RACI en PDF/Word/Excel con área y cargo (área primero) | ✅ **Implementado (`V 3.15.33`)** |
| **2** | 6 | `C6` (`PST-179`, `PST-180`) | Unificar conteo en listado, eliminar «Sin Título», riesgos en español y numeración corrida | ✅ **Implementado (`V 3.15.35`)** |
| **2** | 7 | `A7` (`PST-181`, `PST-182`) | Incorporar matriz de riesgos en Manual PDF y alinear secciones/orden PDF y Word | ✅ **Implementado (`V 3.15.37`)** |
| **3** | 8 | `A9` (`PST-183`, `PST-184`) | PDF multi-hoja: descartar hojas sin figuras/conectores, margen propio de carril y color real | ✅ **Implementado (`V 3.15.39`)** |
| **3** | 9 | `U9` (`PST-185`, `PST-186`) | PNG de organigrama: exportar sin recuadro de selección, códigos en una línea y fuentes del membrete precargadas | ✅ **Implementado (`V 3.15.41`)** |
| **3** | 10 | `U6` (`PST-187`) | Propiedades del carril: ocultar campos propios de tareas sin borrar datos | ✅ **Implementado (`V 3.15.42`)** |
| **4** | 11 | Nuevo (`PST-188`) | Modal «Nuevo Proyecto» desplazable en pantallas bajas (`862×535` y `390×844`) | ✅ **Implementado (`V 3.15.42`)** |
| **4** | 12 | Nuevo (`PST-189`) | Z-index del menú Herramientas por encima del panel inferior en `862 px` | ✅ **Implementado (`V 3.15.42`)** |
| **4** | 13 | Nuevo (`PST-190`, `PST-191`) | Suprimir aviso confuso al guardar versión propia, distinguir Borrador/Congelada y restablecer edición/candado en todas las vías | ✅ **Implementado (`V 3.15.43`)** |

---

### 5.2. Diagnóstico Técnico — Ajuste 1: Botón «+» de las figuras (`U18` · `PST-173` · `V 3.15.28`)

- **Archivos involucrados:**
  - `src/components/canvas/QuickAddNodeToolbar.tsx` (`L38–L41`, `L77–L144`, `L244–L258`)
  - *(Verificación adicional observada en `src/components/canvas/RadialNodeMenu.tsx` `L149–L161`, ver nota abajo)*
  - Nuevo test unitario: `tests-client/quickAddNodeToolbarU18.test.ts` (pruebas puras de la máquina de estados clic/toque/arrastre/teclado)
- **Causa confirmada en el código:**
  1. Al hacer un clic o toque normal sobre el botón «+», el navegador dispara la secuencia `pointerdown` → `pointerup` → `click`.
  2. `handlePointerDown` (`QuickAddNodeToolbar.tsx` `L77–L90`) ejecuta siempre `setIsRadialOpen(true)`.
  3. `handlePointerUp` (`L120–L143`) reinicia `hasMovedRef.current = false` (`L132`) y, al no haber arrastre (`wasDragging === false`), deja `isRadialOpen` en `true`.
  4. Inmediatamente después (~5 ms), se dispara `onClick` (`L249–L255`): evalúa `if (!hasMovedRef.current)` (siempre `true` porque `pointerup` lo limpió) y ejecuta `setIsRadialOpen((prev) => !prev)`, invirtiendo `true → false` en el mismo clic.
  5. Consecuencia adicional: incluso tras un arrastre finalizado sobre el botón capturado, `hasMovedRef.current` ya era `false` cuando llega `onClick`, pudiendo reabrir la rueda inesperadamente.
  6. **Hallazgo complementario confirmado en `RadialNodeMenu.tsx` (`L149–L161`):** `useMemo` se invoca después de `if (!isOpen) return null;`, lo cual incumple las *Rules of Hooks* de React al alternar `isOpen` de `false` a `true`. Mover `useMemo` arriba del `return null` (o calcular el lookup simple de 8 ítems sin hook condicional) evita errores de orden de hooks en consola/renderizado.
- **Cambio mínimo propuesto:**
  1. En `src/components/canvas/QuickAddNodeToolbar.tsx`:
     - Extraer/usar un helper puro o refs explícitos (`wasOpenAtPointerDownRef`, `skipNextClickRef`) para coordinar `pointerdown` / `pointerup` / `pointercancel` / `click`:
       - En `onPointerDown`: registrar si el menú ya estaba abierto (`wasOpenAtPointerDownRef.current = isRadialOpen`), marcar `skipNextClickRef.current = true`, capturar puntero y abrir `setIsRadialOpen(true)` + `setIsAiCardOpen(false)` para que el gesto de **mantener y arrastrar siga funcionando exactamente igual**.
       - En `onPointerMove`: **sin cambios** en el cálculo polar ni el umbral `dist > 7` ni el rango `[38, 145]`.
       - En `onPointerUp`: si `wasDragging` es `true`, mantener exactamente la lógica actual (seleccionar `chosenType` o cerrar si no hay sector). Si `wasDragging` es `false` (clic o toque simple), fijar `setIsRadialOpen(!wasOpenAtPointerDownRef.current)` (primer clic abre y deja abierto; segundo clic sobre «+» cierra).
       - En `onPointerCancel`: limpiar `pointerStartRef`, `hasMovedRef` y `skipNextClickRef` para evitar estados colgados en dispositivos táctiles.
       - En `onClick`: si `skipNextClickRef.current` es `true`, consumirlo (`skipNextClickRef.current = false`) y retornar sin volver a invertir el estado; si es `false` (activación por teclado `Enter`/`Space` o clic sintético sin `pointerdown`), alternar `setIsRadialOpen((prev) => !prev)` y `setIsAiCardOpen(false)`.
  2. En `src/components/canvas/RadialNodeMenu.tsx`: mover `const activeItem = ...` antes del `if (!isOpen) return null;` para cumplir estrictamente las *Rules of Hooks* de React.
  3. Agregar tests unitarios en `tests-client/quickAddNodeToolbarU18.test.ts` cubriendo: clic normal (abre y se mantiene abierto), segundo clic (cierra), toque táctil (`pointerdown`→`pointerup`→`click`), arrastre hacia un sector (selecciona y no reabre en `click`), arrastre fuera de sector (cierra) y activación por teclado (`click` sin `pointerdown`).
- **Otras pantallas / componentes que usan este código:**
  - `QuickAddNodeToolbar` se renderiza únicamente en `src/components/canvas/ProcessCanvas.tsx` (`L763`), utilizado en `src/components/layout/EditorLayout.tsx` (escritorio, tableta, móvil y edición de subprocesos vía `subProcessPath`).
  - No afecta Organigramas, Dashboard, Flujograma, SIPOC, RACI ni ninguna exportación (PDF, PNG, SVG, Word, BPMN).
- **Versionado previsto:** PATCH **`3.15.28`** (`V 03.15.28`) · `PST-173`.

---

### 5.3. Diagnóstico Técnico — Ajuste 2: Figuras encimadas al generar desde texto (`C3`, `D4` · `PST-174` · `V 3.15.29`)

- **Archivos involucrados:**
  - `src/utils/nodeSizing.ts` *(nuevo helper puro `hasExplicitNodeWidth` + constante compartida)*
  - `src/components/canvas/custom-nodes/TaskNode.tsx` (`L9–L11`, `L61–L67`)
  - `src/components/canvas/custom-nodes/QualityCheckpointNode.tsx` (`L9–L11`, `L36–L40`)
  - `src/components/canvas/custom-nodes/SubProcessNode.tsx` (`L10–L12`, `L56–L60`)
  - `src/utils/layoutGeometry.ts` (`L95–L135`: afinar alto estimado de descripción envuelta en `estimateNodeSize`)
  - `tests-client/layoutGeometry.test.ts` (pruebas de `hasExplicitNodeWidth`, tope 320 px y 0 superposiciones en generación directa con A.1, A.2 y A.5)
- **Causa real confirmada en el código (confirma y precisa la hipótesis del diagnóstico):**
  1. `applyGeneratedDiagram` (`src/services/autoLayoutAndGeneratorService.ts` `L203` y `L113`) **ya invoca `autoLayoutProcessCanvas`**, que reserva hasta `CARD_MAX_WIDTH = 320 px` por tarjeta usando `estimateNodeSize`.
  2. Sin embargo, en `TaskNode.tsx` (`L11`), `QualityCheckpointNode.tsx` (`L11`) y `SubProcessNode.tsx` (`L12`), el límite `max-w-[320px]` está condicionado a:
     ```ts
     const hasExplicitWidth = typeof width === 'number' && width > 0;
     ```
  3. En `@xyflow/react` v12 (`NodeWrapper`, `L2359` + `getNodeDimensions` en `@xyflow/system`, `L750–L754`), la prop `width` que reciben los nodos **siempre** viene poblada con `node.measured?.width ?? node.width ?? node.initialWidth ?? 0`. Como `ProcessCanvas.tsx` (`L604`) asigna `initialWidth: ... ?? est.width` a todos los nodos (y luego React Flow llena `measured.width`), **`hasExplicitWidth` resultaba siempre `true` en todos los nodos**.
  4. Como consecuencia, `max-w-[320px]` (y `max-w-[280px]` / `max-w-[240px]`) **nunca se aplicaba**: una vez que React Flow termina la medición inicial (`getNodeInlineStyleDimensions` deja `width: undefined` cuando no hay `node.width` ni `node.style.width`), el texto de descripción sin tope estiraba la tarjeta en una sola línea hasta ~692 px, encimándose sobre las columnas adyacentes (`TSK-04` sobre `TSK-02`/`TSK-03`, `TSK-08` sobre `PAR-02`). Al ejecutar luego **Auto-Ordenar**, se pasaban esas medidas DOM infladas (`measuredNodeSizes`) y se separaban las columnas, ocultando el encimado pero incumpliendo igualmente D4 (320 px).
  5. En `useCanvasStore.ts` (`L665–L708`) se confirmó que las mediciones automáticas de DOM **no** escriben `node.width` ni `node.style.width`; únicamente el redimensionamiento manual con `NodeResizer` (`setAttributes: true`) fija `node.width` (o `node.style.width` en proyectos legados).
- **Cambio mínimo propuesto:**
  1. Crear helper puro `hasExplicitNodeWidth(node)` en `src/utils/nodeSizing.ts`: devuelve `true` **solo** cuando el nodo tiene `node.width > 0` o `node.style?.width` definido por el usuario (ignora `initialWidth` y `measured.width`).
  2. En `TaskNode.tsx`, `QualityCheckpointNode.tsx` y `SubProcessNode.tsx`: reemplazar `typeof width === 'number' && width > 0` por `useStore((s) => hasExplicitNodeWidth(s.nodeLookup.get(id)))` (usando el `id` de `NodeProps`). Así:
     - Toda tarjeta con ancho automático aplica efectivamente `max-w-[320px]` (`max-w-[280px]` en `title_only`, `max-w-[240px]` en `vertical`) y envuelve el título y la descripción en varias líneas (`whitespace-normal break-words`).
     - Toda tarjeta redimensionada manualmente por el usuario (vía `NodeResizer` o con `style.width` guardado) conserva intacto su ancho explícito, incluso más allá de 320 px.
     - No se migran ni modifican proyectos existentes al abrirlos.
  3. En `src/utils/layoutGeometry.ts` (`estimateNodeSize`): ajustar el cálculo de líneas envueltas de descripción/título (`18 px` por línea y `~46` caracteres por línea a 320 px) para que la altura reservada al generar coincida con el alto real tras envolver en varias líneas y evitar solapamientos verticales en pilas de la misma columna.
  4. Sumar tests en `tests-client/layoutGeometry.test.ts` validando `hasExplicitNodeWidth` (distingue `initialWidth`/`measured` vs `width`/`style.width`), que ninguna tarjeta generada exceda 320 px estimados y que A.1, A.2 y A.5 generen **0 superposiciones** directamente sin ejecutar Auto-Ordenar aparte.
- **Otras pantallas / exportaciones que usan este código:**
  - `TaskNode`, `QualityCheckpointNode` y `SubProcessNode` se renderizan en `ProcessCanvas.tsx` (lienzo principal y subprocesos) y en `ExportStage.tsx` (exportaciones PNG y PDF multi-hoja, dentro de `<ReactFlow>`, donde `nodeLookup` funciona igual).
  - `estimateNodeSize` y `autoLayoutProcessCanvas` se usan en `autoLayoutAndGeneratorService.ts` (Texto a BPMN), `Header.tsx` (Auto-Ordenar), `useCanvasStore.ts` (alta de nodos sin solapamiento) y `ProcessCanvas.tsx` (tamaños iniciales del MiniMap).
  - No modifica el exportador SVG/PDF manual (se aborda en el Ajuste 3) ni BPMN XML ni Organigramas.
- **Versionado previsto:** PATCH **`3.15.29`** (`V 03.15.29`) · `PST-174`.

---

### 5.4. Diagnóstico Técnico — Ajuste 3: Diagrama mal dibujado en SVG, Manual PDF y Word (`A6`, `A7` · `PST-175` · `V 3.15.30`)

- **Archivos involucrados:**
  - `src/services/imageExportService.ts` (`generateProcessSvg`, `downloadSvgFile`, `renderProjectToPngDataUrl`, nuevos helpers exportados `resolveSvgNodeBox` y `resolveSvgAnchorPoint`)
  - `src/services/pdfFullManualExportService.ts` (`exportFullStandardizedManualPdf` acepta `measuredSizes?` y lo pasa a `renderProjectToPngDataUrl`)
  - `src/services/docxExportService.ts` (`downloadDocxManual` acepta `measuredSizes?` y lo pasa a `renderProjectToPngDataUrl`)
  - `src/components/export/ExportCenterModal.tsx`, `src/components/report/TechnicalReportView.tsx`, `src/components/modals/CommandPaletteModal.tsx` (pasan `useCanvasStore.getState().measuredNodeSizes` al exportar SVG / Manual PDF / Word)
  - Nuevo test unitario: `tests-client/svgDiagramGeometryA6.test.ts`
- **Causa confirmada en el código:**
  1. `useCanvasStore.measuredNodeSizes` mantiene en memoria las dimensiones DOM reales sin escribir `node.measured` dentro de `project.nodes`. Al llamar a `generateProcessSvg(project)` (usado por descarga SVG y por `renderProjectToPngDataUrl` para Manual PDF y Word `.docx`), las tarjetas sin `width`/`measured` caían al fallback fijo `210 × 120` (`imageExportService.ts` `L78`, `L179–L180`).
  2. Mientras tanto, `autoLayoutProcessCanvas` había posicionado las figuras con `estimateNodeSize`/`measuredNodeSizes` (hasta `320 px` o tamaño manual), y `estimateEdgeEndpointsFromNodes` (`edgeControlPoints.ts` `L356–L368`) aplicaba otro fallback distinto (`220×140`, `240×145`, `150×150`), haciendo que los conectores arrancaran y terminaran lejos de los bordes de las tarjetas.
  3. En compuertas (`GatewayNode`), el SVG dibujaba un rombo de radio `32 px` centrado en `x + w/2` (con `w = 210` cuando faltaba medición, desplazando el rombo y la etiqueta `30+ px` hacia la derecha sobre `TSK-04`), mientras las flechas apuntaban al borde izquierdo de la caja `x` a media altura `y + h/2` (43 px antes del rombo y 39 px por debajo).
  4. `StartEvent`/`EndEvent` recibían `w = 210, h = 120` en lugar de su tamaño real (`~96–100 px`), `TimerBoundaryEvent` caía en la rama de tarjeta rectangular azul, los marcadores de flecha usaban `refX="6"` con color fijo `#38BDF8`, y el texto de tarjetas usaba anchos de corte fijos de `210 px`.
- **Cambio mínimo propuesto:**
  1. Resolver en `imageExportService.ts` el tamaño real de cada figura mediante `resolveSvgNodeBox(node, measuredSizes)` (prioridad: `measuredSizes[id]` → `node.measured`/`node.width`/`node.style.width` → `estimateNodeSize(node)`).
  2. Calcular los anclajes de cada conector con `resolveSvgAnchorPoint(node, box, side)` directamente sobre el borde real de la figura dibujada (borde de tarjeta en tareas/controles/subprocesos, circunferencia en inicio/fin/temporizador y **puntas exactas del rombo** en compuertas XOR/AND), pasando los nodos con sus dimensiones reales a `computeOrthogonalEdgeLayoutHints` y `getSmartEdgePath`.
  3. Dibujar las compuertas con el rombo centrado en su ancho real (`halfDiag = 42 px`) y el cartel de título estrictamente contenido dentro de `[x, x + w]` sin invadir figuras vecinas; renderizar `TimerBoundaryEvent` como círculo punteado ámbar; ajustar el wrapping y pie de tarjeta proporcionalmente a `w` y `h`; y alinear la punta de cada marcador de flecha (`refX="9"`) heredando el color del conector.
  4. Propagar `measuredSizes` opcional desde `ExportCenterModal`, `TechnicalReportView` y `CommandPaletteModal` hacia `downloadSvgFile`, `exportFullStandardizedManualPdf` y `downloadDocxManual`.
- **Otras pantallas / exportaciones que usan este código:**
  - Exclusivamente descarga **SVG**, diagrama embebido en **Manual PDF** (`pdfFullManualExportService.ts`) y diagrama embebido en **Word `.docx`** (`docxExportService.ts`).
  - No modifica el lienzo, Auto-Ordenar, PNG (`pngExportService.ts`), PDF multi-hoja (`pdfDiagramExportService.ts`) ni BPMN XML (`bpmnXmlExporter.ts`).
- **Versionado previsto:** PATCH **`3.15.30`** (`V 03.15.30`) · `PST-175`.

---

### 5.5. Diagnóstico Técnico — Ajuste 4: Datos que nadie cargó y objetivo heredado (`C4`, `E1` · `PST-176` · `V 3.15.31`)

- **Archivos involucrados:**
  - `src/components/canvas/custom-nodes/SwimlaneNode.tsx` (`L34`, `L61`, `L154`, `L190–L198`, `L252`)
  - `src/services/docxExportService.ts` (`L437–L439`)
  - `src/services/topologicalSort.ts` (`L178`)
  - `src/components/layout/PropertiesPanel.tsx` (`L188–L189`, `L1012–L1025`, `L3055–L3080`)
  - `src/types/project.ts` (campo opcional `objectiveConfirmed?: boolean` en `ProcessManualMetadata`)
  - `src/services/pdfFullManualExportService.ts` (`isLegacyAutoGeneratedObjective` y `analyzeManualMissingData` en `L69–L92`)
  - `src/components/report/TechnicalReportView.tsx` (`L635–L660`, badge y confirmación explícita de objetivo heredado en *Datos Complementarios & Firmas*)
  - Tests unitarios: ampliar `tests-client/missingDataC4.test.ts` (y verificar `tests-client/operationalRiskU17.test.ts` / `tests-client/docxRealExportA7.test.ts`)
- **Causas confirmadas en el código (los 5 puntos de `C4` + `E1`):**
  1. **«Sistema Informático» en cada carril (`SwimlaneNode.tsx`):** cuando `nodeData.itSystem` está vacío (proyectos nuevos y generados con A.1), el banner del carril renderiza `{nodeData.itSystem || 'Sistema Informático'}` (`L197`), lo que aparece en el lienzo, en la captura PNG (`pngExportService.ts`) y en PDF multi-hoja (`pdfDiagramExportService.ts`). Además, el modal de edición del carril prellena `'Sistema Informático'` con `required` (`L34`, `L61`, `L154`, `L252`).
  2. **Cargos inventados en el cuadro de firmas del Word (`docxExportService.ts` `L437–L439`):** a diferencia del Manual PDF (`pdfFullManualExportService.ts` `L1172–L1174`, que ya usa `'Sin definir'`), `buildDocxManualPackage` todavía usa fallbacks `'Analista de Procesos'`, `'Revisor Técnico'` y `'Autoridad Competente'`.
  3. **«Sistema de Gestión» en matriz de riesgos de vista previa (`topologicalSort.ts` `L178`):** al construir `riskMatrix`, asigna `itSystem: n.data.itSystem || 'Sistema de Gestión'` cuando la tarea no tiene sistema cargado.
  4. **Probabilidad «Media» e Impacto «Alto» preseleccionados (`PropertiesPanel.tsx` `L188–L189`, `L3055–L3080`):** el formulario de alta de riesgos inicializa `newRiskProbability = 'MEDIUM'` y `newRiskImpact = 'HIGH'` sin incluir la opción `""` (`Sin definir`), aunque `OperationalRiskConfig` y `createOperationalRiskEntry` ya admiten valores opcionales (`U17`).
  5. **Objetivo automático heredado «Ejecutar de manera controlada y auditable…» (`E1`):** `analyzeManualMissingData` solo valida `!dc.processObjective?.trim()`, por lo que un proyecto antiguo que conserva el objetivo generado automáticamente antes de `C4` no advierte que es un texto automático sin confirmar ni lo marca en *Datos Complementarios & Firmas*.
- **Cambio mínimo propuesto:**
  1. **`SwimlaneNode.tsx`:** ocultar la etiqueta inferior de sistema del carril cuando `!nodeData.itSystem?.trim()` (mostrándola solo cuando el usuario cargó una herramienta real); en el modal de edición del carril dejar el campo opcional (`''` por defecto, sin `required` ni fallback `'Sistema Informático'`).
  2. **`docxExportService.ts`:** reemplazar `'Analista de Procesos'`, `'Revisor Técnico'` y `'Autoridad Competente'` en el cuadro de firmas (`L437–L439`) por `'Sin definir'`, alineándolo 100% con el Manual PDF.
  3. **`topologicalSort.ts`:** cambiar `itSystem: n.data.itSystem || 'Sistema de Gestión'` (`L178`) por `itSystem: n.data.itSystem?.trim() || 'Sin definir'`.
  4. **`PropertiesPanel.tsx`:** iniciar `newRiskProbability` y `newRiskImpact` en `''` (`Sin definir`), agregar `<option value="">Sin definir</option>` a ambos selectores del alta de riesgo, pasar `undefined` a `createOperationalRiskEntry` cuando queden en `''`, y resetearlos a `''` tras registrar el riesgo.
  5. **Decisión `E1` (`project.ts`, `pdfFullManualExportService.ts`, `TechnicalReportView.tsx`):**
     - **Sin borrar ni migrar** el objetivo guardado en proyectos existentes.
     - Agregar helper puro `isLegacyAutoGeneratedObjective(objective, objectiveConfirmed)` que detecta el prefijo automático `Ejecutar de manera controlada y auditable…` cuando `manualMetadata.objectiveConfirmed !== true`.
     - En *Datos Complementarios & Firmas* (`TechnicalReportView.tsx`): mostrar badge **«Texto automático sin confirmar»** junto al campo Objetivo y un botón explícito **«Confirmar texto»** (además de marcar `objectiveConfirmed: true` cuando el usuario acepta voluntariamente la sugerencia o edita el texto).
     - En `analyzeManualMissingData`: incluir el aviso de objetivo automático sin confirmar dentro de la lista de faltantes al exportar PDF y Word.
- **Otras pantallas / exportaciones que usan este código:**
  - `SwimlaneNode.tsx` impacta Lienzo, descarga PNG (`pngExportService.ts`) y PDF multi-hoja (`pdfDiagramExportService.ts`), exactamente los tres lugares reportados en `C4`.
  - `topologicalSort.ts` (`riskMatrix`) alimenta la vista previa del manual (`TechnicalReportView.tsx`) y reportes derivados; no cambia las tareas ni los datos guardados.
  - `docxExportService.ts` impacta únicamente el archivo Word `.docx`.
  - `PropertiesPanel.tsx` impacta únicamente el formulario de alta de riesgos en tarjetas del lienzo; no altera riesgos ya guardados ni el modal de auditoría.
  - `analyzeManualMissingData` impacta el modal de advertencia pre-exportación de Manual PDF y Word (`ExportCenterModal`, `TechnicalReportView`, `CommandPaletteModal`).
- **Versionado previsto:** PATCH **`3.15.31`** (`V 03.15.31`) · `PST-176`.

#### 5.5.1. Cierre Ajuste 4 — Corrección de `Prob. / Imp.` inventados en Word y análisis de persistencia `objectiveConfirmed` (`C4` · `PST-177` · `V 3.15.32`)

- **Estado:** ✅ **Implementado (`V 3.15.32`)**.
- **Problema 1 — Causa confirmada (`src/services/docxExportService.ts`):**
  - `L402` (`buildDocxManualPackage`, tabla *7. Matriz de Riesgos Operativos*): `` `${r.probability || 'MEDIUM'} / ${r.impact || 'MEDIUM'}` `` reemplaza cualquier valor ausente por `'MEDIUM'`.
  - `L138` (`generateDocxHtml`, auxiliar del mismo archivo): `${r.impact || 'MEDIUM'} / ${r.probability || 'MEDIUM'}`.
- **Otros lugares auditados con fallback `'MEDIUM'`/`'HIGH'`:**
  - `src/services/bpmnXmlExporter.ts:245-246` (`risk.probability || 'MEDIUM'`, `risk.impact || 'MEDIUM'`) y `L119-120` (pasos internos de subproceso `step.risk` con `MEDIUM`/`MEDIUM`).
  - `src/services/subprocessService.ts:399-400` (descompresión de `step.risk` con `MEDIUM`/`HIGH`).
  - Sin inventar datos en procesos: `TechnicalReportView.tsx`, `topologicalSort.ts`, `PropertiesPanel.tsx`, `pdfFullManualExportService.ts`, `sipocEngine.ts`, `raciCalculator.ts`, `qualityLinter.ts`, `processSimulator.ts`, `storageService.ts` (importación JSON), `ProcessPresentationModal.tsx` y `MasterCatalogsModal.tsx` (solo defaults del ABM de plantillas, no se copian a tarjetas).
- **Problema 2 — Causa concreta encontrada (race condition al salir y reabrir rápido):**
  1. En escritorio, el botón **Proyectos** (`src/components/layout/Header.tsx:555`) ejecuta `setActiveView('DASHBOARD')` directamente sin llamar a `handleGoToDashboard` ni `flushPendingAutoSave()` (que solo estaba conectado al menú móvil `L290`; lo mismo en `CommandPaletteModal.tsx:192`).
  2. `openProject()` (`src/store/useProjectStore.ts:137-165`) no espera ni vacía el `autoSaveTimeout` de 800 ms ni un `POST` en vuelo de `flushPendingAutoSave()` antes de llamar a `StorageService.loadProject(fileName)`, pudiendo leer la copia anterior si se reabre dentro de esa ventana.
  3. Confirmado: ningún otro `updateDocumentControl` ni `EditProjectModal` pisa `manualMetadata` borrando `objectiveConfirmed`.
- **Cambio mínimo propuesto (esperando aprobación de Edgar):**
  1. **(Problema 1 — obligatorio):** en `src/services/docxExportService.ts` (`L402` y `L138`), evaluar `probability` e `impact` por separado sin traducirlos todavía (Ajuste 6): ambos ausentes → `'Sin definir'`; uno ausente → `${r.probability || 'Sin definir'} / ${r.impact || 'Sin definir'}`; ambos presentes → `${r.probability} / ${r.impact}`. Ampliar tests en `tests-client/missingDataC4.test.ts` con los 4 casos exactos.
  2. **(Opcional — confirmar con Edgar):** quitar también los defaults `'MEDIUM'`/`'HIGH'` en `bpmnXmlExporter.ts` (`L119-120`, `L245-246`) y `subprocessService.ts` (`L399-400`).
  3. **(Opcional — confirmar con Edgar):** corregir la carrera del Problema 2 conectando `Header.tsx:555` a `handleGoToDashboard` y haciendo que `useProjectStore.openProject()` aguarde `flushPendingAutoSave()` / el guardado en vuelo antes de leer del servidor.
- **Versionado previsto:** PATCH **`3.15.32`** (`V 03.15.32`) · `PST-177`.

---

### 5.6. Diagnóstico Técnico — Ajuste 5: Columnas de la RACI con área y cargo (`C5` · `PST-178` · `V 3.15.33`)

- **Archivos involucrados:**
  - `src/utils/pdfTableLayout.ts` (nuevo helper puro `formatRaciColumnLabel` + `planRaciTableBlocks` `L155`)
  - `src/services/pdfFullManualExportService.ts` (`L1135`, subtítulo de áreas incluidas en bloques RACI)
  - `src/services/docxExportService.ts` (`L393`, encabezados RACI del Word `.docx`)
  - `src/services/raciCalculator.ts` (`L133–L135`, encabezados RACI del Excel `.xlsx` en `exportRaciMatrixToExcel`)
  - `src/components/raci/RaciMatrixView.tsx` (`L210–L216`, alinear encabezado en pantalla poniendo el área primero y el cargo debajo)
  - Tests unitarios: ampliar `tests-client/pdfTableLayoutC5.test.ts` (cubriendo PDF, Word `.docx` y Excel con áreas distintas que comparten el cargo `Responsable de Unidad` como en `ORG-0003`)
- **Causa confirmada en el código:**
  1. **Manual PDF (`src/utils/pdfTableLayout.ts:155` y `pdfFullManualExportService.ts:1135`):** `planRaciTableBlocks` construye el título de cada columna usando `role.name || role.laneName || role.id` (priorizando solo `role.name`, el cargo). Cuando dos carriles están vinculados a unidades distintas del organigrama (`ORG-0003`) que comparten el cargo `Responsable de Unidad` (p. ej. *Compras y Abastecimiento* y *Selección y Capacitación*), ambas columnas salen idénticas como `Responsable de Unidad`. Lo mismo sucede en el texto `Áreas incluidas: ...` de cada bloque (`L1135`).
  2. **Manual Word `.docx` (`src/services/docxExportService.ts:393`):** construye los encabezados con `raciData.roles.map((r) => r.name || r.laneName || 'Rol')`, produciendo el mismo duplicado sin el nombre del área.
  3. **Excel RACI (`src/services/raciCalculator.ts:134`):** hoy arma `${role.name} (${role.laneName})`, colocando el **cargo primero** en lugar del área, y repitiendo el texto cuando área y cargo coinciden (`Compras (Compras)`).
  4. **Pantalla RACI (`src/components/raci/RaciMatrixView.tsx:210-216`):** ya muestra ambos datos, pero con el cargo arriba y el área debajo.
- **Cambio mínimo propuesto:**
  1. Exportar el helper puro `formatRaciColumnLabel(role, mode: 'multiline' | 'inline')` desde `src/utils/pdfTableLayout.ts`:
     - Si `laneName` (área) y `name` (cargo) existen y difieren (comparación sin distinguir mayúsculas): devuelve `${area}\n(${cargo})` en modo `multiline` (encabezados de tabla en PDF y Word, donde ambos motores envuelven `\n` con altura dinámica) y `${area} (${cargo})` en modo `inline` (Excel y subtítulo de bloque en PDF).
     - Si coinciden o falta uno de los dos: devuelve el valor disponible sin duplicarlo (`area || cargo || id`).
  2. Aplicarlo en `planRaciTableBlocks` (`pdfTableLayout.ts:155`), subtítulo de bloques RACI (`pdfFullManualExportService.ts:1135`), encabezados RACI del Word (`docxExportService.ts:393`) y encabezados del Excel (`raciCalculator.ts:134`).
  3. En `RaciMatrixView.tsx` (`L210–L216`), mostrar el área (`role.laneName`) primero en negrita y el cargo (`role.name`) debajo cuando sea distinto, unificando el criterio visual en pantalla y exportaciones.
  4. **Sin tocar:** asignaciones RACI (`A/R`, `R`, `A`, `C`, `I`), `raciOverrides`, ni la partición en bloques horizontales del PDF.
- **Otras pantallas / exportaciones que usan este código:**
  - `planRaciTableBlocks` y `pdfFullManualExportService.ts`: solo sección 6 del Manual PDF.
  - `docxExportService.ts`: solo sección 6 del Manual Word `.docx`.
  - `exportRaciMatrixToExcel` (`raciCalculator.ts`): solo descarga Excel desde la vista Matriz RACI.
  - `RaciMatrixView.tsx`: solo encabezado de columnas en la pantalla Matriz RACI.
- **Versionado previsto:** PATCH **`3.15.33`** (`V 03.15.33`) · `PST-178`.

---

### 5.7. Diagnóstico Técnico — Ajuste 6: Diferencias de conteo y textos (`C6` · `PST-179` · `V 3.15.34`)

- **Archivos involucrados:**
  - `server/routes/projects.ts` (`L145–L171` `rowToSummary`, `L314–L329` `GET /projects`)
  - `src/services/topologicalSort.ts` (exportar helper `isJoinGatewayNode` / `buildFunctionalDegreeMaps`)
  - `src/components/report/TechnicalReportView.tsx` (`L116–L130` `hierarchicalLanes`, `L1183` título de fichas, `L1281` / `L1323` numeración corrida de secciones, `L1304` severidad de riesgos en español)
  - `src/services/flowchartLayout.ts`, `src/components/flowchart/FlowchartNode.tsx` (`L107`) y `src/components/flowchart/FlowchartPrintDocument.tsx` (`L157`)
  - `src/utils/operationalRiskHelpers.ts` (nuevo helper puro `formatRiskSeverityEs`)
  - `src/services/docxExportService.ts` (`L34–L39` `formatDocxRiskSeverity` en español y `L283–L435` numeración corrida de secciones en `buildDocxManualPackage`)
  - Tests unitarios: ampliar `tests-client/processMetricsC6.test.ts`, `tests-client/missingDataC4.test.ts` y `tests-client/flowchartLayout.test.ts` (y verificar suite backend `tests/`)
- **Causas confirmadas en el código (los 4 puntos de `C6`):**
  1. **Conteo distinto en el listado (`server/routes/projects.ts:318, 161`):** aunque `computeMetrics()` (`L80–L97`) ya excluye `PoolLane` y `StickyNote` al guardar, `GET /projects` lee la columna histórica `p.node_count` grabada antes de `C6` (`26` en `PRC-5354` y `PRC-5356` = 21 figuras + 5 carriles), mientras `PRC-5355` (guardado después) ya tiene `11`.
  2. **«Sin Título» en compuertas de unión (`GTW-03`, `PAR-02`):**
     - En *Documento del Proceso → Estructura Jerárquica y Fichas Operativas* (`TechnicalReportView.tsx:116-130, 1183`), `hierarchicalLanes` filtra `isFunctionalProcessNode(n)` sin excluir compuertas de unión, y muestra `{data?.title || 'Sin Título'}`.
     - En el Flujograma (`FlowchartNode.tsx:107` y `FlowchartPrintDocument.tsx:157`), las compuertas de unión sin título también caen en `{title || 'Sin Título'}`.
  3. **Riesgos en inglés (`P:MEDIUM / I:HIGH` y `MEDIUM / HIGH`):**
     - `TechnicalReportView.tsx:1304` imprime directamente `P:${rsk.probability} / I:${rsk.impact}` con las claves en inglés.
     - `docxExportService.ts:34-39` (`formatDocxRiskSeverity`, usado en `L138` y `L402`) mantiene los valores crudos `LOW`/`MEDIUM`/`HIGH` en inglés.
  4. **Numeración de secciones saltada (`3 → 5` cuando falta la `4`):**
     - En `TechnicalReportView.tsx` (`L1228`, `L1281`, `L1323`), la sección 4 (Riesgos) es condicional y la 5 (Decisiones) tiene el número `5.` fijo; sin riesgos (como en Compras), salta de `3.` a `5.`.
     - En `docxExportService.ts` (`L283–L435`), la sección `4. Subprocesos Detallados` (`L334`) es condicional y las siguientes (`5. SIPOC`, `6. RACI`, `7. Riesgos`, `8. Historial y Firmas`) tienen números fijos; sin subprocesos (como en Compras), salta de `3.` a `5.`.
- **Cambio mínimo propuesto:**
  1. **Listado (`server/routes/projects.ts`):** en `GET /projects` proyectar `p.graph_data -> 'nodes' AS graph_nodes` (sin modificar ningún registro en BD ni migración SQL) y calcular `nodeCount` en `rowToSummary` con `computeMetrics({ nodes: graphNodes }).nodeCount` (fallback `r.node_count` si no hay arreglo), garantizando `21` en `PRC-5354`/`PRC-5356` y `11` en `PRC-5355` con el mismo criterio en todos los proyectos.
  2. **Compuertas de unión sin «Sin Título»:**
     - Excluir compuertas de unión (`isJoinGatewayNode`: compuerta con `inCount > 1 && outCount <= 1`) de `hierarchicalLanes` en `TechnicalReportView.tsx` (igual que `chronologicalSteps` y `RACI`).
     - En `flowchartLayout.ts`, `FlowchartNode.tsx` y `FlowchartPrintDocument.tsx`, identificar compuertas de unión sin título y mostrar **`Unión`** en lugar de `Sin Título` (y en compuertas de bifurcación paralela sin título mostrar `Bifurcación`).
  3. **Riesgos en español (`operationalRiskHelpers.ts`, `TechnicalReportView.tsx`, `docxExportService.ts`):**
     - Exportar `formatRiskSeverityEs(probability?, impact?)` usando `RISK_LEVEL_LABELS` (`Baja`/`Media`/`Alta`) y `RISK_IMPACT_LABELS` (`Bajo`/`Medio`/`Alto`), conservando el comportamiento exacto de `C4`: ambos ausentes → `Sin definir`; uno ausente → `<valor en español> / Sin definir` o `Sin definir / <valor en español>`; ambos presentes → `Media / Alto`.
     - Aplicarlo tanto en la vista previa (`TechnicalReportView.tsx:1304`) como en Word (`docxExportService.ts:formatDocxRiskSeverity`).
  4. **Numeración corrida (`TechnicalReportView.tsx` y `docxExportService.ts`):**
     - En `TechnicalReportView.tsx`, numerar dinámicamente las secciones condicionales de Riesgos y Decisiones (`4.` y `5.`, o `4.` si no hay riesgos).
     - En `docxExportService.ts` (`buildDocxManualPackage`), usar un contador secuencial `nextSection()` para las secciones 1..N (y `${subSectionNum}.${idx + 1}` para subprocesos) sin saltos cuando faltan subprocesos.
- **Otras pantallas / exportaciones que usan este código:**
  - `server/routes/projects.ts`: solo `GET /projects` (tarjetas del Dashboard de Proyectos), sin modificar registros en PostgreSQL.
  - `TechnicalReportView.tsx`: solo vista previa / impresión de Documento del Proceso.
  - `FlowchartNode.tsx` / `FlowchartPrintDocument.tsx` / `flowchartLayout.ts`: solo vista Flujograma y su impresión paginada.
  - `docxExportService.ts`: solo exportación Manual Word `.docx` (la matriz de riesgos del Manual PDF se agrega en el Ajuste 7).
- **Versionado previsto:** PATCH **`3.15.34`** (`V 03.15.34`) · `PST-179`.

#### 5.7.1. Cierre Ajuste 6 — Conteo unificado (21) en vista previa y portada PDF + condiciones previas sin compuertas de unión (`C6` · `PST-180` · `V 3.15.35`)

- **Estado:** ✅ **Implementado (`V 3.15.35`)**.
- **Problema 1 — Causas confirmadas:**
  1. `src/components/report/TechnicalReportView.tsx:1137`: sumaba `hierarchicalLanes.reduce((acc, l) => acc + l.nodes.length, 0)`, lista ya filtrada sin `GTW-03` y `PAR-02` (`19` en Compras) en lugar de usar `report.totalElementsCount` (`21`, calculado por `computeUnifiedProcessStats` en `src/services/leadTimeCalculator.ts:91-106`).
  2. `src/services/pdfFullManualExportService.ts:846`: la tarjeta de portada del Manual PDF mostraba `${report.chronologicalSteps.length} Etapas BPMN` (`19`, porque `chronologicalSteps` excluye uniones) en lugar de `report.totalElementsCount` (`21`).
  3. Otros contadores auditados:
     - `server/routes/projects.ts:80-101, 151-166` (Listado) y `src/utils/projectSummarySync.ts:23`: `computeMetrics` / `computeUnifiedProcessStats` (todos menos `PoolLane` y `StickyNote`, uniones incluidas) → `21`.
     - `src/services/docxExportService.ts:274` (Word): `report.totalElementsCount` → `21`.
     - `src/components/layout/ProcessHierarchyNavigator.tsx:145`: `currentProject.nodes.length` (**incluye carriles y notas → `26`**).
     - `src/components/flowchart/FlowchartView.tsx:104` / `src/services/flowchartLayout.ts:78`: excluye `PoolLane`, pero no `StickyNote`.
     - `src/services/qualityLinter.ts:93-97`: excluye `PoolLane` y `StickyNote`.
     - Excel RACI/SIPOC, Simulador y Comparador de versiones: no muestran un contador global de elementos del diagrama.
- **Problema 2 — Causa confirmada:**
  - `src/services/topologicalSort.ts:170-181`: `precedingConditions` tomaba directamente cada `e.source` entrante sin atravesar las compuertas de unión excluidas (`GTW-03`, `PAR-02`), lo que hacía aparecer `Condición previa: GTW-03` y `Condición previa: PAR-02` en el Manual PDF (`src/services/pdfFullManualExportService.ts:966` y subprocesos `L1055-1056`).
  - Confirmado: ni la vista previa (`TechnicalReportView.tsx`) ni el Word (`docxExportService.ts`) imprimen `precedingConditions`.
- **Cambio mínimo propuesto (esperando aprobación de Edgar):**
  1. `TechnicalReportView.tsx:1137`: reemplazar el `reduce` sobre `hierarchicalLanes` por `report.totalElementsCount` (proveniente de `computeUnifiedProcessStats`), manteniendo `GTW-03` y `PAR-02` excluidas de las fichas.
  2. `pdfFullManualExportService.ts:845-847`: mostrar `${report.totalElementsCount ?? computeUnifiedProcessStats(project.nodes).elementCount} Elementos BPMN` en la portada del PDF.
  3. *(Opcional recomendado)* `ProcessHierarchyNavigator.tsx:145`: usar `computeUnifiedProcessStats(currentProject.nodes).elementCount` en lugar de `currentProject.nodes.length` (y excluir `StickyNote` en `flowchartLayout.ts:78`).
  4. `topologicalSort.ts:170-181`: extraer helper puro `resolveEffectivePrecedingNodes` que, cuando un predecesor pertenece a `joinGatewayIds`, sigue recursivamente sus aristas entrantes con un `Set` de uniones visitadas (evitando bucles infinitos ante retornos y cadenas de uniones) hasta listar únicamente las actividades reales previas; si el predecesor no es una unión, el comportamiento queda idéntico.
  5. Ampliar tests en `tests-client/processMetricsC6.test.ts` y `tests-client/pdfTableLayoutC5.test.ts` cubriendo conteo `21` en portada PDF, resolución de `precedingConditions` sobre `GTW-03`/`PAR-02`, uniones encadenadas y protección contra bucles.
- **Versionado previsto:** PATCH **`3.15.35`** (`V 03.15.35`) · `PST-180`.

---

### 5.8. Diagnóstico Técnico — Ajuste 7: Matriz de riesgos en Manual PDF y alineación de secciones PDF ↔ Word (`A7` · `PST-181` · `V 3.15.36`)

- **Archivos involucrados:**
  - `src/utils/pdfTableLayout.ts` (nuevo helper puro `computeRiskTableColumns` para las 6 columnas exactas de la Matriz de Riesgos en A4 vertical)
  - `src/services/pdfFullManualExportService.ts` (`L1165–L1200`: incorporar **Sección 7. Matriz de Riesgos Operativos** antes de **Sección 8. Control de Cambios, Cuadro de Firmas y Sello Criptográfico**)
  - `src/services/docxExportService.ts` (`L283–L445`: alinear exactamente las 8 secciones y su orden con el Manual PDF, incorporando Sección 2 de Políticas/KPIs/Glosario, subprocesos como subsecciones `4.1`… dentro de la Sección 4 y las mismas 6 columnas en la Sección 7 de Riesgos)
  - Tests unitarios: ampliar `tests-client/pdfTableLayoutC5.test.ts` y `tests-client/docxRealExportA7.test.ts` (y actualizar expectativas de numeración/columnas en `tests-client/processMetricsC6.test.ts` y `tests-client/missingDataC4.test.ts`)
- **Causa confirmada en el código:**
  1. `src/services/pdfFullManualExportService.ts` muestra el conteo de riesgos en la portada (`L853`), y `ExportCenterModal.tsx:235` anuncia la sección *Riesgos*, pero entre la Sección 6 (RACI, `L1165`) y la Sección 7 (Control de Cambios y Firmas, `L1172`) **nunca dibuja la tabla de `report.riskMatrix`**.
  2. El Manual Word (`src/services/docxExportService.ts:283–445`) tenía una estructura distinta al PDF: mezclaba Políticas en Sección 1 sin KPIs ni Glosario, ponía Mapa en 2 y Actividades en 3, colocaba Subprocesos como sección principal condicional aparte (desfasando SIPOC/RACI/Riesgos/Firmas) y agrupaba Probabilidad e Impacto en una sola columna `Prob. / Imp.`.
- **Cambio mínimo propuesto — Estructura idéntica de 8 secciones (`1..8`, siempre corrida) en Manual PDF y Manual Word (`.docx`):**
  1. **`1. Objetivo, Alcance Operativo y Marco Normativo`**
  2. **`2. Políticas de Operación, Reglas de Negocio e Indicadores (KPIs)`** *(Políticas, KPIs y Glosario si existen; `Sin definir` cuando falten)*
  3. **`3. Mapa Gráfico del Proceso (Diagrama BPMN 2.0)`**
  4. **`4. Descripción Secuencial Paso a Paso de Actividades del Proceso`** *(con subprocesos como subsecciones **`4.1`**, **`4.2`**… — exactamente como `A8` — sin alterar nunca la numeración 1..8)*
  5. **`5. Matriz SIPOC del Proceso`**
  6. **`6. Matriz de Asignación de Responsabilidades (RACI)`**
  7. **`7. Matriz de Riesgos Operativos (${isoLabel} Cláusula 6.1)`** — tabla de **6 columnas exactas** en PDF y Word: **`ID`**, **`Actividad`**, **`Riesgo`**, **`Probabilidad`**, **`Impacto`**, **`Control Mitigante`**, con valores en español (`Baja`/`Media`/`Alta`, `Bajo`/`Medio`/`Alto` o `Sin definir` individual por columna, sin inventar valores); si no hay riesgos, muestra mensaje limpio sin omitir ni desfasar la sección.
  8. **`8. Control de Cambios, Cuadro de Firmas y Sello Criptográfico`** *(Historial de versiones `8.1`, cuadro de 3 firmas `ELABORÓ`/`REVISÓ`/`APROBÓ` con `Sin definir` en faltantes y sello SHA-256)*.
- **Otras pantallas / exportaciones que usan este código:**
  - `pdfFullManualExportService.ts` y `pdfTableLayout.ts`: únicamente descarga del Manual Oficial PDF.
  - `docxExportService.ts`: únicamente descarga del Manual Word (`.docx`).
  - No modifica la vista previa (`TechnicalReportView.tsx`), lienzo, SVG, PNG, PDF multi-hoja, BPMN XML ni proyectos guardados.
- **Versionado previsto:** PATCH **`3.15.36`** (`V 03.15.36`) · `PST-181`.

#### 5.8.1. Cierre Ajuste 7 — Numeración correlativa de subprocesos (`4.1`, `4.2`…), título unificado «Sin definir» y encabezado no huérfano en PDF (`A7`, `A8` · `PST-182` · `V 3.15.37`)

- **Estado:** ✅ **Implementado (`V 3.15.37`)**.
- **Causas confirmadas en el código:**
  1. **Subproceso numerado `4.2` sin `4.1` (`src/services/pdfFullManualExportService.ts:517`):** `extractSubProcessManualSections` asignaba `sectionCode: \`4.${stepNum}\`` usando el número de paso principal (`2` para `SUB-01` en `PRC-5355`) en lugar de un contador correlativo propio de subprocesos. Como tanto el PDF (`L1018`) como el Word (`docxExportService.ts:368`) usan `subSec.sectionCode`, ambos emitían `4.2`.
  2. **Títulos vacíos inconsistentes (`SUB-01`, `TMR-01`):**
     - `pdfFullManualExportService.ts:981` imprimía `PASO ${step.stepNumber} [${step.standardId}] — ${step.title}` sin fallback → `"PASO 2 [SUB-01] — "`.
     - `raciCalculator.ts:98` usaba `data?.title || 'Actividad sin título'` (visible en RACI de pantalla, PDF, Word y Excel).
     - `docxExportService.ts:346` usaba `step.title || 'Actividad'`.
  3. **Encabezado del subproceso huérfano al final de página en PDF (`pdfFullManualExportService.ts:639, 1017–1045`):** `drawSectionHeading` solo validaba `ensureSpace(16)` (altura de la barra del título) antes de saber si el diagrama interno o la primera tarjeta de actividad entraban en la misma página.
- **Cambio mínimo propuesto (sin tocar matriz de riesgos, orden de las 8 secciones ni datos guardados):**
  1. **`extractSubProcessManualSections` (`pdfFullManualExportService.ts:440–530`):** usar un contador correlativo propio por nivel (`1, 2, 3…`, o `4.1.1` si hubiera subproceso anidado) para `sectionCode` (`4.1`, `4.2`…), conservando `parentStepNumber` (p. ej. `Paso 2 · SUB-01`) y la numeración jerárquica de pasos internos (`2.1`, `2.2`…).
  2. **Texto único `Sin definir` para títulos vacíos:** unificar en `pdfFullManualExportService.ts:981` (paso a paso), `pdfFullManualExportService.ts:520` (título de subproceso), `docxExportService.ts:346` (paso a paso Word) y `raciCalculator.ts:98` (Matriz RACI).
  3. **Anti-huérfano de subproceso en PDF (`pdfFullManualExportService.ts:1017–1045`):** antes de `drawSectionHeading(subSec.sectionCode, ...)`, calcular la altura de título + descripción + diagrama interno (o primera tarjeta de actividad si no hay diagrama) y llamar a `ensureSpace(...)` para que título y contenido pasen juntos a la página siguiente cuando no entren en la actual.
  4. Actualizar `tests-client/subProcessManualA8.test.ts` y ampliar `tests-client/pdfTableLayoutC5.test.ts` verificando `4.1` con `(Paso 2 · SUB-01)`, `'Sin definir'` en PDF/Word/RACI y salto conjunto del encabezado con su diagrama.
- **Versionado previsto:** PATCH **`3.15.37`** (`V 03.15.37`) · `PST-182`.

---

### 5.9. Diagnóstico Técnico — Ajuste 8: PDF multi-hoja sin hojas vacías y con nombres de carril visibles (`A9` · `PST-183` · `V 3.15.38`)

- **Archivos involucrados:**
  - `src/services/pngExportService.ts` (`measureExportContentBoxes` `L98–L125` y `RenderedDiagramCanvas` `L48–L60`)
  - `src/utils/pdfPosterTiling.ts` (`PosterLayoutOptions`, `PosterLaneBandPx`, filtrado y poda de hojas sin figuras ni conectores puente en `computePosterTiles`)
  - `src/services/pdfDiagramExportService.ts` (pasar `edgeSegmentBoxesPx` y dibujar franja vertical de identificación de carril en el borde izquierdo de cada hoja donde el encabezado original del carril no esté visible)
  - Tests unitarios: ampliar `tests-client/pdfPosterTiling.test.ts` (descarte de hojas tipo 8/12 sin figuras, preservación de hojas puente con conectores reales, cálculo de etiquetas de carril visibles en filas/columnas donde se descartó el borde izquierdo original)
- **Causas confirmadas en el código:**
  1. **Hojas sin figuras que sobreviven (ej. hojas 8 y 12 en Compras):**
     - `pngExportService.ts:116-119` calcula `contentBoxesPx` usando el *bounding box* rectangular completo (`getBoundingClientRect()`) de cada `.react-flow__edge-path`. Para conectores en «L» o retornos largos, ese rectángulo cubre cuadrantes enteros vacíos donde no pasa ni una figura ni el trazo real del conector.
     - Luego, `sliceHasVisibleContent()` (`pdfDiagramExportService.ts:446`) solo cuenta píxeles distintos al fondo blanco; como las franjas de color y grilla de los carriles (`PoolLane`) se extienden a todo lo ancho del lienzo, toda hoja vacía dentro de un carril supera el umbral de 16 píxeles y nunca se descarta.
  2. **Pérdida de nombres de carril en la segunda fila (Gerencia General, Administración y Finanzas, Calidad):**
     - `pngExportService.ts:110` excluye `PoolLane` de `contentBoxesPx`, por lo que las hojas de la fila 2 columnas 1 y 2 (donde están los encabezados de los carriles 3, 4 y 5 pero las primeras figuras recién aparecen en la columna 3) se descartan correctamente por no tener figuras.
     - Al comenzar la fila 2 en la columna 3 sin repetir los nombres de carril, el lector pierde por completo la identificación de esos tres carriles.
- **Cambio mínimo propuesto:**
  1. **Muestreo exacto de trazos reales y bandas de carril (`src/services/pngExportService.ts`):**
     - Muestrear puntos reales a lo largo de cada `.react-flow__edge-path` mediante `SVGGeometryElement.getPointAtLength` (cada ~24 px) generando micro-segmentos `edgeSegmentBoxesPx` (junto con etiquetas de conectores) en lugar de un único rectángulo gigante por conector.
     - Capturar las bandas verticales de cada carril horizontal (`laneBandsPx`: `id`, `title`, `colorHex`, `y`, `height`, `headerRightPx`) para saber qué carriles atraviesan cada hoja y si su encabezado nativo ya está visible.
  2. **Descarte estricto y poda de hojas sin figuras ni conectores puente (`src/utils/pdfPosterTiling.ts`):**
     - Calcular `maxContentX`/`maxContentY` y la ocupación de cada celda con `nodeBoxesPx` + `edgeSegmentBoxesPx` (cuando estén presentes, manteniendo compatibilidad con `contentBoxesPx`).
     - Conservar una celda solo si contiene al menos una figura funcional (`hasFigure`) o un segmento real de conector (`hasConnector`), y podar iterativamente cualquier celda sin figuras que tenga menos de 2 vecinos ortogonales sobrevivientes (ya que un conector siempre une dos figuras, por lo que una hoja sin figuras en un extremo/esquina nunca conecta dos hojas con figuras).
  3. **Identificación persistente de carriles en el borde izquierdo de hojas de continuación (`src/services/pdfDiagramExportService.ts`):**
     - En cada hoja sobreviviente donde el encabezado nativo de un carril horizontal quedó fuera (`tile.srcX >= lane.headerRightPx - 20`), dibujar sobre el borde izquierdo de su franja vertical visible una etiqueta compacta (`~5.5 mm` de ancho) con barra de acento del color del carril y el nombre del carril rotado/legible (sin modificar escala física `mmPerPixel`, membrete, guías de unión, papel ni opciones de división).
     - En las hojas donde el encabezado original del carril ya aparece (p. ej. columna 1 de la fila 1), no se duplica.
- **Otras pantallas / exportaciones que usan este código:**
  - `pdfPosterTiling.ts` y `pdfDiagramExportService.ts`: únicamente descarga **PDF Multi-Hoja** (y `calculateAutoFrames` que no se altera).
  - `pngExportService.ts`: agrega campos opcionales (`edgeSegmentBoxesPx`, `laneBandsPx`) a `RenderedDiagramCanvas` sin cambiar el PNG descargado ni la captura del lienzo.
  - No toca Manual PDF, Word, SVG, BPMN XML, membrete, guías de recorte, formatos de papel ni opciones de división.
- **Versionado previsto:** PATCH **`3.15.38`** (`V 03.15.38`) · `PST-183`.

#### 5.9.1. Cierre Ajuste 8 — Margen propio para etiquetas de carril (sin tapar contenido) y color real por carril (`A9` · `PST-184` · `V 3.15.39`)

- **Estado:** ✅ **Implementado (`V 03.15.39`)**.
- **Causas confirmadas en el código:**
  1. **Etiqueta del carril encima del diagrama (`src/services/pdfDiagramExportService.ts:369-370, 397` y `src/utils/pdfPosterTiling.ts:261, 385`):**
     - `drawTileLaneOverlays` dibujaba la franja vertical **adentro** del rectángulo del diagrama en `stripX = tile.diagramXMm + 0.5` con ancho `stripW = 5.4 mm` (ocupando los primeros `5,9 mm ≈ 16,7 pt` del diagrama; y la rama compacta `h < 24 mm` en `L397` dibujaba una pastilla horizontal de hasta `58 mm` también adentro del diagrama).
     - `computePosterTiles` calculaba `slotWidthMm = dim.mmWidth - marginMm * 2` sin descontar un margen lateral propio y dejaba `diagramXMm = marginMm`, mientras `snapCutOutsideIntervals` (`NODE_CUT_PADDING_PX = 8`) corta a solo ~`2 pt` del borde de tarjetas cercanas (`GTW-01`, `TSK-11`, `TSK-05`, `TSK-06`, `TSK-10`).
  2. **Todas las etiquetas en `#38BDF8` (`src/services/pngExportService.ts:212`):**
     - `measureExportContentBoxes` leía `laneData.customBorderColor || '#38BDF8'`.
     - Sin embargo, los carriles generados por el motor (`src/utils/layoutGeometry.ts:455`, `src/services/textToBpmn/build.ts:16,34`, `src/components/catalogs/MasterCatalogsModal.tsx:356`) guardan su color propio (`lane.colorHex`) en **`customBgColor`** (el mismo que pinta el encabezado nativo en la hoja 1 en `src/components/canvas/custom-nodes/SwimlaneNode.tsx:44,55`), dejando `customBorderColor` indefinido.
- **Cambio mínimo propuesto (sin tocar PNG ni lo aprobado en `V 03.15.38`):**
  1. **Margen propio descontado del ancho útil (`src/utils/pdfPosterTiling.ts`):**
     - Agregar opción `laneGutterMm?: number` en `PosterLayoutOptions` (el exportador PDF pasa `8 mm` cuando existen carriles horizontales) y campo `laneGutterMm: number` en `PosterTile`.
     - Cuando el mosaico requiere más de 1 columna (`cols > 1`), descontar `laneGutterMm` de `slotWidthMm` (`dim.mmWidth - marginMm * 2 - laneGutterMm`) **antes** de calcular `naturalMmPerPixel`, `maxStepPxX`, `xCuts` y `mmPerPixel`, garantizando **exactamente la misma escala física `mmPerPixel` en todas las hojas**.
     - En hojas de continuación (`col > 1`), desplazar `diagramXMm = marginMm + laneGutterMm` (`16 mm`) y mantener `diagramXMm = marginMm` (`8 mm`) en la columna 1 (donde se ve el encabezado nativo y no se duplica etiqueta). Si el diagrama entra en 1 hoja o 1 sola columna (`cols === 1`), `laneGutterMm` efectivo es `0` (no se resta ancho innecesariamente).
  2. **Etiqueta confinada 100 % al margen izquierdo (`src/services/pdfDiagramExportService.ts`):**
     - En `drawTileLaneOverlays`, dibujar todas las etiquetas de carril **exclusivamente dentro del margen propio** `[tile.marginMm, tile.marginMm + tile.laneGutterMm - 1.5]` (`6,5 mm` de franja + `1,5 mm` de aire antes del borde del diagrama y de la línea punteada de unión en `tile.diagramXMm`), eliminando la pastilla horizontal invasiva para alturas `< 24 mm` (usando tipografía rotada más compacta `5,2 pt` dentro del mismo margen).
     - Pintar cada franja con la barra de acento y un fondo suave derivados del color propio de cada carril (`ov.colorHex`).
  3. **Resolución del color real del carril (`src/services/pngExportService.ts:212`):**
     - Leer `customHeaderBgColor || customBgColor || customBorderColor || '#38BDF8'` (misma precedencia que el encabezado nativo de `SwimlaneNode.tsx:44,55`).
  4. **Tests unitarios (`tests-client/pdfPosterTiling.test.ts`):**
     - Verificar que el margen `[marginMm, diagramXMm)` nunca se superpone con el diagrama, que `mmPerPixel` es idéntico en todas las hojas (col 1 y continuación), comportamiento en A4 horizontal, A4 vertical, A3 y 2/3/4 columnas, y propagación de colores distintos por carril.
- **Versionado previsto:** PATCH **`3.15.39`** (`V 03.15.39`) · `PST-184`.

---

### 5.10. Diagnóstico Técnico — Ajuste 9: PNG del organigrama sin recuadro de selección y con códigos en una sola línea (`U9` · `PST-185` · `V 3.15.40`)

- **Estado:** ✅ **Implementado (`V 3.15.40`)**.
- **Archivos involucrados:**
  - `src/components/orgchart/OrgUnitNode.tsx` (`L30–L51`, `L86–L142`)
  - `src/components/orgchart/OrgChartEditor.tsx` (`L520–L592`, `L954`)
  - `src/utils/orgChartExport.ts` (helper puro de clases/estado visual de exportación para cubrir con tests unitarios)
  - `tests-client/orgChartExportU9.test.ts` (ampliar pruebas de estado sin selección durante exportación y etiqueta de código en una sola línea)
- **Causas confirmadas en el código:**
  1. **La unidad seleccionada sale con recuadro de selección en el PNG (`OrgUnitNode.tsx:49` + `OrgChartEditor.tsx:523-530, 954`):**
     - `OrgUnitNode.tsx:49` aplica `transition-all` (`150 ms` de duración en Tailwind) sobre `border-color` y `box-shadow` (el anillo `ring-2 ring-offset-1 ring-theme-accent/50 shadow-xl`).
     - Al exportar, `OrgChartEditor.tsx:523-530` cambia `isExportingPng` a `true` y espera solo **2 `requestAnimationFrame` (~16–32 ms)** antes de capturar con `toCanvas(viewport, ...)`. A diferencia del exportador BPMN (`pngExportService.ts`), el contenedor `stageRef` (`L954`) **no aplica `.ps-export-stage`** (`src/styles/index.css:458-462`, que fuerza `transition: none !important; animation: none !important; outline: none !important`), por lo que `html-to-image` congela la transición de 150 ms todavía a ~80 % con el borde de acento y el anillo visibles. Además, tampoco quita el foco activo (`document.activeElement.blur()`) antes de capturar.
  2. **Los códigos (`UO-02`, `STF-01`, etc.) se parten en dos líneas («UO-» / «02») y se salen de su etiqueta (`OrgUnitNode.tsx:88-93` + `OrgChartEditor.tsx:549-564`):**
     - La etiqueta del código (`OrgUnitNode.tsx:88-93`) tiene `shrink-0`, pero **no tiene `whitespace-nowrap`** ni `inline-flex items-center leading-none`. Al contener un guión (`-`), CSS habilita el salto de línea justo después de `UO-`.
     - Agravante en `OrgChartEditor.tsx:549-564`: `toCanvas(viewport, ...)` se invoca **sin `getFontEmbedCSS(..., { preferredFontFormat: 'woff2' })` ni `skipAutoScale: true`** (a diferencia de `pngExportService.ts:386-395`). Al clonar el DOM dentro del `<foreignObject>` SVG sin la fuente monoespaciada `JetBrains Mono` embebida, el navegador mide el texto con una fuente fallback más ancha sobre el ancho clonado del `<span>`, forzando el quiebre en el guión (`UO-` / `02`) y el desborde fuera de la caja de la etiqueta.
- **Cambio mínimo propuesto:**
  1. **Eliminar recuadro de selección y transiciones al exportar (`OrgUnitNode.tsx` + `OrgChartEditor.tsx`):**
     - Aplicar `.ps-export-stage` al contenedor `stageRef` (`OrgChartEditor.tsx:954`) mientras `isExportingPng === true`, desactivando instantáneamente transiciones, animaciones y `outline` en todo el subárbol.
     - En `handleExportPng` (`OrgChartEditor.tsx:523`), quitar el foco activo (`blur()`) antes de esperar los 2 frames de pintura y pasar `fontEmbedCSS` (`getFontEmbedCSS` en `woff2` con caché y fallback seguro) + `skipAutoScale: true` + `preferredFontFormat: 'woff2'` a `toCanvas`.
     - En `OrgUnitNode.tsx:46-50`, cuando `isExporting` es `true`, usar `transition-none`, omitir `borderColor`, `ring-*`, `shadow-xl` y `hover:*`, garantizando exactamente el mismo render con o sin unidad seleccionada (y conservando intacta la selección del usuario en el editor al terminar la exportación).
  2. **Códigos siempre en una sola línea dentro de su etiqueta (`OrgUnitNode.tsx:88-93, 109, 138`):**
     - Agregar `inline-flex items-center whitespace-nowrap leading-none` a la etiqueta del código (`UO-02`, `STF-01`, `CRG-01`…) y `whitespace-nowrap` a las píldoras de procesos vinculados y dotación.
  3. **Tests unitarios (`tests-client/orgChartExportU9.test.ts`):**
     - Verificar que la configuración visual de exportación devuelve exactamente las mismas clases y sin borde/anillo de selección independientemente de si `selected` es `true` o `false`, y que la etiqueta de código incluye `whitespace-nowrap` y `shrink-0`.
- **Otras pantallas / exportaciones que usan este código:**
  - `OrgUnitNode.tsx` y `OrgChartEditor.tsx`: únicamente el editor y la exportación PNG de Organigramas.
  - No modifica el lienzo BPMN, PDF, Word, SVG, JSON ni datos guardados de organigramas o proyectos.
- **Versionado previsto:** PATCH **`3.15.40`** (`V 03.15.40`) · `PST-185`.

#### 5.10.1. Cierre Ajuste 9 — Precarga de fuentes del membrete PNG del organigrama en el primer intento (`U9` · `PST-186` · `V 3.15.41`)

- **Estado:** ✅ **Implementado (`V 3.15.41`)**.
- **Archivos involucrados:**
  - `src/utils/orgChartExport.ts` (`L140–L185`: especificaciones de fuente del membrete + nuevo helper `ensureOrgChartHeaderFontsLoaded`)
  - `src/components/orgchart/OrgChartEditor.tsx` (`L570`: invocar `await ensureOrgChartHeaderFontsLoaded(safe.scale)` antes de `composeOrgChartCanvasWithHeader`)
  - `tests-client/orgChartExportU9.test.ts` (pruebas de carga de fuentes del membrete, manejo de rechazo y timeout máximo)
- **Causa confirmada en el código:**
  - `composeOrgChartCanvasWithHeader` (`src/utils/orgChartExport.ts:147, 152, 157, 178`) dibuja el membrete en un `<canvas>` 2D usando `Inter` peso `700` (título), `Inter` peso `500` (organización y fecha de emisión) y `"JetBrains Mono"` (píldora de código/versión/estado).
  - En `OrgChartEditor.tsx:523–577` (`handleExportPng`), nunca se invoca `document.fonts.load(...)` antes de dibujar ese `<canvas>`. Aunque `getFontEmbedCSS` incrusta las fuentes en el SVG de las tarjetas (por eso las tarjetas salen bien desde la primera vez), no carga los `FontFace` en `document.fonts` para el contexto 2D.
  - Al recargar la página y exportar por primera vez, el navegador dispara la descarga bajo demanda de `Inter 500` (y cualquier otro peso aún no pintado en pantalla) recién al ejecutar `ctx.fillText`, pero pinta esa primera exportación con la fuente de reemplazo (`system-ui` / `sans-serif`). Desde el segundo intento, el `.woff2` ya quedó cargado y sale con `Inter` real.
- **Verificación de otros exportadores:**
  - **PNG de procesos (`pngExportService.ts` + `ExportStage.tsx`):** no dibuja texto en `<canvas>` 2D (solo captura DOM con `getFontEmbedCSS` tras `waitForFontsSafe()`). No presenta este problema.
  - **PDF multi-hoja (`pdfDiagramExportService.ts`):** usa `renderDiagramToCanvas` para el diagrama y `helvetica` nativa de jsPDF para membrete/pie/etiquetas. No presenta este problema.
  - `src/utils/orgChartExport.ts` es el único archivo de todo `src/` que utiliza `ctx.font` en `<canvas>` 2D.
- **Cambio mínimo propuesto (sin tocar limpieza de selección ni etiquetas de códigos):**
  1. Agregar en `src/utils/orgChartExport.ts` el helper `buildOrgChartHeaderFontSpecs(scale)` y `ensureOrgChartHeaderFontsLoaded(scale, timeoutMs = 2000, fontFaceSet?)`: solicita en paralelo con `document.fonts.load(spec, sampleText)` cada peso y tamaño usado en el membrete (`Inter` 700 y 500, `"JetBrains Mono"` 600 y 700), envuelto en `Promise.allSettled` + `Promise.race` con timeout de `2000 ms` para continuar siempre la exportación si alguna fuente falla o demora.
  2. Llamar `await ensureOrgChartHeaderFontsLoaded(safe.scale)` en `OrgChartEditor.tsx` justo antes de `composeOrgChartCanvasWithHeader(...)`.
  3. Sumar tests en `tests-client/orgChartExportU9.test.ts` validando las llamadas a `fonts.load`, tolerancia a rechazos y corte por timeout.
- **Versionado previsto:** PATCH **`3.15.41`** (`V 03.15.41`) · `PST-186`.

---

### 5.11. Diagnóstico Técnico — Ajuste 10: Propiedades del carril sin campos de tareas (`U6` · `PST-187` · `V 3.15.42`)

- **Estado:** ✅ **Implementado (`V 3.15.42`)**.
- **Archivos involucrados:**
  - `src/utils/nodePropertiesVisibility.ts` *(nuevo helper puro `getNodePropertyVisibility(nodeType)` para decidir qué bloques se muestran según el tipo de nodo)*
  - `src/components/layout/PropertiesPanel.tsx` (`L1052–L1072`, `L1722–L3125`)
  - `tests-client/nodePropertiesVisibilityU6.test.ts` *(nuevo test unitario verificando `PoolLane` vs tareas, controles, subprocesos, eventos y compuertas)*
- **Causa confirmada en el código:**
  - En `src/components/layout/PropertiesPanel.tsx:1052–1057`, el panel define únicamente `isGateway`, `isStartEvent`, `isEndEvent`, `isTerminalEvent`, `isCheckpoint` e `isSubProcess`, pero **no distingue `PoolLane`** (`node.type === 'PoolLane' || data.nodeType === 'PoolLane'`).
  - Por eso, al seleccionar un carril en el lienzo, la pestaña *Contenido & Datos* renderiza bloques propios de actividades:
    - **Modo Presentación (Secuencia & Tiempo)** (`L1722–L1777`);
    - **Carril Organizativo (Swimlane)** (`L1890–L2378`: selector para asignarle un carril al propio carril);
    - **Marco normativo** (`L2552–L2607`) y **Link / Enlace Web** (`L2609–L2708`);
    - **Plazo de Ejecución (SLA)** (`L2712–L2809`);
    - **Tiempo de Trabajo (Simulador)** (`L2812–L2852`);
    - **Matriz SIPOC (Insumos y Entregables)** (`L2888–L2958`);
    - **Gestión de Riesgos Operativos** (`L2961–L3122`).
- **Cambio mínimo propuesto (sin borrar ni migrar datos guardados):**
  1. Crear helper puro `getNodePropertyVisibility(nodeType)` en `src/utils/nodePropertiesVisibility.ts` que mantenga exactamente igual la visibilidad de tareas, controles (`QualityCheckpointEvent`), subprocesos, eventos, compuertas, temporizadores y notas adhesivas, y para **`PoolLane`** muestre únicamente los datos propios del carril (coherentes con `SwimlaneNode.tsx`):
     - Encabezado `Propiedades del Carril` + código (`standardId`);
     - `ID` y `Título del Carril` (`title`);
     - `Descripción` (`description`);
     - `Rol / Cargo Responsable` (`roleName`) y `Herramienta / Sistema TI` (`itSystem`, que se refleja en el banner del carril);
     - Botón directo `Gestionar carriles` (abre `ManageLanesModal` sin mostrar el selector «Carril Organizativo (Swimlane)»);
     - Pestaña `Estilo & Apariencia` intacta (orientación, colores de fondo/borde/encabezado/textos y tipografía).
  2. Ocultar en `PropertiesPanel.tsx` para `PoolLane`: Modo Presentación, Carril Organizativo, Marco, Link Web, Plazo de Ejecución (SLA), Tiempo de Trabajo (Simulador), Matriz SIPOC y Gestión de Riesgos Operativos. **Sin ejecutar ninguna mutación ni borrado de datos ya cargados.**
  3. Agregar `tests-client/nodePropertiesVisibilityU6.test.ts` verificando que `PoolLane` oculta los 8 bloques ajenos y que `UserTask`, `ServiceTask`, `ManualTask`, `QualityCheckpointEvent`, `SubProcess`, `StartEvent`, `EndEvent` y `ExclusiveGateway` conservan intacta su visibilidad actual.
- **Otras pantallas / exportaciones que usan este código:**
  - Únicamente el panel lateral/inferior `PropertiesPanel` del editor de procesos.
  - No afecta `SwimlaneNode` (modal inline del carril), `ManageLanesModal`, Organigramas, Manual PDF, Word, Excel, PNG ni proyectos guardados.
- **Versionado previsto:** PATCH **`3.15.42`** (`V 03.15.42`) · `PST-187` *(en lote consolidado con Ajustes 11, 12 y 13)*.

---

### 5.12. Diagnóstico Técnico — Ajuste 11: Modal «Nuevo Proyecto» desplazable en pantallas bajas (`PST-188` · `V 3.15.42`)

- **Estado:** ✅ **Implementado (`V 3.15.42`)**.
- **Archivos involucrados:**
  - `src/components/modals/NewProjectModal.tsx` (`L75–L220`)
- **Causa confirmada en el código:**
  - En `NewProjectModal.tsx:76`, `ps-modal-panel` no declara `flex flex-col max-h-[calc(100dvh-2rem)]` (a diferencia de `NewOrgChartModal.tsx:72`), y en `L97` `<form className="ps-modal-body p-6 space-y-4 text-xs">` no tiene `overflow-y-auto` en viewports `>= 768 px` (como `862×535`, donde no aplica el media query móvil `max-width: 767.98px` de `src/styles/index.css:202`). Además el pie (`Cancelar` / `Crear Proyecto`, `L202`) vive dentro del contenido sin quedar fijo abajo.
  - En `862×535` el modal excede los `535 px`, recorta el encabezado y oculta casi por completo el botón «Crear Proyecto» sin posibilidad de desplazar.
- **Cambio mínimo propuesto:**
  - Aplicar exactamente la misma estructura probada de `NewOrgChartModal.tsx:72–255`:
    1. `ps-modal-panel` con `flex flex-col max-h-[calc(100dvh-2rem)]`.
    2. `ps-modal-header` con `shrink-0`.
    3. `<form className="flex flex-col flex-1 min-h-0">` conteniendo un cuerpo desplazable `<div className="p-6 space-y-4 text-xs overflow-y-auto flex-1 min-h-0 ps-modal-body">` y el pie fijo `<div className="px-6 py-4 border-t border-theme-border bg-theme-surface-subtle flex items-center justify-end space-x-3 shrink-0 ps-modal-footer">`.
- **Otras pantallas afectadas:** únicamente el modal «Nuevo Proyecto» (funciona en escritorio, `862×535` y móvil `390×844`).

---

### 5.13. Diagnóstico Técnico — Ajuste 12: Menú Herramientas por encima del panel inferior en `862 px` (`PST-189` · `V 3.15.42`)

- **Estado:** ✅ **Implementado (`V 3.15.42`)**.
- **Archivos involucrados:**
  - `src/components/layout/Header.tsx` (`L371`, `L621`, `L728`)
- **Causa confirmada en el código:**
  - En `Header.tsx:371`, `<header>` usa **`z-30`**, creando un *stacking context* de nivel `30` que encierra todos sus menús desplegables (aunque el dropdown de Herramientas en `L728` tenga `z-50`).
  - En `862 px` (`layoutMode === 'tablet'`), el panel inferior de Propiedades (`BottomSheet.tsx:148`) es `fixed inset-x-0 bottom-0 z-40`.
  - Como `z-40 > z-30`, el panel inferior cubre y captura los clics sobre las opciones inferiores del menú Herramientas (*Comparar Versiones*, *Navegador de Jerarquías*, *Editar Ficha del Proceso*).
- **Cambio mínimo propuesto:**
  1. Elevar `<header>` en `Header.tsx:371` de `z-30` a **`z-[45]`** (por encima de `BottomSheet` `z-40` y `NewerVersionBanner` `z-40`, y por debajo de todos los modales y drawers `z-50`).
  2. Agregar `max-h-[calc(100dvh-4.5rem)] overflow-y-auto` a los menús desplegables de *Herramientas* (`L728`) y *Vistas* (`L621`) para que en pantallas bajas (`535 px` de alto) todas las opciones sigan siendo accesibles.
- **Otras pantallas afectadas:** barra superior y sus menús desplegables en escritorio y tableta (`862 px`); modales `z-50` intactos por encima.

---

### 5.14. Diagnóstico Técnico — Ajuste 13: Suprimir aviso confuso «Versión más reciente detectada» al guardar versión propia y distinguir Borrador/Congelada (`PST-190` · `V 3.15.42`)

- **Estado:** ✅ **Implementado (`V 3.15.42`)**.
- **Archivos involucrados:**
  - `src/services/processVersionManager.ts` (`L157–L182`: `detectNewerVersionAvailable`, comparación de versión y estado Borrador/Congelada)
  - `src/store/useProjectStore.ts` (`L345–L418`: sincronizar `updatedAt` real del servidor en `saveAsNewVersion` y registrar `selfSavedVersionFileNames`)
  - `src/components/canvas/NewerVersionBanner.tsx` (`L1–L68`: reiniciar `isDismissed` al cambiar de proyecto y mostrar explícitamente etiqueta **Borrador** o **Congelada** y CTA clara)
  - `tests-client/frozenVersionsDiffA5.test.ts` (ampliar pruebas de `detectNewerVersionAvailable`: sin aviso tras guardar versión propia en el borrador, sin ofrecer foto congelada de igual/menor versión al borrador, aviso claro con distinción Borrador/Congelada cuando sí corresponde)
- **Causas confirmadas en el código:**
  1. En `useProjectStore.ts:346–415` (`saveAsNewVersion`), se guarda primero la foto congelada (`frozenSnapshot`) y luego el borrador (`updatedDraft`) usando timestamps locales del navegador (`now` y `now + 10 ms`), pero el servidor (`server/routes/projects.ts:230, 584, 617`) sobreescribe `updated_at = NOW()`. Al refrescar `projectList` sin sincronizar `currentProject.documentControl.updatedAt` con el `updatedAt` real del servidor, cualquier desfase > 1 s entre el reloj del navegador y Postgres hace que `frozenSnapshot.updatedAt > currentProject.updatedAt + 1000`.
  2. `detectNewerVersionAvailable` (`processVersionManager.ts:157–182`) no distingue si el proyecto actual es el **Borrador** y el candidato es una **instantánea congelada** de igual o menor versión (`v1.1` congelada frente al borrador `v1.1`), ni ignora instantáneas recién guardadas por el propio usuario. Así ofrece «Cargar Última Versión» hacia la versión congelada (solo lectura), y al abrirla vuelve a ofrecer volver al borrador.
  3. `NewerVersionBanner.tsx:38–52` nunca indica si el candidato es **Borrador** o **Congelada**.
- **Cambio mínimo propuesto:**
  1. En `processVersionManager.ts` (`detectNewerVersionAvailable`): aceptar parámetro opcional `suppressedFileNames?: ReadonlySet<string>` (para fotos recién guardadas por el propio usuario en esta sesión) y aplicar regla semántica clara:
     - Si el proyecto abierto es el **Borrador activo** (`!currentProject.isFrozenVersion`), **no** sugerir una instantánea congelada (`candidate.isFrozenVersion`) cuya versión sea igual o menor a la del borrador actual (`compareVersionStrings(candidate.version, currentVersion) <= 0`).
     - Excluir cualquier `candidate.fileName` contenido en `suppressedFileNames`.
  2. En `useProjectStore.ts` (`saveAsNewVersion`): usar `StorageService.saveProjectDetailed` para tomar el `updatedAt` real devuelto por el servidor al actualizar `updatedDraft`, y registrar `safeFrozenFileName` en `selfSavedSnapshotFileNames` (que se pasa a `detectNewerVersionAvailable` y se limpia al cambiar de proyecto). El usuario permanece editando en el borrador sin ver el aviso.
  3. En `NewerVersionBanner.tsx`: resetear `isDismissed` al cambiar `currentProject.fileName` y mostrar explícitamente una etiqueta visual **`Borrador`** o **`Congelada`** junto a `v{version}` (y texto de botón acorde: `Abrir Borrador` vs `Cargar Versión Congelada`).
  4. Sumar pruebas unitarias en `tests-client/frozenVersionsDiffA5.test.ts`.
- **Versionado previsto del lote completo (Ajustes 10, 11, 12 y 13):** PATCH **`3.15.42`** (`V 03.15.42`) · `PST-187`, `PST-188`, `PST-189`, `PST-190`.

#### 5.14.1. Cierre Ajuste 13 — Restablecer permisos y candado de edición (`POST /api/locks`) en todas las vías de apertura/creación de proyectos (`PST-191` · `V 3.15.43`)

- **Estado:** ✅ **Implementado (`V 3.15.43`)**.
- **Archivos involucrados:**
  - `src/store/useProjectStore.ts` (`openProject` `L158–L197`, `createNewProject` `L199–L273`)
  - `src/store/useAuthStore.ts` (`acquireCanvasLock` `L191–L245`: liberar candado previo de otro archivo antes de adquirir el nuevo)
  - `src/components/dashboard/ProjectDashboard.tsx` (`handleOpen` `L72`: indicar `lockAlreadyResolved: true` para evitar doble `POST /api/locks`)
  - `src/components/orgchart/OrgChartPropertiesPanel.tsx` (`handleOpenLinkedProject` `L201`: indicar `lockAlreadyResolved: true`)
  - `src/components/modals/CommandPaletteModal.tsx` (`L212`: pasar a `CANVAS` solo si `openProject` devolvió `true`)
  - `tests-client/frozenVersionsDiffA5.test.ts` (pruebas de Caso 1: abrir congelada -> abrir borrador adquiere candado y restaura `EDITOR`, y si hay conflicto mantiene `READ_ONLY` con aviso; Caso 2: abrir congelada -> crear proyecto nuevo adquiere candado y restaura `EDITOR`)
- **Causa confirmada en el código (hipótesis 100 % validada):**
  1. `useProjectStore.ts:169–180` (`openProject`) **solo tiene rama de bajada a solo lectura**: cuando abre un proyecto `isProcessReadOnly` (congelado/aprobado/vigente) fija `useAuthStore.setState({ currentCanvasPermission: 'READ_ONLY', activeCanvasLock: null })`, pero cuando luego abre un **borrador editable**, nunca vuelve a invocar `acquireCanvasLock` ni restablece `currentCanvasPermission`.
  2. `useProjectStore.ts:199–273` (`createNewProject`) guarda el nuevo proyecto y actualiza `currentProject`, pero **nunca invoca `acquireCanvasLock`** ni restablece `currentCanvasPermission`, heredando el `'READ_ONLY'` residual si antes se había abierto una versión congelada.
  3. **Auditoría completa de todas las vías de apertura/creación:**
     - **Listado e Historial («Cargar»)** (`ProjectDashboard.tsx:66-72`): llama `acquireCanvasLock` + `openProject` → OK.
     - **Aviso («Abrir Borrador»)** (`NewerVersionBanner.tsx:36`): solo llama `openProject` → **FALLA (Caso 1)**.
     - **Crear «Nuevo Proyecto»** (`NewProjectModal.tsx:47` → `createNewProject`): no llama `acquireCanvasLock` → **FALLA (Caso 2)**.
     - **Importar JSON** (`ProjectDashboard.tsx:128`): solo llama `openProject` → **FALLA**.
     - **Buscador (`Ctrl+K`)** (`CommandPaletteModal.tsx:212`): solo llama `openProject` → **FALLA**.
     - **Tour interactivo** (`InteractiveTourOverlay.tsx:121`): solo llama `openProject` → **FALLA**.
     - **Duplicar** (`ProjectDashboard.tsx:101`): solo crea la copia en el listado (al abrirla pasa por `handleOpen`) → OK.
     - **Abrir proceso desde Organigrama** (`OrgChartPropertiesPanel.tsx:196-201`) y **Nueva revisión desde aprobado** (`useProjectStore.ts:550`): llaman `acquireCanvasLock` → OK.
- **Cambio mínimo propuesto (sin tocar `NewerVersionBanner.tsx` ni sus textos):**
  1. **Centralizar la resolución de permisos y candado en `openProject` (`useProjectStore.ts`):** si el proyecto abierto NO es de solo lectura (`!isProcessReadOnly(project)`), existe sesión activa (`currentUser`) y el llamador no pasó `lockAlreadyResolved: true`, invocar `await useAuthStore.getState().acquireCanvasLock(fileName, { ...project.documentControl, isFrozenVersion: project.isFrozenVersion, status: project.documentControl.status })`.
     - Si `!lockResult.allowed`: avisar y cancelar la apertura (`return false`).
     - Si otra persona está editando el borrador (`lockResult.permission === 'READ_ONLY'` y `lockResult.message`): mantener `READ_ONLY`, conservar `concurrencyConflictNotice` y mostrar la notificación de advertencia.
     - Si está libre y el usuario tiene permiso `EDITOR`: adquiere `POST /api/locks` y restablece `currentCanvasPermission: 'EDITOR'`.
  2. **Adquirir candado en `createNewProject` (`useProjectStore.ts`):** tras guardar el nuevo proyecto en el servidor, si hay `currentUser`, invocar `await useAuthStore.getState().acquireCanvasLock(fileName, { ...newProject.documentControl, isFrozenVersion: false, status: 'DRAFT' })` y limpiar `selfSavedSnapshotFileNames: []`.
  3. **Liberar candado previo al cambiar de archivo en `acquireCanvasLock` (`useAuthStore.ts`):** si había un `activeCanvasLock` sobre otro `projectFileName`, liberarlo antes de pedir el nuevo candado.
  4. Pasar `{ lockAlreadyResolved: true }` desde `ProjectDashboard.handleOpen` y `OrgChartPropertiesPanel.handleOpenLinkedProject` para no duplicar peticiones, y chequear `if (ok)` en `CommandPaletteModal.tsx:212`.
  5. Agregar tests unitarios en `tests-client/frozenVersionsDiffA5.test.ts` cubriendo Caso 1 (normal y con conflicto de otro editor), Caso 2 (nuevo proyecto tras versión congelada) y liberación de candado anterior.
- **Versionado previsto:** PATCH **`3.15.43`** (`V 03.15.43`) · `PST-191`.

---

### 5.15. Diagnóstico Técnico — Mejoras menores sobre `V 03.15.43`: Desduplicación de `POST`/`DELETE /api/locks` y etiqueta Borrador/Congelada en Buscador `Ctrl+K` (`PST-192` · `V 3.15.44`)

- **Estado:** ✅ **Implementado (`V 3.15.44`)**.
- **Archivos involucrados:**
  - `src/services/presenceService.ts` (`L12–L135`: reemplazar booleano `isCurrentlyLockedByMe` por `lockedProjectFileName: string | null`, exponer `syncLockState(...)` y limpiar estado sincrónicamente antes del `await`)
  - `src/store/useAuthStore.ts` (`L165–L268`: invocar `PresenceService.syncLockState(...)` al adquirir y liberar candados)
  - `src/components/modals/CommandPaletteModal.tsx` (`L207–L216`, `L345–L356`: etiqueta visual `Borrador` / `Congelada` y búsqueda por estado en los resultados de procesos)
  - `tests-client/frozenVersionsDiffA5.test.ts` (pruebas de 1 solo `POST /api/locks` por apertura y 1 solo `DELETE /api/locks` al cambiar de versión, más etiquetas `Borrador`/`Congelada` en buscador)
- **Causas confirmadas en el código:**
  1. **Dos `POST /api/locks` por apertura (200–550 ms de separación):**
     - **POST #1:** `useAuthStore.acquireCanvasLock` (`useAuthStore.ts:234`) llama a `ConcurrencyLockService.acquireLock(fileName, user)` y activa `PresenceService.setLockEligibility(true)` (`L220`), pero **no informa a `PresenceService`** que el candado ya fue adquirido (`isCurrentlyLockedByMe` queda en `false`).
     - **POST #2:** Al actualizarse `currentProject.fileName` / `activeView = 'CANVAS'`, el `useEffect` de `App.tsx:124–138` dispara `PresenceService.startPresenceHeartbeat(...)`, que ejecuta `sendPresencePing` inmediatamente (`presenceService.ts:63`) y, al ver `!this.isCurrentlyLockedByMe` (`L123`), vuelve a llamar a `ConcurrencyLockService.acquireLock(...)`.
  2. **Tres `DELETE /api/locks` al cambiar de versión:**
     - **DELETE #1:** `openProject` (`useProjectStore.ts:174`) o `acquireCanvasLock` (`useAuthStore.ts:198`) libera el candado del borrador, pero `PresenceService.isCurrentlyLockedByMe` sigue en `true`.
     - **DELETE #2:** El cleanup del `useEffect` de `App.tsx:136` llama `stopPresenceHeartbeat(user, prevFileName)` (`presenceService.ts:82`), que dispara un segundo `DELETE` y recién baja `isCurrentlyLockedByMe = false` **después** del `await`.
     - **DELETE #3:** En el mismo tick de React, el nuevo `useEffect` (`App.tsx:133`) llama a `startPresenceHeartbeat(...)`, cuya primera línea (`presenceService.ts:59`) vuelve a llamar a `this.stopPresenceHeartbeat()` mientras el `await` anterior todavía no terminó (`isCurrentlyLockedByMe` aún es `true`), enviando el tercer `DELETE`.
  3. **Buscador rápido (`Ctrl+K`) sin distinguir Borrador vs Congelada:**
     - `CommandPaletteModal.tsx:207–215` arma el título solo con `documentTitle`, `documentCode` y `version`, sin mostrar `Borrador` ni `Congelada`.
- **Cambio mínimo propuesto (sin tocar modo edición tras congelada ni textos del aviso):**
  1. **Sincronización exacta de estado del candado en `PresenceService` + `useAuthStore`:**
     - En `PresenceService`, trackear `lockedProjectFileName: string | null` con `syncLockState(fileName: string | null)`.
     - En `useAuthStore`: sincronizar `PresenceService.syncLockState(projectFileName)` tras adquirir el candado y `PresenceService.syncLockState(null)` **antes** de liberar en `releaseCanvasLock`, `acquireCanvasLock` (cambio de archivo / solo lectura / conflicto) y `logout`.
     - En `PresenceService.sendPresencePing`: solo pedir `acquireLock` si `this.lockedProjectFileName !== activeProjectFileName`.
     - En `PresenceService.stopPresenceHeartbeat`: capturar `const toRelease = this.lockedProjectFileName` y fijar **`this.lockedProjectFileName = null` sincrónicamente antes del `await`** (y en `startPresenceHeartbeat` no disparar `stopPresenceHeartbeat` redundante sobre un archivo ya liberado).
     - Conserva intactos el heartbeat periódico (60 s), la liberación por inactividad (> 5 min) y la liberación al salir (`beforeunload`/`pagehide`).
  2. **Etiqueta `Borrador` / `Congelada` en `CommandPaletteModal.tsx`:**
     - Usar `resolveVersionKindLabel(p)` para mostrar la píldora **`Borrador`** o **`Congelada`** junto a cada proceso en `Ctrl+K` (y sumar el término a `keywords`).
  3. **Tests unitarios (`tests-client/frozenVersionsDiffA5.test.ts`):**
     - Verificar que abrir un proyecto + ejecutar `startPresenceHeartbeat` produce **exactamente 1 `POST /api/locks`**, que cambiar a una versión congelada (con `releaseCanvasLock` + cleanup + nuevo `startPresenceHeartbeat`) produce **exactamente 1 `DELETE /api/locks`**, y que `resolveVersionKindLabel` distingue Borrador/Congelada.
- **Versionado previsto:** PATCH **`3.15.44`** (`V 03.15.44`) · `PST-192`.

#### 5.15.1. Cierre candado desde el listado (eliminar `DELETE` + segundo `POST` al pasar de Dashboard a Lienzo) y búsqueda multi-término en `Ctrl+K` (`PST-193` · `V 3.15.45`)

- **Estado:** ✅ **Implementado (`V 3.15.45`)**.
- **Archivos involucrados:**
  - `src/services/presenceService.ts` (`L90–L95`: `stopPresenceHeartbeat`)
  - `src/components/modals/CommandPaletteModal.tsx` (`L289–L299`: búsqueda por todos los términos separados por espacio)
  - `tests-client/frozenVersionsDiffA5.test.ts` (cubrir apertura desde Dashboard -> `stopPresenceHeartbeat(user, null)` + `startPresenceHeartbeat(user, file)` => exactamente 1 `POST` y 0 `DELETE`; salir al listado => 1 `DELETE`; cambiar proyecto A->B => 1 `DELETE` + 1 `POST`; unload => 1 `DELETE`)
- **Causa confirmada en el código (hipótesis 100 % validada):**
  1. En el listado (`activeView === 'DASHBOARD'`), el efecto de `App.tsx:130–137` registra su cleanup con `activeProjectFileName = null`: `PresenceService.stopPresenceHeartbeat(currentUser, null)`.
  2. Al abrir un proyecto desde el listado («Cargar», clic en tarjeta o «Nuevo Proyecto»), `acquireCanvasLock(fileX)` envía **POST #1** (`0 ms`) y sincroniza `lockedProjectFileName = fileX`.
  3. Luego React cambia `activeView` a `'CANVAS'` y ejecuta primero el cleanup del efecto anterior del listado: `stopPresenceHeartbeat(currentUser, null)`.
  4. En `src/services/presenceService.ts:91–95`:
     ```ts
     const targetProject = activeProjectFileName !== undefined ? activeProjectFileName : this.activeProjectFileNameRef;
     const shouldReleaseLock = Boolean(
       targetUser &&
         this.lockedProjectFileName &&
         (!targetProject || this.lockedProjectFileName === targetProject)
     );
     ```
     Como `targetProject` es `null`, la condición `!targetProject` daba **`true`** y soltaba el candado recién adquirido (`DELETE /api/locks/fileX`, ~411 ms), haciendo que inmediatamente después `startPresenceHeartbeat(currentUser, fileX)` volviera a pedirlo (**POST #2**, ~419 ms).
  5. En `CommandPaletteModal.tsx:289–299`, el filtro buscaba `query` como una sola subcadena contigua, por lo que `"Compras congelada"` no coincidía al quedar `PRC-XXXX v1.1` en el medio.
- **Cambio mínimo propuesto (sin tocar etiquetas de `Ctrl+K`, modo Editor ni textos del aviso):**
  1. En `src/services/presenceService.ts:91–95`: exigir `targetProject` no nulo para liberar (`Boolean(targetUser && targetProject && this.lockedProjectFileName && this.lockedProjectFileName === targetProject)`). Así:
     - Cleanup del listado (`activeProjectFileName = null`): nunca libera ningún candado → **1 solo `POST` y 0 `DELETE`** al abrir desde el listado o crear proyecto nuevo.
     - Salir al listado (`Header` o `Ctrl+K`): **1 solo `DELETE`**.
     - Pasar de proyecto A a B: **1 `DELETE` (A) y 1 `POST` (B)**.
     - Cerrar pestaña (`beforeunload`/`pagehide`, pasa `activeProjectFileNameRef = fileX`): **1 solo `DELETE` (`keepalive: true`)**.
     - Heartbeat (60 s) e inactividad (> 5 min): sin cambios.
  2. En `src/components/modals/CommandPaletteModal.tsx:289–299` (opcional pedido): dividir `q` por espacios (`q.split(/\s+/).filter(Boolean)`) y verificar que todos los términos aparezcan en `title + category + keywords`, permitiendo búsquedas combinadas como `"Compras congelada"`.
  3. Ampliar `tests-client/frozenVersionsDiffA5.test.ts` verificando la secuencia exacta Dashboard → Abrir proyecto (1 `POST`, 0 `DELETE`), salir al listado (1 `DELETE`) y cierre de pestaña (1 `DELETE`).
- **Versionado previsto:** PATCH **`3.15.45`** (`V 03.15.45`) · `PST-193`.

#### 5.15.2. Cierre definitivo de candados desde listado y transición `C → A` (`PST-194` · `V 3.15.46`)

- **Estado:** ✅ **Implementado (`V 3.15.46`)**.
- **Archivos involucrados:**
  - `src/App.tsx` (`L124–L138`: depender de `activeProjectFileName` y `activeProjectTitle` calculados antes del `useEffect`, no de `currentProject?.fileName` cuando `activeView !== 'CANVAS'`)
  - `src/services/presenceService.ts` (`L65–L85` y `L130–L150`: `startPresenceHeartbeat` no suelta candados de transiciones con `nextFileName = null`; `sendPresencePing` verifica vigencia tras `await acquireLock`)
  - `src/store/useAuthStore.ts` (`L196–L204`: bajar `PresenceService.setLockEligibility(false)` antes de liberar el candado anterior durante `acquireCanvasLock`)
  - `tests-client/frozenVersionsDiffA5.test.ts` (prueba automática completa de la secuencia pedida: abrir A → listado → abrir B → listado → crear C → Ctrl+K a A, incluyendo render intermedio en listado y ping durante transición `C → A`)
- **Causas confirmadas en el código:**
  1. **Por qué abrir `B` o crear `C` desde el listado enviaba `POST(0 ms) → DELETE(~430 ms) → POST(~440 ms)`:**
     - En `App.tsx:138`, el `useEffect` de presencia dependía de `[currentUser, activeView, currentProject?.fileName, currentProject?.documentControl.documentTitle]`, incluso cuando `activeView === 'DASHBOARD'` (`activeProjectFileName === null`).
     - Al abrir `B` (`ProjectDashboard.tsx:66-75`) o crear `C` (`NewProjectModal.tsx:47-58`), primero `acquireCanvasLock` tomaba el candado (**POST #1**, `lockedProjectFileName = B/C`) y luego `openProject` / `createNewProject` actualizaba `currentProject` en memoria **antes** de `setActiveView('CANVAS')` (en `createNewProject`, incluso ~230 ms antes por `await refreshProjectList()`).
     - Ese render intermedio (`currentProject.fileName` cambiaba de `A` a `B/C` mientras `activeView` seguía en `'DASHBOARD'`) re-disparaba `App.tsx:133` llamando `startPresenceHeartbeat(user, null, null)`.
     - En `presenceService.ts:74–78`, `if (prevLocked && prevLocked !== nextFileName)` veía `B !== null` y ejecutaba `releaseLock(B)` (**DELETE**), y al pasar luego a `activeView = 'CANVAS'` `startPresenceHeartbeat(user, B)` volvía a pedirlo (**POST #2**). Al reabrir el mismo proyecto `A`, `currentProject.fileName` no cambiaba y el render intermedio no disparaba el efecto.
  2. **Por qué al pasar con `Ctrl+K` de `C` a `A` pudo salir `DELETE(C) → POST(C) → POST(A)`:**
     - En `useAuthStore.ts:196–200`, `acquireCanvasLock(A)` liberaba `C` y ponía `PresenceService.syncLockState(null)`, pero dejaba **`PresenceService.lockEligible = true`** durante los ~150–400 ms del `await getEffectivePermission(A)`. Si el intervalo de 25 s de `sendPresencePing(user, C)` disparaba justo en esa ventana, veía `lockEligible === true && lockedProjectFileName !== C` y volvía a ejecutar `POST /api/locks/C` antes de que `A` terminara de abrirse, dejando `C` bloqueado en el servidor.
- **Cambio mínimo propuesto (sin tocar el buscador `Ctrl+K`, el modo Editor ni los textos del aviso):**
  1. En `App.tsx:124–138`: derivar `activeProjectFileName` y `activeProjectTitle` antes del `useEffect` y usar `[currentUser, activeProjectFileName, activeProjectTitle]` como dependencias (así cambiar `currentProject` en memoria mientras estás en el listado no dispara el efecto con `null`).
  2. En `presenceService.ts:73–79`: quitar el `releaseLock` dentro de `startPresenceHeartbeat` (la liberación al salir o cambiar de proyecto corresponde únicamente a `releaseCanvasLock`, `acquireCanvasLock`, `stopPresenceHeartbeat(user, prevFile)` para el proyecto que se deja y la inactividad > 5 min).
  3. En `useAuthStore.ts:196–200`: llamar `PresenceService.setLockEligibility(false)` + `PresenceService.syncLockState(null)` **antes** de liberar el candado anterior en `acquireCanvasLock`, cerrando la ventana de re-adquisición de `C` durante `C → A` (y en `sendPresencePing`, si el proyecto activo cambió durante el `await acquireLock`, liberar inmediatamente el candado obsoleto).
  4. Agregar test automático en `tests-client/frozenVersionsDiffA5.test.ts` ejecutando la secuencia exacta: **abrir A → listado → abrir B → listado → crear C → Ctrl+K a A** (con ping de presencia durante la transición `C → A`).
- **Versionado previsto:** PATCH **`3.15.46`** (`V 03.15.46`) · `PST-194`.

---

## 6. Nuevos Desarrollos (En dos entregas separadas)

### 6.1. Entrega 1 — Vista de Lista en Proyectos y Organigramas (`PST-195` · `V 3.16.0`)

- **Estado:** ✅ **Implementado (`V 3.16.0`)** *(esperando confirmación del usuario antes de iniciar la Entrega 2)*.
- **Archivos nuevos:**
  - `src/utils/dashboardListView.ts`: persistencia segura en `localStorage` con fallback a `'cards'` (claves separadas `ps_projects_view_mode` y `ps_orgcharts_view_mode`), ordenamiento puro para Proyectos (`code`, `title`, `author`, `nodes`, `leadTime`, `updatedAt`) y Organigramas (`code`, `title`, `status`, `units`), y helpers de etiquetas/formato compartidos.
  - `src/components/common/ViewModeToggle.tsx`: selector accesible «Tarjetas / Lista» (`role="group"`, `aria-label`, `aria-pressed`, operable con teclado).
  - `src/components/dashboard/ProjectListView.tsx`: tabla densa de Proyectos (10 columnas exactas, filas `<= 56 px` en escritorio con `truncate` + `title`, ordenamiento por encabezados con flecha y `aria-sort`, clic en fila/título abre sin dispararse en botones de acción, `Abrir` visible + menú `⋯` con las mismas acciones y permisos que `ProjectCard`, indicador `N versiones` desplegable debajo con el mismo historial y botón `Cargar`, y vista compacta de 2 líneas en `< 768 px` sin scroll horizontal).
  - `src/components/orgchart/OrgChartListView.tsx`: tabla densa de Organigramas (7 columnas exactas, filas `<= 56 px`, ordenamiento por código/nombre/estado/unidades con `aria-sort`, clic en fila/nombre abre sin dispararse en acciones, `Abrir` visible + menú `⋯` con las mismas acciones y permisos que las tarjetas, y vista compacta de 2 líneas en `< 768 px` sin scroll horizontal).
  - `tests-client/dashboardListView.test.ts`: pruebas unitarias de `localStorage` seguro (incluido fallo silencioso), ordenamiento de Proyectos y Organigramas en ambos sentidos y conteo idéntico entre vistas.
- **Archivos modificados (sin tocar `ProjectCard.tsx`, sin duplicar acciones/permisos y sin alterar endpoints ni candados):**
  - `src/components/dashboard/ProjectDashboard.tsx`: agrega `ViewModeToggle` junto al buscador, conserva `searchTerm` y los mismos handlers (`handleOpen`, `handleDuplicate`, `handleDelete`, modales de participantes y edición) sin recargar datos del servidor al alternar vista, y renderiza `ProjectListView` o la grilla existente de `ProjectCard` (intacta).
  - `src/components/orgchart/OrgChartDashboard.tsx`: agrega `ViewModeToggle` junto al buscador, reutiliza los mismos handlers (`handleOpen`, `duplicateOrgChart`, `handleExportJson`, `handleDelete`) y permisos (`canCreate`, `canDelete`), sin recargar al cambiar de vista, manteniendo intacta la grilla de tarjetas por defecto.
- **Versionado previsto:** MINOR **`3.16.0`** (`V 03.16.00`) · `PST-195` (nueva funcionalidad retrocompatible `feat`).

#### 6.1.1. Ajustes de presentación de la Vista de Lista (`PST-196` · `V 3.16.1`)

- **Estado:** ✅ **Implementado (`V 3.16.1`)** *(sin empezar la Entrega 2)*.
- **Archivos involucrados:**
  - `src/utils/dashboardListView.ts`: helper puro `computeFloatingMenuPosition(...)` (abre hacia arriba si no entra abajo, limita `maxHeight` con scroll interno si no entra en ningún lado, margen `8 px` en los 4 bordes) y `formatListDateShort` (`DD/MM/AA HH:mm`) + `formatListDateLong` (para `title`).
  - `src/components/common/FloatingActionMenu.tsx`: menú flotante reutilizable que mide su alto real con `useLayoutEffect`, posiciona sin `transform`/`animate-fadeIn` (que antes pisaba `translateY(-100%)`), mantiene margen de `8 px` y cierra al desplazar la página o redimensionar (sin cerrarse al desplazar el propio menú).
  - `src/components/dashboard/ProjectListView.tsx`: redistribución exacta de anchos para las 10 columnas a `1149 px` sin scroll horizontal (`Código` completo incluso `PRC-001-2026`, `Versión y estado` en 2 líneas compactas sin encimarse con `Mi permiso`, fecha corta `DD/MM/AA HH:mm` con fecha larga en `title`, botón `⋯` completo dentro del borde derecho, filas `<= 56 px`, y fila móvil `< 768 px` estricta de 2 líneas).
  - `src/components/dashboard/ProjectDashboard.tsx`: ajuste leve de padding horizontal en vista de lista (`md:px-6`) para garantizar las 10 columnas sin scroll horizontal a `1149 px`.
  - `src/components/orgchart/OrgChartListView.tsx`: adopción de `FloatingActionMenu` y área táctil de `44 px` para `Abrir` y `⋯` en móvil `< 768 px`.
  - `tests-client/dashboardListView.test.ts`: pruebas de posicionamiento del menú flotante (arriba, abajo, clamp con `maxHeight` y márgenes de `8 px`) y formato de fecha corta/larga.
- **Versionado previsto:** PATCH **`3.16.1`** (`V 03.16.01`) · `PST-196`.

#### 6.1.2. Portal sin margen en menú «⋯» y ajustes móviles (`PST-197` · `V 3.16.2`)

- **Estado:** ✅ **Implementado (`V 3.16.2`)** *(sin empezar la Entrega 2)*.
- **Causa confirmada del punto 1:** `ProjectDashboard.tsx` (`space-y-4`, `margin-top: 16px`) y `OrgChartDashboard.tsx` (`space-y-6`, `margin-top: 24px`) inyectaban `margin-top` al `<FloatingActionMenu />` porque `ProjectListView` y `OrgChartListView` devolvían un fragmento `<>...</>`, haciendo del menú un hijo directo del contenedor con `space-y-*`.
- **Archivos involucrados:**
  - `src/components/common/FloatingActionMenu.tsx`: renderizado mediante `createPortal(..., document.body)` con `margin: 0` (`!m-0`), medición de alto incluyendo bordes verticales y preservación de cierre con `Escape`, clic afuera, scroll, resize y toggle del botón disparador (`anchorEl`).
  - `src/utils/dashboardListView.ts`: helper `formatListDateOnly` (`DD/MM/AA`) y redondeo exacto en `computeFloatingMenuPosition` garantizando `>= 8 px` de margen contra todos los bordes y separación del botón en cualquier fila visible.
  - `src/components/dashboard/ProjectListView.tsx`: en móvil `< 768 px`, fecha completa `DD/MM/AA` en filas con varias versiones (fecha larga en `title`) y área táctil ampliada del botón `N v.` (`40 px` de alto vía padding+margen negativo vertical) sin aumentar la altura de la fila ni invadir «Abrir». Sin tocar columnas ni anchos de escritorio.
  - `src/components/orgchart/OrgChartListView.tsx`: pasa `anchorEl` al portal `FloatingActionMenu`.
  - `tests-client/dashboardListView.test.ts`: barrido completo de todas las filas visibles en `1149×714` y `390×844` más cobertura de `formatListDateOnly`.
- **Versionado previsto:** PATCH **`3.16.2`** (`V 03.16.02`) · `PST-197`.

---

### 6.2. Entrega 2 — Compartir Proyecto por Link de Solo Visualización (`PST-198` · `V 3.17.0`)

- **Estado:** ✅ **Implementado (`V 3.17.0`)**.
- **Objetivo:** permitir que el propietario de un proyecto o un `ADMIN` genere y revoque links públicos de solo visualización (`/compartido/<token>`) para que terceros sin cuenta vean un único proyecto sin poder editar, navegar al resto de la app ni bloquear a quien edita.
- **Migración SQL nueva (sin tocar el formato de proyectos guardados):**
  - `db/migrations/010_project_share_links.sql`: tabla independiente `project_share_links` (`id`, `project_id` FK con `ON DELETE CASCADE`, `share_mode` `'FROZEN' | 'CURRENT'`, `target_file_name`, `target_version`, `token_hash` `CHAR(64) UNIQUE`, `created_by_user_id`, `created_at`, `expires_at`, `revoked_at`) + `GRANT SELECT, INSERT, UPDATE, DELETE TO processtudio_app`. *(Nota operativa: debe ejecutarse una vez en Neon con `neondb_owner`, ya que `processtudio_app` no posee privilegios DDL por diseño).*
- **Archivos nuevos:**
  - `db/migrations/010_project_share_links.sql`: migración idempotente de `project_share_links`.
  - `server/shareAllowlist.ts`: serializador estricto por lista de campos permitidos para la respuesta pública (excluye correos, IDs de usuario, `fileName`, `projectId`, participantes, permisos, otras versiones, `documentationVault`, `linkedOrgChartId`, enlaces externos/subprocesos vinculados a otros proyectos).
  - `server/routes/shareLinks.ts`:
    - `GET /api/projects/:fileName/share-links` (propietario o `ADMIN`)
    - `POST /api/projects/:fileName/share-links` (propietario o `ADMIN`; token criptográfico de 192 bits con `randomBytes(24).toString('base64url')`, almacenado solo como SHA-256 `token_hash` y devuelto una única vez)
    - `DELETE /api/projects/:fileName/share-links/:linkId` (propietario o `ADMIN`; revocación inmediata)
    - `GET /api/public/shared/:token` (público, solo `GET`, rate limit por IP, valida revocación/vencimiento/existencia activa en cada pedido, responde `404` con el mensaje único `"Este link no está disponible"` para inexistente/vencido/revocado/eliminado, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`).
  - `src/services/shareLinkService.ts`: cliente HTTP para administrar links (reutiliza `apiClient`) y consulta pública aislada (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`).
  - `src/components/modals/ShareProjectModal.tsx`: modal de creación/listado/revocación (elige versión congelada —por defecto si existe— o contenido actual con explicación en una línea, vencimiento 7/30/90 días o sin vencimiento, botón «Copiar link», aviso de muestra única y leyenda pública).
  - `src/components/share/PublicSharedProjectView.tsx`: vista pública `/compartido/<token>` aislada (badge «Solo visualización», metadatos básicos, lienzo React Flow de solo lectura reutilizando `NODE_TYPES`/`EDGE_TYPES` + `ExportRenderContext`, pan/zoom/pinch-to-zoom/ajustar a pantalla, panel de detalle del nodo al hacer clic en texto plano seguro; sin edición, paleta, guardado, exportaciones, listado, organigramas, `Ctrl+K`, navegación, `/api/locks` ni `/api/presence`; subprocesos visibles pero sin abrir otros proyectos).
  - `tests/share-links.test.ts`: pruebas end-to-end contra Postgres en memoria (`PGlite`) de permisos, entropía/hash del token, allowlist sin fugas, `FROZEN` vs `CURRENT`, revocación, vencimiento, borrado, rate limit por IP y vigencia del `401` en `/api/projects`, `/api/locks` y `/api/presence`.
- **Archivos existentes a modificar (reutilizando permisos, acciones y componentes existentes):**
  - `vercel.json`: rewrite `/compartido/:token -> /index.html` y headers `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow, noarchive` en `/compartido/:path*`.
  - `server/rateLimit.ts`: agrega bucket `LIMITS.publicShared` por IP.
  - `server/app.ts` y `server/node-adapter.ts`: registra `registerShareLinkRoutes(router)` y soporta headers de respuesta adicionales (`Referrer-Policy`, `X-Robots-Tag`) en `ApiResponse`.
  - `server/routes/projects.ts`: al purgar definitivamente un proyecto de la papelera (`DELETE /trash/:fileName`), limpia sus `project_share_links` junto a `project_members`.
  - `src/App.tsx`: detecta `/compartido/<token>` antes de `initializeAuth` / `initialize` / `PresenceService`, evitando cualquier llamada a `/api/auth`, `/api/projects`, `/api/locks` o `/api/presence`.
  - `src/components/dashboard/ProjectDashboard.tsx`, `ProjectCard.tsx`, `ProjectListView.tsx` y `src/components/layout/Header.tsx`: agregan la acción «Compartir link de visualización» (solo propietario o `ADMIN`, reutilizando `canManageParticipants` y el mismo `ShareProjectModal`).
  - `src/components/canvas/custom-nodes/SubProcessNode.tsx` y `StickyNoteNode.tsx`: respetan `useIsExportRender()` para impedir entrar a subprocesos o editar texto dentro de la vista pública y exportaciones.
  - `tests/helpers.ts`: suma `010_project_share_links.sql` al listado `MIGRATIONS`.
- **Resguardos:** no modifica ni relaja `/api/projects`, `/api/locks` ni `/api/presence`; no altera el formato JSON de proyectos; no toca proyectos reales (`PRC-5354`, `PRC-5355`, `PRC-5356`, `ORG-0003`).
- **Versionado previsto:** MINOR **`3.17.0`** (`V 03.17.00`) · `PST-198` (nueva funcionalidad retrocompatible `feat`).

#### 6.2.1. Correcciones de diagnóstico, manejo de errores y menú de lista (`PST-199` · `V 3.17.1`)

- **Estado:** ✅ **Implementado (`V 3.17.1`)**.
- **Causa del 500 en producción:** las 3 rutas nuevas (`GET/POST /api/projects/:fileName/share-links` y `GET /api/public/shared/:token`) consultan la tabla `project_share_links`, que requiere aplicar `db/migrations/010_project_share_links.sql` en Neon con `neondb_owner` (el rol `processtudio_app` no posee permisos DDL).
- **Archivos involucrados:**
  - `server/router.ts` y `server/routes/shareLinks.ts`: registro estructurado en logs del servidor (`pgCode`, `message`, pista `42P01`/`42501`) enmascarando el token (`/public/shared/[redacted]` y prefijo de hash SHA-256), sin exponer detalles internos al cliente ni enmascarar errores con listas vacías.
  - `src/components/modals/ShareProjectModal.tsx`: separación de estados `loading`, `error` y `ready`; ante fallo muestra «No se pudo cargar la información» + «Reintentar», deshabilita «Crear link de visualización» y no afirma ausencia de versiones congeladas ni links.
  - `src/services/shareLinkService.ts` y `src/components/share/PublicSharedProjectView.tsx`: mantiene «Este link no está disponible» solo para `404`, y para `500`/red muestra «No se pudo cargar en este momento. Probá de nuevo.» con botón «Reintentar» y sin datos del proyecto.
  - `src/components/common/FloatingActionMenu.tsx` y `src/components/dashboard/ProjectListView.tsx`: texto «Compartir link» en el menú «⋯» de lista con `title` y `aria-label` «Compartir link de visualización», sin alterar margen ni posición del portal (`V 03.16.02`).
  - `tests/share-links.test.ts` y `tests-client/shareLinkPath.test.ts`: cobertura de fallo `42P01` sin fuga de token en logs y clasificación de errores `404`/`500`/`0`/`429`.
- **Versionado previsto:** PATCH **`3.17.1`** (`V 03.17.01`) · `PST-199`.

#### 6.2.2. Modo claro completo en vista pública, fecha móvil y confirmación al revocar (`PST-200` · `V 3.17.2`)

- **Estado:** ✅ **Implementado (`V 3.17.2`)**.
- **Archivos involucrados:**
  - `src/services/shareLinkService.ts`: helpers `readPublicShareTheme`, `writePublicShareTheme` (clave independiente `ps_public_share_theme`, nunca toca `procesos_theme_id`, fallback seguro sin `localStorage`) y `getPublicShareThemeColors`.
  - `src/components/share/PublicSharedProjectView.tsx`: aplica `applyThemeToDocument` con las variables completas del tema en `useLayoutEffect` (encabezado, etiquetas, nodos, panel de detalle, controles y pantallas de carga/404/500), agrega botón de tema en pantallas de error y muestra la fecha `DD/MM/AA` en móvil `390 px` (y `DD/MM/AA HH:mm` en escritorio) sin scroll horizontal ni recortes.
  - `src/components/modals/ShareProjectModal.tsx`: confirmación inline obligatoria antes de revocar un link, aclarando que deja de funcionar de inmediato y no se puede reactivar.
  - `tests-client/shareLinkPath.test.ts`: pruebas de persistencia aislada del tema público, fallback sin `localStorage` y paletas completas.
- **Versionado previsto:** PATCH **`3.17.2`** (`V 03.17.02`) · `PST-200`.

#### 6.2.3. Contraste WCAG AA en etiquetas de nodos en modo claro y auto-scroll en revocación (`PST-201` · `V 3.17.3`)

- **Estado:** ✅ **Implementado (`V 3.17.3`)**.
- **Archivos involucrados:**
  - `src/components/canvas/custom-nodes/TaskNode.tsx`, `SubProcessNode.tsx`, `QualityCheckpointNode.tsx`, `TimerBoundaryNode.tsx`, `StartEventNode.tsx`, `EndEventNode.tsx`, `GatewayNode.tsx`: tonos `-800` del mismo color en modo claro (`>= 4.5:1` WCAG AA) para User Task, Service Task, Manual Task, Subproceso, CONTROL, TMR/ESTRICTO, INI, FIN, GTW, PAR, QC y RIESGO, preservando exactamente las clases `dark:*` del modo oscuro.
  - `src/components/modals/ShareProjectModal.tsx`: desplazamiento suave automático del cuerpo del modal (`scrollBodyRef` + `confirmBoxRef`) al pulsar «Revocar» para mostrar completa la confirmación.
  - `tests-client/shareLinkPath.test.ts`: verificación WCAG 2.1 (`>= 4.5:1`) de los 10 pares color/fondo en modo claro.
- **Versionado previsto:** PATCH **`3.17.3`** (`V 03.17.03`) · `PST-201`.

---

#### 6.2.4. Visualización de Subprocesos por Doble Clic en Links Compartidos (`PST-202` · `V 3.18.0`)

- **Estado:** ✅ **Implementado (`V 3.18.0`)**.
- **Objetivo:** permitir que quien abre un link compartido de solo visualización (`/compartido/<token>`) pueda hacer **doble clic sobre un nodo `Subproceso`** (y también abrirlo con un botón táctil en el panel lateral en móvil) para navegar su diagrama interno con la misma estética y barra de migas de pan (`Volver` + ruta de niveles) que en el lienzo principal, sin salir del proyecto compartido ni habilitar edición.
- **Diagnóstico actual en el código:**
  1. En `server/shareAllowlist.ts`, `serializeNodes` descarta `subProcessCanvas` y `compressedSnapshot`, enviando al endpoint público únicamente el nivel raíz del proyecto.
  2. En `src/components/share/PublicSharedProjectView.tsx`, `PublicViewerCanvasInternal` solo muestra `project.nodes` / `project.edges`, no maneja `onNodeDoubleClick` ni pila `subProcessPath`, y el panel lateral muestra un aviso fijo indicando que ningún subproceso puede abrirse.
  3. Por diseño, los subprocesos embebidos (`subProcessCanvas` y `compressedSnapshot`) pertenecen al **mismo proyecto** ya compartido por el link; lo que debe seguir bloqueado en la vista pública son los enlaces externos (`node.data.link` hacia otros sistemas/proyectos) y los campos privados/sensibles filtrados por el allowlist.
- **Hoja de ruta técnica (cambios mínimos propuestos):**
  1. **Backend — serialización recursiva segura en `server/shareAllowlist.ts`:**
     - Serializar `subProcessCanvas` (`nodes` y `edges`) y `compressedSnapshot` (`nodes` e `internalEdges`) en nodos `SubProcess` pasando **recursivamente** por `serializeNodes` y `serializeEdges` con un tope máximo de profundidad (`MAX_SUBPROCESS_DEPTH = 6`) para evitar recursión malformada.
     - Mantener la misma lista blanca estricta en todos los niveles (nunca exponer `link`, `createdByEmail`, IDs de usuarios, `fileName`, `projectId`, `documentationVault` ni `linkedOrgChartId`).
     - Diferenciar explícitamente en `PublicSharedProject`: un `SubProcess` con diagrama interno (`hasInternalDiagram: true` o `subProcessCanvas`/`compressedSnapshot` poblado) vs un `SubProcess` sin lienzo interno que solo referenciaba un enlace externo (`hasExternalSubProcessRef: true`).
  2. **Lógica pura de navegación multinivel (`src/utils/sharedSubProcess.ts`):**
     - Función pura `resolveSharedGraphForPath(project, path)` que resuelve `{ nodes, edges }` para el nivel raíz o cualquier subnivel en `path`, convirtiendo también `compressedSnapshot` si el proyecto guardado usaba formato comprimido (mismo criterio que `getGraphForPath` en `useCanvasStore.ts`).
     - Helper puro `canOpenSharedSubProcess(nodeData)` que indica si un nodo `SubProcess` posee diagrama interno navegable.
  3. **Frontend público (`src/services/shareLinkService.ts` y `src/components/share/PublicSharedProjectView.tsx`):**
     - Extender `PublicSharedProject` / tipos cliente sin alterar el formato guardado de proyectos.
     - Agregar estado local aislado `subProcessPath: SharedSubProcessPathItem[]` dentro de `PublicSharedProjectView`.
     - Capturar `onNodeDoubleClick` en `<ReactFlow>` dentro de `PublicViewerCanvasInternal`:
       - Al hacer doble clic en un `SubProcess` con diagrama interno: entra al subnivel (`subProcessPath.concat(...)`), cierra selección y ejecuta `fitView({ padding: 0.12, duration: 220 })` sobre el nuevo nivel.
       - Al hacer doble clic en un `SubProcess` sin lienzo interno: abre el panel lateral con el detalle (pasos declarados si los tiene y aclaración clara si es solo referencia externa).
       - Al hacer doble clic en un `EndEvent` estando dentro de un subproceso: sube un nivel (`leaveSubProcess`), igual que `ProcessCanvas.tsx`.
     - Renderizar barra flotante de **migas de pan solo lectura** arriba a la izquierda cuando `subProcessPath.length > 0` (al estilo de `SubProcessBreadcrumbs.tsx`: botón **«Volver»**, raíz del proceso `P01`, separadores y clic en cada nivel para saltar hacia atrás), adaptada a tema claro/oscuro y móvil `390 px`.
     - En el panel de detalle lateral al seleccionar un `SubProcess` navegable (por un clic): mostrar botón **«Abrir subproceso»** (facilitando el acceso en celulares/tablets donde el doble clic no es natural) junto con la nota de que sigue en modo solo visualización.
     - Tecla `Escape`: si hay un nodo seleccionado cierra primero el panel; si no hay panel abierto y está dentro de un subproceso, opcionalmente mantiene o vuelve vía botón **«Volver»** para no sorprender al usuario.
  4. **Pruebas automatizadas:**
     - `tests/share-links.test.ts`: verificar que el endpoint público `/api/public/shared/:token` devuelve nodos/conexiones internas de `subProcessCanvas` sanitizadas por allowlist, mientras sigue bloqueando campos privados (`link` externo, emails, `authorName`, `documentationVault`, `projectId`) dentro del subproceso y en niveles anidados, y corta por profundidad máxima.
     - `tests-client/sharedSubProcess.test.ts`: pruebas unitarias de `resolveSharedGraphForPath` (raíz, 1 nivel, 2 niveles anidados, `compressedSnapshot` y retroceso por breadcrumb) y `canOpenSharedSubProcess`.
- **Resguardos:**
  - **Sin migraciones SQL** y **sin cambios en el formato JSON de proyectos** (`03.15.00`).
  - No altera `ProcessCanvas.tsx`, `useCanvasStore.ts` ni exportaciones PNG/SVG/PDF (`ExportRenderContext` sigue ocultando el botón `[+]` editable en `SubProcessNode.tsx`).
  - Mantiene 100 % el aislamiento del link público (cero llamadas a `/api/projects`, `/api/locks` o `/api/presence`).
- **Versionado previsto al implementar:** MINOR **`3.18.0`** (`V 03.18.00`) · `PST-202` (`feat` retrocompatible) + actualización de `CHANGELOG.md`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` y push automático tras `npm run build` y `npm test`.

---

#### 6.2.5. Consultar y Copiar Links Compartidos ya Creados (`PST-203` · `V 3.19.0`)

- **Estado:** ✅ **Implementado (`V 3.19.0`)**. *(Requiere aplicar `db/migrations/011_project_share_links_token_encrypted.sql` en Neon con `neondb_owner`).*
- **Objetivo:** permitir que el propietario del proyecto o un `ADMIN` pueda volver a **consultar, copiar y abrir** un link compartido activo desde la lista «Links creados» en `ShareProjectModal` sin tener que revocarlo y crear uno nuevo.
- **Diagnóstico actual en el código:**
  1. Actualmente `db/migrations/010_project_share_links.sql` solo almacena `token_hash CHAR(64)` (hash SHA-256 unidireccional, matemáticamente irreversible).
  2. Por esa razón, `GET /api/projects/:fileName/share-links` no puede reconstruir la URL original y `ShareProjectModal.tsx` solo ofrece «Revocar» en cada fila de «Links creados», avisando que el link se muestra una única vez al crearlo.
  3. **Aclaración sobre links previos (ej. el creado el `28/12/26 10:26`):** los links generados antes de este cambio solo guardaron su SHA-256 en la base y no pueden recuperarse retroactivamente; la interfaz lo informará con claridad para esos links previos, mientras que **todos los links nuevos** quedarán cifrados en reposo para poder consultarlos en cualquier momento y desde cualquier dispositivo.
- **Hoja de ruta técnica:**
  1. **Base de datos — Migración `db/migrations/011_project_share_links_token_encrypted.sql` (idempotente):**
     - `ALTER TABLE project_share_links ADD COLUMN IF NOT EXISTS token_encrypted TEXT NULL;`
     - Mantiene intactos los registros existentes (`token_encrypted` queda `NULL` en links heredados) y **no modifica** la tabla `projects` ni el formato JSON guardado.
     - *(Nota operativa: requiere aplicarse una vez en Neon con `neondb_owner`, igual que la migración `010`; también se registra en `tests/helpers.ts`).*
  2. **Backend — cifrado en reposo AES-256-GCM y endpoint autorizado de consulta:**
     - `server/config.ts`: derivar clave de 32 bytes `shareLinkEncryptionKey` usando `deriveKey` (reutilizando `SHARE_LINK_ENCRYPTION_KEY` si existe o `deriveKey('processtudio:share-link-token:v1:' + sessionSecret)` para no exigir nuevas variables obligatorias en Vercel).
     - `server/routes/shareLinks.ts`:
       - En `POST /api/projects/:fileName/share-links`: además de guardar `token_hash` (para lookup público rápido), cifrar el token con `encryptSecret(ctx.config.shareLinkEncryptionKey, token)` (`enc:v1:...` AES-256-GCM) en `token_encrypted` (nunca en texto plano en la BD).
       - En `GET /api/projects/:fileName/share-links`: mantener fuera del listado los tokens y `token_hash`, devolviendo únicamente `canReveal: Boolean(r.token_encrypted && status === 'ACTIVE')` en cada `ShareLinkSummary`.
       - Nuevo endpoint **`GET /api/projects/:fileName/share-links/:linkId/url`** restringido estrictamente a propietario del proyecto y `ADMIN` (`canManageProject`), verificando que el link pertenezca al `project_id`, no esté revocado ni vencido y tenga `token_encrypted`. Descifra con `decryptSecret`, valida `sha256Hex(token) === token_hash` (manejo seguro ante fallo/rotación de clave), registra auditoría `PROJECT_SHARE_LINK_REVEALED` y devuelve `{ ok: true, sharePath: '/compartido/' + token }`.
  3. **Frontend (`src/services/shareLinkService.ts` y `src/components/modals/ShareProjectModal.tsx`):**
     - `ShareLinkService.getLinkUrl(fileName, linkId)` consulta `GET /api/projects/:fileName/share-links/:linkId/url`.
     - En **«Links creados»** (`ShareProjectModal.tsx`):
       - Para links activos con `canReveal === true`: agregar botones **«Ver link»** (consulta bajo demanda y despliega el campo de lectura de URL completa con botón **«Abrir»** en nueva pestaña y **«Copiar»**) y acceso rápido **«Copiar»** en la misma tarjeta (con confirmación visual `¡Copiado!`).
       - Para links activos heredados (`canReveal === false`, creados antes de esta versión): mostrar nota clara *«Link previo sin copia cifrada: por seguridad solo se guardó su hash. Si lo perdiste, revocalo y creá uno nuevo.»*.
       - Actualizar el texto informativo de creación aclarando que el propietario y administradores pueden volver a consultar los links nuevos desde «Links creados».
  4. **Pruebas automatizadas:**
     - `tests/share-links.test.ts`: validar que en BD sigue guardándose `token_hash` + `enc:v1:...` (nunca el token en claro), que `GET /share-links` no expone el token en el listado, que `GET /share-links/:linkId/url` solo permite propietario y `ADMIN` (`401`/`403`/`404` al resto y ante link revocado/vencido/de otro proyecto), y que los links heredados (`token_encrypted IS NULL`) devuelven `canReveal: false` sin romper.
     - `tests-client/shareLinkPath.test.ts`: cobertura de formato y manejo de URL/estado en el servicio cliente.
- **Resguardos:**
  - El endpoint público `/api/public/shared/:token` no cambia ni consulta `token_encrypted`.
  - Si un entorno aún no aplicó la migración `011`, se documenta el diagnóstico en log estructurado y la UI informa el error sin ocultar datos.
- **Versionado previsto al implementar el lote (`6.2.5` + `6.2.6` + `6.2.7`):** MINOR **`3.19.0`** (`V 03.19.00`) · `PST-203`, `PST-204` y `PST-205` (`feat` retrocompatible), con `CHANGELOG.md`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`, `npm run build`, `npm test` y `git push origin main`.

---

#### 6.2.6. Botón `[+]` Visible en Subprocesos dentro de la Vista Pública (`PST-204` · `V 3.19.0`)

- **Estado:** ✅ **Implementado (`V 3.19.0`)**.
- **Objetivo:** mostrar el marcador BPMN 2.0 **`[+]`** debajo de cada tarjeta de **Subproceso** también en la vista de solo visualización (`/compartido/<token>`), funcionando al igual que en el lienzo de trabajo para ingresar directamente al diagrama interno del subproceso.
- **Diagnóstico actual en el código:**
  - `src/components/canvas/custom-nodes/SubProcessNode.tsx` oculta el botón `[+]` cuando `useIsExportRender()` es `true` (`{!isExportRender && (...)}`).
  - Como `PublicSharedProjectView.tsx` envuelve el lienzo con `<ExportRenderContext.Provider value={{ isExport: true, ... }}>` para ocultar handles de conexión y botones de edición, también desapareció el `[+]` del subproceso en `/compartido/<token>`.
- **Hoja de ruta técnica:**
  1. `src/components/export/ExportRenderContext.ts`: agregar `onOpenSubProcess?: (nodeId: string) => void;` opcional a `ExportRenderConfig` y exportar el hook `useExportOpenSubProcess()`.
  2. `src/components/share/PublicSharedProjectView.tsx`: pasar `onOpenSubProcess` dentro del `ExportRenderContext.Provider` apuntando a una función que busca el nodo por `id` en el nivel activo y llama a `handleEnterSubProcess` (sin abrir `NodeResizer`, `Handle` ni edición).
  3. `src/components/canvas/custom-nodes/SubProcessNode.tsx`: mostrar el botón **`[+]`** cuando `!isExportRender` **o** cuando `onOpenSubProcess` esté definido y el subproceso tenga diagrama interno navegable (`subProcessCanvas?.nodes?.length` o `compressedSnapshot?.nodes?.length`). En exportaciones PNG/PDF (`ExportStage`, sin `onOpenSubProcess`) permanece intacto.

---

#### 6.2.7. Truncado Adaptativo por Líneas Completas + Tres Puntos (`...`) en Tarjetas (`PST-205` · `V 3.19.0`)

- **Estado:** ✅ **Implementado (`V 3.19.0`)**.
- **Objetivo:** evitar que los textos (título, descripción o criterio de control) queden cortados horizontalmente por la mitad en cualquier tarjeta del lienzo de trabajo o de la vista pública (`/compartido/<token>`), mostrando **todas las líneas completas para las que haya espacio real en la tarjeta** y cortando con **tres puntos (`...`)** únicamente si el texto excede el espacio disponible.
- **Diagnóstico actual en el código:**
  - En `TaskNode.tsx`, `SubProcessNode.tsx` y `QualityCheckpointNode.tsx`, el título `<h4>` (cuando no es `title_only`) y la descripción `<p>` / criterio de aceptación usan `overflow-hidden` en el contenedor sin aplicar `-webkit-line-clamp` ni calcular cuántas líneas completas entran según la altura actual de la tarjeta.
  - Cuando una tarjeta tiene altura fija (`height` asignada por `NodeResizer`, auto-ordenado, generador o zoom/tipografía) o cuando es una nota adhesiva en modo lectura (`StickyNoteNode.tsx` con `isExportRender === true`), el último renglón visible queda partido verticalmente a la mitad sin mostrar `...`.
- **Hoja de ruta técnica:**
  1. **Cálculo puro de líneas disponibles (`src/utils/adaptiveLineClamp.ts`):**
     - Función `computeAdaptiveLineClamps(...)`: dadas la altura útil del contenedor de texto (`availableHeightPx`), la altura natural y `line-height` del título, y la altura natural y `line-height` de la descripción, devuelve `{ titleMaxLines, descMaxLines }`:
       - Si todo el texto cabe completo: `{ titleMaxLines: null, descMaxLines: null }` (sin truncar).
       - Si el título cabe entero pero la descripción supera el espacio restante: `{ titleMaxLines: null, descMaxLines: Math.max(0, Math.floor(espacioRestante / descLineHeight)) }` (si `0`, se oculta la descripción para no mostrar líneas partidas; si `>= 1`, se aplica `line-clamp` por ese número exacto de líneas completas, cerrando con `...`).
       - Si ni siquiera el título entra entero: limita `titleMaxLines` a las líneas completas que entren con `...` y `descMaxLines = 0`.
  2. **Hook compartido React (`src/hooks/useAdaptiveNodeTextClamp.ts`):**
     - Mide mediante `useLayoutEffect` y `ResizeObserver` sobre el contenedor disponible (`flex-1 min-h-0 overflow-hidden`) mientras el pie de metadatos (`shrink-0`) conserva siempre su espacio, actualizándose automáticamente al redimensionar la tarjeta con `NodeResizer`, cambiar fuente o alternar `displayMode`.
     - Incluye helper equivalente para bloque único de texto (cuerpo en solo lectura de `StickyNoteNode.tsx`).
  3. **Aplicación en tarjetas (`TaskNode.tsx`, `SubProcessNode.tsx`, `QualityCheckpointNode.tsx` y `StickyNoteNode.tsx`):**
     - Aplicar estilo `-webkit-box` + `WebkitBoxOrient: 'vertical'` + `WebkitLineClamp` dinámico cuando `titleMaxLines !== null` o `descMaxLines !== null`, con `title` tooltip accesible para leer el texto completo al pasar el cursor.
  4. **Pruebas unitarias (`tests-client/adaptiveLineClamp.test.ts`):**
     - Validar casos: texto que entra completo, título completo + `1`, `2` o `3` líneas exactas de descripción según altura, altura insuficiente donde `descMaxLines === 0` y desborde del propio título.

---

#### 6.2.8. Correcciones QA sobre `V 03.19.00` — Truncado Independiente del Zoom, Doble Clic en Fin, Handles Públicos, Descripción en Control de Calidad y Exportaciones (`PST-206` · `V 3.19.1`)

- **Estado:** ✅ **Implementado (`V 3.19.1`).**

##### Causas reales confirmadas en el código (sin conjeturas)

1. **`[CRÍTICO]` Truncado dependiente del zoom y colapso de tarjetas auto-alto (`src/hooks/useAdaptiveNodeTextClamp.ts`, `src/utils/nodeSizing.ts`):**
   - **Causa real confirmada:** `useAdaptiveNodeTextClamp` (`L77–L81`, `L164`) medía `titleEl.getBoundingClientRect().height` y `descEl.getBoundingClientRect().height` —que están multiplicados por el `scale(zoom)` del `.react-flow__viewport`— y los comparaba con `container.clientHeight` y `getComputedStyle(el).lineHeight` (px CSS locales sin zoom). Con `zoom = 0,30` veía alturas 3,3× menores y no aplicaba `line-clamp`; con `zoom > 1` veía alturas infladas y ocultaba líneas de más. Además: (a) no distinguía tarjetas de alto automático (donde ocultar texto hacía colapsar el alto de la tarjeta de 245 a 138 px) frente a tarjetas con alto explícito, y (b) no se re-ejecutaba tras `document.fonts?.ready`.
   - **Corrección mínima:**
     - Agregar `hasExplicitNodeHeight(node)` en `src/utils/nodeSizing.ts` (simétrico a `hasExplicitNodeWidth`, leyendo `internals?.userNode ?? node` para ignorar `initialHeight`/`measured.height`). Si la tarjeta es de alto automático (`!hasExplicitHeight`), devolver siempre `{ titleMaxLines: null, descMaxLines: null }` sin realimentación.
     - En `useAdaptiveNodeTextClamp.ts`: eliminar por completo `getBoundingClientRect()` y medir todo en **px CSS locales** (`container.clientHeight`, `el.offsetHeight`/`scrollHeight`, `ResizeObserver` vía `contentRect` y suscripción a `document.fonts?.ready`). Recalcular al redimensionar, cambiar texto, tamaño de fuente o cargar fuentes.
2. **`[ALTO]` Doble clic en Evento de Fin o Subproceso tapado por el panel derecho (`src/components/share/PublicSharedProjectView.tsx`):**
   - **Causa real confirmada:** `onNodeClick` abría `<aside>` de forma síncrona en el 1.º clic (`setSelectedNode(node)`). En móvil `<aside>` se superpone (`fixed inset-x-0 bottom-0`) y en escritorio (`md:static md:w-96`) encoge 384 px el lienzo, corriendo o tapando los nodos de la derecha (como `Fin`), por lo que el 2.º clic caía fuera del nodo.
   - **Corrección mínima:** demorar `250 ms` la apertura del panel mediante timer **únicamente** al hacer clic sobre `SubProcess` o sobre `EndEvent` dentro de un subproceso (`subProcessPath.length > 0`), cancelando ese timer inmediatamente al recibir `onNodeDoubleClick`, `[+]`, `onPaneClick` o al desmontar.
3. **`[MEDIO]` Puntos de conexión visibles en `/compartido/<token>` (`TaskNode`, `SubProcessNode`, `QualityCheckpointNode`, `StartEventNode`, `EndEventNode`, `GatewayNode`, `TimerBoundaryNode`, `StickyNoteNode`):**
   - **Causa real confirmada:** los `<Handle>` de los 8 componentes de nodo no consultaban `useIsExportRender()`: mantenían `isConnectable` activo (conservando las clases `.connectable` / `.connectionindicator`) y opacidad visible en `/compartido/<token>`.
   - **Corrección mínima:** mantener cada `<Handle>` en el DOM (nunca quitarlos ni usar `display: none`) y aplicar `isConnectable={!isExportRender}` + `style={{ opacity: 0, pointerEvents: 'none' }}` (y clase `!opacity-0 !pointer-events-none`) cuando `isExportRender` sea `true`. En el lienzo principal (`!isExportRender`) todo queda igual.
4. **`[MEDIO]` Control de Calidad (`QualityCheckpointNode.tsx`) no mostraba `description` y cortaba el título de `QCP-01`:**
   - **Causa real confirmada:** `QualityCheckpointNode.tsx` nunca renderizaba `nodeData.description`, y además fijaba `max-h-[45%] overflow-hidden` sobre `titleSlotRef` (`L120`), cortando a la mitad títulos como `"Verificar eficacia"` de `QCP-01`.
   - **Corrección mínima:** quitar `max-h-[45%]` y usar el mismo hook compartido `useAdaptiveNodeTextClamp` en `QualityCheckpointNode.tsx` para mostrar título + `nodeData.description` con `...` (cuando tenga alto fijo y falte espacio) arriba del bloque `qc?.inspectionCriteria` / `qc?.evidenceRequired` (`shrink-0`).
5. **`[MEDIO]` Exportar PNG sin `"..."` en descripciones truncadas (`pngExportService.ts`, `ExportStage.tsx`, nodos):**
   - **Causa real confirmada:** al rasterizar con `html-to-image` (`toCanvas` vía SVG `<foreignObject>`), Chromium no siempre dibuja el glifo sintético `...` de `-webkit-line-clamp` al clonar estilos en `<foreignObject>`, y cuando `hasExplicitHeight` es cierto en nodos exportados las fuentes/clamps podían terminar sobre una línea completa sin `...`. Además, al compartir exactamente la misma lógica local en `useAdaptiveNodeTextClamp` y esperar el settling post-fuentes en `ExportStage.tsx`, en modo exportación estática (`isExport && !onOpenSubProcess`) truncaremos el texto visible al límite exacto de líneas medidas añadiendo `'...'` real cuando corresponda para que tanto el PNG como el lienzo coincidan, independientemente del zoom activo del editor (`ExportStage` corre aislado a `zoom: 1`).
6. **`[BAJO]` Mejoras:**
   - **Manual PDF (`src/services/imageExportService.ts:624`):** eliminar el límite fijo `Math.min(4, ...)` en `maxDescLines` para usar todas las líneas que entren en `availDescH`.
   - **Migas en `390 px` (`PublicSharedProjectView.tsx` y `SubProcessBreadcrumbs.tsx`):** desplazar automáticamente el contenedor scrollable hasta el botón del nivel activo al cambiar `subProcessPath` (`scrollLeft = scrollWidth` / `scrollIntoView({ inline: 'end', block: 'nearest' })`).
   - **`[+]` en móvil:** mantener tamaño actual y `"Abrir subproceso"` en el panel como vía principal.

- **Pruebas nuevas y resguardos:**
  - `tests-client/adaptiveLineClamp.test.ts`: pruebas de distintos altos, títulos de 1 a 3 líneas, con/sin pie, tarjetas auto-alto (`hasExplicitHeight === false`) y cálculo invariante frente a zoom simulado `0.25 / 0.5 / 1 / 2`.
  - Mantener intactos `PST-203`, aislamiento de `/compartido`, headers anti-iframe y proyectos reales (`PRC-5354`, `PRC-5355`, `PRC-5356`, `ORG-0003`, `PRC-002-2026`).
- **Versionado previsto al aprobar e implementar:** PATCH **`3.19.1`** (`V 03.19.01`) · `PST-206`, con `CHANGELOG.md`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`, `npm run build`, `npm test` y `git push origin main`.

---

## 7. Plan de Usabilidad en 3 Etapas sobre `V 03.19.01` (`PST-207` a `PST-209`)

> **Modalidad de trabajo:** Se implementará **una etapa a la vez** (**Etapa 1 → Etapa 2 → Etapa 3**), con build, pruebas automáticas, actualización de `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` y despliegue independiente al finalizar cada etapa. No se modifica código de aplicación hasta recibir aprobación explícita y definiciones sobre las decisiones listadas al pie.

---

### 7.1. Etapa 1 — Accesos Visibles y Tareas sin Recortes (`PST-207` · `V 03.20.00` → `V 03.20.03`)

- **Estado:** ✅ **Implementado y Aprobado por QA (`V 03.20.03`).** *(Incluyó cierre completo de `V 03.20.01`, `V 03.20.02` y `V 03.20.03` validado con suite unitaria y E2E Chrome en vivo sobre producción).*

#### Diagnóstico confirmado en código sobre la falla de desplazamiento (`V 03.20.02`)

1. **Causa raíz principal — `clearLastCreatedNodeId()` cancela su propio `setTimeout` (`ProcessCanvas.tsx` L562–591):**
   - El `useEffect` que observa `lastCreatedNodeId` llama a `clearLastCreatedNodeId()` **de forma síncrona fuera del `setTimeout`**, poniendo `lastCreatedNodeId = null` antes de que transcurran los `100 ms`.
   - En el re-render inmediato (~1–2 ms después), como `lastCreatedNodeId` está en el arreglo de dependencias, React ejecuta `() => clearTimeout(timer)` y **aborta el desplazamiento antes de ejecutarse nunca** (por eso el `MutationObserver` sobre `.react-flow__viewport` registró `0` cambios).
   - En cambio, el efecto de «Corregir» (`pendingFocusNodeId`, `L538–558`) limpia `setPendingFocusNodeId(null, null)` **adentro** del callback diferido, motivo por el cual sí funciona.
2. **Overlays omitidos y medición DOM posterior (`canvasViewport.ts`, `MobilePaletteFab.tsx`, `ProcessCanvas.tsx`):**
   - `readCanvasUiOverlays()` no descontaba `.react-flow__controls` (zoom inferior izquierdo) ni la barra superior compacta en móvil (`MobileCanvasToolbar` / toggle minimapa).
   - `MobilePaletteFab.tsx` asumía `isRightPanelOpen: false` fijo incluso cuando la hoja de Propiedades (`RightPanelSheet`) ya estaba abierta.
   - Al agregar el nodo, el desplazamiento debe esperar a que el nodo nuevo esté **medido en DOM** (tamaño real de `[data-id="<id>"]` / `node.measured`) y el panel derecho abierto/montado, manteniendo **siempre el zoom actual**.
3. **`SubProcess` fuera del borde derecho o inferior del carril en `390 px` (`layoutGeometry.ts`, `useCanvasStore.ts`, `SubProcessNode.tsx`):**
   - `SubProcessNode` proyecta el marcador `[+]` (`-bottom-3 h-6`, `12 px` por debajo de la tarjeta), margen inferior no reservado al validar altura útil dentro del `PoolLane`.
   - `placeNodeWithoutOverlap` (`L404`) y `findFreePosition` (`L285–299`) no acotaban contra `bounds.maxX`, pudiendo empujar un nodo por fuera del extremo derecho del carril cuando hay nodos cerca del borde derecho. Si la tarjeta medida excede el ancho actual del carril o no cabe antes de `maxX`, se debe ajustar o ampliar `style.width` del `PoolLane` dentro del mismo paso de Undo.

#### Plan de implementación `V 03.20.03` (sin tocar puntos 2, 3 ni 4)

1. **Unificar revelación de nodo recién creado sobre el patrón de «Corregir» conservando zoom ([ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), [canvasViewport.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/canvasViewport.ts)):**
   - Mover `clearLastCreatedNodeId()` **dentro** de la ejecución resuelta (igual que `setPendingFocusNodeId(null, null)` en «Corregir») usando `ref` de seguimiento para que la limpieza de `useEffect` no aborte el desplazamiento en curso.
   - Esperar por `requestAnimationFrame` + polling corto (hasta ~250 ms) a que el nodo nuevo exista en DOM medido (`[data-id="<id>"]` / `getInternalNode(id)?.measured`) **y** que el panel derecho (`RightSidebar` / `RightPanelSheet`) haya aplicado su layout.
   - Incluir `.react-flow__controls` y controles móviles (`MobileCanvasToolbar` / indicador inferior) en `readCanvasUiOverlays()`, además de migas, minimapa, panel derecho y avisos.
   - Aplicar `computeViewportPanToRevealBox` (usando el ancho/alto real medido + reserva `[+]` de `SubProcess`) invocando `setViewport(..., { duration: 240 })` **con exactamente el mismo `zoom`** tanto para desktop (`SidebarPalette` clic y drag `onDrop`) como para móvil (`MobilePaletteFab`). En móvil, comprobar también que tras cerrar la hoja de Propiedades el nodo siga visible.
2. **Garantizar contención total dentro del carril (`PoolLane`), incluido `SubProcess` y extremo derecho ([layoutGeometry.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/layoutGeometry.ts), [useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts), [MobilePaletteFab.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/MobilePaletteFab.tsx)):**
   - Contemplar `+14 px` de margen inferior para `SubProcess` (marcador `[+]`) dentro de `placeNodeWithoutOverlap`.
   - Acotar `desired.x` y el fallback de `findFreePosition` contra `laneBounds.maxX - size.width`; si el carril queda lleno al extremo derecho, recorrer toda la banda útil libre del carril y, si se coloca más allá del borde actual, expandir automáticamente `style.width` del `PoolLane` en `addNode` (deshacible con 1 `Ctrl+Z`).
   - Pasar el estado real de `isPropertiesPanelOpen` en `MobilePaletteFab.tsx`.
3. **Prueba E2E obligatoria en navegador real (`tests-e2e` / Playwright):**
   - Agregar script E2E ejecutable con Chromium/Chrome/Edge real (via `playwright`) contra URL objetivo (`--url=https://graficador-de-procesos.vercel.app` o dev/preview local) que:
     1. Abra un proyecto con carriles (ej. `PRC-5401`) a **`1205×768`**, **`1366×768`** y **`390×844`**.
     2. Agregue **6 elementos seguidos** (incluyendo `SubProcess`) con clics reales en la paleta de escritorio y en el FAB móvil.
     3. Tras cada clic, mida `getBoundingClientRect()` real en DOM del nodo seleccionado, carril padre, contenedor `.react-flow`, panel derecho/hoja, migas, minimapa, controles `.react-flow__controls` y avisos `[role="status"]`, validando: **100 % visible**, **100 % dentro de su carril** (también en `390 px` y al cerrar la hoja en móvil), **sin superposiciones** cuando haya lugar, **mismo zoom** (`zoom` constante), **foco en Título** y **1 solo `Ctrl+Z`**.
4. **Entrega `V 03.20.03`:**
   - Mantener sin cambios puntos 2, 3 y 4 ya validados por QA (`historyManager` typing merge, `useAdaptiveNodeTextClamp` font loading, encabezado, mini-dock, Auditor/Corregir).
   - Actualizar versión `3.20.3` (`V 03.20.03`), `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` (`PST-207`), `CHANGELOG.md`, correr `npm run build` + `npm test`, publicar en `origin/main` y ejecutar la prueba E2E real contra la URL desplegada adjuntando los resultados antes de avisar a QA.

---

#### Cierre de observaciones QA (`V 03.20.02`)
1. **Elementos nuevos dentro del carril y siempre visibles sin cambiar el zoom (`canvasViewport.ts`, `layoutGeometry.ts`, `useCanvasStore.ts`, `SidebarPalette.tsx`, `MobilePaletteFab.tsx`, `ProcessCanvas.tsx`, `SubProcessBreadcrumbs.tsx`, `PublicSharedProjectView.tsx`):** `computeProjectedInsertionArea` calcula el rectángulo visible **predictivo** descontando el panel derecho aunque aún esté cerrado (`DESKTOP_RIGHT_PANEL_WIDTH - DESKTOP_RIGHT_DOCK_WIDTH = 312 px` en escritorio), migas, minimapa y avisos; prioriza hueco en carril dentro del área segura y luego el más cercano del mismo carril. Si la tarjeta quedó fuera de vista o tapada por algún overlay tras el layout, `computeViewportPanToRevealBox` panea con animación corta conservando el zoom.
2. **Agrupación de escritura continua en el historial de Undo (`historyManager.ts`, `useProjectStore.ts`, `useCanvasStore.ts`):** `pushToHistory` fusiona snapshots consecutivos con idéntico `mergeKey` dentro de `1500 ms` conservando el estado previo a la ráfaga.
3. **Recalculo al terminar de cargar las fuentes en `/compartido` (`useAdaptiveNodeTextClamp.ts`):** dispara `measure()` vía `requestAnimationFrame` en `document.fonts.ready` y en el evento `'loadingdone'` de `document.fonts` para estabilizar las 4 líneas de `QualityCheckpointEvent`.

#### Cierre de observaciones QA (`V 03.20.01`)
1. **Encabezado sin solapamiento (`1024–1920 px`):** `Header.tsx` agrega `overflow-hidden` en el contenedor izquierdo y oculta progresivamente subtítulo (`>= 1760 px`), wordmark (`>= 1600 px`), badges secundarios (`>= 1680 px`), textos del menú (`>= 1400 px`) y texto de cuenta (`>= 1280 px` en `UserProfileMenu.tsx`), garantizando `>= 120 px` al título y clics limpios en código, lápiz, `Salud PDF` y cuenta.
2. **`Ctrl+Z` / `Cmd+Z` en título vacío recién agregado:** `PropertiesPanel.tsx` marca `data-pristine-empty="true"` hasta que el usuario edite; `Header.tsx` deshace el agregado solo cuando ese estado sigue intacto y vacío.
3. **Botón para reabrir panel derecho cerrado:** `RightSidebar.tsx` renderiza un mini-dock lateral (`w-12`) con botones visibles para abrir el panel, Propiedades o Navegador.
4. **Banner «Volver al Auditor de Calidad» fijo:** `PropertiesPanel.tsx` separa cabecera + banner (`shrink-0`) del contenedor con `overflow-y-auto`.
5. **Aviso emergente sin tapar Propiedades:** `App.tsx` centra el toast abajo en escritorio (`md:bottom-4 md:left-1/2 md:-translate-x-1/2`).
6. **Elementos nuevos dentro del carril y sin tapar conectores:** `layoutGeometry.ts` incorpora `buildEdgeSegments` / `segmentIntersectsBox` y mantiene al nodo completo dentro del carril asignado evitando aristas cuando hay lugar.
7. **`QualityCheckpointEvent` 4 líneas al cargar y al volver de subproceso:** `useAdaptiveNodeTextClamp.ts` mide siempre con `container.clientHeight` + settle rAF y `adaptiveLineClamp.ts` usa `EPSILON_PX = 1.0`.

#### Causas reales confirmadas en el código y archivos a tocar

1. **1.1 Encabezado con proyecto abierto ([Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [LogoPS.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/common/LogoPS.tsx)):**
   - **Causa real:** en `Header.tsx` (`L418–L553`), la zona izquierda está acotada con `lg:max-w-[260px] xl:max-w-[340px] overflow-hidden`, mientras su bloque interno fija `min-w-[200px] xl:min-w-[250px]` junto al `LogoPS` (`showSubtitle` siempre visible en `sm`). Con títulos medianos/largos, el lápiz de ficha y `Salud PDF: X%` quedan recortados fuera del área visible (`0 px`) a `1366 px` porque el cluster derecho también ocupa ~980 px entre los 4 íconos del proyecto y los demás controles.
   - **Cambio:** hacer flexible (`flex-1 min-w-0`, sin `min-w-[200px]` rígido ni recorte de botones) el bloque código + título desde `1024 px` (`lg:`), ocultando primero el subtítulo de `LogoPS` (`showSubtitle={false}` debajo de `2xl` o cuando falta ancho) y los textos/badges secundarios, manteniendo siempre visibles y clicables código (`PRC-XXXX`), título con `truncate` + `title`, botón lápiz y `Salud PDF`.
2. **1.2 Acciones del proyecto con nombre ([Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [CommandPaletteModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/CommandPaletteModal.tsx)):**
   - **Causa real:** `Header.tsx` (`L949–L1012`) renderiza **Participantes**, **Compartir**, **Exportar** y **Guardar versión** como botones de solo ícono (`p-1.5`) en desktop/tablet, mientras el menú móvil (`mobileSections` `L325–L348`) ya los agrupa bajo `Proyecto`. Además `"Editar Ficha del Proceso"` figuraba al final de `Herramientas` (y faltaba como comando en `CommandPaletteModal`).
   - **Cambio:** reemplazar la isla de 4 íconos por un menú desplegable **`Proyecto`** con ícono, nombre y descripción para: **Exportar**, **Permisos y participantes**, **Compartir link**, **Editar ficha** y **Guardar nueva versión** (respetando permisos y deshabilitando con motivo en solo lectura). Quitar **Editar ficha** de `Herramientas` (escritorio y móvil) y mantenerlo en **Proyecto**, el lápiz del encabezado, el buscador (`Ctrl+K`) y menú `⋯` de tarjetas/lista. Dejar visibles aparte **Deshacer/Rehacer** y el estado/botón de **Guardado**.
3. **1.3 Apertura del lienzo ([useUiStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useUiStore.ts), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), [SidebarPalette.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/SidebarPalette.tsx), [RightSidebar.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/RightSidebar.tsx)):**
   - **Causa real:** `useUiStore.ts` (`L164`) inicia `isPropertiesPanelOpen: getLayoutMode() === 'desktop'` (abierto con `360 px` por defecto en `NAVIGATOR`), y no guarda preferencia por usuario. Sumado a `SidebarPalette` (`260 px`), a `1366 px` queda ~54 % para el lienzo, donde `<ReactFlow fitView>` encuadra los `PoolLane` completos (`2200 px`), cayendo a `~0.21` de zoom. Además `getFocusCenterWithPanelOpen` en `canvasViewport.ts` no descuenta paneles en `desktop`.
   - **Cambio:**
     - Persistir por usuario en `localStorage` si dejó abiertos o cerrados el panel derecho y la paleta (`processtudio_panel_prefs_<userId>`). Sin preferencia guardada, el panel derecho arranca **cerrado** al abrir un proyecto; se abre en **Propiedades** al seleccionar un elemento.
     - Al abrir proyecto o entrar a un nivel, calcular el `fitZoom` del diagrama respecto del espacio libre real (descontando paneles visibles/obstrucciones). Si `fitZoom >= 0.6`, encuadrar todo el diagrama; si `fitZoom < 0.6`, fijar `zoom >= 0.6` encuadrando el **Evento de Inicio** (o nodo más a la izquierda) cómodamente dentro del área libre. El botón **«Ajustar»** sigue mostrando todo el diagrama.
4. **1.4 «Corregir» del Auditor de Calidad ([QualityAuditModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/quality/QualityAuditModal.tsx), [qualityLinter.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/qualityLinter.ts), [useUiStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useUiStore.ts), [useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), [PropertiesPanel.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx)):**
   - **Causa real:** `handleFocusNode` solo llama a `selectNode`, `setActiveView('CANVAS')` y `setPropertiesPanelOpen(true)`: no cambia a pestaña `PROPERTIES`, no navega a subprocesos, no acerca/centra la vista a un zoom legible, no enfoca el campo faltante y no da botón de retorno al Auditor.
   - **Cambio:** navegar al nivel/subproceso correspondiente si aplica, cerrar el modal, abrir `Propiedades`, acercar y centrar el nodo a un zoom legible (`>= 0.85` descontando paneles), enfocar y resaltar el input correspondiente según la regla (`title`, `roleName`, `itSystem`, `slaDuration`, mitigación de riesgo) y mostrar botón **«Volver al Auditor»** en la cabecera del panel.
5. **1.5 Agregar elementos desde la paleta ([SidebarPalette.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/SidebarPalette.tsx), [useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts), [layoutGeometry.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/layoutGeometry.ts), [PropertiesPanel.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx)):**
   - **Causa real:** `SidebarPalette.handleItemClick` llama `addNode` sin abrir `Propiedades` ni enfocar el título. Además, `placeNodeWithoutOverlap` en `layoutGeometry.ts` (`L242`) puede fallar si la altura del `PoolLane` (`160 px`) es menor que `size.height + margin` o si el centro visible cae fuera/encima de tarjetas cuando se agregan 5 elementos seguidos sin actualizar tamaños medidos ni considerar el área visible actual.
   - **Cambio:** priorizar posiciones libres **dentro del viewport visible actual** (descontando paleta/panel derecho) usando `findFreePosition` con tamaños reales + fallback seguro dentro de carril o debajo sin superposición, seleccionar el nodo nuevo, abrir `Propiedades`, enfocar el input de título y mantener la operación completa dentro de **1 solo snapshot** de `Ctrl+Z`.
6. **1.6 Pantallas sin proyecto abierto ([EmptyProjectState.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/common/EmptyProjectState.tsx), [EditorLayout.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/EditorLayout.tsx), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), [SipocMatrixView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/sipoc/SipocMatrixView.tsx), [RaciMatrixView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/raci/RaciMatrixView.tsx), [FlowchartView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/flowchart/FlowchartView.tsx), [TechnicalReportView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/report/TechnicalReportView.tsx)):**
   - **Causa real:** `EditorLayout` sigue mostrando `SidebarPalette` y `MobilePaletteFab` activos aun cuando `!currentProject`, y las vistas muestran solo una línea de texto sin acciones.
   - **Cambio:** ocultar la paleta/FAB cuando `!currentProject` y reemplazar los textos planos en Lienzo, Manual PDF, Matriz SIPOC, Matriz RACI y Flujograma por un componente común `EmptyProjectState` con explicación breve y botones **«Elegir proyecto»** y **«Nuevo proyecto»** (respetando permiso de creación).
7. **1.7 «Volver» fijo en migas dentro de subprocesos ([SubProcessBreadcrumbs.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/SubProcessBreadcrumbs.tsx), [PublicSharedProjectView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/share/PublicSharedProjectView.tsx)):**
   - **Causa real:** el botón `Volver` está **dentro** del mismo contenedor con `overflow-x-auto` que las migas; al hacer auto-scroll hacia el nivel activo al final, `Volver` desaparece desplazado hacia la izquierda tanto en móvil como en escritorio.
   - **Cambio:** sacar `Volver` + divisor vertical fuera del `overflow-x-auto` (como hijo `shrink-0` fijo a la izquierda del contenedor padre flex) y aplicar el `overflow-x-auto` + auto-scroll únicamente a la tira de migas.
8. **1.8 Doble clic lento en Evento de Fin o Subproceso en `/compartido` ([PublicSharedProjectView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/share/PublicSharedProjectView.tsx)):**
   - **Causa real:** el delay actual es de `250 ms` y cuando `<aside>` se abre empuja/tapa los nodos ubicados a la derecha (escritorio) o abajo (móvil).
   - **Cambio:** elevar el margen de detección de doble clic en `EndEvent` (en subprocesos) y `SubProcess` a **`400 ms`**, además de desplazar la vista (`setCenter`) al abrir `<aside>` si el nodo quedó bajo el área cubierta por el panel lateral y ofrecer botón de retorno explícito al nivel padre dentro del panel cuando se selecciona `EndEvent` en un subproceso.

---

### 7.2. Etapa 2 — Comodidad, Consistencia y Ajustes Post-Etapa 1 (`PST-208` · Próximo Desarrollo)

- **Estado:** 🟡 **Pendiente — Listo para implementar en la próxima iteración (aprobado por el usuario junto con las 4 definiciones cerradas y los 3 pendientes menores de QA Etapa 1 + mejoras E2E).**
- **Versión objetivo prevista:** `V 03.21.00` (MINOR `feat`).

#### Alcance completo pendiente para Etapa 2 (`PST-208`)

1. **2.1 Base modal accesible unificada y confirmación al cerrar ([BaseModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/common/BaseModal.tsx) y todos los modales de `src/components/`):**
   - Componente base único con `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, foco inicial en el primer campo/control, trampa de foco (`Tab`/`Shift+Tab`) y retorno de foco al botón disparador al cerrar.
   - `Esc` (así como la X, «Cancelar» y clic fuera cuando aplique) cierra siempre la ventana superior en **todos** los modales: `NewProjectModal`, `EditProjectModal`, `ProjectParticipantsModal`, `ShareProjectModal`, `NewRevisionModal`, `QualityAuditModal`, `SimulationModal`, `TextToDiagramModal`, `ProcessDocumentationModal`, `VersionDiffModal`, `TutorialCenterModal`, `ExportCenterModal`, `AutoLayoutPromptModal`, `ApplyEdgeStyleConfirmModal`, `ManageLanesModal`, `CompressSubProcessModal`, `SubProcessDetailModal`, `ThemeCustomizationModal`, `AdminConsoleModal`, `MasterCatalogsModal`, etc.
   - **Regla confirmada de cambios sin guardar (sin usar `window.confirm`):**
     - **Con confirmación si hay cambios reales:** formularios de creación/edición (`NewProjectModal`, `EditProjectModal`, `NewRevisionModal`, etc.), **`TextToDiagramModal`** (cuando haya texto escrito o archivo cargado) y **`ProcessDocumentationModal`** (notas de voz cuando haya una grabación sin guardar, además de texto sin agregar).
     - **Cierre directo sin confirmación:** **`ProjectParticipantsModal`** y **`ShareProjectModal`** (sus cambios se aplican al momento), y modales de consulta/herramientas sin borrador editable (`QualityAuditModal`, `SimulationModal`, `VersionDiffModal`, `TutorialCenterModal`, `ExportCenterModal`).
     - Abrir un modal o hacer foco en un campo no cuenta como cambio: sin cambios reales, cierra directo.
     - Diálogo in-app con título **«Tenés cambios sin guardar»** y botones **«Seguir editando»** (foco inicial) y **«Descartar cambios»**.

2. **2.2 Tarjetas de proyectos ([ProjectCard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectCard.tsx), [ProjectDashboard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectDashboard.tsx)):**
   - Adoptar el diseño liviano de tarjetas de Organigramas ([OrgChartDashboard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/orgchart/OrgChartDashboard.tsx)): código, estado y versión arriba; título; autor y unidad; fecha en una línea (`28/12/26 11:48`); botón **Abrir** y menú **`⋯`** con el resto (**Eliminar** solo dentro del menú, al final y separado, con confirmación in-app).
   - **Métricas en 1 sola línea de texto** (reemplazar los 3 recuadros actuales): `«17 nodos · 10 días háb. · 2 QC · 2 riesgos»`; si no hay plazo cargado, mostrar **`«Sin plazo»`** en lugar de `0h`.
   - Junto a la versión, mostrar **`«N versiones»`** como botón pequeño **solo si hay más de una versión**, abriendo el historial.
   - Quitar el nombre del archivo (`fileName`) de la tarjeta.

3. **2.3 Tamaño de letra mínimo (`>= 12 px` / `14 px`):**
   - Mínimo **`12 px`** (`text-xs`) en toda la interfaz UI y **`14 px`** (`text-sm`) en títulos, datos principales y campos/inputs (sin aplicar a las tarjetas internas del diagrama ni exportaciones).

4. **2.4 Contraste `>= 4,5:1` en tema claro y oscuro ([theme.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/theme.ts), [index.css](file:///d:/Proyectos/Graficador-de-Procesos/src/styles/index.css) y badges/botones):**
   - Ajustar por tokens de color (no caso por caso) para superar `4,5:1` en tema claro (`Salud PDF`, rol `Editor` del encabezado, versión, plazos, códigos, «Descomprimir Subproceso en el Lienzo», texto de lista) y en tema oscuro (filtro activo `Todos`, `Ampliar`), respaldado por test automático de contraste.

5. **2.5 Búsqueda de proyectos sin resultados ([ProjectDashboard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectDashboard.tsx)):**
   - Mostrar `«No hay resultados para "texto"»` junto al botón **`«Limpiar búsqueda»`**. Dejar «Crear primer proyecto» únicamente cuando no exista ningún proyecto en la lista total.

6. **2.6 Orden del Auditor ([qualityLinter.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/qualityLinter.ts), [QualityAuditModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/quality/QualityAuditModal.tsx)):**
   - Ordenar hallazgos: críticos (`CRITICAL`) primero, luego advertencias (`WARNING`) y al final sugerencias (`SUGGESTION`). Si hay críticos, abrir el modal con ese filtro activo.

7. **2.7 Ayuda desactualizada ([TutorialCenterModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/tutorial/TutorialCenterModal.tsx), [InteractiveTourOverlay.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/tutorial/InteractiveTourOverlay.tsx)):**
   - Auditar y corregir todas las pestañas y el tour guiado contra la UI real (eliminar menciones a «Catálogos ABM» y birrete en la barra superior si ya no están allí, actualizar «Nuevo Proceso» → **«Nuevo Proyecto»**, «Documento PDF» → **«Manual PDF»**, menú **«Proyecto»** / **«Herramientas»**, etc.).

8. **2.8 Tres pendientes menores heredados de QA Etapa 1:**
   - **Panel Propiedades en blanco al deshacer agregado ([useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts), [useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts)):** en `undo()` y `redo()`, reconciliar `selectedNodeId`, `selectedNodeIds` y `selectedEdgeId` contra los elementos realmente existentes en el grafo activo; si fueron revertidos, limpiar la selección para mostrar «Ningún elemento seleccionado» (nunca dejar el panel en blanco).
   - **Conectores curvos al buscar lugar libre ([layoutGeometry.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/layoutGeometry.ts), [smartRouting.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/smartRouting.ts)):** en `buildEdgeSegments`, muestrear polilíneas reales del trazo (`getSmartEdgePath` + muestreo de curvas Bézier/Catmull-Rom u ortogonal según `routingMode`/`edgeStyle` del proyecto) en lugar de tramos rectos directos (corrige solapamientos como Evento de Fin sobre la curva `TSK-04 → QCP-01`).
   - **Ancho sincronizado entre carriles del mismo pool ([useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx)):** si un carril se amplía en ancho al ubicar o medir un nodo en el extremo derecho, igualar el `style.width` de todos los carriles (`PoolLane`) del mismo pool dentro del mismo paso de `Ctrl+Z`.

9. **2.9 Mejoras al script E2E real ([scripts/e2e-stage1-add-nodes.mjs](file:///d:/Proyectos/Graficador-de-Procesos/scripts/e2e-stage1-add-nodes.mjs) y suite E2E Etapa 2):**
   - Deshacer todo lo agregado y esperar a que termine el guardado automático antes de cerrar (también en bloque `finally` si falla).
   - Liberar el bloqueo de edición del proyecto (`lock`) al terminar.
   - En entorno remoto/producción, crear un proyecto temporal propio con `"[PRUEBA]"` en el título, ejecutar allí todas las validaciones (sin tocar `PRC-5401` ni proyectos preexistentes) y eliminar únicamente ese proyecto temporal al finalizar.
   - Verificar al cerrar que no queden nodos de prueba, proyectos temporales ni links creados por el script; correr E2E en navegador real contra producción y adjuntar la salida antes de avisar a QA.

---

### 7.3. Etapa 3 — Pulido Final (`PST-209` · Pendiente tras validar Etapa 2)

- **Estado:** 🟡 **Pendiente en hoja de ruta (se iniciará luego de desplegar y aprobar Etapa 2).**
- **Alcance y archivos previstos:**
  1. [VersionBadge.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/common/VersionBadge.tsx) / [ProjectListView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectListView.tsx) / contenedores con padding inferior: evitar que la etiqueta flotante tape `Abrir` de la última fila o controles de pie.
  2. [ProjectParticipantsModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/ProjectParticipantsModal.tsx): evitar solapamiento entre correo y nombre del archivo.
  3. [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx) / [OrgChartEditor.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/orgchart/OrgChartEditor.tsx): mostrar código y nombre completos del organigrama abierto con truncado + tooltip.
  4. [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx): corregir subtítulo de `Flujograma Secuencial` (*Vista secuencial vertical* en lugar de *horizontal*).
  5. Unificar terminología única en menús, modales, Command Palette y ayuda: **`Bóveda Documental IA`** y **`Comparar versiones`**.
  6. Traducir todos los términos listados en [SipocMatrixView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/sipoc/SipocMatrixView.tsx), [RaciMatrixView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/raci/RaciMatrixView.tsx), [ProjectCard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectCard.tsx), [ProjectListView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectListView.tsx), [FlowchartView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/flowchart/FlowchartView.tsx), [SimulationModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/simulation/SimulationModal.tsx), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), conservando `SIPOC`, `RACI` y `BPMN`.
  7. [ProjectListView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectListView.tsx): unificar estilo de `<th>`, separación entre `QC / Riesgos` y `Última modif.`, y `thead` sticky al hacer scroll.
  8. [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx): alinear orden y opciones del menú `Herramientas` en escritorio/móvil y entre pantallas (deshabilitando con explicación lo que no aplique).
  9. Tooltips en todos los botones `⋯` y en todo botón de solo ícono.
  10. [QualityCheckpointNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/QualityCheckpointNode.tsx): renderizar badge `RIESGO` cuando posea `operationalRisks`, igual que `TaskNode.tsx`.
  11. [imageExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/imageExportService.ts) y [pdfFullManualExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfFullManualExportService.ts): título multilínea en tarjetas bajas del SVG del Manual PDF usando el mismo criterio del lienzo; respetar tamaños y posiciones reales en diagramas SVG de subprocesos (sin superponer `Fin` con la tarjeta vecina ni forzar rodeos artificiales).

---

### 7.4. Decisiones de Negocio Confirmadas (`2026-12-28`)

Todas las definiciones funcionales pendientes quedaron confirmadas por el usuario y ya están incorporadas en los apartados 7.1 y 7.2:
1. **Auditor de Calidad multinivel:** evalúa todo el árbol de subprocesos internos (sin seguir externos), con filtro *Todo el proceso / Solo este nivel* y puntaje calculado sobre todo el proceso (`PST-207`, implementado).
2. **«Editar ficha»:** solo en el menú *Proyecto*, lápiz del encabezado, buscador (`Ctrl+K`) y menú `⋯` de la lista; quitado de *Herramientas* (`PST-207`, implementado).
3. **Confirmación al cerrar modales (Etapa 2):** in-app con título *«Tenés cambios sin guardar»* (`Seguir editando` con foco inicial / `Descartar cambios`), sumando Generador desde Texto (texto o archivo cargado) y notas de voz de Bóveda Documental IA; cierre directo en Participantes, Compartir y modales sin cambios reales.
4. **Tarjetas de proyectos (Etapa 2):** livianas estilo Organigramas, métricas en 1 línea (`X nodos · X días háb. · X QC · X riesgos` o `Sin plazo`), botón `N versiones` junto a la versión si hay más de una, fecha en 1 línea y sin `fileName`.
