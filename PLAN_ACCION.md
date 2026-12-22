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
