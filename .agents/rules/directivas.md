---
trigger: always_on
---

# Reglas y Directivas del Proyecto ProcesStudio

1. **Hoja de Ruta Previa Obligatoria en PLAN_ACCION.md:** Ante toda solicitud de cambio, refactorización o nueva funcionalidad, el asistente DEBE registrar primero la propuesta técnica directamente en el archivo `PLAN_ACCION.md`. Una vez entregadas las observaciones y la aprobación explícita del usuario, se podrá proceder con los desarrollos.
2. **Auto-Push Git:** Tras completar cualquier cambio aprobado y validarlo con el build, SIEMPRE realizar commit y `git push` automáticamente.
3. **Registro de Historias de Usuario en Excel (.xlsx):** Todos los desarrollos y novedades deben documentarse en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` con ID (`PST-001`...), Título, Historia de Usuario (*Como... Quiero... Para...*), Criterios de Aceptación, Fecha y Estado.
4. **Versionado Semántico Obligatorio (SemVer):** Todo cambio implementado debe registrarse en la aplicación con una nueva versión según el tipo de cambio (`MAJOR` para cambios incompatibles/estructurales, `MINOR` para nuevas funcionalidades retrocompatibles, `PATCH` para correcciones o ajustes menores), sincronizando `src/constants/version.ts`, `package.json`, `package-lock.json` y `CHANGELOG.md`.

