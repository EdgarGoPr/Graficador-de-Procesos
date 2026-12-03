# Directivas Obligatorias de Desarrollo - ProcesStudio

Este archivo establece las directivas y reglas permanentes de pair-programming y desarrollo para este proyecto:

## 1. Plan de Ruta Obligatorio en PLAN_ACCION.md (Planning First)
- Ante **CUALQUIER** solicitud de cambio, refactorización, corrección o nueva funcionalidad, el asistente **SIEMPRE debe registrar primero la propuesta y hoja de ruta técnica directamente en el archivo `PLAN_ACCION.md`**.
- El asistente **NO debe proceder** con ningún desarrollo, modificación de código o ejecución hasta que el usuario haya revisado el documento, entregado sus observaciones y brindado su aprobación explícita.

## 2. Commit y Push Automático tras Cada Cambio (Auto-Push)
- Inmediatamente después de completar y verificar cualquier conjunto de cambios aprobados, se debe realizar:
  1. Compilación/Sincronización del paquete y actualización de historias de usuario (`npm run build`).
  2. `git add -A`
  3. `git commit -m "tipo: descripción clara del cambio"` (siguiendo Conventional Commits).
  4. `git push origin <rama-actual>` de forma automática.
- Mantener siempre el repositorio remoto sincronizado con el estado local.

## 3. Registro de Historias de Usuario en Excel (.xlsx)
- Todos los cambios, desarrollos y novedades deben registrarse y mantenerse actualizados en el archivo **`HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`**.
- Cada registro debe estructurarse con:
  - **ID:** Nomenclatura correlativa `PST-001`, `PST-002`...
  - **Módulo / Componente:** Área funcional correspondiente.
  - **Título:** Resumen del desarrollo.
  - **Historia de Usuario:** Formato canónico *"Como [rol], quiero [acción] para [beneficio]"*.
  - **Criterios de Aceptación:** Lista de condiciones verificables.
  - **Fecha de Implementación:** Formato `AAAA-MM-DD`.
  - **Estado:** Estado del requerimiento (`Implementado / Producción`).

## 4. Versionado Semántico Obligatorio tras Cada Cambio (SemVer)
- **Todo cambio implementado en la aplicación debe registrarse con una nueva versión semántica (`Mayor.Menor.Parche`, visualizado como `V xx.xx.xx`)** determinada según el tipo de cambio:
  - **Mayor (`MAJOR`, `X.0.0`):** cambios incompatibles, rediseños arquitectónicos mayores o rupturas de esquema.
  - **Menor (`MINOR`, `x.Y.0`):** nuevas funcionalidades retrocompatibles (`feat`), nuevas pantallas, módulos o capacidades.
  - **Parche (`PATCH`, `x.y.Z`):** correcciones de errores (`fix`), ajustes visuales/documentales menores o refactors internos sin nueva funcionalidad.
- En cada entrega se deben sincronizar simultáneamente: `src/constants/version.ts` (`APP_VERSION`), `package.json`, `package-lock.json` y `CHANGELOG.md`.

