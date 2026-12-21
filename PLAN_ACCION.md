# Plan de Acción Integral: Plataforma Corporativa de Graficación Optimizada, Documentación PDF Automatizada, Gobernanza de Usuarios, ABMs Maestros, UX Amigable y Tutorial Interactivo

> **Documento:** Plan de Acción Maestro para el Desarrollo Final de ProcesStudio  
> **Versión:** 2.0.0 (Propuesta de Hoja de Ruta Final) | **Fecha:** 2026-10-30  
> **Alineación Normativa:** Directivas Obligatorias de Desarrollo (`AGENTS.md` y `.agents/rules/directivas.md`), Estándar BPMN 2.0 (ISO/IEC 19510), Gestión de Calidad ISO 9001:2015 (Control de Cambios y Trazabilidad) y Seguridad de la Información ISO/IEC 27001 (Control de Accesos).  
> **Historias de Usuario:** `PST-069` a `PST-082` (Implementadas) | **Nuevas Historias Planificadas:** `PST-083`, `PST-084`, `PST-085`, `PST-086`, `PST-087`, `PST-088` (Desarrollo Final Integral v2.0).

---

## 1. Visión y Objetivos del Sistema de Usuarios

El propósito fundamental de esta evolución es transformar **ProcesStudio** en una plataforma corporativa gobernada por **Control de Acceso Basado en Roles (RBAC)**, **Permisos Granulares por Lienzo (Lienzo / Proyecto)** y **Máxima Seguridad de Identidad**, garantizando:

1. **Ingreso Obligatorio Previo (Auth Gatekeeper):** El acceso a ProcesStudio requiere **siempre e ineludiblemente el inicio de sesión previo**. Se suprime el acceso como invitado/anónimo: si el usuario no ha iniciado sesión, la aplicación presenta una pantalla bloqueante de autenticación (sin opción de cerrar o saltar) impidiendo visualizar o interactuar con el Dashboard o Lienzos hasta estar debidamente autenticado.
2. **Cuenta de Administrador Principal y Confidencialidad de UI (Zero-Disclosure):** La cuenta principal con rol `ADMIN` queda asociada internamente al correo configurado por la organización (`egdeprada@gmail.com`), permitiendo el ingreso directo mediante el flujo estándar de **Google Sign-In**. **La interfaz de usuario no debe mostrar, insinuar ni exponer correos electrónicos particulares ni del administrador en botones, textos explicativos ni tarjetas**, resguardando estrictamente la privacidad y la estética corporativa.
3. **Flujo Estándar Canónico de Google Sign-In:** El botón de acceso presenta exclusivamente la etiqueta canónica oficial **"Continuar con Google"**. Al presionarlo, se dispara el flujo estándar de autenticación de Google (Google Identity Services / selector de cuentas). Tras seleccionar la cuenta de Google, el sistema identifica internamente las credenciales y concede rol `ADMIN` o `USER` de forma transparente.
4. **Ocultamiento Estricto de Lienzos No Asignados (*Zero-Visibility*):** Un usuario regular (`USER`) **no debe ver ni tener conocimiento de ningún lienzo que no le haya sido asignado explícitamente**. Los proyectos no asignados o desasignados se filtran de raíz en el Dashboard (no aparecen en tarjetas, métricas ni resultados de búsqueda). Si un usuario no posee lienzos asignados, el catálogo muestra un estado vacío institucional. Asimismo, cualquier intento de acceso forzado a un lienzo no asignado será rechazado de inmediato. El Administrador mantiene la visibilidad completa de todos los procesos para su gestión y asignación.
5. **Acceso Restringido y Gobernado:** Eliminación del auto-registro libre. Solo los usuarios debidamente habilitados por el Administrador pueden acceder a la plataforma. Los nuevos interesados dispondrán de un flujo formal de **Solicitud de Habilitación**.
5. **Identidad Corporativa y Google Sign-In:** Soporte dual para ingreso mediante correo electrónico y credenciales locales seguras, o a través de **Google OAuth 2.0 / Google Identity Services (GIS)** con reconocimiento automático de la cuenta administradora `egdeprada@gmail.com`.
6. **Restablecimiento de Contraseñas Exclusivo por el Administrador:** El **Administrador es el único facultado para generar y autorizar el reseteo de contraseñas**. El usuario puede emitir la solicitud desde la pantalla de login, pero **no podrá ingresar hasta que el Administrador le informe el código de 6 dígitos generado por el sistema**. Una vez informado, el usuario ingresa dicho código como contraseña provisoria y el sistema lo obliga inmediatamente a definir su nueva contraseña y confirmarla.
7. **Permisos Granulares por Lienzo:** Capacidad del Administrador para asignar o desasignar proyectos a usuarios con tres niveles de control:
   - **Solo Lectura:** Inspección visual y exportación; edición bloqueada.
   - **Comentarios:** El usuario **únicamente puede interactuar con Notas Adhesivas (`StickyNote`)**, colocándolas y editándolas sobre el lienzo para sugerencias o revisiones, sin alterar en absoluto el flujo BPMN ni los carriles.
   - **Editor:** Autoridad completa para diseñar diagramas BPMN, gestionar carriles, compuertas, SLAs, IA y guardar versiones.
8. **Trazabilidad Absoluta y Logs de Auditoría (Exclusivo Administrador):** Registro inmutable en base de datos de cada interacción del sistema, accesible exclusivamente por usuarios con rol Administrador, con **generación de informe oficial foliado y certificado en PDF (ISO 9001)** con sello SHA-256.
9. **Arquitectura 100% Web Cloud Nativa:** Operación como aplicación Web moderna (React, TypeScript, Vite) con backend relacional serverless en **Neon PostgreSQL**, accesible mediante cualquier navegador.
10. **Bloqueo Suave de Concurrencia (*Canvas Soft-Locking*) [Sugerencia 1]:** Prevención de colisiones entre editores mediante adquisición de candado temporal con latido de 60s. Si un usuario ya edita un lienzo, a los demás se les abre en modo *Solo Lectura* con notificación.
11. **Cierre de Sesión por Inactividad (*Idle Timeout*) [Sugerencia 2]:** Bloqueo automático de pantalla tras 30 minutos de inactividad del usuario, requiriendo reingreso de contraseña para retomar.
12. **Doble Factor de Autenticación (2FA / TOTP) para Administradores [Sugerencia 6]:** Segundo factor obligatorio mediante Google/Microsoft Authenticator para cuentas con privilegios administrativos.

---

## 2. Diagrama Conceptual de la Arquitectura

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 PROCESSTUDIO AUTH & RBAC                               │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                    ┌───────────────────────┴───────────────────────┐
                    ▼                                               ▼
         [ PANTALLA DE ACCESO ]                          [ ESTADO NO HABILITADO ]
    ├── Login Email + Contraseña                                    │
    ├── Botón Oficial "Login con Google"                            ▼
    ├── "Solicitar Reseteo de Contraseña"             [ Formulario de Solicitud ]
    │     └── Queda en espera de código               ──► Solicitar Habilitación al Admin
    └── "¿No tienes cuenta? Solicitar Habilitación"                 │
                                                                    │
                    ┌───────────────────────────────────────────────┘
                    ▼
     [ REVISIÓN DEL ADMINISTRADOR (CON 2FA OBLIGATORIO) ]
     ├── Aprobar/Rechazar Solicitudes de Habilitación
     ├── Generar Código de 6 Dígitos de Reseteo (El Admin se lo informa al usuario)
     └── Asignar Proyectos y Permisos Iniciales
                    │
         ┌──────────┴────────────────────────┐
         ▼                                   ▼
 ┌──────────────────────┐        ┌────────────────────────────────────────────────┐
 │  ROL ADMINISTRADOR   │        │                  ROL USUARIO                   │
 ├──────────────────────┤        ├────────────────────────────────────────────────┤
 │ • 2FA TOTP Activado  │        │ • Ingreso con código ➔ Cambio forzado clave    │
 │ • Consola Admin      │        │ • Dashboard filtrado (Solo lienzos asignados)  │
 │ • Solicitudes Pend.  │        │ • Nivel por Lienzo:                            │
 │ • Generar Claves     │        │   ├── 👁️ Solo Lectura: Ver y exportar          │
 │ • Asignación Lienzos │        │   ├── 💬 Comentarios: SOLO Notas Adhesivas     │
 │ • Logs de Auditoría  │        │   └── ✏️ Editor: Modelado BPMN (con candado)   │
 │ • Reporte PDF ISO    │        │ • Timeout por inactividad (30 min)             │
 └──────────┬───────────┘        └────────────────────────────────────────────────┘
            │
            ▼
 ┌────────────────────────────────────────────────────────────────────────────────┐
 │                       REGISTRO CENTRALIZADO DE AUDITORÍA                       │
 │ 📜 Inmutable | Filtrable por Usuario, Lienzo y Fecha | Reporte Foliado PDF/XLS │
 └────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Esquema de Base de Datos y Persistencia

Se añaden las estructuras de seguridad en **Neon PostgreSQL** (a través de `@neondatabase/serverless`) con persistencia relacional en la nube y caché de sesión web en navegador.

### 3.1. DDL Relacional en Neon PostgreSQL (`scripts/auth_schema.sql`)

```sql
-- ============================================================================
-- PROCESSTUDIO - MÓDULO DE AUTENTICACIÓN, GOBERNANZA Y AUDITORÍA
-- ============================================================================

-- 1. Tabla de Usuarios del Sistema
CREATE TABLE IF NOT EXISTS app_users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NULL,             -- Nulo si el usuario solo usa Google OAuth
    full_name VARCHAR(150) NOT NULL,
    organization_unit VARCHAR(160) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'BLOCKED')),
    google_id VARCHAR(100) NULL UNIQUE,
    avatar_url VARCHAR(500) NULL,
    
    -- Gobernanza de Reseteo de Contraseñas (Exclusivo Administrador)
    reset_request_status VARCHAR(20) NOT NULL DEFAULT 'NONE' CHECK (reset_request_status IN ('NONE', 'REQUESTED', 'CODE_ISSUED')),
    reset_requested_at TIMESTAMPTZ NULL,
    reset_code VARCHAR(6) NULL,                   -- Código temporal de 6 dígitos generado por el Admin
    reset_code_expires_at TIMESTAMPTZ NULL,       -- Expiración del código
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    
    -- Segundo Factor de Autenticación (2FA / TOTP)
    totp_secret VARCHAR(64) NULL,                 -- Clave secreta Base32 para TOTP (Google/Microsoft Auth)
    is_totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Solicitudes de Habilitación de Nuevas Cuentas (Sin auto-registro directo)
CREATE TABLE IF NOT EXISTS user_access_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    organization_unit VARCHAR(160) NOT NULL,
    justification TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    reviewed_by UUID REFERENCES app_users(id),
    reviewed_at TIMESTAMPTZ NULL,
    admin_notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Asignación Granular de Permisos por Lienzo (Proyecto)
CREATE TABLE IF NOT EXISTS project_user_permissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    project_file_name VARCHAR(120) NOT NULL,
    permission_level VARCHAR(20) NOT NULL CHECK (permission_level IN ('READ_ONLY', 'COMMENTS', 'EDITOR')),
    assigned_by UUID REFERENCES app_users(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, project_file_name)
);

-- 4. Candados Temporales de Concurrencia Suave para Lienzos (Soft-Locking)
CREATE TABLE IF NOT EXISTS canvas_active_locks (
    project_file_name VARCHAR(120) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
    user_name VARCHAR(150) NOT NULL,
    locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- 5. Registro Centralizado e Inmutable de Logs de Auditoría
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id UUID NULL REFERENCES app_users(id),
    user_email VARCHAR(255) NOT NULL,
    user_role VARCHAR(20) NOT NULL,
    action_type VARCHAR(60) NOT NULL,
    target_resource VARCHAR(200) NULL,
    details JSONB NOT NULL DEFAULT '{}',
    ip_client VARCHAR(45) NULL
);

-- Índices de Rendimiento para Consultas de Auditoría y Filtros del Dashboard
CREATE INDEX IF NOT EXISTS idx_users_email ON app_users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON app_users(role);
CREATE INDEX IF NOT EXISTS idx_user_perms_user_id ON project_user_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_perms_project ON project_user_permissions(project_file_name);
CREATE INDEX IF NOT EXISTS idx_locks_expires_at ON canvas_active_locks(expires_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_email ON audit_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action_type);
```

### 3.2. Adaptador de Sesión Web y Seguridad (`SecurityStorageService`)
- Ubicación: `src/services/securityStorageService.ts`
- Persistencia: Conexión cloud con **Neon PostgreSQL** y almacenamiento seguro de token de sesión en el navegador (`localStorage` / `sessionStorage`) con expiración automática.

---

## 4. Especificación Funcional de Componentes y Flujos

### 4.1. Flujo de Ingreso y Login con Google
1. **Modal de Autenticación (`AuthModal.tsx`):**
   - Campos: Correo electrónico y Contraseña.
   - Botón destacado con estilo oficial de Google: **"Continuar con Google"**.
   - Acceso con Google Identity Services (GIS) en web o mediante protocolo de autenticación seguro en Electron.
   - Enlace: *"¿Olvidaste tu contraseña? Restablecer contraseña"*.
   - Botón secundario: *"¿No tienes cuenta habilitada? Solicitar Habilitación"*.
2. **Validación de Identidad:**
   - Si el usuario se loguea por Google:
     - El token valida el correo (`email`) y su identificador (`google_id`).
     - Si el correo **existe y está ACTIVO** en `app_users`, se inicia la sesión y se registra `AUTH_LOGIN_GOOGLE` en los logs.
     - Si el correo **no está registrado o está pendiente**, el sistema bloquea el ingreso y muestra el mensaje: *"Tu correo no cuenta con habilitación activa en ProcesStudio. Por favor, solicita acceso a continuación."* completando automáticamente el formulario de solicitud con su nombre y correo de Google.

### 4.2. Flujo de "Solicitar Habilitación" (Cero Auto-Registro Libre)
1. **Modal `RequestAccessModal.tsx`:**
   - Formulario limpio y profesional:
     - Nombre y Apellido.
     - Correo electrónico institucional.
     - Unidad Organizativa / Dependencia.
     - Motivo o Justificación del requerimiento de acceso.
   - Al enviar:
     - Se registra en `user_access_requests` con estado `PENDING`.
     - Se dispara el evento de auditoría `ACCESS_REQUEST_SUBMITTED`.
     - El usuario recibe un mensaje de éxito: *"Tu solicitud de habilitación ha sido remitida al Administrador para su evaluación."*

### 4.3. Flujo de Restablecimiento de Contraseñas Exclusivo por Administrador
1. **Solicitud de Reseteo por el Usuario (`RequestPasswordResetModal.tsx`):**
   - El usuario presiona en la pantalla de login: *"¿Olvidaste tu contraseña? Solicitar restablecimiento"*.
   - Introduce su correo electrónico registrado.
   - El sistema actualiza en `app_users`: `reset_request_status = 'REQUESTED'` y `reset_requested_at = NOW()`.
   - Se muestra un diálogo informativo claro e ineludible al usuario:  
     *"Tu solicitud de restablecimiento ha sido enviada al Administrador. No podrás acceder hasta que el Administrador apruebe la solicitud y te informe el código numérico de 6 dígitos generado por el sistema."*
   - Se dispara el evento de auditoría `AUTH_RESET_REQUESTED_BY_USER`.
2. **Generación del Código por el Administrador (`AdminConsoleModal.tsx`):**
   - El Administrador es el **único facultado** para generar y autorizar el reseteo de claves.
   - En la Consola de Administración (pestaña *"Usuarios / Reseteo de Claves"*), el Administrador revisa las solicitudes pendientes o selecciona a cualquier usuario activo y presiona **"Generar Código de 6 Dígitos"**.
   - El sistema calcula un código aleatorio criptográfico de 6 dígitos (ej. `839201`), lo almacena en `app_users.reset_code` con expiración temporal, marca `reset_request_status = 'CODE_ISSUED'` y setea `must_change_password = true`.
   - La pantalla del Administrador muestra el código generado con un botón para copiar al portapapeles, para que el Administrador se lo informe formalmente al usuario por canal institucional seguro (correo, llamada o mensajería interna).
   - Se registra el evento de auditoría `AUTH_RESET_CODE_GENERATED_BY_ADMIN`.
3. **Ingreso del Usuario con Código de 6 Dígitos:**
   - Una vez informado del código por el Administrador, el usuario ingresa a la pantalla de login principal.
   - Escribe su correo electrónico y el **código de 6 dígitos en el campo de contraseña**.
   - El sistema valida el código y la vigencia temporal. Al autenticar, intercepta la sesión impidiendo el ingreso ordinario.
4. **Cambio Forzado Obligatorio de Contraseña (`ForcePasswordChangeModal.tsx`):**
   - Se abre un modal de pantalla bloqueante con los siguientes campos obligatorios:
     1. Código de 6 dígitos informado por el Administrador (para validación de posesión).
     2. Nueva Contraseña (mínimo 8 caracteres, alfanumérica).
     3. Confirmación de Nueva Contraseña.
   - Una vez validadas las reglas de seguridad, se calcula el nuevo `password_hash`, se anula el `reset_code`, se setea `must_change_password = false`, `reset_request_status = 'NONE'` y se registra `AUTH_PASSWORD_CHANGED_SUCCESS` en la auditoría.
   - El usuario queda autenticado y es dirigido a su Dashboard de lienzos asignados.

### 4.4. Bloqueo Suave de Concurrencia (*Canvas Soft-Locking*) [Sugerencia 1]
1. **Adquisición de Candado de Edición:**
   - Cuando un usuario con permiso de `Editor` abre un lienzo, el sistema registra un registro en `canvas_active_locks` con `expires_at = NOW() + INTERVAL '5 minutes'`.
   - Mientras el editor permanezca en la pantalla, se emite un latido (*heartbeat*) automático cada 60 segundos que extiende `expires_at`.
2. **Protección contra Sobrescrituras:**
   - Si otro usuario con rol de editor intenta abrir el mismo lienzo mientras el candado está vigente por otro usuario:
     - El lienzo se abre automáticamente en modo **`Solo Lectura`**.
     - Se muestra una barra de advertencia persistente en la cabecera:  
       *"⚠️ Este lienzo está siendo editado activamente por [Nombre del Usuario]. Tu sesión ha sido abierta en modo Solo Lectura para prevenir pérdida de datos."*
3. **Liberación del Candado:**
   - Al cerrar el lienzo, navegar al Dashboard o cerrar la pestaña del navegador, el candado se elimina de forma inmediata de la tabla `canvas_active_locks`.

### 4.5. Cierre de Sesión por Inactividad (*Idle Session Timeout*) [Sugerencia 2]
1. **Monitoreo de Actividad:**
   - El servicio `idleTimeoutService.ts` escucha eventos de interacción (`mousemove`, `keydown`, `pointerdown`, `scroll`).
   - El temporizador está configurado en un umbral estricto de **30 minutos**.
2. **Alerta Preventiva y Bloqueo:**
   - A los 28 minutos de inactividad, se despliega una notificación flotante con cuenta regresiva: *"Tu sesión se suspenderá en 2 minutos por inactividad. Haz clic para continuar."*
   - A los 30 minutos, se bloquea la interfaz con un protector opaco de seguridad, solicitando reingreso de contraseña o confirmación con Google para reanudar el trabajo, evitando exposición en puestos compartidos.

### 4.6. Autenticación de Doble Factor (2FA / TOTP) para Administradores [Sugerencia 6]
1. **Enrolamiento de Dispositivo:**
   - En la primera sesión del Administrador (o en su panel de seguridad), el sistema genera un secreto criptográfico Base32 y muestra un código QR estándar (RFC 6238).
   - El Administrador escanea el código con Google Authenticator, Microsoft Authenticator o Authy, e ingresa el primer código de verificación para activar `is_totp_enabled = true`.
2. **Desafío en el Inicio de Sesión:**
   - Al iniciar sesión con credenciales de Administrador (o cuenta de Google asociada al rol `ADMIN`), tras superar el primer factor se despliega la pantalla obligatoria de validación TOTP de 6 dígitos.
   - Sin el ingreso correcto del código temporal generado por la app móvil, el sistema no otorga token de Administrador ni acceso a la Consola de Administración.


---

## 5. Matriz de Roles y Gobernanza por Lienzo

### 5.1. Rol Administrador (`ADMIN`)
- **Visibilidad Global:** Acceso total a todos los lienzos de trabajo.
- **Consola de Administración (`AdminConsoleModal.tsx`)**:
  - **Pestaña Solicitudes de Habilitación:** Lista reactiva de pedidos con detalle de usuario, área y justificación. Botones "Aprobar como Usuario / Administrador" y "Rechazar con observaciones".
  - **Pestaña Usuarios del Sistema:** Alta manual, desactivación/reactivación de usuarios, reseteo forzado de contraseñas.
  - **Pestaña Asignación de Lienzos:** Matriz interactiva donde el Administrador selecciona un usuario y un lienzo, definiendo su nivel de permiso (`Solo Lectura`, `Comentarios`, `Editor`). Botón de desasignación instantánea.
  - **Pestaña Logs de Auditoría:** Visor centralizado y filtrable.

### 5.2. Rol Usuario (`USER`)
- **Dashboard Personalizado (`ProjectDashboard.tsx`):**
  - El listado de proyectos se filtra estrictamente para mostrar **únicamente los lienzos asignados al usuario por el Administrador**.
  - Si un usuario no tiene proyectos asignados, se le muestra un mensaje claro con botón para solicitar asignación de lienzos.
  - Cada tarjeta de proyecto exhibe una insignia con su nivel de permiso:
    - `[👁️ Solo Lectura]`
    - `[💬 Comentarios]`
    - `[✏️ Editor]`

### 5.3. Comportamiento del Lienzo según Nivel de Permiso

| Capacidad / Herramienta | 👁️ Solo Lectura | 💬 Comentarios | ✏️ Editor |
| :--- | :---: | :---: | :---: |
| Navegar y hacer zoom en el lienzo | ✅ Sí | ✅ Sí | ✅ Sí |
| Inspeccionar propiedades de actividades | ✅ Modo Lectura | ✅ Modo Lectura | ✅ Edición total |
| Arrastrar actividades BPMN (Tareas, Compuertas, Eventos) | ❌ Bloqueado | ❌ Bloqueado | ✅ Sí |
| Crear o modificar carriles funcionales (Swimlanes) | ❌ Bloqueado | ❌ Bloqueado | ✅ Sí |
| **Colocar y editar Notas Adhesivas (`StickyNote`)** | ❌ Bloqueado | **✅ HABILITADO** | ✅ Sí |
| Asignar nota a un nodo del proceso (`relatedNodeId`) | ❌ Bloqueado | **✅ HABILITADO** | ✅ Sí |
| Eliminar o modificar el flujo existente de proceso | ❌ Bloqueado | ❌ Bloqueado | ✅ Sí |
| Asistente de IA y Recomendaciones Radiales | ❌ Bloqueado | ❌ Bloqueado | ✅ Sí |
| Guardar cambios en el proyecto | ❌ Bloqueado | ✅ Guarda Notas | ✅ Guarda Todo |
| Exportar a PDF / PNG / Word / BPMN XML | ✅ Sí | ✅ Sí | ✅ Sí |

#### Detalle Técnico del Modo Comentarios:
- En `SidebarPalette.tsx`, cuando el permiso es `COMMENTS`, **se deshabilitan visual y funcionalmente todos los grupos de paleta excepto "Anotaciones y Artefactos -> StickyNote"**.
- En `ProcessCanvas.tsx`, los eventos de arrastre (*drag & drop*) rechazan cualquier nodo cuyo tipo sea distinto a `StickyNote`.
- Los nodos existentes tienen su bandera `draggable` y `selectable` protegida contra alteraciones destructivas.
- Toda nota colocada por el usuario registra automáticamente:
  - Nombre del autor (`authorName`), correo y fecha.
  - Generación de log de auditoría: `CANVAS_COMMENT_ADDED`.

---

## 6. Registro Centralizado de Logs de Auditoría

### 6.1. Acceso Exclusivo de Administrador
El panel de logs estará completamente oculto e inaccesible para usuarios regulares. Solo usuarios con `role === 'ADMIN'` disponen del botón de acceso a la Consola de Auditoría en la cabecera (`Header.tsx`).

### 6.2. Catálogo de Acciones Auditadas

| Categoría | Código de Acción | Descripción del Evento |
| :--- | :--- | :--- |
| **Autenticación** | `AUTH_LOGIN_SUCCESS` | Inicio de sesión exitoso con correo y contraseña. |
| **Autenticación** | `AUTH_LOGIN_GOOGLE` | Inicio de sesión exitoso mediante Google OAuth. |
| **Autenticación** | `AUTH_LOGIN_FAILED` | Intento fallido de inicio de sesión (credenciales incorrectas). |
| **Autenticación** | `AUTH_LOGOUT` | Cierre de sesión voluntario del usuario. |
| **Autenticación** | `AUTH_RESET_REQUESTED` | Usuario solicita restablecimiento de contraseña al Administrador. |
| **Autenticación** | `AUTH_RESET_CODE_ISSUED` | Administrador autoriza y genera código numérico de 6 dígitos. |
| **Autenticación** | `AUTH_PASSWORD_CHANGED` | Contraseña actualizada con éxito tras ingresar código de 6 dígitos informado. |
| **Autenticación** | `AUTH_2FA_VERIFIED` | Verificación exitosa de token TOTP de 6 dígitos para Administrador. |
| **Habilitación** | `ACCESS_REQUEST_SUBMITTED` | Usuario envía formulario solicitando alta en el sistema. |
| **Habilitación** | `ACCESS_REQUEST_APPROVED` | Administrador aprueba solicitud y asigna rol inicial. |
| **Habilitación** | `ACCESS_REQUEST_REJECTED` | Administrador rechaza solicitud de usuario. |
| **Gobernanza** | `CANVAS_PERMISSION_ASSIGNED` | Administrador asigna o modifica permiso de un lienzo a un usuario. |
| **Gobernanza** | `CANVAS_PERMISSION_REMOVED` | Administrador desasigna un lienzo a un usuario. |
| **Concurrencia** | `CANVAS_LOCK_ACQUIRED` | Usuario con permiso Editor toma candado de edición sobre el lienzo. |
| **Concurrencia** | `CANVAS_LOCK_RELEASED` | Candado de edición liberado voluntariamente o por expiración de latido. |
| **Lienzo** | `CANVAS_OPENED` | Apertura de un lienzo para visualización o trabajo. |
| **Lienzo** | `CANVAS_COMMENT_ADDED` | Usuario agrega una Nota Adhesiva (`StickyNote`) con observaciones. |
| **Lienzo** | `CANVAS_COMMENT_UPDATED` | Modificación de texto o vinculación de una nota. |
| **Lienzo** | `CANVAS_PROJECT_SAVED` | Guardado de nueva versión del proceso por un editor. |
| **Lienzo** | `CANVAS_EXPORT_GENERATED` | Exportación del diagrama en PDF, Word, BPMN o PNG. |

### 6.3. Interfaz del Visor de Logs (`AuditLogsView.tsx`)
- Filtros reactivos combinables:
  - Selector de Usuario / Correo.
  - Selector de Categoría de Acción (Acceso, Lienzos, Comentarios, Gobernanza, Concurrencia).
  - Selector de Proyecto / Lienzo específico.
  - Selector de Rango de Fechas (Desde - Hasta).
- Buscador textual sobre detalles y metadatos.
- **Botón de Exportación a Excel (.xlsx):** Descarga del informe tabular de auditoría listo para procesamiento y análisis.

### 6.4. Generación de Informe Foliado y Certificado en PDF (ISO 9001:2015) [Sugerencia 7]
1. **Emisión de Documento Oficial:**
   - Botón destacado en el visor de logs: **"Exportar Informe Foliado PDF (ISO 9001)"**.
   - Motor generador con `jspdf` que maqueta un reporte formal con numeración de páginas foliadas (*Página X de Y*).
2. **Estructura Normativa del Reporte:**
   - **Encabezado Institucional:** Logotipo de ProcesStudio, código de control documental (`AUD-ISO-9001-XXXX`), fecha de emisión y usuario administrador solicitante.
   - **Criterios de Alcance:** Rango cronológico auditado, usuarios y procesos comprendidos.
   - **Matriz de Trazabilidad:** Tabla formateada con marcas de tiempo en formato ISO 8601, identidad del operador, rol, acción ejecutada, recurso objetivo y resumen de cambios.
   - **Sello Criptográfico de Integridad:** Cálculo de hash SHA-256 sobre el cuerpo del reporte para verificar inmutabilidad documental.
   - **Bloque de Firmas:** Espacio formal para rúbrica del Auditor de Calidad y del Responsable del Sistema.


---

## 7. Historias de Usuario a Incorporar en Excel (`generate-user-stories.cjs`)

Conforme a la **Directiva 4**, estas historias se registrarán con su numeración correlativa inmediata a partir de `PST-069`:

```javascript
[
  {
    id: 'PST-069',
    modulo: 'Autenticación & Acceso',
    titulo: 'Login con Google, Correo y Solicitud de Habilitación de Cuenta',
    historiaUsuario: 'Como usuario corporativo, quiero ingresar a ProcesStudio mediante mi correo o cuenta de Google y contar con un formulario para solicitar habilitación al administrador sin registro público directo, para asegurar un acceso controlado y gobernado a los procesos de la organización.',
    criteriosAceptacion: '1. Pantalla de login con campos de Email/Contraseña y botón oficial de Continuar con Google.\n2. Bloqueo de auto-registro libre; botón Solicitar Habilitación con modal guiado (Nombre, Email, Área y Justificación).\n3. Solicitud registrada en estado PENDING para aprobación del Administrador.\n4. Rechazo amigable si un correo de Google no se encuentra previamente habilitado en el sistema.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-070',
    modulo: 'Seguridad & Credenciales',
    titulo: 'Solicitud y Generación Administrativa de Código de 6 Dígitos con Cambio Forzado de Contraseña',
    historiaUsuario: 'Como usuario que olvidó su clave, quiero solicitar el restablecimiento al administrador para que este genere un código de 6 dígitos que me informe formalmente y me sirva para ingresar, obligándome inmediatamente a establecer una nueva contraseña con confirmación, para garantizar un reseteo plenamente gobernado.',
    criteriosAceptacion: '1. Botón "Solicitar restablecimiento" en la pantalla de login que deja al usuario en espera y registra la petición en estado REQUESTED.\n2. El Administrador es el único facultado para aprobar y generar el código criptográfico de 6 dígitos en su consola.\n3. El Administrador comunica el código informado al usuario por canal corporativo seguro.\n4. Ingreso del código de 6 dígitos en el campo de contraseña del login.\n5. Intercepción inmediata de la sesión mediante modal bloqueante ForcePasswordChangeModal.\n6. Exigencia de validación: código informado, nueva contraseña y confirmación coincidente.\n7. Actualización segura del hash y registro del evento en los logs de auditoría.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-071',
    modulo: 'Gobernanza & RBAC',
    titulo: 'Consola de Administración, Asignación de Lienzos con Matriz de Permisos y 2FA',
    historiaUsuario: 'Como administrador de ProcesStudio, quiero una consola centralizada protegida por doble factor de autenticación (2FA / TOTP) para gestionar usuarios, aprobar solicitudes y asignar o desasignar lienzos de trabajo con permisos de Solo Lectura, Comentarios o Editor, para gobernar con precisión los accesos a la propiedad intelectual de la empresa.',
    criteriosAceptacion: '1. Panel AdminConsoleModal accesible únicamente para usuarios con rol ADMIN tras superar validación TOTP de 6 dígitos.\n2. Pestaña de revisión de solicitudes de habilitación con botones de Aprobar y Rechazar.\n3. Matriz de asignación de lienzos por usuario con selector de niveles: Solo Lectura, Comentarios y Editor.\n4. Acción de desasignación con 1-clic que revoca el acceso del usuario a dicho lienzo.\n5. El dashboard de los usuarios regulares solo muestra los proyectos que les fueron asignados.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-072',
    modulo: 'Lienzo BPMN & Colaboración',
    titulo: 'Lienzo Restringido en Modo Comentarios (Uso Exclusivo de Notas Adhesivas)',
    historiaUsuario: 'Como usuario revisor con permiso de Comentarios sobre un lienzo, quiero poder colocar y editar únicamente Notas Adhesivas sobre el diagrama sin poder alterar el flujo BPMN ni los carriles, para formular observaciones y recomendaciones sin desconfigurar el proceso.',
    criteriosAceptacion: '1. En modo Comentarios, la paleta lateral bloquea todas las tareas, compuertas y carriles, habilitando únicamente el nodo Nota (StickyNote).\n2. El lienzo impide el arrastre o eliminación de actividades preexistentes.\n3. La nota colocada incluye automáticamente autor, fecha y opción de vinculación a una actividad del proceso.\n4. El guardado en este modo preserva intacta la estructura BPMN y actualiza únicamente las anotaciones.\n5. Registro automático de auditoría CANVAS_COMMENT_ADDED.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-073',
    modulo: 'Auditoría & Calidad ISO 9001',
    titulo: 'Registro Centralizado de Logs de Auditoría y Reporte Foliado Certificado PDF (ISO 9001)',
    historiaUsuario: 'Como administrador y responsable de calidad ISO 9001, quiero un registro inmutable y filtrable de todas las interacciones de los usuarios en el sistema, con generación de un reporte foliado oficial en PDF, para auditar accesos, comentarios y modificaciones ante entes certificadores.',
    criteriosAceptacion: '1. Tabla audit_logs en Neon con registro append-only de autenticación, notas, ediciones y permisos.\n2. Visor de auditoría integrado en la consola de administración con filtros por fecha, usuario, acción y proyecto.\n3. Acceso estrictamente vedado para usuarios que no sean administradores.\n4. Botón de exportación del historial tabular a archivo Excel (.xlsx).\n5. Botón de generación de informe foliado oficial en PDF (ISO 9001) con encabezado normativo, código de control, sello criptográfico SHA-256 y bloque de firmas.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-074',
    modulo: 'Concurrencia, Sesión & 2FA',
    titulo: 'Bloqueo Suave de Concurrencia (Soft-Locking), Timeout por Inactividad y Doble Factor (2FA)',
    historiaUsuario: 'Como usuario y administrador de ProcesStudio, quiero contar con candados temporales en lienzos para evitar sobrescrituras entre editores, cierre automático de sesión tras 30 minutos de inactividad y segundo factor de autenticación (2FA / TOTP) para administradores, para garantizar la integridad operativa y la protección de datos corporativos.',
    criteriosAceptacion: '1. Adquisición automática de candado con latido (heartbeat) de 60s al abrir lienzo en modo Editor; otros usuarios ingresan en Solo Lectura con aviso persistente.\n2. Liberación inmediata de candado al cerrar el lienzo, salir o expirar el latido.\n3. Temporizador de inactividad de 30 minutos con alerta previa a los 28 min y bloqueo de pantalla con cortina de seguridad.\n4. Enrolamiento con código QR y validación obligatoria de token TOTP de 6 dígitos para el rol Administrador.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-075',
    modulo: 'Autenticación Mandatoria & Ocultamiento de Lienzos',
    titulo: 'Barrera de Entrada Obligatoria, Admin egdeprada@gmail.com y Ocultamiento de Lienzos No Asignados',
    historiaUsuario: 'Como director de seguridad y administrador de ProcesStudio, quiero que el sistema requiera obligatoriamente iniciar sesión antes de mostrar cualquier pantalla, que mi cuenta de Google egdeprada@gmail.com esté configurada como Administrador principal con acceso automático, y que los usuarios regulares no vean bajo ningún concepto ningún lienzo que no tengan asignado, para impedir el acceso anónimo y resguardar la confidencialidad de los procesos.',
    criteriosAceptacion: '1. Al cargar la aplicación sin sesión activa (currentUser === null), el sistema despliega de forma obligatoria y bloqueante el modal de acceso AuthModal en modo pantalla completa sin opción de cerrar o cancelar.\n2. Se bloquea totalmente el renderizado y acceso al Dashboard de Proyectos y al Canvas hasta que la autenticación sea exitosa.\n3. Configuración del correo egdeprada@gmail.com como usuario Administrador principal por defecto con reconocimiento automático de rol ADMIN en Google Login.\n4. Ocultamiento total en el Dashboard: los usuarios con rol USER no ven ningún lienzo que no tengan explícitamente asignado en la matriz de permisos.\n5. Si un usuario no tiene lienzos asignados, el Dashboard muestra un estado vacío institucional impidiendo el acceso a diagramas ajenos.\n6. Rechazo automático con redirección al Dashboard si un usuario intenta forzar la carga de un proyecto no asignado.',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-076',
    modulo: 'Seguridad & UI Confidencialidad',
    titulo: 'Limpieza Estética, Confidencialidad UI y Flujo Canónico de Google Sign-In',
    historiaUsuario: 'Como director de seguridad y usuario corporativo, quiero que la interfaz de acceso elimine subtítulos técnicos, textos que expongan códigos de reseteo o correos electrónicos particulares, y ofrezca el botón oficial "Continuar con Google", para garantizar una estética premium y la máxima confidencialidad.',
    criteriosAceptacion: '1. Supresión del subtítulo de gobernanza en AuthModal.\n2. Simplificación del campo de contraseña (etiqueta CONTRASEÑA y placeholder de puntos discretos).\n3. Botón oficial "Continuar con Google" sin correos expuestos.\n4. Reconocimiento interno y automático de egdeprada@gmail.com como ADMIN.',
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
    modulo: 'Gobernanza & Colaboración por Proyecto',
    titulo: 'Gestión Descentralizada de Participantes y Permisos desde el Proyecto (Creador y Administradores)',
    historiaUsuario: 'Como usuario creador de un proceso o administrador de ProcesStudio, quiero gestionar los participantes y sus niveles de permiso (Solo Lectura, Comentarios, Editor) directamente desde el propio proyecto mediante un botón dedicado, para colaborar ágilmente sin depender exclusivamente de la consola central del administrador.',
    criteriosAceptacion: '1. Botón de acceso directo "Participantes" (icono Users) visible en la tarjeta del proyecto en el Dashboard y en la cabecera del lienzo cuando el proceso está abierto.\n2. Autorización Dual: Habilitado para usuarios con rol ADMIN y para el usuario creador/autor del proyecto; oculto o bloqueado para otros usuarios.\n3. Modal ProjectParticipantsModal con visualización de participantes actuales, cambio rápido de nivel de permiso (READ_ONLY, COMMENTS, EDITOR) y revocación de acceso.\n4. Asignador de nuevos participantes con buscador de usuarios activos del sistema y selector de rol de colaboración.\n5. Persistencia relacional en Neon PostgreSQL (project_user_permissions) y fallback local, con registro inmutable de auditoría (CANVAS_PERMISSION_ASSIGNED y CANVAS_PERMISSION_REMOVED).',
    fechaImplementacion: '2026-10-28',
    estado: 'Implementado / Producción'
  }
];
```

---

## 8. Estado de Sugerencias de Gestión de Usuarios

Las recomendaciones técnicas evaluadas han sido clasificadas e integradas al alcance de acuerdo a la decisión de diseño:

### 1. Bloqueo Suave de Concurrencia (*Canvas Soft-Locking*) — [✅ INCORPORADO AL ALCANCE PRINCIPAL]
- **Implementación:** Tabla `canvas_active_locks` en Neon, adquisición automática de candado para rol `Editor` con latido (*heartbeat*) de 60 segundos. Si otro editor intenta ingresar, el lienzo se abre en modo `Solo Lectura` con alerta informativa de edición concurrente.

### 2. Cierre de Sesión por Inactividad (*Idle Session Timeout*) — [✅ INCORPORADO AL ALCANCE PRINCIPAL]
- **Implementación:** Servicio global de monitoreo de actividad con temporizador de 30 minutos. Notificación preventiva a los 28 minutos y bloqueo con pantalla de seguridad a los 30 minutos requiriendo reingreso de credenciales.

### 6. Autenticación de Doble Factor (2FA / TOTP) para Administradores — [✅ INCORPORADO AL ALCANCE PRINCIPAL]
- **Implementación:** Enrolamiento con código QR estándar RFC 6238 para Google Authenticator o Microsoft Authenticator. Desafío de token dinámico de 6 dígitos obligatorio al iniciar sesión como Administrador para acceder a la Consola y herramientas de gobernanza.

### 7. Exportación Foliada de Auditoría para Certificaciones ISO 9001 — [✅ INCORPORADO AL ALCANCE PRINCIPAL]
- **Implementación:** Botón de generación con `jspdf` de informe oficial foliado (*Página X de Y*), membretado, con código de control documental (`AUD-ISO-9001`), rango auditado, matriz de trazabilidad, cálculo de hash criptográfico de integridad SHA-256 y bloque de firmas para auditoría de calidad.

---

### Sugerencias Adicionales para Fases Futuras

### 3. Resiliencia de Conexión de Red (*Network Resilience & Reconnection*)
- Reintento automático exponencial y caché de estado en navegador para las credenciales y permisos del usuario activo.

### 4. Vinculación Inteligente de Comentarios a Carriles y Roles
- Asignación de rol o carril responsable al redactar una Nota Adhesiva (`StickyNote`).

### 5. Integración de Correo Transaccional (Resend API / SMTP Institucional)
- Despacho automático de notificaciones a casillas corporativas si se configuran variables de entorno SMTP/Resend.

### 8. Enlace de Activación de Un Solo Uso (*Magic Invite Link*)
- Generación de token temporal de acceso directo de un solo uso al aprobar una solicitud de habilitación.

---

## 9. Hoja de Ruta de Ejecución Técnica Específica

1. **Configuración de la Cuenta de Administrador Principal (`egdeprada@gmail.com`):**
   - **`scripts/auth_schema.sql`:** Actualizar la semilla DDL de inserción inicial para que el administrador sea `egdeprada@gmail.com` con nombre "Edgar González de Prada" y rol `ADMIN`.
   - **`src/services/authService.ts`:**
     - Modificar la inicialización para sembrar `egdeprada@gmail.com` con rol `ADMIN`.
     - Migración automática: si existe un usuario previo `admin@processtudio.com` en Neon o `localStorage`, migrar automáticamente sus asignaciones y privilegios hacia `egdeprada@gmail.com`.
     - **Reconocimiento en Google Login (`loginWithGoogle`):** Cuando la credencial o el correo verificado de Google sea `egdeprada@gmail.com`, el sistema garantiza automáticamente el rol `ADMIN` (activo de inmediato, sin requerir aprobación de terceros).
2. **Implementación de Barrera de Acceso Obligatoria (Auth Gatekeeper):**
   - **`src/App.tsx`:**
     - Si `currentUser === null` (no hay usuario con sesión activa en `useAuthStore`), la aplicación **no monta el Dashboard ni el Lienzo**.
     - En su lugar, se renderiza la pantalla de autenticación central con diseño de alta gama y fondo blur envolvente.
   - **`src/components/auth/AuthModal.tsx`:**
     - Modo `gatekeeper`: Ocultar el botón `X` de cerrar y evitar el cierre por clic externo mientras no exista una sesión activa.
     - Opciones disponibles para el usuario:
       - **Botón Oficial de Google Login** (Acceso con 1-clic con `egdeprada@gmail.com` para administrador o cualquier usuario habilitado).
       - **Formulario de Email y Contraseña**.
       - **"¿Olvidaste tu contraseña?"**: Solicitar restablecimiento (queda en espera del código de 6 dígitos que el Administrador generará en su consola).
       - **"¿No tienes cuenta? Solicitar Habilitación"**: Formulario guiado de solicitud de acceso institucional.
3. **Ocultamiento Total de Lienzos No Asignados (*Zero-Visibility*):**
   - **`src/services/permissionService.ts`:**
     - `getAssignedProjectFileNamesSync(user)`: para usuarios `USER`, retornar estrictamente los lienzos con asignación activa en `['READ_ONLY', 'COMMENTS', 'EDITOR']`. Excluir todo lienzo desasignado o no vinculado. Para `ADMIN`, retornar `'ALL'`.
   - **`src/components/dashboard/ProjectDashboard.tsx`:**
     - Filtrar estrictamente `visibleProjects`.
     - Si `visibleProjects.length === 0`, desplegar un estado vacío institucional: *"No tienes lienzos asignados actualmente. Solicita asignación al Administrador del sistema para acceder a tus procesos."*
   - **`src/components/canvas/ProcessCanvas.tsx`:**
     - Salvaguarda: si `currentUser.role === 'USER'` y el lienzo abierto no cuenta con asignación válida, abortar la visualización y conmutar a la vista Dashboard con mensaje de denegación de acceso.
4. **Limpieza Estética y Supresión de Textos en el Modal de Acceso (PST-076):**
   - **`src/components/auth/AuthModal.tsx`:**
     - **Quitar subtítulo de cabecera:** Remover la línea *"Gobernanza, Roles y Calidad ISO 9001"*, dejando la cabecera limpia con el título principal.
     - **Simplificar campo de contraseña:**
       - Cambiar la etiqueta a **"CONTRASEÑA"** (removiendo *"O CÓDIGO DE 6 DÍGITOS"*).
       - Cambiar el placeholder a **"••••••••"** (removiendo *"o código de 6 dígitos"*).
       *(Nota: si el usuario ingresa su código provisorio de 6 dígitos en este campo, el sistema seguirá reconociéndolo internamente para forzar el cambio de clave, pero sin exponerlo en el texto).*
     - **Limpiar botón de Google:** Texto canónico oficial **"Continuar con Google"** (sin correos entre paréntesis).
     - **Eliminar pie informativo:** Quitar por completo el texto *"El correo egdeprada@gmail.com ingresa automáticamente como ADMIN"*.
     - **Flujo Estándar Canónico de Google Sign-In:** Al pulsar *"Continuar con Google"*, se activa el selector/flujo normal de Google (Google Identity Services / selector oficial de cuenta). El servicio procesa el resultado internamente sin exponer credenciales en la interfaz.
   - **`src/components/dashboard/ProjectDashboard.tsx`:**
     - En el estado vacío para usuarios sin procesos, mantener la leyenda formal sin correos particulares: *"Actualmente no cuentas con lienzos habilitados para lectura, comentarios o edición. Solicita al Administrador del Sistema la asignación correspondiente de tus procesos."*
   - **`src/services/authService.ts`:**
     - Reconocimiento administrativo interno y transparente para `egdeprada@gmail.com` tras la autenticación de Google, sin pre-condicionar ni exhibir el correo en la interfaz pública.
5. **Integración en Vivo de Google OAuth 2.0 con Redirección a accounts.google.com y Captura de Token (PST-077):**
   - **`.env`:** Registrar el identificador oficial de cliente provisto:  
     `VITE_GOOGLE_CLIENT_ID=724069436598-8pqlisa1k2cv3u8ik2t252pdmtm79n1u.apps.googleusercontent.com`
   - **`src/components/auth/AuthModal.tsx`:**
     - Al pulsar *"Continuar con Google"*, el sistema construye la URL oficial de Google OAuth 2.0 y redirige el navegador directamente a:  
       `https://accounts.google.com/o/oauth2/v2/auth?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(window.location.origin)}&response_type=token&scope=email%20profile%20openid&prompt=select_account`
     - El usuario experimenta la pantalla nativa de inicio de sesión y consentimiento de Google (`accounts.google.com`).
   - **`src/services/googleAuthService.ts` / `src/store/useAuthStore.ts` / `App.tsx`:**
     - Al retornar Google con el fragmento de URL `#access_token=...`:
       1. Extrae de forma segura el access token.
       2. Limpia la barra de direcciones con `history.replaceState`.
       3. Realiza la consulta a la API de perfil oficial de Google (`https://www.googleapis.com/oauth2/v3/userinfo`).
       4. Transfiere el perfil verificado `{ email, fullName, googleId, avatarUrl }` a `AuthService.loginWithGoogle()`.
       5. Si el correo devuelto es `egdeprada@gmail.com`, accede de inmediato como **`ADMIN`**; si es otro usuario habilitado, como **`USER`**.
6. **Indicador de Versión Dinámica Global en Esquina Inferior Derecha (PST-078) [✅ IMPLEMENTADO]:**
   - **`src/constants/version.ts`:**
     - Definir la fuente única de verdad del versionado semántico corporativo: `APP_VERSION = '1.5.1'`.
     - Exportar helper `getFormattedAppVersion()` que retorna el formato canónico solicitado: `V 01.05.01` (con padding de dos dígitos por segmento `xx.xx.xx`).
   - **`package.json`:**
     - Sincronizar el campo `"version": "1.5.1"`.
   - **`src/components/common/VersionBadge.tsx`:**
     - Componente sutil, estético y no obstructivo anclado en la esquina inferior derecha (`fixed bottom-2.5 right-3.5 z-40`).
     - Tipografía monoespaciada legible, fondo translúcido suave con borde tenue para adaptarse tanto a fondos claros como oscuros, sin colisionar con botones ni paneles.
   - **`src/App.tsx`:**
     - Renderizar `<VersionBadge />` de forma omnipresente: visible tanto en el portal de acceso/login (Gatekeeper) como en el espacio de trabajo principal de ProcesStudio.
   - **Criterio de Incremento Semántico a partir de ahora:**
     - **Mayor (`XX.00.00`):** Cambios de arquitectura mayores o rediseños estructurales.
     - **Menor (`01.XX.00`):** Incorporación de nuevos módulos o funcionalidades de peso.
     - **Parche (`01.05.XX`):** Correcciones, ajustes de interfaz, optimizaciones y evoluciones puntuales.
7. **Alta y Edición Integral de Usuarios por el Administrador (PST-079) [✅ IMPLEMENTADO]:**
   - **`src/services/authService.ts`:**
     - Incorporar método `createUserByAdmin(adminUser: AppUser, data: CreateUserPayload)`:
       - Valida que `adminUser.role === 'ADMIN'`.
       - Valida formato de correo y que no exista previamente en `app_users` (Neon y local).
       - Permite definir contraseña directa (hash con `hashPassword`) o generar código provisorio de 6 dígitos con `must_change_password = true` y expiración a 7 días.
       - Inserta el registro en Neon PostgreSQL (`app_users`) y en `localStorage`.
       - Registra evento de auditoría `USER_CREATED_BY_ADMIN`.
     - Incorporar método `updateUserByAdmin(adminUser: AppUser, targetUserId: string, data: UpdateUserPayload)`:
       - Valida permisos administrativos.
       - Salvaguarda: impide que el administrador en sesión activa se desactive o se degrade a sí mismo de `ADMIN` a `USER`.
       - Valida no duplicidad de correo en caso de actualización de email.
       - Actualiza campos: `full_name`, `organization_unit`, `role`, `status`, y opcionalmente `password_hash` / `must_change_password`.
       - Si el usuario editado es el usuario actual, refresca el estado en `useAuthStore`.
       - Registra evento de auditoría `USER_UPDATED_BY_ADMIN` con el detalle de campos modificados.
   - **`src/components/admin/UserFormModal.tsx`:**
     - Modal dedicado con diseño premium, tabs y validaciones:
       - Modo **Crear**: Título *"Alta de Nuevo Usuario Corporativo"*, campos limpios, selector de rol (`ADMIN` / `USER`), selector de área/dependencia y opción de clave (Código provisorio de 6 dígitos o Contraseña manual).
       - Modo **Editar**: Título *"Modificación de Usuario"*, precarga de datos, badges de estado, toggles de estado y clave.
   - **`src/components/admin/AdminConsoleModal.tsx`:**
     - En la cabecera de la pestaña *"Usuarios & Claves"*, incorporar botón destacado **"+ Nuevo Usuario"** con icono `UserPlus`.
     - En cada fila de la tabla de usuarios, incorporar botón **"Editar"** con icono `Pencil` junto a las acciones existentes.
     - Diálogo de éxito con código de 6 dígitos en caso de que se haya seleccionado contraseña temporal generada.
   - **Incremento de Versión Semántica:**
     - Elevar versión de la aplicación a `1.6.0` (indicador `V 01.06.00`).
   - **Sincronización:**
     - Compilación limpia (`npm run build`), registro de 79 historias de usuario en Excel y auto-push Git.

8. **Gestión Descentralizada de Participantes y Permisos desde el Proyecto (PST-080) [✅ IMPLEMENTADO]:**
   - **`src/types/project.ts`:**
     - Enriquecer `ProjectDocumentControl` y `ProjectSummary` con campos opcionales `createdByEmail?: string` y `createdByUserId?: string` para trazabilidad de autoría.
   - **`src/services/permissionService.ts`:**
     - Implementar `canUserManageProjectParticipants(user: AppUser | null, project: { authorName?: string; createdByEmail?: string; createdByUserId?: string } | null): boolean`: valida si el usuario es `ADMIN` o el creador del proyecto.
     - Adaptar `assignPermission` y `removePermission` para permitir la ejecución tanto a `ADMIN` como al creador del proyecto validado.
     - Incorporar método `listProjectParticipants(projectFileName: string)` que cruza las asignaciones activas con los perfiles en `app_users` devolviendo nombre, email, área y nivel de permiso.
   - **`src/components/modals/ProjectParticipantsModal.tsx`:**
     - Modal dedicado de gobernanza por proyecto:
       - Cabecera con datos del proceso: Título, Código (`PRC-XXXX`), Versión y Creador.
       - Lista de participantes con avatar, área y selector de nivel (`READ_ONLY`, `COMMENTS`, `EDITOR`).
       - Botón de remoción de participante (con protección del creador).
       - Sección para agregar nuevo participante con buscador de usuarios y asignación con 1-clic.
   - **`src/components/dashboard/ProjectCard.tsx`:**
     - En el pie de acciones, junto a Duplicar y Eliminar, incorporar botón con icono `Users` ("Participantes y Permisos"), condicionado a `canManageParticipants`.
   - **`src/components/layout/Header.tsx`:**
     - En la barra superior del lienzo, incorporar botón "Participantes" cuando el proyecto está activo, permitiendo gestionar los accesos sin salir al Dashboard.
   - **`src/components/modals/NewProjectModal.tsx` & `src/store/useProjectStore.ts`:**
     - Al crear un proyecto, sellar `createdByEmail: currentUser.email`, `createdByUserId: currentUser.id` y conceder automáticamente permiso `EDITOR` al creador en la base de datos.
   - **Incremento de Versión Semántica:**
     - Versión de la aplicación elevada a `1.7.0` (indicador `V 01.07.00`).
   - **Sincronización:**
     - Compilación limpia (`npm run build`), registro de 80 historias de usuario en Excel y auto-push Git.

9. **Edición de Metadatos del Proyecto por el Dueño y Limpieza Visual de Interfaz (PST-081) [✅ IMPLEMENTADO]:**
   - **1. Edición de Datos de la Tarjeta del Proyecto por el Dueño / Administrador:**
     - **Componente Modal `src/components/modals/EditProjectModal.tsx`:**
       - Formulario modal guiado con estilo Antigravity IDE (glassmorphism, animaciones fluidas).
       - Campos editables:
         - **Título Formal del Procedimiento** (`documentTitle`)
         - **Código Documental** (`documentCode`) (ej. `PRC-9413`)
         - **Responsable / Autor del Modelado** (`authorName`)
         - **Unidad Organizativa / Dependencia** (`organizationUnit`)
         - **Objetivo / Alcance del Proceso** (`processObjective`)
       - Carga de datos directamente del archivo JSON con `StorageService.loadProject(fileName)`.
       - Al guardar:
         - Actualiza los campos de `documentControl` en el objeto del proyecto.
         - Sincroniza el nombre y organización de la piscina principal (`pool_1.name = documentTitle`, `organization = organizationUnit`).
         - Guarda los cambios en disco/almacenamiento mediante `StorageService.saveProject(updatedProject)`.
         - Si el proyecto editado coincide con el proyecto activo en lienzo (`currentProject.fileName === fileName`), actualiza reactivamente el estado en `useProjectStore` para sincronizar la interfaz sin recargas.
         - Refresca el listado de proyectos con `refreshProjectList()`.
         - Registra el evento de auditoría `PROJECT_METADATA_UPDATED`.
     - **Integración en `src/components/dashboard/ProjectCard.tsx`:**
       - Condicionar la acción a `canManage = PermissionService.canUserManageProjectParticipants(currentUser, group)` (habilitado para Administradores y Dueño/Creador del proyecto).
       - Agregar botón con icono `Pencil` en el pie de la tarjeta (junto a Duplicar, Eliminar, Participantes y Abrir).
       - Agregar botón de edición rápida (Pencil) junto al título en la tarjeta al hacer hover.
     - **Integración en `src/components/layout/Header.tsx`:**
       - Permitir al dueño o administrador abrir el modal de edición de metadatos directamente haciendo clic en el título o en un icono `Pencil` junto al título del proyecto en la barra superior.
   - **2. Limpieza del Logo Corporativo (`src/components/common/LogoPS.tsx`):**
     - Retirar el badge `"v2.9"`.
     - Retirar el texto de subtítulo `"BPMN 2.0 • ISO 9001:2015"`.
     - Mantener el imagotipo estilizado PS y la marca tipográfica `"Proces"` + `"Studio"`.
   - **3. Remoción de Botones "Base de Datos" y "Almacenamiento" (`src/components/dashboard/ProjectDashboard.tsx`):**
     - Eliminar el botón `"Base de Datos"` de la barra de acciones superior del Dashboard.
     - Eliminar el botón `"Almacenamiento"` / `"Abrir Carpeta"` de la barra de acciones superior del Dashboard.
     - Mantener los botones operativos limpios: `"Actualizar"` (Refresh), `"Importar JSON"` y `"+ Nuevo Proyecto"`.
   - **4. Remoción del Cartel "Neon PostgreSQL Cloud • Activo" y Depuración del Subtítulo (`src/components/dashboard/ProjectDashboard.tsx`):**
     - Eliminar el bloque/badge superior que muestra `"Neon PostgreSQL Cloud • Activo"` (y los badges alternativos de entorno web/portable).
     - Depurar el subtítulo debajo de `"Gestor de Proyectos de Procesos"` removiendo `" desde cualquier computador en la nube"`, dejando el texto limpio:  
       *"Modelado, visualización y auditoría de procesos BPMN 2.0 e ISO 9001:2015."*
   - **5. Remoción de la Línea Vertical al lado de "Consola Admin" (`src/components/layout/Header.tsx`):**
     - Retirar la clase de borde `border-l border-theme-border/70` y el padding lateral en el contenedor previo a `"Consola Admin"`, logrando una transición visual despejada y sin separadores residuales.
   - **Incremento de Versión Semántica:**
     - Elevar versión de la aplicación a `1.8.0` (indicador `V 01.08.00`).
   - **Sincronización:**
     - Compilación limpia (`npm run build`), registro de 81 historias de usuario en Excel (`PST-081`) y auto-push Git tras aprobación.

10. **Rediseño de Layout y Cabecera Ergonómica (PST-082 - Versión 1.9.0) [✅ IMPLEMENTADO]:**
   - **Diagnóstico del Estado Actual:**
     - El encabezado superior (`Header.tsx`) presentaba una marcada descompensación en pantallas de escritorio: grandes vacíos negativos entre el logotipo y el selector central de vistas, mientras que el extremo derecho concentraba múltiples contenedores rectangulares inconexos (`[Carpeta | Paleta | Tema]`, `[+]`, `[Consola Admin]`, `[Usuario]`, `[Logout]`).
     - Al alternar entre el Dashboard (sin proyecto) y el Lienzo (con proyecto cargado), la barra sufría saltos bruscos de contenido y acumulación de botones.
   - **Propuestas de Diseño y Disposición Presentadas al Usuario:**
     - **Opción 1: "Studio Balanced" (Clúster Unificado & Menú de Perfil Integrado - Estilo Figma / Linear) [SELECCIONADA POR EL USUARIO]:**
       - **Izquierda:** Logo corporativo `[PS ProcesStudio]` + Badge contextual en Dashboard (`Gestor de Procesos & BPMN 2.0`) / Breadcrumb interactivo del proyecto activo con ficha, chip de versión y permiso.
       - **Centro:** Cápsula de navegación segmentada centrada y balanceada `[ Proyectos ]` | `[ Lienzo BPMN ]` | `[ Vistas & Matrices ▾ ]` (+ menú de `Herramientas ▾` contextual).
       - **Derecha:** Clúster de acciones de trabajo agrupadas (`[Deshacer/Rehacer]`, `[Exportar]`, `[Participantes]`, `[Guardar]`) + Botón destacado `[+ Nuevo Proceso]` + **Menú Desplegable de Usuario Integrado** (`UserProfileMenu.tsx`).
       - **Menú de Perfil de Usuario (`UserProfileMenu.tsx`):** Avatar interactivo con inicial/foto + nombre + rol que al hacer clic despliega ordenadamente: *Tarjeta de usuario, Consola Admin (destacada si es ADMIN), Selector de Modo Oscuro/Claro, Selector de Temas Antigravity, Abrir Carpeta Local y Cerrar Sesión*, eliminando por completo el amontonamiento de botones sueltos en la barra.
     - **Opción 2: "Workbench Pro" (Alineación por Flujo de Trabajo Natural - Estilo VS Code / Miro).**
     - **Opción 3: "Top Executive" (Barra Dual / Jerarquía de 2 Niveles - Estilo Microsoft 365 / Lucidchart).**
   - **Criterios Técnicos de Implementación Cumplidos:**
     - Creación de `src/components/layout/UserProfileMenu.tsx` con accesibilidad, click-outside y glassmorphism.
     - Refactorización de `src/components/layout/Header.tsx` para eliminar contenedores redundantes e integrar la navegación balanceada.
     - Transiciones fluidas en hover/focus con tokens CSS del tema activo.
     - Incremento de versión semántica a `1.9.0` (indicador visual `V 01.09.00`).
     - Sincronización de 82 historias de usuario en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` (`PST-082`), compilación limpia (`npm run build`) y auto-push Git tras la aprobación.

---

## 11. Plan Maestro de Desarrollo Final (Versión 2.0): Los 6 Pilares Estratégicos

Con el objetivo de consolidar a **ProcesStudio** como la plataforma definitiva para graficar y documentar procesos ahorrando días enteros de trabajo operativo, se establece la presente **Hoja de Ruta de Desarrollo Final**, estructurada en **6 Pilares Fundamentales** más una batería de sugerencias de alto impacto:

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                 PROCESSTUDIO 2.0 - ARQUITECTURA DE DESARROLLO FINAL                      │
├───────────────────────────────────────────┬──────────────────────────────────────────────┤
│ 1. GRAFICACIÓN ULTRA-OPTIMIZADA           │ 2. DOCUMENTACIÓN PDF AUTOMATIZADA (ISO 9001) │
│ • Generador IA: Texto/Voz ➔ Diagrama BPMN │ • Ficha Complementaria Editable + Auto-IA    │
│ • Magic Auto-Layout (Alineación 1-Clic)   │ • Compilador PDF Nativo Integral (jspdf):    │
│ • Biblioteca de Plantillas Reutilizables  │   Portada + Mapa + Pasos + SIPOC + RACI + QR │
├───────────────────────────────────────────┼──────────────────────────────────────────────┤
│ 3. GOBERNANZA TOTAL DE USUARIOS Y ROLES   │ 4. CENTRO MAESTRO DE ABMs CORPORATIVOS       │
│ • Ciclo de vida completo de Usuarios      │ • ABM Unidades Organizativas / Dependencias  │
│ • Permisos por Área / Grupo Organizativo  │ • ABM Roles / Cargos (Carriles Estándar)     │
│ • Flujo de Aprobación y Firma Documental  │ • ABM Normativas / Leyes y Sistemas / Forms  │
│ • Reasignación de Procesos Huérfanos      │ • ABM Riesgos Tipo + Papelera de Proyectos   │
├───────────────────────────────────────────┼──────────────────────────────────────────────┤
│ 5. UX AMIGABLE Y VELOCIDAD DE USO         │ 6. TUTORIAL INTERACTIVO & ACADEMIA INTEGRADA │
│ • Autocompletado desde ABMs en 1 clic     │ • Tour Guiado Interactivo (Spotlight Paso a  │
│ • Paleta Rápida de Comandos (Ctrl + K)    │   Paso sobre la interfaz real)               │
│ • Medidor de Salud Documental (%)         │ • Centro de Aprendizaje Ilustrado por Temas  │
└───────────────────────────────────────────┴──────────────────────────────────────────────┘
```

---

### Pilar 1: Optimización Extrema de Herramientas de Graficación en el Lienzo (`PST-083`)
*(Diagnóstico: El lienzo ya cuenta con paleta BPMN 2.0, carriles dinámicos, asistente radial IA, compresión de subprocesos, simulación y modo presentación. Se proponen 3 aceleradores clave para reducir de horas a minutos el armado inicial de cualquier diagrama).*

1. **Generador Automático de Diagramas desde Texto o Voz ("Texto a BPMN con 1 Clic" - `TextToDiagramModal.tsx`):**
   - El usuario pega un borrador de relevamiento, escribe una descripción libre (ej. *"El ciudadano presenta el reclamo en Mesa de Entradas, luego Legales revisa si cumple requisitos; si cumple pasa a Resolución, si no se archiva"*) o usa un audio grabado en la Bóveda.
   - El motor analiza el texto y **construye automáticamente en el lienzo** los carriles funcionales (`Swimlanes`), el evento de inicio, las tareas secuenciales, las compuertas de decisión con sus caminos *"Sí / No"*, los SLAs estimados y el evento de fin.
2. **Embellecedor y Auto-Alineación Matemática con 1 Clic ("Magic Auto-Layout"):**
   - Botón directo en la barra del lienzo: **`✨ Auto-Ordenar Lienzo`**.
   - Algoritmo topológico que distribuye horizontalmente las actividades de izquierda a derecha según su secuencia lógica, centra verticalmente cada nodo dentro de su carril correspondiente, ajusta automáticamente el ancho/alto de los carriles y limpia cruces innecesarios de conectores.
3. **Biblioteca de Plantillas de Procesos Pre-Armadas (`ProcessTemplatesModal.tsx`):**
   - Posibilidad de iniciar un proyecto desde una **Plantilla Estándar** (ej. *Proceso de Compras / Contrataciones*, *Atención de Reclamos / Mesa de Entradas*, *Aprobación de Expedientes / Dictamen Legal*, *Onboarding de Personal*) o **Guardar cualquier lienzo actual como Plantilla Corporativa** reutilizable por el equipo.

---

### Pilar 2: Generador Automatizado de Documentación Estandarizada en PDF (`PST-084`)
*(Objetivo: Que el usuario no tenga que redactar en Word ni maquetar manualmente. Todo lo graficado + una sección complementaria asistida se transforma con 1 clic en el Manual Oficial de Procedimientos en PDF).*

1. **Sección de Información Complementaria del Documento ("Ficha Enriquecida del Manual" en `TechnicalReportView.tsx`):**
   - Se incorpora un panel editable y persistente dentro del proyecto (`documentControl.manualMetadata`) donde el usuario puede agregar o completar (con botón **"✨ Autocompletar con IA según lo graficado"**):
     - **Alcance Detallado** (Dónde inicia y dónde termina operativamente el procedimiento).
     - **Definiciones, Siglas y Glosario Técnico**.
     - **Políticas de Operación y Reglas de Negocio Generales**.
     - **Indicadores Clave de Desempeño (KPIs sugeridos y métricas de SLA)**.
     - **Anexos, Formularios y Registros Vinculados**.
     - **Cuadro de Responsabilidades de Firma** (*Elaboró*, *Revisó*, *Aprobó* con cargo y fecha).
2. **Motor Compilador de Manual Oficial en PDF Nativo (`src/services/pdfFullManualExportService.ts`):**
   - Basado en `jspdf` (generación directa de archivo `.pdf` descargable sin depender de la impresión del navegador, con foliado exacto `Página X de Y`, encabezados normativos ISO 9001 en todas las hojas y tabla de contenidos automática).
   - **Estructura Estandarizada del PDF Generado Automáticamente:**
     - **Sección 1 — Portada y Ficha de Control Documental:** Membrete institucional, Código, Versión, Vigencia, Unidad Organizativa, Autor, Estado de Aprobación y Cuadro de Firmas.
     - **Sección 2 — Identificación del Proceso:** Objetivo, Alcance, Marco Normativo / Legal aplicable, Glosario y Políticas de Operación.
     - **Sección 3 — Mapa Gráfico del Proceso (Diagrama BPMN 2.0):** Renderizado vectorial/alta resolución del diagrama graficado en el lienzo, ajustado automáticamente a página.
     - **Sección 4 — Descripción Detallada de Actividades (Paso a Paso):** Tabla secuencial e inventario detallado agrupado por Carril/Responsable, indicando para cada nodo: *N° de Paso, Nombre de Actividad, Tipo BPMN, Área/Rol Responsable, Descripción Operativa, Tiempo SLA, Sistemas/Formularios utilizados, Entradas/Salidas, Nivel de Riesgo y Punto de Control*.
     - **Sección 5 — Matrices de Calidad Automatizadas:**
       - **Matriz SIPOC** completa (Proveedores, Entradas, Proceso, Salidas, Clientes).
       - **Matriz RACI** de roles y responsabilidades (*Responsable, Aprobador, Consultado, Informado*).
       - **Matriz de Riesgos Operativos y Controles de Calidad**.
     - **Sección 6 — Historial de Versiones y Sello Criptográfico SHA-256:** Tabla de control de cambios y pie de certificación de integridad.

---

### Pilar 3: Gestión Completa de Usuarios, Roles, Grupos y Ciclo de Aprobación (`PST-085`)
*(Diagnóstico: Ya existe Auth Gatekeeper, Google Sign-In, Reseteo por Admin con 6 dígitos, 2FA, matriz por lienzo y auditoría. Se completa el ciclo empresarial de usuarios y permisos).*

1. **ABM Integral del Ciclo de Vida de Usuarios (en `AdminConsoleModal.tsx`):**
   - **Alta, Modificación, Suspensión Temporal (`INACTIVE`), Bloqueo (`BLOCKED`) y Baja Segura / Eliminación de Usuarios** con asistente de **Reasignación de Propiedad**: si se elimina o desactiva un usuario que era creador de proyectos, el sistema permite transferir la titularidad de sus procesos a otro usuario o al Administrador con un clic.
   - **Buscador multicriterio, filtros por Unidad Organizativa, Rol y Estado**, y exportación del padrón de usuarios a Excel/PDF.
2. **Permisos por Unidad Organizativa / Grupos de Trabajo:**
   - Posibilidad de asignar permisos de un proyecto (`Solo Lectura`, `Comentarios` o `Editor`) **a toda una Unidad Organizativa completa** (ej. *"Asignar modo Lectura a toda la Dirección de Recursos Humanos"*), además de la asignación individual por usuario.
3. **Flujo de Aprobación y Ciclo de Vida del Proceso Gobernable:**
   - Transición formal de estados del proyecto controlada por permisos:
     - `DRAFT` (*Borrador*) ➔ `IN_REVIEW` (*En Revisión*) ➔ `APPROVED` (*Aprobado*) ➔ `EFFECTIVE` (*Vigente / Publicado*).
   - Cuando un proceso pasa a estado `APPROVED` o `EFFECTIVE`, queda protegido contra ediciones accidentales salvo que se genere formalmente una **Nueva Revisión / Versión** (`v1.1`, `v2.0`), dejando constancia en el log de auditoría inmutable.

---

### Pilar 4: Desarrollo Completo de ABMs Maestros para Toda la Aplicación (`PST-086`)
*(Objetivo: Eliminar la carga manual repetitiva y estandarizar los datos en toda la organización mediante catálogos corporativos administrables con Altas, Bajas y Modificaciones).*

Se creará el módulo **"Catálogos Maestros (ABMs)"** (`src/components/catalogs/MasterCatalogsModal.tsx` y `src/services/masterCatalogsService.ts`), accesible desde la barra superior y sincronizado con **Neon PostgreSQL** + caché local:

| # | Catálogo Maestro (ABM) | Atributos Administrables (Alta / Baja / Modificación) | Impacto y Automatización en el Lienzo y PDF |
| :--- | :--- | :--- | :--- |
| **1** | **Unidades Organizativas / Dependencias** | Código (`UO-01`), Nombre de Dependencia/Secretaría, Unidad Superior, Responsable/Titular, Color identificatorio, Estado. | Alimenta el selector de área al crear/editar Proyectos, Usuarios y Piscinas (`Pools`) sin tipear a mano. |
| **2** | **Roles y Cargos Funcionales (Swimlanes)** | Código (`ROL-01`), Nombre del Cargo/Puesto, Unidad Organizativa, Responsabilidades base, Costo/Hora (para Simulación). | Permite agregar Carriles (`Swimlanes`) al lienzo eligiendo directamente del catálogo de cargos oficiales. |
| **3** | **Marco Normativo, Leyes y Estándares** | Código/N° Norma (ej. `Ley 24.449`, `ISO 9001:2015`), Título, Tipo (*Ley, Decreto, Ordenanza, Resolución, Norma*), Resumen, Estado. | Permite vincular normas con 1 clic tanto a la Ficha del Proceso como a cualquier actividad del lienzo. |
| **4** | **Sistemas, Formularios y Documentos** | Código (`FOR-001`, `SIS-GEDO`), Nombre, Categoría (*Sistema Informático, Formulario, Expediente, Planilla*), Soporte (*Digital / Papel*). | Alimenta las Entradas/Salidas del inspector de nodos y construye automáticamente la Matriz SIPOC. |
| **5** | **Catálogo de Riesgos y Controles Tipo** | Código (`RSG-01`), Descripción del Riesgo, Nivel de Impacto (*Bajo, Medio, Alto, Crítico*), Control Mitigante Estándar. | Permite asignar riesgos y puntos de control a las tareas en segundos desde un selector preconfigurado. |
| **6** | **Plantillas y Papelera de Proyectos** | Gestión ABM de Plantillas de Procesos + **Papelera de Reciclaje** (*Soft-Delete*) para restaurar proyectos eliminados o purgarlos definitivamente. | Evita pérdidas accidentales de trabajo y acelera el alta de nuevos procesos repetitivos. |

---

### Pilar 5: Usabilidad Amigable, Velocidad Operativa y Asistencia Inteligente (`PST-087`)
*(Objetivo: Que cualquier usuario —incluso sin conocimientos técnicos profundos de BPMN— sienta que el sistema lo lleva de la mano).*

1. **Integración de Selectores Rápidos ABM en el Panel de Propiedades (`RightSidebar.tsx`):**
   - Al seleccionar cualquier tarea en el lienzo, los campos de *Rol/Carril, Normativa aplicable, Documentos de Entrada/Salida, Sistemas y Puntos de Control* tendrán **selectores desplegables conectados a los ABMs Maestros** (con opción de `+ Crear nuevo ítem al vuelo`), ahorrando hasta un 70% de tipeo.
2. **Medidor de Completitud y Salud del Proceso ("Process Readiness Score"):**
   - Indicador visual amigable (0% a 100%) en la cabecera del reporte/lienzo que evalúa en tiempo real si el proceso está listo para publicarse en PDF (ej. *¿Tiene inicio y fin? ¿Todas las tareas tienen responsable y tiempo SLA? ¿Se definió el objetivo?*), con botones de acción directa para completar lo faltante.
3. **Buscador Global y Paleta de Comandos Rápida (`Ctrl + K` - `CommandPaletteModal.tsx`):**
   - Un buscador instantáneo al presionar `Ctrl + K` (o desde un botón en la barra superior) que permite saltar en 1 segundo a cualquier proyecto, nodo dentro del lienzo actual, vista (SIPOC, RACI, Manual PDF), catálogo ABM o acción de exportación.

---

### Pilar 6: Tutorial Interactivo y Centro de Aprendizaje ("Academia ProcesStudio") (`PST-088`)
*(Objetivo: Que cualquier nuevo usuario aprenda a dominar el sistema en menos de 3 minutos sin necesidad de capacitación externa).*

1. **Recorrido Guiado Interactivo sobre la Pantalla Real (*Interactive Spotlight Tour* - `InteractiveTourOverlay.tsx`):**
   - Asistente paso a paso con foco iluminado (*spotlight*) que señala cada sector real de la interfaz con explicaciones breves y amigables:
     - **Paso 1:** *Gestión de Proyectos y Permisos* (Cómo crear o abrir un proceso y gestionar participantes).
     - **Paso 2:** *Paleta de Herramientas BPMN y Carriles* (Cómo arrastrar tareas, decisiones, notas y agregar áreas/roles).
     - **Paso 3:** *El Lienzo Inteligente y Auto-Diseño* (Cómo conectar elementos, usar el menú radial de IA y auto-ordenar el diagrama).
     - **Paso 4:** *Ficha Técnica, SLAs y Bóveda de Contexto* (Cómo cargar tiempos, riesgos, normas y audios).
     - **Paso 5:** *Vistas Automáticas (SIPOC / RACI) y Manual PDF* (Cómo obtener toda la documentación estandarizada en 1 clic).
     - **Paso 6:** *Catálogos Maestros (ABMs)* (Cómo reutilizar áreas, cargos, sistemas y normativas).
   - Se ofrece automáticamente en el primer ingreso del usuario y puede iniciarse en cualquier momento desde el botón **`🎓 Tutorial`** en la cabecera o menú de usuario.
2. **Centro de Ayuda y Guía Rápida Ilustrada (`TutorialCenterModal.tsx`):**
   - Modal estructurado en cápsulas visuales de lectura rápida (menos de 1 minuto por tema):
     - 🚀 **Guía de 5 Pasos:** De cero al Manual PDF en 5 minutos.
     - 🧩 **Diccionario Visual BPMN 2.0:** Qué significa cada figura (Tarea, Compuerta Exclusiva/Paralela, Subproceso, Evento, Nota) con ejemplos claros.
     - 📄 **Cómo generar el Manual PDF Perfecto:** Consejos para que las tablas SIPOC, RACI y descripciones salgan completas.
     - ⌨️ **Atajos de Teclado y Trucos de Productividad** (`Ctrl+S`, `Ctrl+Z`, `Ctrl+K`, `F5` Presentación, Selección múltiple).

---

## 12. Nuevas Historias de Usuario Planificadas (`PST-083` a `PST-088`)

```javascript
[
  {
    id: 'PST-083',
    modulo: 'Lienzo BPMN & Optimización IA',
    titulo: 'Generador de Diagramas desde Texto/Voz, Auto-Layout con 1 Clic y Biblioteca de Plantillas',
    historiaUsuario: 'Como analista de procesos, quiero generar un diagrama BPMN completo a partir de una descripción de texto o voz, contar con un botón de auto-alineación inteligente y disponer de plantillas reutilizables, para ahorrar horas de diagramación manual.',
    criteriosAceptacion: '1. Modal "Texto a Diagrama BPMN" que transforma párrafos o transcripciones en carriles, nodos, compuertas y conectores.\n2. Botón "Auto-Ordenar Lienzo" que organiza topológicamente los nodos por carril sin superposiciones.\n3. Biblioteca de plantillas pre-armadas y opción de guardar el proceso actual como plantilla corporativa.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-084',
    modulo: 'Documentación & Exportación PDF ISO 9001',
    titulo: 'Motor Automatizado de Manual de Procedimientos Estandarizado en PDF y Ficha Complementaria',
    historiaUsuario: 'Como responsable de calidad y documentación, quiero contar con una sección para completar datos complementarios del manual (con autocompletado asistido) y descargar con un solo clic un documento PDF nativo, foliado y estandarizado que unifique portada, control documental, mapa gráfico, descripción paso a paso, matriz SIPOC, matriz RACI, riesgos y firmas, para automatizar al 100% la generación de manuales.',
    criteriosAceptacion: '1. Sección editable de información complementaria (Alcance, Glosario, Políticas de Operación, KPIs, Anexos y Cuadro de Firmas) con botón de autocompletado automático basado en el gráfico.\n2. Compilador PDF nativo (jspdf) que genera el Manual Oficial de Procedimientos completo sin depender de window.print().\n3. Inclusión automática de Portada ISO 9001, Diagrama BPMN en alta resolución, Tabla secuencial de actividades por rol/carril, Matriz SIPOC, Matriz RACI, Riesgos/Controles e Historial de Versiones.\n4. Encabezados estandarizados en cada página, foliado "Página X de Y" y sello de integridad SHA-256.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-085',
    modulo: 'Gobernanza, Usuarios & Ciclo Documental',
    titulo: 'ABM Completo de Usuarios con Reasignación, Permisos por Unidad Organizativa y Flujo de Aprobación',
    historiaUsuario: 'Como administrador de ProcesStudio, quiero gestionar el ciclo de vida completo de usuarios (incluyendo baja con reasignación de procesos), otorgar permisos por Unidad Organizativa completa y controlar el flujo de estados de aprobación de los procesos (Borrador, En Revisión, Aprobado, Vigente), para asegurar una gobernanza empresarial sin fisuras.',
    criteriosAceptacion: '1. Baja/eliminación segura de usuarios con asistente para reasignar sus lienzos creados.\n2. Asignación masiva de permisos de lienzo por Unidad Organizativa / Área.\n3. Selector y flujo de cambio de estado documental (DRAFT, IN_REVIEW, APPROVED, EFFECTIVE) con bloqueo de edición en versiones publicadas y registro en auditoría.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-086',
    modulo: 'Catálogos Maestros & ABMs',
    titulo: 'Centro Maestro de ABMs Corporativos (Unidades, Cargos, Normativas, Sistemas, Riesgos y Papelera)',
    historiaUsuario: 'Como administrador o modelador, quiero contar con un módulo completo de ABMs (Altas, Bajas y Modificaciones) para Unidades Organizativas, Roles/Cargos, Leyes/Normativas, Sistemas/Formularios, Riesgos Tipo y Papelera de Proyectos, para estandarizar la información en toda la aplicación y seleccionarla sin volver a escribirla.',
    criteriosAceptacion: '1. Módulo MasterCatalogsModal con pestañas CRUD completas para: Unidades Organizativas, Cargos/Roles, Marco Normativo, Sistemas/Formularios y Riesgos/Controles.\n2. Persistencia en Neon PostgreSQL y sincronización local con datos semilla institucionales.\n3. Papelera de reciclaje de proyectos con opción de Restaurar o Eliminar definitivamente.\n4. Búsqueda, filtrado y validación de integridad en todos los ABMs.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-087',
    modulo: 'Usabilidad & Experiencia de Usuario (UX)',
    titulo: 'Autocompletado desde ABMs en Propiedades, Medidor de Completitud y Paleta Rápida (Ctrl+K)',
    historiaUsuario: 'Como usuario del sistema, quiero seleccionar cargos, normas, sistemas y riesgos desde desplegables conectados a los ABMs, visualizar un indicador porcentual de completitud del proceso y usar un buscador rápido (Ctrl+K), para trabajar de forma intuitiva, rápida y amigable.',
    criteriosAceptacion: '1. Selectores inteligentes en el panel derecho de propiedades (RightSidebar) y modales de proyecto conectados a los Catálogos ABM.\n2. Indicador visual "Salud Documental del Proceso (%)" que informa qué datos faltan para un manual perfecto.\n3. Paleta de comandos rápida (Ctrl+K) para buscar proyectos, nodos, vistas y herramientas al instante.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  },
  {
    id: 'PST-088',
    modulo: 'Capacitación & Onboarding',
    titulo: 'Tutorial Interactivo Paso a Paso (Spotlight Tour) y Centro de Aprendizaje Ilustrado',
    historiaUsuario: 'Como usuario nuevo o recurrente de ProcesStudio, quiero contar con un recorrido interactivo guiado que me explique paso a paso cómo usar cada parte de la pantalla, junto con un manual visual rápido de símbolos BPMN y generación de PDF, para aprender a utilizar el sistema en pocos minutos.',
    criteriosAceptacion: '1. Tour interactivo paso a paso (InteractiveTourOverlay) que resalta zonas clave de la interfaz (Proyectos, Paleta, Lienzo, Propiedades, Vistas/PDF y ABMs).\n2. Centro de Tutorial y Ayuda (TutorialCenterModal) con guía rápida de 5 minutos, glosario visual BPMN y atajos.\n3. Acceso directo desde un botón visible en la barra superior y desde el menú de perfil de usuario.',
    fechaImplementacion: '2026-10-30',
    estado: 'Implementado / Producción'
  }
];
```

---

## 13. Secuencia de Ejecución Propuesta (Fases de Trabajo)

Para abordar el desarrollo final de manera ordenada, limpia y verificable, se propone ejecutar el plan en **4 Etapas Consecutivas** (o en el orden de prioridad que indiques):

- **Etapa 1 — Centro Maestro de ABMs Corporativos y Gobernanza Completa (`PST-085` y `PST-086`):**
  Construcción de las tablas y servicios de ABMs (Unidades Organizativas, Roles/Cargos, Normativas, Sistemas/Formularios, Riesgos y Papelera), conexión con los formularios de la app y cierre del ciclo ABM de Usuarios y Estados de Aprobación.
- **Etapa 2 — Generador Automatizado de Documentación Estandarizada en PDF (`PST-084`):**
  Incorporación de la Ficha Complementaria editable (con autocompletado inteligente) en la vista de Documento y desarrollo del motor `pdfFullManualExportService.ts` que descarga el Manual de Procedimientos ISO 9001 completo en PDF (Portada + Datos + Mapa Gráfico + Paso a Paso + SIPOC + RACI + Riesgos + Firmas).
- **Etapa 3 — Aceleradores de Graficación y UX Amigable (`PST-083` y `PST-087`):**
  Generador de Diagrama BPMN desde Texto/Voz, botón `Auto-Ordenar Lienzo`, Biblioteca de Plantillas, Medidor de Completitud Documental (%) y Paleta Rápida `Ctrl+K`.
- **Etapa 4 — Tutorial Interactivo y Centro de Aprendizaje (`PST-088`):**
  Implementación del Tour Guiado Interactivo paso a paso (*Spotlight Onboarding*) y el Modal de Tutorial Ilustrado accesible en todo momento desde la cabecera.

---

## 14. Conclusión y Compromiso de Desarrollo

Este documento constituye la **Hoja de Ruta Maestra Oficial para el Desarrollo Final (Versión 2.0)** de ProcesStudio.

Todas las etapas se implementarán respetando rigurosamente:
1. **La aprobación previa del usuario sobre este `PLAN_ACCION.md`** antes de escribir o modificar código.
2. **La arquitectura 100% Web Cloud Nativa** (React + TypeScript + Vite + Neon PostgreSQL).
3. **La actualización del archivo Excel `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`** (`PST-069` a `PST-089`).
4. **La compilación limpia (`npm run build`) y el commit/push automático a Git tras cada entrega aprobada**.

---

## 15. Plan de Acción: Identidad Visual Dinámica por Temática — Logos Vectoriales, Paletas Cromáticas y Tipografía (`PST-089`)

### 15.1. Objetivo del Requerimiento
Alinear integralmente el isotipo/logotipo (`LogoPS`), las paletas de colores de las **6 temáticas oficiales** y la jerarquía tipográfica de **ProcesStudio** con la lámina de identidad visual proporcionada por el usuario, de modo que al cambiar entre cualquiera de los 6 temas (*ProcesStudio Slate Pro (Mate)*, *Midnight Executive*, *Forest Sage*, *Nebula Modern*, *Nordic Studio Light* y *Warm Sandpaper*), el logo, los colores de interfaz y las fuentes se adapten dinámicamente a la versión correspondiente de la imagen.

### 15.2. Análisis Técnico de la Imagen de Referencia

#### A. Isotipo Vectorial `PS` con Flujo de Procesos (SVG Dinámico)
El isotipo reemplazará el recuadro actual por un **vector SVG de alta precisión** que reproduce fielmente el monograma **`PS`** conectado por nodos y flujos de proceso:
- **Letra `P` (izquierda):** Trazo vertical con nodo circular en la base inferior, bucle superior abierto conectado a una flecha horizontal inferior (`→`) hacia la `S`.
- **Línea de flujo diagonal (circuito):** Atraviesa desde el extremo inferior izquierdo (nodo circular), pasa por un nodo circular central dentro del bucle de la `P` y culmina en un nodo cuadrado redondeado en el extremo superior derecho sobre la `S`.
- **Letra `S` (derecha):** Curva sinuosa continua con una flecha interna que acompaña la curvatura central y un sombreado sutil (`drop-shadow`).
- **Gradiente adaptativo por temática (`logoGradientStops`):** Cada una de las 6 temáticas define su propio gradiente multicapa para el isotipo SVG:
  1. **ProcesStudio Slate Pro (Mate) (`antigravity-dark`):** Gradiente tricolor de Violeta/Azul (`#6366F1` → `#0EA5E9`) en la base/izquierda hacia Cian/Verde Esmeralda (`#06B6D4` → `#34D399`) en la cima/derecha.
  2. **Midnight Executive (`antigravity-cosmic`):** Gradiente ejecutivo de Azul Real (`#2563EB`) a Azul Acero Claro (`#60A5FA` → `#93C5FD`).
  3. **Forest Sage (`antigravity-emerald`):** Gradiente orgánico de Verde Bosque Esmeralda (`#10B981`) a Verde Salvia Menta (`#34D399` → `#6EE7B7`).
  4. **Nebula Modern (`antigravity-purple`):** Gradiente espacial de Púrpura Intenso (`#8B5CF6`) a Lavanda Brillante (`#A78BFA` → `#C4B5FD`).
  5. **Nordic Studio Light (`antigravity-light`):** Gradiente nórdico de Azul Océano Profundo (`#0C4A6E` → `#0369A1`) a Cian Cerúleo Vibrante (`#0EA5E9` → `#06B6D4`).
  6. **Warm Sandpaper (`antigravity-solar`):** Gradiente cálido de Marrón Espresso Profundo (`#4A2511` → `#6F3B16`) a Ámbar Dorado Ocre (`#D97706` → `#E59838`).

#### B. Logotipo Tipográfico (`ProcesStudio` + `PLATAFORMA DE PROCESOS`)
- **Primera parte (`Proces`):** Tipografía Sans-Serif geométrica en peso **ExtraBold / Bold (`font-extrabold`)**, estilo recto (normal), color primario de alto contraste según el tema (`#FFFFFF` en los 4 temas oscuros, `#0F2942` en *Nordic Studio Light*, y `#3E1F0D` en *Warm Sandpaper*).
- **Segunda parte (`Studio`):** Tipografía en peso **ExtraBold / Bold Cursiva (`font-extrabold italic`)**, coloreada con el acento identitario exacto de cada temática:
  - *Slate Pro (Mate):* `#29B6F6`
  - *Midnight Executive:* `#60A5FA`
  - *Forest Sage:* `#52B788` / `#6EE7B7`
  - *Nebula Modern:* `#A78BFA`
  - *Nordic Studio Light:* `#0284C7`
  - *Warm Sandpaper:* `#C87D20`
- **Subtítulo (`PLATAFORMA DE PROCESOS`):** Texto en mayúsculas (`uppercase`), peso ligero/regular (`font-normal`), con espaciado expandido (`tracking-[0.22em]`) alineado exactamente debajo de `ProcesStudio`, visible en tamaños `md`, `lg` y `xl` (y configurable mediante prop `showSubtitle`).

#### C. Ajuste de Paletas Cromáticas y Fondos de las 6 Temáticas (`src/types/theme.ts`)
Se calibrarán los códigos hexadecimales de `PRESET_THEMES` y `CARD_THEME_PRESETS` para coincidir con la atmósfera exacta de cada cuadrante de la imagen:

| Temática | ID Interno | Fondo Principal (`appBg`) | Lienzo (`canvasBg`) | Superficie (`surface`) | Texto `"Proces"` (`text`) | Acento `"Studio"` (`accent`) | Subtítulo (`textMuted`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ProcesStudio Slate Pro (Mate)** | `antigravity-dark` | `#101726` | `#141D2F` | `#1B263B` | `#FFFFFF` | `#29B6F6` | `#B0BEC5` |
| **Midnight Executive** | `antigravity-cosmic` | `#090E1A` | `#0C1322` | `#131C31` | `#FFFFFF` | `#5B9BD5` | `#94A3B8` |
| **Forest Sage** | `antigravity-emerald` | `#0A1914` | `#0E211B` | `#142E26` | `#FFFFFF` | `#57B894` | `#98B4AA` |
| **Nebula Modern** | `antigravity-purple` | `#11091C` | `#160D24` | `#1F1333` | `#FFFFFF` | `#9F7AEA` | `#A39BB5` |
| **Nordic Studio Light** | `antigravity-light` | `#F4F6F9` | `#ECF0F5` | `#FFFFFF` | `#0F2942` | `#1A85B8` | `#1E293B` |
| **Warm Sandpaper** | `antigravity-solar` | `#FAF6EE` | `#F3EDE0` | `#FFFDF9` | `#3E1F0D` | `#C87D20` | `#4A2C18` |

#### D. Fuentes Tipográficas (`index.html` y `tailwind.config.js`)
- Incorporación de **`Plus Jakarta Sans`** / **`Inter`** (con soporte explícito para pesos `400, 500, 600, 700, 800` y variantes **`italic` `700i, 800i`** en Google Fonts dentro de `index.html`) para lograr el trazo limpio de `Proces`, la cursiva fluida de `Studio` y el tracking geométrico de `PLATAFORMA DE PROCESOS`.
- Actualización del **Favicon SVG** en `index.html` y de las tarjetas de previsualización en `ThemeCustomizationModal.tsx` para mostrar una vista previa en miniatura del logo de cada temática dentro del selector de temas.

---

### 15.3. Archivos a Modificar

1. **`index.html`:**
   - Actualización de la importación de Google Fonts incluyendo las variantes cursivas (`ital,wght@0,400..800;1,600..800`) para que `Studio` luzca idéntico a la imagen.
   - Actualización del favicon vectorial SVG con el nuevo isotipo `PS`.
2. **`src/types/theme.ts`:**
   - Extensión de `ThemeColors` con tokens específicos de marca (`logoGradStart`, `logoGradMid`, `logoGradEnd`, `logoWordPrimary`, `logoWordAccent`, `logoSubtitle`) e inyección en variables CSS (`--theme-logo-*`).
   - Calibración exacta de los colores de las 6 temáticas en `PRESET_THEMES` según la tabla 15.2.C.
3. **`src/components/common/LogoPS.tsx`:**
   - Rediseño completo del componente con el **isotipo SVG vectorial `PS`** (trazos de letras P y S, línea de flujo diagonal, 3 nodos circulares, 1 nodo cuadrado redondeado y 2 puntas de flecha), gradiente dinámico conectado a la temática activa (o forzado por prop `themePreviewId`), texto **`Proces`** + **`Studio`** (en cursiva coloreada) y subtítulo **`PLATAFORMA DE PROCESOS`**.
4. **`src/components/modals/ThemeCustomizationModal.tsx`:**
   - Integración de la vista previa en vivo del `LogoPS` específico de cada temática dentro de cada tarjeta del selector de temas, permitiendo al usuario ver exactamente las 6 variantes tal como en la imagen compartida.

---

### 15.4. Registro de Historia de Usuario (`PST-089`)

- **ID:** `PST-089`
- **Módulo / Componente:** Identidad Visual, Branding & Temáticas
- **Título:** Rediseño de Logotipo Vectorial `PS`, Tipografía y Paletas Cromáticas Dinámicas por Temática
- **Historia de Usuario:** *Como usuario de ProcesStudio, quiero que el logotipo (isotipo de flujo `PS`, texto `ProcesStudio` con cursiva de acento y leyenda `PLATAFORMA DE PROCESOS`), los colores de interfaz y las fuentes se adapten dinámicamente a cada una de las 6 temáticas oficiales tal como se especifica en la guía de identidad visual, para contar con una estética coherente y fiel al diseño institucional en cada modo visual.*
- **Criterios de Aceptación:**
  1. Nuevo isotipo vectorial SVG en `LogoPS.tsx` que replica el monograma `PS` con circuito de proceso, nodos y flechas, aplicando el gradiente propio de cada temática.
  2. Tipografía del logotipo estructurada con `Proces` en bold recto, `Studio` en bold italic con el color de acento del tema, y el subtítulo `PLATAFORMA DE PROCESOS` con espaciado expandido.
  3. Calibración exacta de fondos, superficies, textos y acentos para las 6 temáticas: *ProcesStudio Slate Pro (Mate)*, *Midnight Executive*, *Forest Sage*, *Nebula Modern*, *Nordic Studio Light* y *Warm Sandpaper*.
  4. Previsualización del logo de cada temática en las tarjetas de `ThemeCustomizationModal.tsx`.
- **Estado:** `Implementado / Producción`

---

## 17. Plan de Acción: Unificación Visual de Opciones y Desplegables al Estilo "Herramientas" (`PST-091`)

### 17.1. Objetivo del Requerimiento
Eliminar la disparidad visual en la barra central de navegación donde `Proyectos`, `Lienzo` y `Vistas & Manual PDF` estaban encerrados dentro de una cápsula segmentada con estilo tab, mientras que `Herramientas` se mostraba como un botón desplegable independiente con su propio estilo y dimensiones. Se unificarán todas las opciones de navegación y sus menús desplegables para que compartan estrictamente la misma lógica de diseño, geometría, estados de foco/activo, colores e iconografía del desplegable **"Herramientas"**.

---

### 17.2. Detalle de Diseño y Especificaciones Técnicas

#### 1. Unificación de los Botones de la Barra de Navegación (`Header.tsx`)
- Se remueve la cápsula exterior asimétrica (`bg-theme-surface-subtle p-1 rounded-xl border border-theme-border/80`).
- Todas las opciones de navegación (`Proyectos`, `Lienzo`, `Vistas & Manual PDF` y `Herramientas`) se dispondrán de forma armónica e individual en un contenedor horizontal fluido (`flex items-center space-x-2`), compartiendo las mismas especificaciones:
  - **Dimensiones y Geometría:** `px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer`.
  - **Estado Inactivo:** `bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border shadow-xs`.
  - **Estado Activo o Desplegado:** `bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold`.
  - **Iconos Acentuados:** Cada botón contará con su respectivo icono acentuado (`text-theme-accent`):
    - `LayoutDashboard` en **Proyectos**.
    - `GitGraph` en **Lienzo**.
    - `Table` (o `Layers`) en **Vistas & Manual PDF** + flecha `ChevronDown` con rotación animada `rotate-180`.
    - `Sparkles` en **Herramientas** + flecha `ChevronDown` con rotación animada `rotate-180`.

#### 2. Unificación del Menú Desplegable "Vistas & Manual PDF" al Estilo "Herramientas" (`Header.tsx`)
- **Contenedor Desplegable:**
  - Ancho ampliado y estandarizado a `w-72` (idéntico al de Herramientas).
  - Fondo opaco sólido `style={{ backgroundColor: 'var(--theme-surface)' }}` con `rounded-xl border border-theme-border shadow-2xl py-1.5`.
- **Estructura Interna de cada Opción:**
  - Botón interactivo: `w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer`.
  - Iconos con efecto zoom al pasar el ratón: `group-hover:scale-110 transition-transform`.
  - Estilo de dos líneas (Título destacado + subtítulo explicativo en `text-[10px] text-theme-text-muted`):
    - **Manual PDF:** Icono `FileCheck` en `text-amber-400`, título en negrita `Manual PDF`, subtítulo *"Generador automatizado de documento oficial"*.
    - **Matriz SIPOC:** Icono `Table` en `text-emerald-400`, título `"Matriz SIPOC"`, subtítulo *"Proveedores, entradas, salidas y clientes"*.
    - **Matriz RACI:** Icono `GitGraph` en `text-purple-400`, título `"Matriz RACI"`, subtítulo *"Roles y responsabilidades por tarea"*.
    - **Flujograma Secuencial:** Icono `Workflow` en `text-sky-400`, título `"Flujograma Secuencial"`, subtítulo *"Vista ejecutiva horizontal paso a paso"*.
  - Indicador visual check cuando la vista está activa.

#### 3. Coherencia en Menú de Perfil de Usuario (`UserProfileMenu.tsx`)
- Asegurar que los botones interactivos y dropdowns del menú de usuario utilicen la misma coherencia de hover, curvaturas `rounded-xl`, padding y tipografías para una experiencia visual integral sin rupturas estéticas.

---

### 17.3. Archivos a Modificar
1. **`src/components/layout/Header.tsx`:** Reemplazo de la cápsula tab por botones uniformes con el diseño de `Herramientas`, y actualización del dropdown `Vistas & Manual PDF` para reflejar la tipografía, dimensiones y colores del desplegable de `Herramientas`.
2. **`src/components/layout/UserProfileMenu.tsx`:** Ajuste fino de padding y consistencia con las clases del estándar unificado.
3. **`src/constants/version.ts` & `package.json`:** Incremento de versión a `2.3.0` (`V 02.03.00`).
4. **`scripts/generate-user-stories.cjs`:** Incorporación de la historia `PST-091`.

---

### 17.4. Registro de Historia de Usuario (`PST-091`)

- **ID:** `PST-091`
- **Módulo / Componente:** Experiencia de Usuario, Cabecera & Estandarización Visual
- **Título:** Unificación Visual de Opciones de Navegación y Menús Desplegables al Estilo "Herramientas"
- **Historia de Usuario:** *Como usuario de ProcesStudio, quiero que todos los botones de navegación (Proyectos, Lienzo, Vistas & Manual PDF y Herramientas) y sus menús desplegables compartan la misma lógica de diseño, curvaturas, tipografía, colores y efectos hover que el desplegable "Herramientas", para disfrutar de una interfaz simétrica, armónica y completamente estandarizada.*
- **Criterios de Aceptación:**
  1. Eliminación de la cápsula segmentada asimétrica que agrupaba Proyectos, Lienzo y Vistas.
  2. Implementación de botones de navegación individuales y homogéneos para Proyectos, Lienzo, Vistas & Manual PDF y Herramientas con idéntica altura (`py-2`), padding (`px-3.5`), bordes (`rounded-xl border border-theme-border`), fondo (`bg-theme-surface-subtle hover:bg-theme-surface`) e iconos en color acento (`text-theme-accent`).
  3. Estado activo y desplegado homogéneo (`bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold`).
  4. Rediseño del menú desplegable "Vistas & Manual PDF" con ancho de 72 (`w-72`), fondo sólido, iconos escalables en hover y descripción de dos líneas (título + subtítulo explicativo) idéntico a "Herramientas".
  5. Sincronización en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` y confirmación de cero errores de compilación.
- **Estado:** `Implementado / Producción`

---

## 16. Plan de Acción: Reorganización de Cabecera/Menús, Corrección de Modales, Opacidad Visual y Control de Acceso por Módulos para cada Usuario (`PST-090`)

### 16.1. Objetivo del Requerimiento
Optimizar la ergonomía y limpieza de la barra superior (`Header.tsx`), el menú de perfil (`UserProfileMenu.tsx`), el modal de temas (`ThemeCustomizationModal.tsx`) y la Consola de Administración (`AdminConsoleModal.tsx`), corrigiendo el recorte superior en modales de cabecera, aumentando la opacidad de los menús desplegables e implementando un **sistema granular de permisos por módulo y vista para cada usuario**.

---

### 16.2. Detalle Técnico de los Ajustes Solicitados

#### 1. Reubicación de Acciones y Limpieza de Cabecera (`Header.tsx`, `UserProfileMenu.tsx`, `AdminConsoleModal.tsx`)
- **Catálogos ABM dentro de la Consola de Administración:**
  - Se retira el botón directo `Catálogos ABM` de la barra superior (`Header.tsx`) y del menú de usuario regular (`UserProfileMenu.tsx`).
  - Se integra una nueva pestaña/sección **`Catálogos Maestros (ABMs)`** dentro de la **Consola de Administración (`AdminConsoleModal.tsx`)** para que el Administrador gestione centralizadamente Unidades Organizativas, Roles/Cargos, Marcos Normativos, Sistemas TI/Formularios, Riesgos y Papelera de Proyectos.
- **Tutorial dentro del desplegable de Herramientas:**
  - Se retira el botón independiente `🎓 Tutorial` de la barra superior (`Header.tsx`).
  - Se incorpora **`Tutorial y Centro de Aprendizaje`** (junto con el acceso al Tour Guiado) dentro del menú desplegable **`Herramientas`** (el cual estará disponible en la barra superior siempre que el usuario tenga permiso a Herramientas o Tutorial).
- **Texto a BPMN / Plantillas exclusivamente en Herramientas:**
  - Se elimina el botón suelto `Texto a BPMN / Plantillas` de la barra superior, manteniendo la opción **`Generar desde Texto / Plantillas`** únicamente dentro del desplegable **`Herramientas`**.
- **Retiro de "Participantes & Permisos" del menú Herramientas:**
  - Se elimina el ítem `Participantes & Permisos` del desplegable `Herramientas` (conservando su botón de icono directo en el clúster de acciones de la derecha y en las tarjetas de proyecto).
- **Simplificación de Textos de Navegación:**
  - El botón **`Lienzo BPMN`** pasa a llamarse **`Lienzo`**.
  - En el desplegable *Vistas & Manual PDF*, la opción **`Manual PDF & Ficha ISO 9001`** pasa a llamarse **`Manual PDF`**.

#### 2. Corrección de Modales Cortados en la Parte Superior (`Header.tsx`)
- **Causa raíz identificada:** Los modales `EditProjectModal` (*Editar Ficha del Proceso*), `ProjectParticipantsModal` (*Participantes y Permisos*) y `NewRevisionModal` estaban renderizados **dentro** de la etiqueta `<header className="... backdrop-blur-md">`. En CSS, la propiedad `backdrop-filter` crea un nuevo bloque contenedor (*containing block*) para elementos `position: fixed`, provocando que los modales quedaran atrapados y recortados por el borde superior del `<header>`.
- **Solución definitiva:** Extraer el renderizado de `EditProjectModal`, `ProjectParticipantsModal` y `NewRevisionModal` **fuera** de la etiqueta `<header>` mediante un fragmento raíz (`<> <header>...</header> {modales} </>`), garantizando que se centren perfectamente en toda la pantalla (`100vw × 100vh`) sin ningún recorte.

#### 3. Opacidad Sólida en Menús Desplegables y Limpieza de Etiquetas (`Header.tsx`, `UserProfileMenu.tsx`, `ThemeCustomizationModal.tsx`)
- **Fondo sólido (no transparente) en desplegables:**
  - Los menús desplegables de **`Herramientas`**, **`Vistas & Manual PDF`** y **`Menú de Perfil de Usuario`** utilizarán fondo 100% sólido (`bg-theme-surface` con `style={{ backgroundColor: 'var(--theme-surface)' }}`) y sombra profunda para evitar que los nodos y líneas del lienzo se trasluzcan por detrás.
- **Limpieza de etiquetas y badges:**
  - En `ThemeCustomizationModal.tsx`: Se elimina el badge `Antigravity IDE`.
  - En `UserProfileMenu.tsx`: Se elimina la palabra `Antigravity` al lado de *Paleta de Colores & Temas*, y se eliminan los textos `CRUD`, `Aprender` y `6 Pasos` junto con las opciones reubicadas.

#### 4. Control Granular de Acceso a Módulos del Sistema por Usuario (`PST-090`)
Se incorpora en el modelo de usuario (`AppUser` en `src/types/auth.ts`) la propiedad `allowedModules: SystemModuleKey[]` administrable desde la **Consola de Administración** (tanto al Crear/Editar un usuario en `UserFormModal.tsx` como en una matriz rápida dentro de `AdminConsoleModal.tsx`):

- **Módulos y Vistas Configurables por Usuario:**
  1. `DASHBOARD` — **Proyectos** (Panel general de proyectos)
  2. `CANVAS` — **Lienzo** (Editor/visor gráfico del proceso)
  3. **Vistas & Manual PDF** (se muestra el desplegable si tiene al menos una sub-vista activa):
     - `VIEW_REPORT` — **Manual PDF**
     - `VIEW_SIPOC` — **Matriz SIPOC**
     - `VIEW_RACI` — **Matriz RACI**
     - `VIEW_FLOWCHART` — **Flujograma Secuencial**
- **Sugerencias adicionales incluidas para un control institucional completo:**
  4. `TOOLS_MENU` — **Desplegable de Herramientas** (Simulador, Auditor de Calidad, Comparador, Presentación, Texto a BPMN, Tutorial)
  5. `EXPORT_CENTER` — **Centro de Exportación** (Botón de descargas múltiples)
  6. `CREATE_PROJECTS` — **Crear Nuevos Procesos** (Botón *+ Nuevo Proceso*)
- **Perfiles Rápidos Predefinidos (1-Clic para el Administrador):**
  - **Acceso Total (Analista / Editor):** Habilita todos los módulos y vistas.
  - **Consulta y Auditoría (Lector Documental):** Habilita *Proyectos*, *Manual PDF*, *Matriz SIPOC*, *Matriz RACI* y *Flujograma Secuencial* (oculta el Lienzo y las herramientas de edición).
  - **Modelador Operativo:** Habilita *Proyectos*, *Lienzo*, *Flujograma Secuencial* y *Herramientas*.
- **Comportamiento reactivo en la interfaz (`Header.tsx` y `App.tsx`):**
  - Cada usuario verá en su barra superior **únicamente** los botones, pestañas y sub-ítems de *Vistas & Manual PDF* que tenga habilitados.
  - Si el usuario no tiene acceso a la vista actual, el sistema lo redirige automáticamente al primer módulo que tenga habilitado.

---

### 16.3. Registro de Historia de Usuario (`PST-090`)

- **ID:** `PST-090`
- **Módulo / Componente:** Gobernanza de Módulos, Cabecera & Experiencia de Usuario
- **Título:** Permisos Granulares por Módulo/Vista para cada Usuario, Reorganización de Cabecera/Herramientas y Corrección de Modales
- **Historia de Usuario:** *Como administrador de ProcesStudio, quiero configurar a qué módulos y vistas del sistema tiene acceso cada usuario (Proyectos, Lienzo, Manual PDF, Matriz SIPOC, Matriz RACI, Flujograma Secuencial, Herramientas y Creación de Procesos), contar con los Catálogos ABM integrados en la Consola de Administración, y disponer de menús desplegables sólidos sin recortes visuales ni textos innecesarios, para adaptar la interfaz al rol exacto de cada colaborador.*
- **Criterios de Aceptación:**
  1. Integración de Catálogos ABM dentro de `AdminConsoleModal.tsx` y retiro de la barra superior.
  2. Ubicación exclusiva de *Generar desde Texto / Plantillas* y *Tutorial* dentro del desplegable `Herramientas`, retirando *Participantes & Permisos* de dicho menú.
  3. Corrección definitiva del posicionamiento de `EditProjectModal`, `ProjectParticipantsModal` y `NewRevisionModal` fuera del contenedor `<header>` para evitar recortes en el borde superior.
  4. Fondos opacos sólidos en los desplegables de `Herramientas`, `Vistas & Manual PDF` y `UserProfileMenu`, y eliminación de las etiquetas `Antigravity IDE`, `Antigravity`, `CRUD`, `Aprender`, `6 Pasos`, `BPMN` (en Lienzo) y `& Ficha ISO 9001` (en Manual PDF).
  5. Gestión por usuario de módulos habilitados (`Proyectos`, `Lienzo`, `Manual PDF`, `Matriz SIPOC`, `Matriz RACI`, `Flujograma Secuencial`, `Herramientas`, `Exportar`, `Crear Proceso`) con presets rápidos de 1 clic y ocultamiento dinámico en la interfaz.
- **Estado:** `Implementado / Producción`

---

## 17. Plan de Acción: Unificación Visual de Opciones y Desplegables al Estilo "Herramientas" (`PST-091`)

### 17.1. Objetivo del Requerimiento
Eliminar la disparidad visual en la barra central de navegación donde `Proyectos`, `Lienzo` y `Vistas & Manual PDF` estaban encerrados dentro de una cápsula segmentada con estilo tab, mientras que `Herramientas` se mostraba como un botón desplegable independiente con su propio estilo y dimensiones. Se unificarán todas las opciones de navegación y sus menús desplegables para que compartan estrictamente la misma lógica de diseño, geometría, estados de foco/activo, colores e iconografía del desplegable **"Herramientas"**.

---

### 17.2. Detalle de Diseño y Especificaciones Técnicas

#### 1. Unificación de los Botones de la Barra de Navegación (`Header.tsx`)
- Se remueve la cápsula exterior asimétrica (`bg-theme-surface-subtle p-1 rounded-xl border border-theme-border/80`).
- Todas las opciones de navegación (`Proyectos`, `Lienzo`, `Vistas & Manual PDF` y `Herramientas`) se dispondrán de forma armónica e individual en un contenedor horizontal fluido (`flex items-center space-x-2`), compartiendo las mismas especificaciones:
  - **Dimensiones y Geometría:** `px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer`.
  - **Estado Inactivo:** `bg-theme-surface-subtle hover:bg-theme-surface text-theme-text border-theme-border shadow-xs`.
  - **Estado Activo o Desplegado:** `bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold`.
  - **Iconos Acentuados:** Cada botón contará con su respectivo icono acentuado (`text-theme-accent`):
    - `LayoutDashboard` en **Proyectos**.
    - `GitGraph` en **Lienzo**.
    - `Table` (o `Layers`) en **Vistas & Manual PDF** + flecha `ChevronDown` con rotación animada `rotate-180`.
    - `Sparkles` en **Herramientas** + flecha `ChevronDown` con rotación animada `rotate-180`.

#### 2. Unificación del Menú Desplegable "Vistas & Manual PDF" al Estilo "Herramientas" (`Header.tsx`)
- **Contenedor Desplegable:**
  - Ancho ampliado y estandarizado a `w-72` (idéntico al de Herramientas).
  - Fondo opaco sólido `style={{ backgroundColor: 'var(--theme-surface)' }}` con `rounded-xl border border-theme-border shadow-2xl py-1.5`.
- **Estructura Interna de cada Opción:**
  - Botón interactivo: `w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-theme-surface-subtle transition-colors text-left text-theme-text group cursor-pointer`.
  - Iconos con efecto zoom al pasar el ratón: `group-hover:scale-110 transition-transform`.
  - Estilo de dos líneas (Título destacado + subtítulo explicativo en `text-[10px] text-theme-text-muted`):
    - **Manual PDF:** Icono `FileCheck` en `text-amber-400`, título en negrita `Manual PDF`, subtítulo *"Generador automatizado de documento oficial"*.
    - **Matriz SIPOC:** Icono `Table` en `text-emerald-400`, título `"Matriz SIPOC"`, subtítulo *"Proveedores, entradas, salidas y clientes"*.
    - **Matriz RACI:** Icono `GitGraph` en `text-purple-400`, título `"Matriz RACI"`, subtítulo *"Roles y responsabilidades por tarea"*.
    - **Flujograma Secuencial:** Icono `Workflow` en `text-sky-400`, título `"Flujograma Secuencial"`, subtítulo *"Vista ejecutiva horizontal paso a paso"*.
  - Indicador visual check cuando la vista está activa.

#### 3. Coherencia en Menú de Perfil de Usuario (`UserProfileMenu.tsx`)
- Asegurar que los botones interactivos y dropdowns del menú de usuario utilicen la misma coherencia de hover, curvaturas `rounded-xl`, padding y tipografías para una experiencia visual integral sin rupturas estéticas.

---

### 17.3. Archivos a Modificar
1. **`src/components/layout/Header.tsx`:** Reemplazo de la cápsula tab por botones uniformes con el diseño de `Herramientas`, y actualización del dropdown `Vistas & Manual PDF` para reflejar la tipografía, dimensiones y colores del desplegable de `Herramientas`.
2. **`src/components/layout/UserProfileMenu.tsx`:** Ajuste fino de padding y consistencia con las clases del estándar unificado.
3. **`src/constants/version.ts` & `package.json`:** Incremento de versión a `2.3.0` (`V 02.03.00`).
4. **`scripts/generate-user-stories.cjs`:** Incorporación de la historia `PST-091`.

---

### 17.4. Registro de Historia de Usuario (`PST-091`)

- **ID:** `PST-091`
- **Módulo / Componente:** Experiencia de Usuario, Cabecera & Estandarización Visual
- **Título:** Unificación Visual de Opciones de Navegación y Menús Desplegables al Estilo "Herramientas"
- **Historia de Usuario:** *Como usuario de ProcesStudio, quiero que todos los botones de navegación (Proyectos, Lienzo, Vistas & Manual PDF y Herramientas) y sus menús desplegables compartan la misma lógica de diseño, curvaturas, tipografía, colores y efectos hover que el desplegable "Herramientas", para disfrutar de una interfaz simétrica, armónica y completamente estandarizada.*
- **Criterios de Aceptación:**
  1. Eliminación de la cápsula segmentada asimétrica que agrupaba Proyectos, Lienzo y Vistas.
  2. Implementación de botones de navegación individuales y homogéneos para Proyectos, Lienzo, Vistas & Manual PDF y Herramientas con idéntica altura (`py-2`), padding (`px-3.5`), bordes (`rounded-xl border border-theme-border`), fondo (`bg-theme-surface-subtle hover:bg-theme-surface`) e iconos en color acento (`text-theme-accent`).
  3. Estado activo y desplegado homogéneo (`bg-theme-accent/20 text-theme-accent border-theme-accent/50 shadow-sm font-bold`).
  4. Rediseño del menú desplegable "Vistas & Manual PDF" con ancho de 72 (`w-72`), fondo sólido, iconos escalables en hover y descripción de dos líneas (título + subtítulo explicativo) idéntico a "Herramientas".
  5. Sincronización en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` y confirmación de cero errores de compilación.
- **Estado:** `Implementado / Producción`






---

## 18. Plan de Acción: Limpieza Estructural Post-Migración Escritorio → Web (`PST-092`)

### 18.1. Objetivo
Eliminar dependencias, scripts y archivos huérfanos del runtime de escritorio (Electron / lanzador C# / pendrive USB) identificados en la auditoría, sin tocar ningún archivo con referencias activas en la versión web.

### 18.2. Alcance (solo elementos sin referencias activas)

#### A. `package.json` / `package-lock.json`
- Desinstalar `electron` (`npm uninstall electron`).
- Eliminar `"main": "electron/main.cjs"`.
- Eliminar el script `"start:portable"`.
- Quitar `node scripts/sync-dist.cjs` del script `"build"` (queda `tsc && vite build && node scripts/generate-user-stories.cjs`).
- Actualizar `description` (quitar "Portable Windows Desktop").
- Quitar `ELECTRON_SKIP_BINARY_DOWNLOAD` de `.github/workflows/deploy.yml` (ya no hay binario que omitir).

#### B. Archivos y carpetas a eliminar
1. `electron/` (`main.cjs`, `preload.cjs`)
2. `src-launcher/` (`Launcher.cs`, `app.manifest`)
3. `scripts/sign-exe.ps1`
4. `scripts/generate-pdf.cjs`
5. `scripts/sync-dist.cjs`
6. `scripts/sync-local-to-neon.cjs`
7. `src/components/canvas/SelectionToolbar.tsx` (sin importaciones)
8. `src/components/canvas/SwimlaneBackground.tsx` (sin importaciones)
9. `MiAppProcesos_USB/` (ejecutables, binarios Electron, copias de `dist`, caché)
10. `data/` (caché de Chromium, ya ignorada en `.gitignore`)

#### C. Fuera de alcance (se conservan: tienen referencias activas o requieren decisión)
- `src/components/dashboard/DatabaseConfigModal.tsx`: está importado en `ProjectDashboard.tsx`. Se tratará en un paso posterior de refactor.
- Ramas `isElectron()` en `storageService.ts`, `Header.tsx`, `UserProfileMenu.tsx`, `ProjectCard.tsx`, `ProjectDashboard.tsx`: código activo. Se tratarán en el paso de refactor.
- `scripts/setup-neon-db.cjs`, `scripts/*.sql`: esquema de base de datos aún útil.
- `vite.config.ts` (`base: './'`): se mantiene porque funciona en GitHub Pages.

### 18.3. Riesgos y puntos a decidir
> [!WARNING]
> - `MiAppProcesos_USB/` contiene `MANUAL_DE_USO.html/.md/.pdf`, `Proyectos/` y una copia del `.xlsx`. Si querés conservar el manual, hay que moverlo antes de borrar la carpeta.
> - `scripts/setup-neon-db.cjs` y `scripts/sync-local-to-neon.cjs` tienen una cadena de conexión de Neon con contraseña hardcodeada y versionada en git. Recomiendo rotar esa credencial en Neon (aunque se borre el archivo, queda en el historial).
> - Se perderá la capacidad de generar el `.exe` portable (decisión irreversible salvo desde git).

### 18.4. Verificación
`npm install` → `npm run build` (cero errores `tsc`/Vite) → búsqueda de referencias rotas a los archivos eliminados → commit y push.

### 18.5. Registro de Historia de Usuario (`PST-092`)
- **ID:** `PST-092`
- **Módulo / Componente:** Arquitectura, Mantenimiento & Deuda Técnica
- **Título:** Limpieza estructural de dependencias y archivos huérfanos post-migración a web
- **Historia de Usuario:** *Como equipo de desarrollo, quiero eliminar el runtime de escritorio (Electron, lanzador C#, empaquetado USB) y los componentes sin uso, para reducir el peso del repositorio, acelerar la instalación y el build, y evitar confusión sobre la arquitectura vigente.*
- **Criterios de Aceptación:**
  1. `electron` y sus scripts/propiedades eliminados de `package.json` y `package-lock.json`.
  2. Eliminadas las rutas listadas en 18.2.B sin referencias rotas.
  3. `npm run build` finaliza sin errores y el despliegue web no se ve afectado.
  4. Registro en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`.
- **Estado:** `Implementado / Producción`


---

## 19. Plan de Acción: Refactor Web-Native y Saneamiento de Credenciales (`PST-093`)

### 19.1. Objetivo
Completar la migración a web eliminando la lógica de escritorio que sigue activa (puente Electron, modal de base de datos inalcanzable, textos heredados) y sacar la credencial de Neon hardcodeada del código.

### 19.2. Detalle Técnico

#### 1. Credencial de Neon (seguridad)
- `scripts/setup-neon-db.cjs`: eliminar la cadena de conexión con contraseña hardcodeada; leer únicamente `process.env.VITE_NEON_DATABASE_URL` y abortar con mensaje claro si no está definida.
- `.env.example`: documentar la variable (sin valores reales).
- **Acción manual del usuario (no automatizable):** rotar la contraseña del rol `neondb_owner` en el panel de Neon y actualizar `.env`. La contraseña anterior permanece en el historial de git (commit `7881f32`), por lo que la rotación es la única mitigación efectiva. No se reescribirá el historial.

#### 2. `storageService.ts`
- Eliminar `interface Window { procesosStorage }`, `isElectron()`, `openProjectsFolder()`, `openProjectFile()` y todas las ramas `if (this.isElectron())`.
- `StorageMode`: quitar `'ELECTRON'` (`'NEON' | 'LOCALSTORAGE'`).
- `getProjectsPath()`: devuelve solo `Neon Serverless PostgreSQL (Cloud)` o `Navegador Web (localStorage)`.
- Sin cambios en `localStorage`, Neon, exportar/importar JSON ni en las claves de almacenamiento (los datos existentes siguen funcionando).

#### 3. Componentes con lógica heredada
- `Header.tsx`: `handleSave` muestra siempre `Proyecto guardado (archivo)`; eliminar `handleOpenFolder` y la prop `onOpenFolder` hacia `UserProfileMenu`.
- `UserProfileMenu.tsx`: eliminar `handleDefaultOpenFolder`, la prop `onOpenFolder` y el botón "Almacenamiento Local" (en web solo descargaba el JSON; la descarga ya existe en la tarjeta del proyecto).
- `ProjectCard.tsx`: `handleRevealLocation` pasa a `handleDownloadBackup` (siempre descarga el JSON); tooltips: "Descargar respaldo JSON" en lugar de "Explorador de Windows".
- `ProjectDashboard.tsx`: eliminar `handleOpenFolder`, el estado `isDbModalOpen`, el montaje de `<DatabaseConfigModal />` y los iconos sin uso; el `title` de "Importar JSON" deja de mencionar "pendrive".
- Eliminar `src/components/dashboard/DatabaseConfigModal.tsx` (sin vía de apertura desde PST-081). La conexión a Neon se configura por `VITE_NEON_DATABASE_URL`.
- `README.md`: reemplazar las secciones de Electron/portable/USB por instrucciones web (`npm run dev`, `npm run build`, despliegue en GitHub Pages).

#### 4. Fuera de alcance
- `generate-user-stories.cjs` (el texto histórico de historias ya implementadas se conserva) y la ruta USB opcional del `.xlsx`, que se elimina por estar muerta (`fs.existsSync` ya falso).

### 19.3. Riesgos
> [!NOTE]
> - La pérdida del botón "Almacenamiento Local" y del modal de Neon es solo visual: ya eran inalcanzables o redundantes en web.
> - Si alguien aún usa `StorageService.syncAllLocalProjectsToNeon`, se conserva (no depende de Electron).

### 19.4. Registro de Historia de Usuario (`PST-093`)
- **ID:** `PST-093`
- **Módulo / Componente:** Arquitectura, Seguridad & Mantenimiento
- **Título:** Refactor Web-Native (eliminación del puente Electron) y saneamiento de credenciales de base de datos
- **Historia de Usuario:** *Como equipo de desarrollo y responsable de seguridad, quiero eliminar la lógica residual de escritorio y las credenciales hardcodeadas del código, para que la aplicación sea 100% web, más simple de mantener y sin secretos expuestos en el repositorio.*
- **Criterios de Aceptación:**
  1. Sin referencias a `isElectron`, `procesosStorage`, `MiAppProcesos_USB` ni "Explorador de Windows" en `src/`.
  2. `DatabaseConfigModal.tsx` eliminado y `ProjectDashboard.tsx` sin código inalcanzable.
  3. `setup-neon-db.cjs` sin contraseña en el código y `.env.example` documentado.
  4. `README.md` actualizado a arquitectura web.
  5. `npm run build` sin errores; guardado, carga, duplicado, borrado, importación y exportación de proyectos sin regresiones.
- **Estado:** `Implementado / Producción`


---

## 20. Plan de Acción: Retiro de GitHub Pages y Despliegue Exclusivo en Vercel (`PST-094`)

### 20.1. Objetivo
Dejar de publicar la aplicación en GitHub Pages y que Vercel sea el único destino de despliegue, con la configuración versionada en el repositorio.

### 20.2. Detalle Técnico

#### 1. Cambios en el repositorio
- Eliminar `.github/workflows/deploy.yml` (hoy publica en Pages en cada `push` a `main`).
- Crear `vercel.json` con `buildCommand: "npx tsc && npx vite build"` (omite la generación del `.xlsx`, que es solo documentación local), `outputDirectory: "dist"`, `framework: "vite"` y cabeceras básicas de seguridad (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- `vite.config.ts`: `base: './'` → `base: '/'` (Vercel sirve desde la raíz del dominio; `./` era para Electron/Pages) y retirar el comentario sobre Electron.
- `README.md`: reemplazar la URL de GitHub Pages y la sección "Despliegue" por Vercel.

#### 2. Pasos manuales (no se pueden hacer desde el código)
1. **GitHub → Settings → Pages:** cambiar *Source* a "None" (o "Unpublish site") para que `edgargopr.github.io/Graficador-de-Procesos/` deje de responder.
2. **Google Cloud Console → Credenciales → OAuth Client ID:** en *Orígenes autorizados de JavaScript* y *URI de redireccionamiento* agregar la URL de Vercel y quitar la de `github.io`. `googleAuthService.ts` usa `window.location.origin` como `redirect_uri`, por lo que sin este paso el login con Google falla en Vercel.
3. **Vercel → Project → Settings → Environment Variables:** definir `VITE_GOOGLE_CLIENT_ID` y `VITE_GEMINI_API_KEY`. **No definir `VITE_NEON_DATABASE_URL`**; si ya existe, eliminarla y redeployar (se incrusta en el JavaScript público).
4. **Google Cloud → API Key de Gemini:** restringirla por *referrer HTTP* al dominio de Vercel, ya que toda variable `VITE_*` queda visible en el navegador.
5. **Vercel → Settings → Git:** confirmar que *Production Branch* sea `main`.

### 20.3. Riesgos
> [!WARNING]
> - Mientras la base de datos de Neon no pase por una API intermedia, el despliegue en Vercel funcionará con `localStorage` (sin Neon). Es el mismo comportamiento que tenía Pages.
> - Quien tenga guardada la URL de GitHub Pages dejará de poder acceder; los datos en `localStorage` pertenecen a cada dominio, por lo que los proyectos creados en `github.io` **no aparecen** automáticamente en Vercel. Antes de apagar Pages hay que usar *Descargar respaldo JSON* en cada proyecto e *Importar JSON* en Vercel.

### 20.4. Registro de Historia de Usuario (`PST-094`)
- **ID:** `PST-094`
- **Módulo / Componente:** Infraestructura, Despliegue & DevOps
- **Título:** Retiro de GitHub Pages y despliegue exclusivo en Vercel
- **Historia de Usuario:** *Como responsable del sistema, quiero que la aplicación se publique únicamente en Vercel y no en GitHub Pages, para tener un único punto de acceso, evitar versiones duplicadas desactualizadas y centralizar la configuración y las variables de entorno.*
- **Criterios de Aceptación:**
  1. Eliminado el workflow de GitHub Pages; ningún `push` dispara el despliegue en Pages.
  2. `vercel.json` y `base: '/'` versionados; el build de Vercel finaliza sin errores.
  3. `README.md` apunta a la URL de Vercel.
  4. Pages deshabilitado en GitHub y OAuth de Google actualizado a la nueva URL.
  5. Proyectos migrados mediante respaldo e importación JSON antes de apagar Pages.
- **Estado:** `Implementado / Producción`


---

## 21. Plan de Acción: Limpieza Interna de Código Muerto, Métodos Huérfanos y Remanentes de Escritorio (`PST-095`)

### 21.1. Objetivo
Sanear internamente los módulos activos de `src/` que aún conservan métodos, propiedades de estado, tipos exportados sin consumidores o leyendas residuales de la etapa de escritorio (`../Proyectos/`, `"ProcesStudio Portable"`, métodos huérfanos tras retirar `DatabaseConfigModal.tsx`).

### 21.2. Detalle Técnico por Archivo

1. **[`src/store/useProjectStore.ts`](src/store/useProjectStore.ts)**
   - Eliminar `projectsDirectoryPath: string` (línea 29) y su inicialización `projectsDirectoryPath: '../Proyectos/'` (línea 75): remanente directo del directorio local de la versión `.exe`.
   - Eliminar la acción `openLatestVersion` (líneas 41 y 115–123): ningún componente la invoca.
2. **[`src/components/common/ErrorBoundary.tsx`](src/components/common/ErrorBoundary.tsx)**
   - Eliminar la prop no utilizada `fallbackView?: () => void` y el import sin uso `LayoutDashboard` (líneas 2 y 6).
   - Actualizar textos heredados de escritorio: reemplazar `"ProcesStudio Portable"` (línea 47) por `"ProcesStudio Web"` y reemplazar `"Tus archivos de proyectos en ../Proyectos/ están seguros"` (línea 56) por `"Tus proyectos guardados están seguros. Podés recargar la aplicación para restablecer el estado."`.
3. **[`src/services/storageService.ts`](src/services/storageService.ts)**
   - Eliminar el tipo exportado sin uso `export type StorageMode = 'NEON' | 'LOCALSTORAGE'` (línea 35).
   - Eliminar `getProjectsPath()` (líneas 48–53): quedó sin consumidores tras eliminar el indicador de carpeta local en `ProjectDashboard` y `UserProfileMenu`.
   - Eliminar `listProjects()` (líneas 151–163): método público sin ningún llamador externo (la app usa `listProjectSummaries()` e internamente `listLocalProjects()`).
   - Eliminar `syncAllLocalProjectsToNeon()` (líneas 303–332): era invocado únicamente por el modal eliminado `DatabaseConfigModal.tsx`.
4. **[`src/services/postgresStorageService.ts`](src/services/postgresStorageService.ts)**
   - Eliminar `isAvailable()` (líneas 10–14): sin consumidores.
   - Eliminar `listProjects()` (líneas 64–75): solo era llamado por `StorageService.listProjects()`, también obsoleto.
   - Eliminar `duplicateProject()` (líneas 216–237): `StorageService.duplicateProject()` resuelve el duplicado directamente mediante `loadProject` + `saveProject`, sin llamar a `PostgresStorageService.duplicateProject()`.
   - Eliminar `searchProjects()` (líneas 242–292): búsqueda SQL que nunca fue conectada a la UI (el filtrado en `ProjectDashboard` es en memoria).
   - Eliminar `migrateProjects()` (líneas 297–312): solo era invocado por `StorageService.syncAllLocalProjectsToNeon()` y por el script eliminado `sync-local-to-neon.cjs`.
5. **[`src/services/neonClient.ts`](src/services/neonClient.ts)**
   - Eliminar la interfaz no consumida `export interface NeonConnectionStatus` (líneas 10–16).
   - Eliminar `STORAGE_KEY_NEON_URL`, la lectura de `localStorage` en `getConnectionString()` y el método `setConnectionString()` (líneas 8, 28–33, 44–55): pertenecían al modal eliminado `DatabaseConfigModal.tsx`. La conexión se resuelve exclusivamente por `VITE_NEON_DATABASE_URL`.
   - Eliminar `testConnection()` (líneas 88–108): solo era consumido por `DatabaseConfigModal.tsx` y `PostgresStorageService.isAvailable()`.
6. **[`src/services/permissionService.ts`](src/services/permissionService.ts)**
   - Eliminar `getAssignedProjectFileNames()` asíncrono (líneas 41–47): nunca es invocado; toda la app consume la variante síncrona `getAssignedProjectFileNamesSync()`.
7. **[`src/services/concurrencyLockService.ts`](src/services/concurrencyLockService.ts)**
   - Eliminar `private static currentLockedProject` (líneas 10, 87, 152, escrita pero nunca leída) y el método `checkLock()` (líneas 107–145, sin consumidores).
8. **[`src/services/idleTimeoutService.ts`](src/services/idleTimeoutService.ts)**
   - Eliminar `private static lastActivityTime` (líneas 15, 40, escrita pero nunca leída) y el método `destroy()` (líneas 63–67, sin consumidores).
9. **[`src/services/webAudioRecorder.ts`](src/services/webAudioRecorder.ts)**
   - Quitar `export` de la clase `WebAudioRecorder` (solo se consume la instancia `webAudioRecorder`) y eliminar los métodos sin uso `isPaused()`, `pause()` y `resume()` (líneas 26–28, 86–96).
10. **[`src/services/bpmnXmlExporter.ts`](src/services/bpmnXmlExporter.ts) y [`src/services/documentExtractorService.ts`](src/services/documentExtractorService.ts)**
    - En `bpmnXmlExporter.ts`: quitar `export` de `exportToBpmnXml` (solo se usa internamente en `downloadBpmnXmlFile`), eliminar la constante `now` sin uso (línea 16) y cambiar `exporter="ProcesStudio Portable"` por `exporter="ProcesStudio Web"` (línea 26).
    - En `documentExtractorService.ts`: quitar referencia a Electron en el comentario de la línea 7.
11. **[`src/store/useUiStore.ts`](src/store/useUiStore.ts)**
    - Eliminar el estado `isSidebarOpen` y la acción `toggleSidebar` (líneas 14, 55, 117, 194) y el estado `searchFilter` y `setSearchFilter` (líneas 18, 61, 121, 214): huérfanos de una barra lateral antigua que nunca se leen en ningún componente.

### 21.3. Registro de Historia de Usuario (`PST-095`)
- **ID:** `PST-095`
- **Módulo / Componente:** Arquitectura, Calidad de Código & Mantenimiento
- **Título:** Auditoría interna y depuración de métodos, estados y remanentes de escritorio en módulos activos
- **Estado:** `Implementado / Producción`


---

## 22. Plan de Acción: Limpieza de Imports/Variables Locales Ociosas y Activación de `noUnusedLocals` (`PST-096`)

### 22.1. Objetivo
Eliminar la totalidad de los imports, tipos, variables locales, parámetros y wrappers sin uso detectados por `tsc --noEmit --noUnusedLocals --noUnusedParameters`, y activar permanentemente `"noUnusedLocals": true` y `"noUnusedParameters": true` en `tsconfig.json` para impedir futuras regresiones de código muerto.

### 22.2. Detalle Técnico
1. **[`src/services/subprocessService.ts`](src/services/subprocessService.ts) y [`src/store/useCanvasStore.ts`](src/store/useCanvasStore.ts):**
   - Eliminar las funciones wrapper obsoletas `compressNodesToSubProcess` y `decompressSubProcessToCanvas` en `subprocessService.ts`, su import `ProcessProjectFile` y su importación en `useCanvasStore.ts`.
   - Eliminar las constantes locales no leídas `SNAP_RADIUS`, `GAP_X`, `GAP_Y` en `useCanvasStore.ts`.
2. **Servicios y Stores (`imageExportService.ts`, `pdfDiagramExportService.ts`, `processSimulator.ts`, `projectDiffService.ts`, `qualityLinter.ts`, `raciCalculator.ts`, `useAuthStore.ts`, `types/diff.ts`):**
   - Remover parámetros, destructuring e imports no utilizados (`tWidth`, `relativeX`, `edges`, `pools`, `allNodes`, `DiffChangeType`, `UserRole`, `Edge`, `SequenceFlowData`).
3. **Componentes UI (`ProjectDashboard.tsx`, `UserProfileMenu.tsx`, `AdminConsoleModal.tsx`, `PropertiesPanel.tsx`, etc.):**
   - Remover imports de `StorageService`, íconos de `lucide-react` no renderizados y variables locales no leídas en los componentes de `src/components/`.
4. **[`tsconfig.json`](tsconfig.json):**
   - Cambiar `"noUnusedLocals": true` y `"noUnusedParameters": true`.

### 22.3. Registro de Historia de Usuario (`PST-096`)
- **ID:** `PST-096`
- **Módulo / Componente:** Arquitectura, Calidad de Código & Compilador TypeScript
- **Título:** Limpieza integral de imports/variables locales ociosas y activación de `noUnusedLocals` y `noUnusedParameters` en TypeScript
- **Estado:** `Implementado / Producción`


---

## 23. Plan de Acción: Correcciones de Usabilidad, Bloqueo Read-Only, Navegación y Fidelidad de Exportación BPMN (`PST-097`)

### 23.1. Objetivo
Implementar el conjunto de 13 ajustes solicitados para blindar el modo Solo Lectura, resolver superposiciones visuales, corregir etiquetas del gestor y elevar la fidelidad gráfica de las exportaciones (PNG, SVG, PDF) para que reflejen con precisión las formas BPMN (diamantes, círculos, tarjetas completas) excluyendo notas adhesivas internas.

### 23.2. Detalle Técnico de los 14 Puntos

1. **Botón "Guardado" solo icono en cabecera:**
   - **`src/components/layout/Header.tsx`:** Cuando el estado sea guardado (`!isSaving && !hasUnsavedChanges`), renderizar únicamente el icono `<Save className="w-3.5 h-3.5" />` sin el texto `"Guardado"`.
2. **Blindaje estricto de permisos Solo Lectura (`READ_ONLY`):**
   - **`src/components/layout/PropertiesPanel.tsx`:** Si `currentCanvasPermission === 'READ_ONLY'`, deshabilitar todos los inputs, textareas, selects, botones de color y botones de eliminación (`deleteSelected`), exhibiendo un cartel informativo de modo lectura.
   - **`src/store/useCanvasStore.ts`:**
     - En `onNodesChange` y `onEdgesChange`: si `change.type === 'remove'` y `currentCanvasPermission === 'READ_ONLY'`, descartar la operación.
     - En `deleteSelected()`, `updateNodeData()`, `updateNodeDataAtomic()`, `updateEdgeData()`: abortar si el permiso es `READ_ONLY`.
   - **`src/components/canvas/ProcessCanvas.tsx`:** Enviar `deleteKeyCode={isReadOnly ? null : (isComments ? null : ['Backspace', 'Delete'])}` a `<ReactFlow>`.
3. **Doble clic en tarjetas de Subprocesos para usuarios Solo Lectura y Comentaristas:**
   - **`src/components/canvas/ProcessCanvas.tsx`:** Pasar `onNodeDoubleClick={(_event, node) => { if (node.type === 'SubProcess') enterSubProcess(node.id); }}` a `<ReactFlow>` para asegurar que el doble clic abra el subproceso en cualquier rol.
   - **`src/components/canvas/custom-nodes/SubProcessNode.tsx`:** Ocultar el botón "Descomprimir" si el usuario tiene rol `READ_ONLY` o `COMMENTS`, manteniendo plenamente funcionales los botones "Detalle" e "Ingresar".
4. **Reubicación de carteles de modo (Solo Lectura y Comentarios) para no tapar la navegación:**
   - **`src/components/canvas/ProcessCanvas.tsx`:** Mover los indicadores de `top-3 left-1/2` a `bottom-5 left-1/2 -translate-x-1/2 z-30` con diseño flotante y backdrop-blur, liberando por completo el espacio superior de la barra de navegación de subprocesos (`SubProcessBreadcrumbs`).
5. **Texto del botón superior derecho (`+`):**
   - **`src/components/layout/Header.tsx`:** Actualizar `title="Crear un nuevo proyecto"` y la etiqueta `"Crear un nuevo proyecto"` en lugar de `"Crear un nuevo proyecto de proceso"`.
6. **Texto de conteo en la pestaña Proyectos:**
   - **`src/components/dashboard/ProjectDashboard.tsx`:** Estandarizar la leyenda a `"${filteredGroups.length} proyecto(s) disponible(s)"` unificada tanto para rol `USER` como `ADMIN`.
7. **Subtítulo principal del Gestor de Proyectos:**
   - **`src/components/dashboard/ProjectDashboard.tsx`:** Cambiar `"Modelado, visualización y auditoría de procesos BPMN 2.0 e ISO 9001:2015."` por `"Modelado, visualización y auditoría de procesos"`.
8. **Desactivar temporalmente la herramienta "Presentación Prezi":**
   - **`src/components/layout/Header.tsx`:** Remover la opción "Presentación (Prezi)" del dropdown `Herramientas` y desactivar el atajo `F5`.
   - **`src/App.tsx`:** Desactivar la renderización de `<ProcessPresentationModal />`.
9. **Eliminar redundancia de "Tutorial y Guía de Uso" y "Tour Guiado" en Herramientas:**
   - **`src/components/layout/Header.tsx`:** Remover ambos botones del menú `Herramientas` (permanecen disponibles en el menú de usuario `UserProfileMenu`).
10. **PNG de Alta Resolución fiel al lienzo:**
    - **`src/services/imageExportService.ts`:**
      - Reemplazar la generación rectangular básica por componentes vectoriales auténticos:
        - **Compuertas (Gateways):** Rombo a 45 grados (`<polygon>`) con ícono central (`X` o `+`) y badge inferior con ID y título.
        - **Eventos de Inicio/Fin:** Círculos estilizados (`<circle>`) con ícono interno y color canónico.
        - **Tareas:** Tarjetas redondeadas con cabecera diferenciada por tipo de tarea (`UserTask`, `ServiceTask`, `ManualTask`), identificador estándar, rol responsable, texto de título y descripción con auto-wrap SVG, y etiquetas de sistema informático (`SIGEP`, `SAM`, etc.).
        - **Subprocesos:** Tarjetas con insignia y marcador BPMN `[+]`.
      - Escalar la exportación PNG a resolución ultra nítida de 300 DPI (`scale: 3`).
11. **Láminas del Diagrama en PDF con formas BPMN reales:**
    - **`src/services/pdfDiagramExportService.ts`:** Integrar en `generateFrameSvg` las mismas formas vectoriales BPMN fieles (diamantes, círculos, tarjetas ricas con sistemas y roles, marcador `[+]`).
12. **Diagrama vectorial SVG fiel al lienzo:**
    - Al unificar `generateProcessSvg` en `imageExportService.ts`, la descarga SVG vectorial adoptará automáticamente los polígonos, círculos y tarjetas con tipografía y proporciones idénticas al lienzo.
13. **Exclusión estricta de Notas Adhesivas en todas las exportaciones:**
    - En `imageExportService.ts` y `pdfDiagramExportService.ts`, filtrar estrictamente `nodes.filter((n) => n.type !== 'PoolLane' && n.type !== 'StickyNote')`. Las notas adhesivas no se mostrarán en PNG, SVG ni Láminas PDF.
14. **Blindaje de Restricciones del Rol "Modo Comentarios" (`COMMENTS`):**
    - Homologar el comportamiento de `COMMENTS` con `READ_ONLY` para todos los elementos BPMN del proceso:
      - **Solo creación/edición de Notas Adhesivas:** La única acción de escritura permitida es colocar notas (`StickyNote`), editarlas y eliminarlas.
      - **Bloqueo de modificación BPMN:** En `PropertiesPanel.tsx`, si el nodo seleccionado NO es `StickyNote`, todos los controles se bloquean y deshabilitan idéntico a Solo Lectura, ocultando botones de borrado.
      - **Protección en Store:** En `useCanvasStore.ts`, `updateNodeData`, `onNodesChange` (remove) y `deleteSelected` rechazan cualquier modificación sobre nodos que no sean `StickyNote` o sobre cualquier flujo de secuencia / conector.

### 23.3. Registro de Historia de Usuario (`PST-097`)
- **ID:** `PST-097`
- **Módulo / Componente:** UX, Gobernanza de Permisos, Canvas & Motor Gráfico de Exportación
- **Título:** Blindaje integral de permisos Solo Lectura y Comentarios, correcciones de interfaz y motor de exportación BPMN fiel de alta resolución (PNG, SVG, PDF)
- **Historia de Usuario:** *Como usuario, comentarista y auditor de procesos, quiero que los modos Solo Lectura y Comentarios bloqueen efectivamente cualquier edición no autorizada, que los subprocesos se puedan explorar libremente con doble clic, que las etiquetas de interfaz sean exactas y que las exportaciones en PNG, SVG y PDF repliquen con fidelidad absoluta las formas del lienzo sin incluir notas internas.*
- **Criterios de Aceptación:**
  1. Botón de guardado solo icono en estado guardado.
  2. Usuario `READ_ONLY` no puede borrar nodos ni editar propiedades en `PropertiesPanel`.
  3. Usuario `COMMENTS` solo puede crear, editar o eliminar notas adhesivas; tiene bloqueada toda edición sobre nodos BPMN y flujos.
  4. Doble clic en subproceso abre el subproceso en cualquier rol.
  5. Carteles de Solo Lectura y Comentarios reubicados en la base del lienzo sin tapar `SubProcessBreadcrumbs`.
  6. Textos actualizados en `Header.tsx` y `ProjectDashboard.tsx` ("Crear un nuevo proyecto", "X proyectos disponibles", subtítulo limpio).
  7. "Presentación Prezi", "Tutorial" y "Tour" retirados del menú `Herramientas`.
  8. Exportaciones PNG, SVG y PDF generan compuertas en rombo, eventos circulares, tarjetas ricas de tareas y subprocesos con información completa a 300 DPI, omitiendo totalmente las notas adhesivas.
- **Estado:** `Implementado / Producción`


---

## 24. Hoja de Ruta Técnica - Persistencia Exclusiva en la Nube (Neon PostgreSQL) sin Fallback Local (`PST-098`)

### 24.1. Diagnóstico y Justificación Técnica
Actualmente, `StorageService` implementa una estrategia híbrida con fallback local:
1. `listProjectSummaries`: Intenta consultar a Neon PostgreSQL (`PostgresStorageService.listProjectSummaries()`). Si falla o si la lista está vacía, cae al fallback de `localStorage` del navegador iterando archivos simulados locales (`listLocalProjects()`).
2. `loadProject`: Busca primero en Neon y, ante cualquier discrepancia o ausencia, carga desde el `localStorage`.
3. `saveProject`: Realiza una escritura dual (*dual-write*), guardando siempre en `localStorage` y luego en Neon.
4. `initializeStorage`: Si es el primer inicio en ese navegador, inyecta automáticamente proyectos de muestra (`sampleProjects`) en el `localStorage`.

**Problema:**
- Esta redundancia local provoca inconsistencias entre usuarios, dispositivos o navegadores, ya que proyectos que no existen en la base de datos centralizada pueden seguir apareciendo desde la memoria local del navegador, o proyectos eliminados en la nube pueden resurgir por el fallback.
- Se requiere que la base de datos en la nube (PostgreSQL / Neon) sea la **única y exclusiva fuente de verdad** para consultar, listar, cargar, guardar y eliminar proyectos.

### 24.2. Plan de Intervención Arquitectónica
1. **Modificación de `StorageService.listProjectSummaries` (`src/services/storageService.ts`):**
   - Eliminar el bloque de fallback a `listLocalProjects()` y el cálculo local de métricas.
   - Invocar de forma directa y exclusiva a `PostgresStorageService.listProjectSummaries()`.
   - Si la base de datos no está configurada o la consulta falla, retornar un arreglo vacío `[]` y registrar el error correspondiente en consola.
2. **Modificación de `StorageService.loadProject`:**
   - Cargar exclusivamente desde `PostgresStorageService.loadProject(fileName)`.
   - Eliminar el llamado de contingencia a `loadLocalProject(fileName)`.
3. **Modificación de `StorageService.saveProject`:**
   - Persistir el proyecto directamente en PostgreSQL mediante `PostgresStorageService.saveProject(updatedProject)`.
   - Remover el guardado redundante en `localStorage` (`procesos_studio_proj_*` y `procesos_studio_project_index`).
4. **Modificación de `StorageService.deleteProject`:**
   - Eliminar el registro exclusivamente en PostgreSQL mediante `PostgresStorageService.deleteProject(fileName)`.
   - Remover la eliminación de claves en `localStorage`.
5. **Modificación de `StorageService.initializeStorage`:**
   - Desactivar la inyección de `sampleProjects` en el `localStorage` del navegador.
   - Dejar la inicialización limpia para no ensuciar el almacenamiento del cliente.
6. **Depuración de Código Muerto en `storageService.ts`:**
   - Remover métodos y constantes locales huérfanas: `LOCAL_STORAGE_KEY_PREFIX`, `LOCAL_STORAGE_INDEX_KEY`, `listLocalProjects()` y `loadLocalProject()`.
7. **Verificación de Integridad y Validación:**
   - Ejecutar `npm run build` para asegurar 0 errores de TypeScript (`noUnusedLocals`, `noUnusedParameters`).
   - Validar que el Dashboard liste exactamente los proyectos presentes en la base de datos Neon (4 proyectos actualmente en producción).

### 24.3. Registro de Historia de Usuario (`PST-098`)
- **ID:** `PST-098`
- **Módulo / Componente:** Persistencia de Proyectos & Base de Datos Cloud (`StorageService`)
- **Título:** Transición a persistencia exclusiva en la nube (Neon PostgreSQL) y remoción de consulta y fallback local en localStorage
- **Historia de Usuario:** *Como usuario y administrador del sistema, quiero que la aplicación consulte, cargue, guarde y elimine proyectos de manera 100% exclusiva en la base de datos PostgreSQL en la nube (Neon), eliminando los fallbacks y cachés locales de proyectos en localStorage, para garantizar consistencia centralizada y evitar discrepancias entre navegadores o dispositivos.*
- **Criterios de Aceptación:**
  1. `StorageService.listProjectSummaries()` consulta únicamente a PostgreSQL (Neon) y no recurre a `localStorage`.
  2. `StorageService.loadProject()` obtiene los proyectos exclusivamente desde PostgreSQL (Neon).
  3. `StorageService.saveProject()` y `deleteProject()` operan exclusivamente sobre la base de datos en la nube.
  4. `StorageService.initializeStorage()` no genera ni inyecta proyectos muestra en el `localStorage` del navegador.
  5. Removidos todos los métodos y claves huérfanas de almacenamiento local de proyectos en `storageService.ts`.
  6. Compilación TypeScript limpia con 0 advertencias y 0 errores.
- **Estado:** `Implementado / Producción`


---

## 25. Hoja de Ruta Técnica - Sincronización Asíncrona de Permisos de Usuario desde Neon PostgreSQL para Soporte Multidispositivo (`PST-099`)

### 25.1. Diagnóstico y Causa Raíz
Actualmente, el filtrado de proyectos en el panel principal ([`ProjectDashboard.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/dashboard/ProjectDashboard.tsx)) utiliza la función sincrónica:
```typescript
const assignedFileNames = React.useMemo(() => {
  return PermissionService.getAssignedProjectFileNamesSync(currentUser);
}, [currentUser]);
```
- [`getAssignedProjectFileNamesSync`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/services/permissionService.ts) y [`getUserPermissionForProject`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/services/permissionService.ts) leen exclusivamente el almacenamiento local del dispositivo (`localStorage.getItem('procesos_permissions_fallback')`).
- En la PC de escritorio donde el administrador configuró los permisos, estos quedaron grabados en el `localStorage` de ese navegador.
- En un celular, tablet o ventana de incógnito, el `localStorage` está vacío. Al no consultar a Neon de manera asíncrona, el dispositivo asume que el usuario no tiene proyectos asignados (`assignedFileNames = []`), filtrando la lista completa y mostrando 0 proyectos.

### 25.2. Plan de Intervención Arquitectónica
1. **Actualización de `PermissionService` (`src/services/permissionService.ts`):**
   - Incorporar una caché en memoria `permissionsCache: Map<string, ProjectUserPermission[]>` para almacenar las asignaciones recuperadas de Neon.
   - Implementar el método asíncrono `getAssignedProjectFileNames(user: AppUser | null): Promise<string[] | 'ALL'>` que consulte la tabla `project_user_permissions` en Neon y alimente la caché.
   - Actualizar `listUserPermissions(userId: string)` para que pueble la caché en memoria tras consultar Neon.
   - Adaptar `getUserPermissionForProject` y `getAssignedProjectFileNamesSync` para que verifiquen primero la caché en memoria cargada desde la nube antes de cualquier fallback.
2. **Actualización de `ProjectDashboard` (`src/components/dashboard/ProjectDashboard.tsx`):**
   - Transformar `assignedFileNames` en un estado reactivo (`useState<string[] | 'ALL'>`) inicializado con la caché sincrónica.
   - Agregar un `useEffect` que, ante cambios en `currentUser`, invoque `PermissionService.getAssignedProjectFileNames(currentUser)` y actualice `assignedFileNames`.
   - Garantizar que los proyectos asignados se hagan visibles automáticamente en cuanto se reciban los datos de Neon, sin requerir recargar la página.
3. **Verificación de Integridad:**
   - Ejecutar `npm run build` para asegurar 0 errores de TypeScript (`noUnusedLocals: true`, `noUnusedParameters: true`).
   - Validar que al iniciar sesión como "Usuario de Prueba" en un contexto con `localStorage` vacío (simulando el celular o ventana de incógnito), se listen correctamente los 3 proyectos asignados en Neon.

### 25.3. Registro de Historia de Usuario (`PST-099`)
- **ID:** `PST-099`
- **Módulo / Componente:** Matriz de Permisos RBAC & Dashboard de Proyectos (`PermissionService` y `ProjectDashboard`)
- **Título:** Sincronización asíncrona de permisos de usuario desde Neon PostgreSQL para soporte multidispositivo (Mobile / Desktop)
- **Historia de Usuario:** *Como usuario del sistema, quiero que al iniciar sesión desde cualquier dispositivo (celular, tablet o computadora) mis permisos asignados a proyectos se consulten directamente desde la base de datos en la nube (Neon) en lugar de depender del localStorage local de la PC de desarrollo, para ver y acceder inmediatamente a mis procesos asignados sin discrepancias.*
- **Criterios de Aceptación:**
  1. `PermissionService.getAssignedProjectFileNames(user)` consulta asíncronamente los permisos en Neon PostgreSQL.
  2. `PermissionService` almacena en caché en memoria los permisos de Neon para que métodos sincrónicos como `getUserPermissionForProject` resuelvan con los datos de la nube.
  3. `ProjectDashboard` consulta asíncronamente los proyectos asignados al usuario en su ciclo de vida y actualiza su estado.
  4. Los usuarios regulares visualizan sus procesos asignados en cualquier dispositivo nuevo o sin `localStorage` previo.
  5. Compilación TypeScript limpia con 0 advertencias y 0 errores.
- **Estado:** `Implementado / Producción`


---

## 26. Hoja de Ruta Técnica - Suite de Mejoras Operativas, Catálogos Extensibles, Navegación de Subprocesos y Auditoría de Presencia en Tiempo Real (`PST-100`)

### 26.1. Diagnóstico y Alcance Técnico

Se requiere implementar una batería integral de 12 mejoras funcionales y refinamientos operativos en ProcesStudio para optimizar la experiencia de modelado, la gobernanza de usuarios, el control de concurrencia y la interacción con subprocesos:

1. **Eliminar nodo "INI" por defecto en nuevos procesos y subprocesos:**
   - Actualmente, al crear un nuevo proyecto (`createNewProject`) o al navegar a un subproceso virgen (`getGraphForPath`), el sistema genera automáticamente un nodo `StartEvent` ("INI-01").
   - **Requerimiento:** Al iniciar un nuevo proceso o subproceso de cualquier tipo, el lienzo debe iniciar **completamente vacío** (0 nodos y 0 conectores), permitiendo que el usuario modele desde cero sin nodos preinsertados.

2. **Selectores ampliables con botón `+` para Herramientas, Responsable y Marco:**
   - En el panel de propiedades lateral ([`PropertiesPanel.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx)), los campos Herramienta (`itSystem`), Responsable (`responsible`) y Marco (`legalFramework`) deben funcionar como selectores desplegables dinámicos.
   - Cada proceso tendrá opciones **independientes y aisladas** almacenadas en su propia estructura de datos (`currentProject.catalogs`).
   - Inicialmente, para cada proceso nuevo, no habrá opciones precargadas (listas vacías). El usuario podrá agregar nuevas opciones mediante un botón `+` contiguo que abre un ingreso rápido y selecciona inmediatamente el nuevo valor.

3. **Selector para Link (con Nombre y URL):**
   - El campo Link en el panel de propiedades debe incorporar un selector desplegable que liste los enlaces guardados para ese proceso por su **Nombre amigable** (ej. *"Manual de Calidad"*, *"Portal Web"*).
   - Al seleccionar un link del selector, el campo URL se completa automáticamente.
   - Se debe disponer de un botón `+` para dar de alta nuevos enlaces definidos por `{ name, url }`, quedando disponibles para todo el proceso.

4. **Eliminar "Configuración Gemini AI" de la Bóveda Documental:**
   - En el modal de Bóveda Documental ([`ProcessDocumentationModal.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/documentation/ProcessDocumentationModal.tsx)), se debe remover la pestaña *"Configuración Gemini AI"* (que incluye la entrada de API Key y el panel de jerarquía estricta).
   - La API Key de Gemini continuará resolviéndose de manera transparente a nivel de variables de entorno (`VITE_GEMINI_API_KEY`) sin exponer esta configuración en la bóveda de documentos del usuario.

5. **Generador Inteligente de Diagramas BPMN (`TextToDiagramModal.tsx`):**
   - Eliminar completamente la pestaña y sección *"Biblioteca de plantillas pre-armadas"*.
   - El generador debe admitir dos fuentes de generación:
     - a) **Texto escrito:** Entrada manual de descripción del proceso mediante texto estructurado o párrafos (iniciando en blanco).
     - b) **Documentos cargados por el usuario:** Carga de archivos documentales (`.pdf`, `.docx`, `.txt`, `.md`) interpretados por el motor de IA para sintetizar las etapas y construir el diagrama BPMN.

6. **Tooltip con Título en la Barra de Navegación de Procesos (`SubProcessBreadcrumbs.tsx`):**
   - En la barra de migas de pan / navegación de procesos, al pasar el cursor (hover) por encima de cualquier proceso o subproceso, debe desplegarse una viñeta/tooltip emergente visible que muestre el **título completo del proceso**.

7. **Acceso a Proyecto mediante Clic en el Título (`ProjectCard.tsx`):**
   - En el catálogo de proyectos del Dashboard principal, permitir que el usuario ingrese a un proyecto haciendo clic directamente sobre el **título del proyecto** en la tarjeta, con cursor interactivo y estilo hover acentuado.

8. **Botón Descomprimir en Propiedades y Remoción de Botones en Tarjeta de Subproceso:**
   - En la tarjeta del lienzo ([`SubProcessNode.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/canvas/custom-nodes/SubProcessNode.tsx)): Eliminar los botones *"Descomprimir"*, *"Detalle"* e *"Ingresar"*, manteniendo la tarjeta limpia. El ingreso al subproceso se realizará por doble clic o mediante el icono estándar BPMN `[+]`.
   - En el panel de propiedades ([`PropertiesPanel.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx)): Al seleccionar un nodo de tipo Subproceso, se habilitará el botón exclusivo *"Descomprimir Subproceso"*.

9. **Comprimir en Subproceso con Botón `+` en Selección Múltiple:**
   - Al seleccionar varias tarjetas en el lienzo (`selectedNodeIds.length > 1`), se debe desplegar una acción rápida con un botón `+` y la opción *"Comprimir en subproceso"*, abriendo el modal de compresión jerárquica ([`CompressSubProcessModal.tsx`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/components/modals/CompressSubProcessModal.tsx)).

10. **Doble Clic en Nodo de Fin (`EndEvent`) para Volver al Proceso Anterior:**
    - Al hacer doble clic sobre un nodo de fin (`EndEvent`), si el usuario se encuentra dentro de un subproceso (`subProcessPath.length > 0`), el sistema ejecutará automáticamente la acción de retorno ([`leaveSubProcess()`](file:///c:/Users/gonzalezdeprada_e/.gemini/antigravity-ide/scratch/Graficador-de-Procesos/src/store/useCanvasStore.ts)), regresando al proceso anterior y haciendo foco en la tarjeta del subproceso.

11. **Paleta de Colores Predeterminados Distintivos por Tipo de Nodo:**
    - Cada tipo de nodo BPMN debe contar con un color predeterminado único y distintivo, evitando similitudes cromáticas que puedan generar confusión:
      - `StartEvent`: Verde Esmeralda (`#10B981`)
      - `EndEvent`: Rojo Carmesí (`#EF4444`)
      - `UserTask`: Azul Cielo (`#0284C7`)
      - `ServiceTask`: Verde Azulado / Teal (`#0D9488` / `#14B8A6`)
      - `ManualTask`: Naranja Intenso (`#EA580C` / `#F97316`)
      - `SubProcess`: Índigo / Azul Real (`#6366F1`)
      - `ExclusiveGateway`: Amarillo Ámbar / Oro (`#F59E0B`)
      - `ParallelGateway`: Púrpura / Violeta (`#8B5CF6`)
      - `QualityCheckpointEvent`: Rosa Fucsia (`#D946EF`)
      - `TimerBoundaryEvent`: Amarillo Mostaza (`#EAB308`)
      - `StickyNote`: Amarillo Post-It (`#FEF08A`)
    - Sincronizar estos colores en el renderizado del lienzo y en los módulos de exportación vectorial, PNG de 300 DPI y PDF de láminas.

12. **Auditoría de Presencia de Usuarios y Control de Concurrencia Dinámica:**
    - En **Consola de Administración -> Usuarios y Claves**:
      - 🟢 **Círculo Verde ("En actividad"):** El usuario está logueado y registró interacción hace menos de 5 minutos (`Date.now() - lastActionAt < 5 min`).
        - *Impacto en concurrencia:* El lienzo en el que está trabajando queda **bloqueado para otros usuarios**.
      - 🟡 **Círculo Amarillo ("Inactivo"):** El usuario está logueado pero no ha realizado ningún movimiento o acción en los últimos 5 minutos (`Date.now() - lastActionAt >= 5 min`).
        - *Impacto en concurrencia:* El lienzo **se desbloquea**, permitiendo que otro usuario adquiera el candado de edición si desea trabajar en él.
      - 🔴 **Círculo Rojo ("Desconectado"):** El usuario no tiene sesión iniciada o cerró el sistema.
    - Sincronización continua de presencia y latidos de inactividad entre el cliente web, `ConcurrencyLockService` y Neon PostgreSQL.

---

### 26.2. Plan de Intervención Arquitectónica

#### Módulo 1: Limpieza de Nodos Iniciales (Ítem 1)
- **`src/store/useProjectStore.ts` (`createNewProject`):** Modificar la inicialización del objeto `ProcessProjectFile` asignando `nodes: []` y `edges: []`.
- **`src/store/useCanvasStore.ts` (`getGraphForPath`):** En el bloque de fallback para subprocesos recién creados o vacíos, retornar `{ nodes: [], edges: [] }` en lugar de generar un StartEvent, Task y EndEvent ficticios.

#### Módulo 2: Catálogos Extensibles por Proceso y Selector de Enlaces (Ítems 2 y 3)
- **`src/types/project.ts`:**
  - Agregar la interfaz `ProcessCatalogs`:
    ```typescript
    export interface ProcessCatalogItemLink {
      name: string;
      url: string;
    }
    export interface ProcessCatalogs {
      tools?: string[];
      responsibles?: string[];
      frameworks?: string[];
      links?: ProcessCatalogItemLink[];
    }
    ```
  - Extender `ProcessProjectFile` con el campo opcional `catalogs?: ProcessCatalogs;`.
- **`src/components/layout/PropertiesPanel.tsx`:**
  - Implementar selectores desplegables para Herramienta, Responsable y Marco que consuman `project.catalogs`.
  - Diseñar botón `+` en cada campo que despliegue un modal o popover ligero de ingreso rápido, guarde la opción en el catálogo del proyecto activo y la seleccione de inmediato.
  - Implementar selector de Link que liste los nombres de los enlaces registrados (`project.catalogs.links`); al seleccionar uno, se rellena automáticamente el campo URL. Botón `+` para registrar un nuevo enlace `{ name, url }`.

#### Módulo 3: Refinamiento de Bóveda Documental y Generador Inteligente (Ítems 4 y 5)
- **`src/components/documentation/ProcessDocumentationModal.tsx`:**
  - Remover la pestaña `Configuración Gemini AI` de la navegación de pestañas y del cuerpo condicional.
  - Mantener exclusivamente las pestañas "Documentación Escrita" y "Notas de Audio & Voz".
- **`src/components/modals/TextToDiagramModal.tsx`:**
  - Eliminar la pestaña *"Biblioteca de Plantillas Pre-Armadas"* y la constante `BUILTIN_TEMPLATES`.
  - Inicializar el estado de texto en blanco.
  - Añadir soporte de carga de archivos (PDF, DOCX, TXT, MD) con extracción de texto mediante `FileReader` e integración al prompt del generador de diagramas.

#### Módulo 4: Mejoras de Navegación y Usabilidad (Ítems 6, 7, 8, 9 y 10)
- **`src/components/canvas/SubProcessBreadcrumbs.tsx` (Ítem 6):**
  - Implementar tooltip / viñeta enriquecida con el título completo del proceso al posar el cursor sobre cualquier elemento de la ruta jerárquica.
- **`src/components/dashboard/ProjectCard.tsx` (Ítem 7):**
  - Hacer clicable el título del proyecto (`group.documentTitle`), enlazándolo al manejador `onOpen(latest.fileName)`.
- **`src/components/canvas/custom-nodes/SubProcessNode.tsx` & `PropertiesPanel.tsx` (Ítem 8):**
  - En `SubProcessNode.tsx`: Eliminar los botones de pie de tarjeta "Descomprimir", "Detalle" e "Ingresar". Mantener navegación por doble clic y botón estándar BPMN `[+]`.
  - En `PropertiesPanel.tsx`: Añadir el botón "Descomprimir Subproceso" en la sección de propiedades cuando un nodo `SubProcess` se encuentre seleccionado.
- **`src/components/canvas/ProcessCanvas.tsx` / Barra de Herramientas (Ítem 9):**
  - Al detectar selección múltiple (`selectedNodeIds.length > 1`), renderizar una barra contextual flotante con el botón `+` y la opción *"Comprimir en subproceso"* que abra `CompressSubProcessModal`.
- **`src/components/canvas/ProcessCanvas.tsx` (Ítem 10):**
  - En `handleNodeDoubleClick`: Si `node.type === 'EndEvent'` y `subProcessPath.length > 0`, disparar `leaveSubProcess()`.

#### Módulo 5: Estandarización Cromática de Nodos BPMN (Ítem 11)
- Actualizar los estilos base en `TaskNode.tsx` (`ServiceTask` a Teal, `ManualTask` a Orange), `GatewayNode.tsx` (`ParallelGateway` a Purple), `QualityCheckpointNode.tsx` (Fuchsia), y replicar dicha paleta en `imageExportService.ts` y `pdfDiagramExportService.ts`.

#### Módulo 6: Auditoría de Presencia en Tiempo Real y Bloqueo por Actividad (Ítem 12)
- **`src/types/auth.ts`:**
  - Agregar tipos de presencia: `UserPresenceState ('ACTIVE' | 'INACTIVE' | 'DISCONNECTED')` y `UserPresenceInfo`.
- **`src/services/concurrencyLockService.ts`:**
  - Vincular la vigencia del candado a la actividad activa del usuario (< 5 minutos).
  - Si el usuario pasa a estado inactivo (>= 5 minutos sin interacción), liberar o desasociar el candado para permitir que otro usuario edite.
- **`src/services/authService.ts` / DDL Neon:**
  - Actualizar `last_action_at` en base de datos o mediante latido de presencia cada 60 segundos.
- **`src/components/admin/AdminConsoleModal.tsx` ("Usuarios y Claves"):**
  - Añadir columna de presencia con indicador visual:
    - 🟢 Círculo Verde: "En actividad" (última acción < 5 min; lienzo bloqueado).
    - 🟡 Círculo Amarillo: "Inactivo" (sin movimientos hace 5 min; lienzo desbloqueado).
    - 🔴 Círculo Rojo: "Desconectado" (sin sesión activa).

---

### 26.3. Registro de Historia de Usuario (`PST-100`)

- **ID:** `PST-100`
- **Módulo / Componente:** Suite Integral de Mejoras Operativas, Catálogos Extensibles, Navegación de Subprocesos y Auditoría de Presencia en Tiempo Real
- **Título:** Optimización integral de experiencia de modelado, catálogos por proceso, descompresión/compresión de subprocesos y auditoría cromática de presencia y candados
- **Historia de Usuario:** *Como usuario y administrador de ProcesStudio, quiero disponer de un lienzo limpio sin nodos por defecto al iniciar procesos, selectores dinámicos ampliables con `+` para herramientas, responsables, marcos y links independientes por proceso, una navegación más intuitiva en subprocesos con doble clic en eventos de fin y compresión rápida en selección múltiple, una paleta cromática distintiva por tipo de nodo, y una auditoría en tiempo real del estado de actividad de los usuarios en la consola de administración con liberación automática de candados a los 5 minutos de inactividad, para garantizar una experiencia de modelado profesional, ágil, consistente y colaborativamente segura.*
- **Criterios de Aceptación:**
  1. Nuevos proyectos y subprocesos inician con 0 nodos y 0 conectores (eliminado nodo "INI-01" automático).
  2. Selectores independientes en cada proceso para Herramienta, Responsable y Marco con botón `+` para agregar nuevas opciones de forma inmediata.
  3. Selector de Link con Nombre y URL que completa el campo al ser seleccionado, con botón `+` para registrar nuevos enlaces.
  4. Pestaña "Configurar Gemini AI" removida de la Bóveda Documental.
  5. Generador inteligente sin plantillas pre-armadas, con soporte para texto libre y carga de documentos interpretados por la IA.
  6. Viñeta/tooltip con título completo visible al pasar el cursor sobre cualquier proceso en la barra de navegación.
  7. Clic en el título de la tarjeta de proyecto en el Dashboard abre el proyecto directamente.
  8. Botón "Descomprimir" reubicado exclusivamente en el panel de Propiedades del subproceso; botones "Descomprimir", "Detalle" e "Ingresar" removidos de la tarjeta en el lienzo.
  9. Selección múltiple de tarjetas muestra botón `+` y la opción "Comprimir en subproceso", abriendo el modal de compresión.
  10. Doble clic en nodo de fin dentro de un subproceso retorna al proceso contenedor y enfoca la tarjeta del subproceso.
  11. Cada tipo de nodo posee un color predeterminado único y distintivo en lienzo y exportaciones (SVG, PNG, PDF).
  12. Consola de Administración muestra indicadores de presencia: Verde (< 5 min activa, lienzo bloqueado), Amarillo (>= 5 min inactivo, lienzo desbloqueado), y Rojo (desconectado).
  13. Compilación TypeScript estricta con 0 errores (`npm run build`).
  14. Registro actualizado en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` y push automático a GitHub (`main`).
- **Estado:** Implementado / Producción


---

## 27. Hoja de Ruta Técnica: Liberación Inmediata de Candados de Lienzo al Desloguearse o Cerrar Sesión (`PST-101`)

### 27.1. Diagnóstico del Problema y Causa Raíz
Al analizar el flujo de concurrencia y cierre de sesión:
1. **Desincronización en `useAuthStore.logout`:** Cuando un usuario ejecuta el cierre de sesión (`logout`), solo se liberaba el candado si `activeCanvasLock` en el estado de Zustand coincidía exactamente con un proyecto abierto en ese instante. Si el usuario había navegado o el candado fue gestionado por `PresenceService`, `activeCanvasLock` no garantizaba la liberación completa de todos los candados en base de datos.
2. **Candados Huérfanos en `canvas_active_locks`:** No existía una consulta que eliminara todos los candados asociados al `user_id` saliente (`DELETE FROM canvas_active_locks WHERE user_id = ${user.id}`). Como los candados tenían una vigencia remanente de hasta 5 minutos (o se renovaban en segundo plano), si otro usuario ingresaba al proyecto minutos después del logout, el sistema interpretaba que el primer usuario seguía editando activamente y degradaba la sesión a *Solo Lectura* con el cartel de conflicto.
3. **Persistencia de Estado Conectado en `user_presence`:** En `App.tsx`, el efecto de limpieza llamaba a `PresenceService.stopPresenceHeartbeat()` sin argumentos cuando `currentUser` ya era `null`, lo que impedía que se ejecutara el `UPDATE user_presence SET is_logged_in = false, active_project_file_name = NULL WHERE user_id = ...`.
4. **Validación Unilateral en `acquireLock`:** La consulta de adquisición de candado verificaba únicamente la existencia de una fila no vencida en `canvas_active_locks`, sin corroborar si el usuario dueño del candado continuaba efectivamente con sesión iniciada y activo en la tabla `user_presence`.

---

### 27.2. Plan de Intervención Arquitectónica

#### Módulo 1: Liberación Total de Candados en `ConcurrencyLockService`
- **Nuevo método `releaseAllUserLocks(user: AppUser): Promise<void>`:**
  - Ejecuta de forma directa e incondicional:
    ```sql
    DELETE FROM canvas_active_locks WHERE user_id = ${user.id};
    ```
  - Limpia el almacenamiento de contingencia local (`localStorage`) filtrando cualquier candado del usuario.
  - Detiene inmediatamente los latidos de extensión de candado (`stopHeartbeat()`).

#### Módulo 2: Validación Cruzada de Candados contra Presencia Real en `acquireLock`
- Al evaluar si existe un candado en conflicto para `project_file_name`:
  - Se vincula mediante `LEFT JOIN user_presence` el estado actual del usuario poseedor del candado.
  - Si el usuario poseedor:
    1. Se encuentra deslogueado (`user_presence.is_logged_in = false`), o
    2. Su última interacción supera el umbral de 5 minutos de inactividad (`NOW() - last_action_at >= 5 min`), o
    3. No cuenta con latido reciente (`NOW() - last_heartbeat_at > 8 min`),
  - **Acción:** El candado huérfano es eliminado automáticamente de la base de datos y se otorga el candado de edición pleno al nuevo usuario sin bloquearlo ni forzarlo a Solo Lectura.

#### Módulo 3: Saneamiento Integral en `PresenceService`
- Implementar `markUserLoggedOut(user: AppUser): Promise<void>`:
  - Marca formalmente `is_logged_in = false`, `active_project_file_name = NULL`, `active_project_title = NULL` en `user_presence`.
  - Detiene el intervalo de latidos y limpia la caché local de presencia.
- Mantener referencias internas de usuario (`currentUserRef`) para asegurar que cualquier llamada a `stopPresenceHeartbeat()` ejecute la limpieza incluso si se llama sin argumentos.
- Registrar evento `beforeunload` y `pagehide` en el navegador para liberar candados si el usuario cierra la ventana o pestaña abruptamente.

#### Módulo 4: Orquestación en `useAuthStore.logout`
- En el flujo asíncrono de `logout`:
  - Invocación explícita e incondicional a `ConcurrencyLockService.releaseAllUserLocks(currentUser)`.
  - Invocación explícita a `PresenceService.markUserLoggedOut(currentUser)`.
  - Reseteo completo de estados de concurrencia y conflicto en la sesión local.

---

### 27.3. Registro de Historia de Usuario (`PST-101`)

- **ID:** `PST-101`
- **Módulo / Componente:** Concurrencia de Lienzo & Cierre de Sesión (Session Management)
- **Título:** Liberación inmediata e incondicional de candados de lienzo y saneamiento de presencia al cerrar sesión (Logout)
- **Historia de Usuario:** *Como usuario y modelador de ProcesStudio, quiero que al cerrar mi sesión en la aplicación o cerrar la ventana, todos los candados de edición sobre los lienzos que estuve trabajando se liberen de inmediato y mi estado de presencia pase a desconectado, para que cualquier otro usuario o yo mismo al reingresar podamos abrir y editar dichos diagramas sin falsos bloqueos de concurrencia ni restricciones de Solo Lectura indeseadas.*
- **Criterios de Aceptación:**
  1. Al presionar "Cerrar Sesión", `ConcurrencyLockService.releaseAllUserLocks` elimina de inmediato todos los registros del usuario en `canvas_active_locks`.
  2. Al cerrar sesión, `user_presence` se actualiza inmediatamente marcando `is_logged_in = false` y limpiando el proyecto activo.
  3. Al intentar adquirir un candado sobre un lienzo, si el candado previo pertenecía a un usuario deslogueado o con más de 5 minutos sin actividad, se descarta y se concede la edición al nuevo usuario.
  4. Cierre de ventana o pestaña (`beforeunload` / `pagehide`) ejecuta la liberación de candados de contingencia.
  5. Compilación TypeScript estricta con 0 advertencias y 0 errores (`npm run build`).
  6. Actualización en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` e incremento de versión a `2.4.8` (`V 02.04.08`).
  7. Commit y Auto-Push automático a GitHub (`main`).
- **Estado:** Implementado / Producción


---

## 28. Hoja de Ruta Técnica: Sincronización de Paleta Cromática Distintiva en la Barra Lateral de Modelado y Menús de Nodos (`PST-102`)

### 28.1. Diagnóstico del Problema y Requerimiento
En el desarrollo de la historia `PST-100` (Ítem 11) se estableció una nueva paleta cromática predeterminada y distintiva por tipo de nodo BPMN en el lienzo, así como en las exportaciones vectoriales SVG, PNG y PDF, para evitar que actividades o compuertas compartan colores idénticos o confusos.

Sin embargo, los botones e íconos de la **Paleta Lateral de Modelado** (`SidebarPalette.tsx`), así como los menús contextuales rápidos (`RadialNodeMenu.tsx`, `AiSuggestionCard.tsx`), continuaban utilizando las clases cromáticas anteriores:
- `User Task`, `Service Task` y `SubProcess` compartían el mismo azul `#3B82F6`.
- `Exclusive Gateway` y `Parallel Gateway` compartían el mismo color ámbar `#F59E0B`.
- `Quality Checkpoint` figuraba con el mismo verde de `Start Event` (`#10B981`).

El usuario requiere que los colores definidos en la nueva paleta distintiva se reflejen exactamente en cada una de las opciones y tarjetas de la barra lateral de modelado (`SidebarPalette.tsx`).

---

### 28.2. Plan de Intervención Arquitectónica

#### Módulo 1: Actualización de `src/components/layout/SidebarPalette.tsx`
Actualizar la constante `PALETTE_GROUPS` para aplicar la paleta distintiva exacta en cada ítem:
1. **Start Event:** Verde Esmeralda (`#10B981`) -> `colorClass: 'text-[#10B981] border-[#10B981]/40'`, `bgClass: 'bg-[#10B981]/10 hover:bg-[#10B981]/20'`.
2. **End Event:** Rojo Carmesí (`#EF4444`) -> `colorClass: 'text-[#EF4444] border-[#EF4444]/40'`, `bgClass: 'bg-[#EF4444]/10 hover:bg-[#EF4444]/20'`.
3. **User Task:** Azul Cielo (`#0284C7`) -> `colorClass: 'text-[#0284C7] border-[#0284C7]/40'`, `bgClass: 'bg-[#0284C7]/10 hover:bg-[#0284C7]/20'`.
4. **Service Task:** Verde Azulado / Teal (`#0D9488`) -> `colorClass: 'text-[#0D9488] border-[#0D9488]/40'`, `bgClass: 'bg-[#0D9488]/10 hover:bg-[#0D9488]/20'`.
5. **Manual Task:** Naranja Intenso (`#EA580C`) -> `colorClass: 'text-[#EA580C] border-[#EA580C]/40'`, `bgClass: 'bg-[#EA580C]/10 hover:bg-[#EA580C]/20'`.
6. **SubProcess:** Índigo / Azul Real (`#6366F1`) -> `colorClass: 'text-[#6366F1] border-[#6366F1]/40'`, `bgClass: 'bg-[#6366F1]/10 hover:bg-[#6366F1]/20'`.
7. **Quality Checkpoint:** Rosa Fucsia (`#D946EF`) -> `colorClass: 'text-[#D946EF] border-[#D946EF]/40'`, `bgClass: 'bg-[#D946EF]/10 hover:bg-[#D946EF]/20'`.
8. **Temporizador / Plazo:** Amarillo Mostaza (`#EAB308`) -> `colorClass: 'text-[#EAB308] border-[#EAB308]/40'`, `bgClass: 'bg-[#EAB308]/10 hover:bg-[#EAB308]/20'`.
9. **Exclusive Gateway (XOR):** Amarillo Ámbar (`#F59E0B`) -> `colorClass: 'text-[#F59E0B] border-[#F59E0B]/40'`, `bgClass: 'bg-[#F59E0B]/10 hover:bg-[#F59E0B]/20'`.
10. **Parallel Gateway (AND):** Púrpura / Violeta (`#8B5CF6`) -> `colorClass: 'text-[#8B5CF6] border-[#8B5CF6]/40'`, `bgClass: 'bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/20'`.
11. **Carril (Swimlane):** Azul Cielo / Cyan (`#38BDF8`) -> `colorClass: 'text-[#38BDF8] border-[#38BDF8]/40'`, `bgClass: 'bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20'`.
12. **Nota Adhesiva (Post-it):** Amarillo Clásico (`#EAB308`) -> `colorClass: 'text-[#EAB308] border-[#EAB308]/40'`, `bgClass: 'bg-[#FEF08A]/20 hover:bg-[#FEF08A]/40'`.

Tanto en la vista expandida como en el mini-dock colapsado de la barra lateral, los íconos y sus bordes reflejarán fielmente cada color distintivo.

#### Módulo 2: Sincronización en Menús Contextuales (`RadialNodeMenu.tsx` y `AiSuggestionCard.tsx`)
- Actualizar `SECTOR_ITEMS` en `RadialNodeMenu.tsx` y `NODE_TYPE_META` en `AiSuggestionCard.tsx` para reflejar exactamente la misma paleta unificada.

---

### 28.3. Registro de Historia de Usuario (`PST-102`)

- **ID:** `PST-102`
- **Módulo / Componente:** Paleta de Modelado BPMN & Identidad Visual (Sidebar Palette)
- **Título:** Sincronización integral de la nueva paleta de colores distintivos en la barra lateral de modelado y menús de inserción de nodos
- **Historia de Usuario:** *Como modelador de procesos de ProcesStudio, quiero que la barra lateral de modelado (paleta de nodos a la izquierda) y los menús de inserción rápida reflejen los colores distintivos únicos asignados a cada tipo de nodo BPMN, para identificar visualmente cada elemento de inmediato antes de arrastrarlo o agregarlo al diagrama.*
- **Criterios de Aceptación:**
  1. Cada tarjeta e ícono en `SidebarPalette.tsx` adopta su color distintivo oficial: StartEvent (#10B981), EndEvent (#EF4444), UserTask (#0284C7), ServiceTask (#0D9488), ManualTask (#EA580C), SubProcess (#6366F1), QualityCheckpoint (#D946EF), Timer (#EAB308), ExclusiveGateway (#F59E0B), ParallelGateway (#8B5CF6), PoolLane (#38BDF8), StickyNote (#EAB308).
  2. Los estados hover y mini-dock colapsado replican fielmente la misma codificación cromática.
  3. Los menús radiales y tarjetas de sugerencias IA sincronizan los mismos tonos cromáticos.
  4. Compilación TypeScript estricta con 0 advertencias y 0 errores (`npm run build`).
  5. Registro actualizado en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` e incremento de versión a `2.4.9` (`V 02.04.09`).
  6. Commit y Auto-Push automático a GitHub (`main`).
- **Estado:** Implementado / Producción


---

## 29. Hoja de Ruta Técnica: Ancho Acotado y Desplazamiento Horizontal con Scrollbar y Rueda del Ratón en la Barra de Navegación de Procesos (`PST-103`)

### 29.1. Diagnóstico del Problema y Requerimiento
Actualmente, la barra superior de navegación de procesos (`SubProcessBreadcrumbs.tsx`):
1. **Longitud excesiva:** Utiliza `max-w-[calc(100vw-360px)]`, lo que provoca que en diagramas con varios subprocesos anidados la barra se expanda ocupando casi todo el ancho de la pantalla, invadiendo el área de modelado.
2. **Scrollbar oculta (`no-scrollbar`):** El desbordamiento horizontal ocultaba la barra de desplazamiento, impidiendo que el usuario perciba cuánto contenido hay hacia la derecha o izquierda.
3. **Falta de soporte para desplazamiento con rueda del ratón (`wheel`):** Al apoyar el cursor sobre la barra y girar la rueda del ratón, el evento no se transformaba en desplazamiento horizontal, lo que forzaba a arrastrar o impedía navegar fluidamente entre procesos.

El usuario solicita:
- Limitar el ancho de la barra de navegación aproximadamente a la dimensión de la captura provista (~560px a 580px).
- Incorporar una barra de desplazamiento horizontal visible estilizada por debajo.
- Habilitar que al apoyar el mouse sobre la barra y accionar la ruedita, el contenido se desplace suavemente hacia la derecha y hacia la izquierda.

---

### 29.2. Plan de Intervención Arquitectónica

#### Módulo 1: Control de Ancho y Contenedor en `src/components/canvas/SubProcessBreadcrumbs.tsx`
- Ajustar el ancho máximo de la barra a `max-w-[560px]` (o `w-max max-w-[560px]`).
- Sustituir la clase `no-scrollbar` por una clase dedicada `breadcrumbs-scrollbar`.
- Incorporar margen inferior y espaciado cómodo (`pb-1.5 pt-1 px-3`) para que la barra de desplazamiento quede perfectamente integrada en la base del contenedor visual.

#### Módulo 2: Controlador de Evento Rueda (`WheelEvent`)
- En `SubProcessBreadcrumbs.tsx`:
  - Asociar un `ref` al contenedor desplazable (`scrollContainerRef`).
  - Registrar un escuchador `wheel` con `{ passive: false }`:
    ```typescript
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth > el.clientWidth) {
        e.preventDefault();
        e.stopPropagation();
        el.scrollLeft += e.deltaY || e.deltaX;
      }
    };
    ```
  - Evitar la propagación del evento para que la rueda no active el zoom o desplazamiento del lienzo React Flow mientras el cursor esté sobre la barra.

#### Módulo 3: Estilización de la Barra de Desplazamiento en `src/styles/index.css`
- Definir la clase `.breadcrumbs-scrollbar`:
  - Altura: 4px.
  - Pista (`track`): `rgba(255, 255, 255, 0.05)` o `transparent`.
  - Deslizador (`thumb`): Índigo translúcido (`rgba(99, 102, 241, 0.5)` / `hover: rgba(99, 102, 241, 0.85)`), completamente redondeado.
  - Compatibilidad cruzada (Firefox `scrollbar-width: thin; scrollbar-color: ...` y WebKit `::-webkit-scrollbar`).

---

### 29.3. Registro de Historia de Usuario (`PST-103`)

- **ID:** `PST-103`
- **Módulo / Componente:** Navegación de Subprocesos & UX del Lienzo (Breadcrumbs Navigation)
- **Título:** Ancho acotado y desplazamiento horizontal con scrollbar y rueda del ratón en la barra de navegación de procesos
- **Historia de Usuario:** *Como modelador de procesos de ProcesStudio, quiero que la barra superior de navegación de procesos tenga un ancho acotado (~560px), una barra de desplazamiento horizontal visible en su parte inferior y soporte para desplazarse a la izquierda y a la derecha con la rueda del ratón al posicionar el cursor sobre ella, para no obstruir el lienzo y explorar cómodamente la jerarquía de procesos sin importar la cantidad de subprocesos creados.*
- **Criterios de Aceptación:**
  1. El contenedor de `SubProcessBreadcrumbs.tsx` posee un ancho acotado (`max-w-[560px]`).
  2. La barra de scroll horizontal es visible debajo del contenido y posee diseño delgado y refinado (`.breadcrumbs-scrollbar`).
  3. Al colocar el cursor sobre la barra y accionar la rueda del ratón, el scroll vertical se transforma en desplazamiento horizontal fluido (`scrollLeft`).
  4. Se aísla el evento de rueda para no interferir con el zoom ni el pan del lienzo React Flow mientras se navega la barra.
  5. Compilación TypeScript estricta con 0 errores (`npm run build`).
  6. Actualización en `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` e incremento de versión a `2.5.0` (`V 02.05.00`).
  7. Commit y Auto-Push automático a GitHub (`main`).
- **Estado:** Implementado / Producción

---

## 30. Hoja de Ruta Técnica – Remediación de Auditoría V 02.05.00 · FASE 1: Seguridad (crítica) (`PST-104` a `PST-106`)

> **Estado:** ✅ Aprobado (2026-11-05, con todas las recomendaciones: proxy de IA en el servidor, eliminación solo por propietario/ADMIN, rama `fase-1-seguridad`, versión 3.0.0) e implementado. Migraciones pendientes de ejecución por el usuario. Detalle de despliegue en `CHANGELOG.md`.
> **Rama:** `fase-1-seguridad` (auto-push a esa rama; el merge a `main` lo decide el usuario).
> **Restricción:** ninguna migración, borrado ni script se ejecuta contra producción. Las migraciones se entregan como archivos SQL.

### 30.1. Diagnóstico (relevado en el código)

| Hallazgo | Dónde |
| :--- | :--- |
| El cliente crea el driver con `VITE_NEON_DATABASE_URL` → la cadena de `neondb_owner` queda en el bundle. | `src/services/neonClient.ts` |
| ~114 sentencias SQL ejecutadas desde el navegador, incluidas `CREATE TABLE` en tiempo de ejecución. | `authService`, `permissionService`, `postgresStorageService`, `auditLoggerService`, `concurrencyLockService`, `presenceService`, `masterCatalogsService` |
| Roles y permisos validados solo en el cliente (`adminUser.role !== 'ADMIN'` sobre un objeto que arma el propio navegador). | `authService.ts`, `permissionService.ts` |
| La "sesión" es el objeto usuario completo en `localStorage` (`procesos_auth_user`) **incluyendo `passwordHash`, `totpSecret` y `resetCode`**, más un token falso `session_<id>_<ts>`. | `authService.setCurrentUser` |
| `procesos_users_fallback` guarda hashes, códigos de reseteo y secretos TOTP; también existen `procesos_access_requests_fallback`, `procesos_permissions_fallback`, `procesos_audit_logs_fallback`, `procesos_active_locks_fallback`. | `authService`, `permissionService`, `auditLoggerService`, `concurrencyLockService` |
| Contraseña inicial fija `Admin123*` y autopromoción a ADMIN por correo hecha en el cliente. | `authService.initialize / loginWithGoogle` |
| `verifyPassword` acepta texto plano si el hash no tiene formato `salt:hash`. | `src/utils/cryptoUtils.ts` |
| Login con Google: el `access_token` se usa solo en el cliente; el `state` OAuth se guarda pero nunca se valida. | `googleAuthService.ts` |
| El 2FA se puede saltar: `verifyAdminTotp(userId)` recibe el id desde el cliente y el ingreso con código de 6 dígitos no pide TOTP. | `authService.ts` |
| La propiedad del proyecto se deduce de `graph_data` (`createdByUserId`) o por coincidencia de **nombre** del autor (falsificable). | `permissionService.ts` |
| `VITE_GEMINI_API_KEY` también termina en el bundle (otra credencial). | `aiRecommendationService.ts` |

### 30.2. Arquitectura propuesta

```
Navegador (React)  ──fetch same-origin + cookie httpOnly──►  /api/* (Vercel Functions, Node)
   src/services/apiClient.ts                                     │ valida sesión, rol y permiso por proyecto
   (sin SQL, sin driver Neon)                                    ▼
                                                     Neon (rol processtudio_app, permisos mínimos)
```

- **Una sola función catch-all** `api/[...path].ts` con router interno: el plan Hobby de Vercel limita a 12 funciones y así no se choca con ese tope.
- Código de servidor en `server/` (el cliente no lo importa):
  - `server/db.ts` – driver `@neondatabase/serverless` con `DATABASE_URL` (rol de aplicación).
  - `server/session.ts` – cookie firmada (HS256 con `jose`), `HttpOnly; Secure; SameSite=Strict; Path=/`, 8 h de vida. En cada request se relee el usuario (estado y rol), así desactivar a alguien corta su sesión al instante.
  - `server/authz.ts` – `requireSession`, `requireAdmin`, `requireProjectPermission('READ_ONLY'|'COMMENTS'|'EDITOR')`.
  - `server/crypto.ts` – PBKDF2-SHA256 con 100.000 iteraciones y el **mismo formato `salt:hash`** actual (los hashes existentes siguen sirviendo), TOTP RFC 6238 y generación de códigos.
  - `server/routes/*.ts` – auth, projects, permissions, users, access-requests, audit, catalogs, locks, presence.
- **CSRF:** `SameSite=Strict` + verificación de `Origin` en métodos no-GET + `Content-Type: application/json` obligatorio.
- **Fuerza bruta:** contador de intentos fallidos por usuario (contraseña, código de 6 dígitos y TOTP): 5 fallos → bloqueo de 15 min.
- **Cliente:** los servicios conservan sus firmas públicas pero llaman a `apiClient` en lugar de ejecutar SQL, para no tocar los componentes. Se eliminan `neonClient.ts`, el hashing/TOTP del cliente y `@neondatabase/serverless` del bundle (queda solo en `server/`).

### 30.3. Flujos de autenticación (se mantienen Google y el código de 6 dígitos)

| Endpoint | Comportamiento |
| :--- | :--- |
| `POST /api/auth/login` | Email + contraseña **o** código de 6 dígitos. Con código → sesión restringida `mustChangePassword` (solo habilita `change-password`). ADMIN con 2FA → cookie `ps_2fa` de 5 min, sin sesión todavía. |
| `POST /api/auth/google` | Recibe el `access_token` y el servidor lo valida contra Google (`tokeninfo`: `aud` = `GOOGLE_CLIENT_ID`, `email_verified`). Se valida también el `state`. |
| `POST /api/auth/totp/verify` | Usa la cookie `ps_2fa`, **no** un `userId` enviado por el cliente. |
| `POST /api/auth/change-password` | Requiere sesión restringida + código vigente. |
| `POST /api/auth/reauth` | Desbloqueo por inactividad (hoy se compara el hash en el navegador). |
| `GET /api/auth/me`, `POST /api/auth/logout` | Usuario saneado (sin hash, TOTP ni códigos) / borra la cookie y libera presencia y candados. |
| `POST /api/auth/reset-request`, `POST /api/access-requests` | Públicos, con respuesta neutra y límite de intentos. |
| `POST /api/auth/totp/setup`, `/totp/enable` | El secreto se genera y guarda en el servidor. |

- El admin inicial deja de estar en el código: variable `BOOTSTRAP_ADMIN_EMAIL`; si ese correo entra con Google y no existe, se crea como ADMIN. Se elimina `Admin123*`.
- Se elimina la aceptación de contraseñas en texto plano.

### 30.4. Matriz de autorización del servidor

| Recurso | ADMIN | USER |
| :--- | :--- | :--- |
| Listar proyectos | Todos | Solo propios o asignados |
| Leer / exportar proyecto | Sí | `READ_ONLY` o superior |
| Guardar proyecto | Sí | `EDITOR`; con `COMMENTS` el servidor solo acepta cambios en nodos `StickyNote` (compara el resto del grafo con lo guardado) |
| Crear proyecto | Sí | Sí (queda como propietario) |
| Eliminar proyecto | Sí | Solo el propietario |
| Gestionar participantes | Sí | Solo el propietario |
| Usuarios, solicitudes, códigos de reseteo | Sí | No |
| Leer logs de auditoría | Sí | No |
| Registrar evento de auditoría | Lo hace el servidor. El cliente solo puede reportar una lista cerrada de eventos (p. ej. `CANVAS_EXPORT_GENERATED`) y el servidor completa usuario, rol, IP y hora | Ídem |
| Catálogos maestros | Leer y editar | Leer |
| Candados / presencia | Solo los propios | Solo los propios |

### 30.5. Migraciones SQL (archivos en `db/migrations/`, las corre el usuario)

1. **`001_schema_consolidation.sql`** – crea `user_presence` y `app_master_catalogs` si no existen (hoy los crea el navegador); agrega `app_users.failed_login_attempts`, `app_users.locked_until` y `app_users.reset_code_hash` (los códigos pasan a guardarse hasheados; los vigentes se migran con `pgcrypto`); agrega `process_projects.owner_user_id UUID` y lo completa desde `graph_data->documentControl` (`createdByUserId` / `createdByEmail`).
2. **`002_preserve_name_based_access.sql`** – a quienes hoy son editores solo porque su nombre coincide con el autor se les da un permiso `EDITOR` explícito, para que nadie pierda acceso al quitar esa regla.
3. **`003_app_role.sql`** – crea `processtudio_app` (LOGIN, sin superuser, CREATEDB ni CREATEROLE). `SELECT/INSERT/UPDATE/DELETE` solo en las tablas operativas; en `audit_logs` solo `SELECT, INSERT`; `REVOKE CREATE ON SCHEMA public`. La contraseña no va en el archivo: se pasa como variable de `psql` o se define en la consola de Neon.
4. **`004_audit_append_only.sql`** – triggers `BEFORE UPDATE OR DELETE` y `BEFORE TRUNCATE` sobre `audit_logs` que rechazan la operación (aplican incluso al dueño de la tabla).

### 30.6. Limpieza de `localStorage`

- Al iniciar la app se borran: `procesos_users_fallback`, `procesos_access_requests_fallback`, `procesos_auth_user`, `procesos_auth_token`, `procesos_permissions_fallback`, `procesos_audit_logs_fallback`, `procesos_active_locks_fallback`, `procesos_local_presence_cache`.
- Se eliminan los "fallbacks" locales de usuarios, permisos, auditoría y candados. Si la API no responde, la app muestra el error en lugar de usar datos locales.
- Se mantienen (no sensibles): tema, configuración de presentación y caché de catálogos.

### 30.7. Verificación del build

- `scripts/check-bundle.cjs` corre al final de `npm run build` y **falla** si `dist/` contiene `postgres`, `neon.tech`, `neondb_owner`, `npg_`, `@neondatabase`, `INSERT INTO`, patrones `SELECT … FROM`, o el valor de cualquier variable de servidor presente en el entorno.
- Hay textos de UI/tutorial que mencionan "Neon PostgreSQL"; se reemplazan por "base de datos en la nube" para que el chequeo pueda ser estricto.

### 30.8. Tests

- `vitest` + `@electric-sql/pglite` (Postgres real en memoria): se aplican las migraciones y se invocan los handlers de la API directamente.
- Casos: sin cookie → 401; cookie alterada → 401; USER sin permiso → 403 al leer, guardar y borrar, y el proyecto no aparece en su listado; `READ_ONLY` no guarda; `COMMENTS` no modifica nodos que no sean notas; USER → 403 en endpoints de admin y logs; un usuario desactivado pierde la sesión; `UPDATE/DELETE` sobre `audit_logs` falla; el 2FA no se puede saltar; bloqueo tras 5 intentos.

### 30.9. Variables de entorno (Vercel, solo servidor)

`DATABASE_URL` (rol `processtudio_app`), `SESSION_SECRET` (≥ 32 bytes aleatorios), `GOOGLE_CLIENT_ID`, `BOOTSTRAP_ADMIN_EMAIL`, `ALLOWED_ORIGIN`. Se **elimina** `VITE_NEON_DATABASE_URL`. `VITE_GOOGLE_CLIENT_ID` puede quedar (el Client ID es público).

### 30.10. Orden de despliegue

1. Correr las migraciones 001 → 004 (con `neondb_owner`, desde la consola de Neon o `psql`).
2. Cargar las variables en Vercel y borrar `VITE_NEON_DATABASE_URL`.
3. Desplegar la rama.
4. **Rotar la contraseña de `neondb_owner`** en Neon: la actual ya es pública porque está en el bundle publicado.

### 30.11. Riesgos

- La contraseña de `neondb_owner` está comprometida: hay que rotarla sí o sí.
- Más latencia por el salto extra al servidor; se agrupan llamadas (p. ej. `/auth/me` devuelve también los permisos del usuario).
- Desarrollo local: hace falta `vercel dev` para servir `/api`.
- Se pierde el modo sin conexión para usuarios, permisos y auditoría (decisión de seguridad).
- Incremento de versión a `3.0.0` (cambio de arquitectura y de despliegue).

### 30.12. Commits previstos

1. `chore(db): migraciones de consolidación, rol de aplicación y auditoría append-only`
2. `feat(api): núcleo de servidor (db, sesión firmada, crypto, router, autorización)`
3. `feat(api): endpoints de autenticación (email, código, Google, 2FA)`
4. `feat(api): endpoints de proyectos y participantes con permisos por proyecto`
5. `feat(api): administración de usuarios, solicitudes, auditoría, catálogos, candados y presencia`
6. `refactor(client): servicios contra la API y eliminación del acceso directo a Neon`
7. `fix(security): purga de datos sensibles en localStorage`
8. `test(api): autorización y sesión`
9. `chore(build): verificación del bundle, CHANGELOG y plantilla de entorno`

### 30.13. Historias de usuario previstas

- `PST-104` – Backend serverless con sesión firmada en cookie httpOnly.
- `PST-105` – Rol de base de datos con permisos mínimos y auditoría append-only.
- `PST-106` – Eliminación de secretos en el navegador y verificación del bundle.

---

## 31. Hoja de Ruta Técnica – Fase 1 (cierre): pendientes de seguridad resueltos desde el código (`PST-107`)

> **Estado:** ✅ Aprobado por el usuario el 2026-11-05 ("Hacé todo lo que puedas hacer vos desde tu parte de las tareas pendientes"). Rama `fase-1-seguridad`.
> Las tareas de despliegue (ejecutar migraciones, cargar variables en Vercel, rotar la contraseña de `neondb_owner`) siguen a cargo del usuario.

1. **Revocar sesiones al cambiar la contraseña:** columna `app_users.session_version`; la cookie lleva la versión y deja de valer cuando la contraseña cambia (por el propio usuario o por el Administrador) o se genera un código de reseteo.
2. **Límite de intentos por IP:** tabla `auth_rate_limits`. Login, 2FA y cambio de contraseña: 30 fallos por IP cada 15 min. Formularios públicos (solicitud de acceso y de reseteo): 10 por IP por hora.
3. **Secreto TOTP cifrado en reposo:** AES-256-GCM con la variable opcional `TOTP_ENCRYPTION_KEY`. Los secretos existentes se cifran solos en el siguiente ingreso exitoso. La columna se amplía a 255 caracteres.
4. **Content-Security-Policy:** se publica primero en modo `Report-Only` para no romper funciones; se pasa a obligatoria tras revisar la consola del navegador en el Preview.
5. **Migración `005_sessions_rate_limit.sql`** (idempotente; otorga permisos al rol de aplicación si existe).
6. **Prueba de las migraciones contra los scripts reales** (`scripts/neon_schema.sql` + `scripts/auth_schema.sql`, con CHECKs, FKs, RLS y búsqueda full-text), además del esquema reconstruido.
7. **Variable propia `APP_DATABASE_URL`** (agregado 2026-11-05): la integración Vercel‑Neon ocupa `DATABASE_URL` con `neondb_owner`. El backend lee `APP_DATABASE_URL` y rechaza cualquier conexión con `neondb_owner`.
8. **Limpieza final del navegador e IA** (aprobado 2026-11-05, tras confirmar que los 4 proyectos locales están en la base): se borran `procesos_studio_proj_*`, `procesos_studio_project_index` y `procesos_gemini_api_key`; se elimina la clave de Gemini en el navegador (solo proxy del servidor); el proxy reintenta una vez si Gemini está saturado (429/503) e informa un mensaje claro; `connect-src` de la CSP pasa a `'self'`.
9. **Respuesta de IA cortada** (reportado en producción 2026-11-05): `maxOutputTokens: 1024` no alcanza con modelos que razonan antes de responder (el razonamiento consume ese límite) y el JSON llega truncado. Se amplía el límite, se unen todas las partes de texto de la respuesta, se extrae el JSON de forma tolerante y se informa un mensaje claro si igual llega incompleto.
10. **CSP obligatoria** (2026-11-05): tras la prueba de uso general en producción sin avisos `[Report Only]`, el encabezado pasa de `Content-Security-Policy-Report-Only` a `Content-Security-Policy`. Con esto se cierra la Fase 1.

---

## 32. Hoja de Ruta Técnica – FASE 2: Integridad de datos (alta) (`PST-108` a `PST-110`)

> **Estado:** ✅ Aprobado (2026-11-05, con todas las recomendaciones; el usuario pidió garantía de que no se borre ningún proyecto, incorporada como verificación automática en la migración 006) e implementado. Pendiente: prueba en Preview con rama de Neon y despliegue.
> **Rama:** `fase-2-integridad`. **Prueba:** Preview de Vercel apuntando a una rama de prueba de Neon (no a producción).

### 32.1. Diagnóstico

| Hallazgo | Dónde |
| :--- | :--- |
| Las versiones se agrupan en el navegador por **código documental** (`normalizeProcessKey`). Si se edita la ficha de un proyecto y se le pone el código de otro, ambos se mezclan y uno queda oculto como "versión anterior". | `processVersionManager.ts` (`groupProjectsByProcess`, `detectNewerVersionAvailable`) |
| `normalizeProcessKey` quita el sufijo `-CPY`, así que una copia se agrupa con el original. | `processVersionManager.ts` |
| "Duplicar" conserva versión e historial y genera `PRC-XXXX-CPY`. | `storageService.duplicateProject` |
| No existe un identificador de proyecto: cada fila de `process_projects` es una **versión** (`file_name`). | Esquema |
| El código no es único: ni en la base ni en "Editar Ficha". Un proyecto nuevo recibe `PRC-` + 4 dígitos al azar, que pueden repetirse. | `EditProjectModal.tsx`, `useProjectStore.createNewProject` |
| Los permisos se guardan **por versión** (`project_file_name`). Al cambiar de versión se copian, pero conceptualmente pertenecen al proyecto. | `project_user_permissions` |
| El propietario puede quitarse a sí mismo y un proyecto puede quedar sin editor. | `ProjectParticipantsModal.tsx`, rutas de participantes |

### 32.2. Modelo propuesto

```
projects (nueva)                         process_projects (cada fila = una versión)
  project_id  UUID  PK  ◄──────────────    project_id UUID NOT NULL  (FK)
  document_code  UNIQUE                     file_name  (sigue identificando la versión)
  owner_user_id                             document_code (copia del código del proyecto)
  created_at
project_user_permissions: pasa a referir a project_id (permiso por proyecto, vale para todas sus versiones)
```

- **Código único** a nivel proyecto, garantizado por `UNIQUE` en la base y validado en el servidor con un mensaje claro: *"El código PRC-3517 ya pertenece al proyecto «Gestión de Actas»."*
- **Cambiar el código** en "Editar Ficha" lo cambia en el proyecto y en todas sus versiones.
- **Versiones:** una nueva versión hereda el `project_id` de su origen.
- **Duplicar:** crea un proyecto nuevo con `project_id` y código propios (el próximo libre, ej. `PRC-0042`), versión `1.0` e historial reiniciado ("Creado como copia de PRC-3517 v1.3"). Sin participantes: el propietario es quien duplica.
- **Importar un JSON** con un código ya usado: se asigna un código libre y se avisa.
- **Código nuevo:** lo asigna el servidor (correlativo y sin colisiones) en lugar del número al azar del navegador.
- **Participantes:**
  - El propietario aparece fijo en la lista, sin opción de quitarse ni de bajar su nivel.
  - Si un proyecto no tiene propietario, no se puede quitar o bajar al último EDITOR.
  - El servidor lo valida aunque se llame a la API a mano.

### 32.3. Migración `006_project_identity.sql`

1. Crea `projects` y agrega `process_projects.project_id`.
2. **Agrupa las versiones existentes** por código documental exacto (sin quitar `-CPY`) **y** propietario. Si el código está vacío o es genérico, agrupa por título normalizado.
3. Crea un `project_id` por grupo y lo asigna a todas sus versiones. No se borra ni se modifica ninguna versión.
4. Pasa los permisos de versión a proyecto, conservando el nivel más alto si un usuario tenía distintos niveles en distintas versiones.
5. Aplica `UNIQUE(document_code)` en `projects` **solo si no hay códigos repetidos**. Ver 32.4.
6. Idempotente y con prueba previa sobre los scripts de esquema reales, igual que en la Fase 1.

### 32.4. Paso previo: diagnóstico de códigos repetidos (solo lectura)

Antes de escribir la migración, el usuario corre en Neon una consulta **de solo lectura** que lista los códigos usados por más de un proyecto (mismo código, distinto propietario o título). Según el resultado:
- **Sin repetidos:** la migración aplica la restricción directamente.
- **Con repetidos:** se decide caso por caso qué código conserva cada uno. La migración incluye esos cambios explícitos; no hay renombrado automático a ciegas.

### 32.5. Archivos a tocar

- **Servidor:**
  - `server/routes/projects.ts`: alta, guardado, ficha, duplicar, participantes y listado con `projectId`.
  - Nuevo `server/projects.ts`: resolución de `project_id` y generación de código.
  - `server/authz.ts`: permiso por proyecto.
- **Cliente:**
  - `processVersionManager.ts`: agrupar por `projectId`.
  - `storageService.ts`: duplicar e importar.
  - `useProjectStore.ts`: alta sin código al azar.
  - `EditProjectModal.tsx`: validación y mensaje de código.
  - `ProjectParticipantsModal.tsx`: propietario fijo.
  - `NewerVersionBanner.tsx` y tipos.
- **Tests:**
  - código duplicado → 409;
  - editar el código no oculta otro proyecto;
  - duplicar crea un proyecto independiente;
  - el propietario no puede quitarse;
  - no se puede dejar un proyecto sin editor;
  - la migración conserva todas las versiones y permisos.

### 32.6. Riesgos

- **Agrupación heredada:** si hoy dos proyectos distintos comparten código y propietario, la agrupación inicial los une. Por eso el diagnóstico previo (32.4) se revisa antes.
- **Compatibilidad:** la API cambia de forma compatible (se agregan campos), pero el navegador y el servidor deben desplegarse juntos. Un usuario con la pestaña abierta durante el despliegue debe recargar.
- **Permisos:** al pasar a nivel proyecto, alguien con acceso a una sola versión pasa a ver todas las versiones de ese proyecto. Es el comportamiento esperado, pero cambia lo que hoy ocurre.

### 32.7. Despliegue

1. Diagnóstico de códigos repetidos (32.4), en producción y de solo lectura.
2. Crear una rama de Neon desde `main` y apuntar `APP_DATABASE_URL` de **Preview** a esa rama.
3. Correr la migración 006 en la rama y probar en el Preview.
4. Correr la 006 en `main` → merge a `main` (despliegue a producción).

### 32.8. Historias de usuario previstas

- `PST-108` – Identificador estable de proyecto y versiones agrupadas por `project_id`.
- `PST-109` – Código documental único con validación en "Editar Ficha" y "Duplicar" como proyecto independiente.
- `PST-110` – Protección del propietario y del último editor en Participantes.
> **Resultado del diagnóstico 32.4 (2026-11-05, producción):** sin códigos repetidos. La migración 006 aplica `UNIQUE(document_code)` sin renombrar códigos.


---

## 33. Hoja de Ruta Técnica: Personalización Granular de Colores para Cada Texto Visible de la Tarjeta (`PST-111`)

### 33.1. Diagnóstico del Problema y Requerimiento
Al seleccionar cualquier nodo o tarjeta en el lienzo e ingresar a **Propiedades -> Estilo & Apariencia** (`src/components/layout/PropertiesPanel.tsx`):
1. **Ausencia de controles de color de texto:** Solo existen selectores para fondo, opacidad, borde, color de encabezado, orientación, modo de visualización y tamaño de tipografía, pero **ningún control para cambiar el color de los textos**.
2. **Propiedades incompletas y contraste forzado en los nodos:** Aunque `BpmnNodeData` posee `customHeaderTextColor` y `customTextColor`, varios nodos utilizaban clases estáticas (`text-theme-text`, `text-theme-text-muted`, `text-indigo-400`, `text-fuchsia-400`, etc.) que no respetan personalización individual e incluso producen bajo contraste sobre tarjetas/carriles con fondo oscuro (por ejemplo, el ID en `TaskNode` o los textos de `SwimlaneNode`).
3. **Requerimiento del usuario:** Poder cambiar de manera independiente el color de **cada uno de los textos visibles** de la tarjeta desde **Propiedades -> Estilo & Apariencia**.

---

### 33.2. Plan de Intervención Arquitectónica

#### Módulo 1: Extensión del Modelo de Datos (`src/types/process.ts`)
Ampliar `BpmnNodeData` manteniendo retrocompatibilidad con `customHeaderTextColor` y `customTextColor`:
- `customHeaderTextColor?: string` — Color del **Código / ID** de cabecera (`P01-N00-TSK-01`, `INI-01`, `FIN-01`, `GTW-01`, `QCP-01`, `CAR-01`, etc.).
- `customBadgeTextColor?: string` — Color de la **Etiqueta / Badge de tipo** (`User Task`, `Service Task`, `Manual Task`, `Subproceso`, `CONTROL`, `CARRIL / COLUMNA`, `ESTRICTO`).
- `customTitleTextColor?: string` — Color del **Título principal** de la tarjeta, evento, compuerta, carril o nota.
- `customDescriptionTextColor?: string` — Color de la **Descripción / Detalle** (también Criterio de Aceptación en QualityCheckpoint, cuerpo en Nota Adhesiva y Rol Responsable en Carril).
- `customMetaTextColor?: string` — Color de **Metadatos / Pie** (Herramienta, Responsable, Plazo/SLA, cantidad de etapas, registro de evidencia y herramienta en Carril).

#### Módulo 2: UI en `src/components/layout/PropertiesPanel.tsx` -> *Estilo & Apariencia*
Incorporar la subsección **Colores de Textos de la Tarjeta**, totalmente integrada con el ámbito de aplicación (`Solo este`, `Mismo tipo`, `Todos`) y con los botones **Restablecer** y **Aplicar a todos los nodos**:
- Selector rápido **Todos los textos (General)** con paleta y color libre `<input type="color">` + botón *Auto*.
- Selectores independientes (paleta rápida de alto contraste + selector libre `<input type="color">` + botón *Auto*) para cada texto visible aplicable al nodo seleccionado:
  1. **Código / ID (Cabecera)** (`customHeaderTextColor`)
  2. **Etiqueta / Tipo (Badge)** (`customBadgeTextColor`)
  3. **Título Principal** (`customTitleTextColor`)
  4. **Descripción / Detalle** (`customDescriptionTextColor`) *(o "Rol / Cargo" en Carriles, "Contenido" en Notas)*
  5. **Pie / Metadatos (Herramienta, Responsable, Plazo)** (`customMetaTextColor`)

#### Módulo 3: Renderizado en Todos los Nodos (`src/components/canvas/custom-nodes/`)
Actualizar todos los componentes visuales de nodos (`TaskNode.tsx`, `SubProcessNode.tsx`, `StartEventNode.tsx`, `EndEventNode.tsx`, `GatewayNode.tsx`, `QualityCheckpointNode.tsx`, `TimerBoundaryNode.tsx`, `SwimlaneNode.tsx`, `StickyNoteNode.tsx`) para aplicar los 5 niveles de color con prioridad `colorEspecifico || customTextColor || contrasteAdaptativo`, y corregir las referencias rígidas `text-theme-text` en cabeceras/carriles para garantizar contraste legible cuando el fondo sea personalizado o oscuro.

#### Módulo 4: Fidelidad en Exportaciones (`src/services/imageExportService.ts` y `src/services/pdfDiagramExportService.ts`)
Reflejar los colores personalizados de fondo y de cada texto visible en los diagramas exportados a SVG, PNG y PDF.

---

### 33.3. Registro de Historia de Usuario (`PST-111`)

- **ID:** `PST-111`
- **Módulo / Componente:** Estilo & Apariencia de Nodos / Propiedades del Lienzo
- **Título:** Personalización individual de color para cada texto visible de las tarjetas en Propiedades -> Estilo & Apariencia
- **Historia de Usuario:** *Como modelador de procesos de ProcesStudio, quiero poder cambiar desde Propiedades -> Estilo & Apariencia el color de cada uno de los textos visibles de una tarjeta (código/ID, etiqueta de tipo, título, descripción y metadatos del pie), para asegurar una legibilidad óptima sobre cualquier fondo y resaltar visualmente la información clave en mis diagramas.*
- **Criterios de Aceptación:**
  1. La pestaña *Estilo & Apariencia* de `PropertiesPanel.tsx` ofrece selectores de color (paleta rápida, selector libre y restablecimiento automático) para Código/ID, Etiqueta de tipo, Título, Descripción y Metadatos/Pie, además de un selector rápido general.
  2. Todos los tipos de nodo aplicables (`TaskNode`, `SubProcessNode`, `StartEventNode`, `EndEventNode`, `GatewayNode`, `QualityCheckpointNode`, `TimerBoundaryNode`, `SwimlaneNode`, `StickyNoteNode`) reflejan en tiempo real cada color configurado.
  3. El ámbito de aplicación (*Solo este*, *Mismo tipo*, *Todos*), *Restablecer* y *Aplicar a todos los nodos* propagan correctamente los colores de texto.
  4. Se corrige el contraste adaptativo en Código/ID de `TaskNode` y textos de `SwimlaneNode` cuando no hay color personalizado manual.
  5. Las exportaciones (SVG, PNG, PDF) respetan los colores de texto configurados.
  6. `npm run build` y `npm test` pasan sin errores; versión incrementada a `3.1.1` (`V 03.01.01`); push automático a la rama actual (`fase-2-integridad`).
- **Estado:** Implementado / Producción

- **Diagnóstico de configuración** (2026-11-16): el error de configuración del backend indica en el log de dónde viene la conexión (variable, host, entorno y rama de Vercel), sin mostrar contraseñas, para resolver el error "servidor no configurado" del Preview.

---

## 33. Hoja de Ruta Técnica – FASE 3: Lógica de modelado y métricas (media) (`PST-112` a `PST-116`)

> **Estado:** ✅ Aprobada e implementada (V 3.2.0 – 2026-11-16).
> **Rama:** `fase-3-modelado`. **Sin migraciones de base**: según lo acordado, se publica directo en producción después de los tests y el build.

### 33.1. Diagnóstico

| Hallazgo | Causa en el código |
| :--- | :--- |
| Una compuerta XOR queda con una sola salida y "si cumple / si no cumple" salen en serie. | `generateDiagramFromNaturalText` encadena cada frase con la anterior y cualquier frase con "si cumple" crea una compuerta nueva. |
| "Si cumple, Asuntos Jurídicos emite el dictamen" se dibuja como compuerta. | Misma detección por palabra clave ("si cumple"). |
| IDs con saltos y formatos distintos (`TSK-0` + n da `TSK-010`; el generador usa `DEC-`, la paleta `GTW-`; la paleta agrega `P01-N00-`). | El generador arma los IDs a mano; la paleta usa `formatHierarchicalStandardId`, que además cuenta nodos (y puede repetir IDs después de borrar). |
| El generador ignora los plazos ("en 3 días") y agrega un riesgo de ejemplo en la 2.ª frase. | SLA fijo de 24 h / 4 h y riesgo inventado. |
| Nodos superpuestos al generar y tras "Auto-Ordenar". | `autoLayoutProcessCanvas` desplaza solo 40 px / 65 px a los nodos que caen en el mismo carril y columna; carriles de alto fijo (250 px). |
| Al agregar desde la paleta, el nodo cae encima de otro. | `addNode` usa la posición del mouse sin comprobar si está ocupada. |
| RACI: actividades sin "A" (las del primer carril) y las ediciones manuales no se guardan. | El "A" se asigna siempre al primer carril; la matriz vive solo en el estado del componente. Incluye eventos de inicio y fin como filas. |
| SIPOC lista los carriles (CAR-xx) como etapas. | `generateSipocMatrix` recorre todos los nodos, incluidos `PoolLane` y notas. |
| Simulador: utilización y efectividad "fijas" y "(X h / caso)" muestra un total. | `processSimulator` usa `Math.random()`; "92 %" está escrito en la vista; el valor "por caso" es la suma de todos los nodos. |
| Comparador: por defecto compara contra otro proyecto. | `VersionDiffModal` toma el primer archivo distinto del actual. |
| El Auditor no detecta tareas sin título. | No existe la regla. |

### 33.2. Cambios propuestos

**1. Generador "Texto a BPMN"** (nuevo módulo puro `src/services/textToBpmn.ts`, testeable)
- **Clasificación de cada frase:**
  - **Tarea:** frase común.
  - **Decisión:** "verifica si", "evalúa si", "controla si", "¿…?". Genera una compuerta XOR titulada como pregunta (ej. "¿Cumple con la documentación obligatoria?").
  - **Rama:** frase que empieza con "Si cumple", "Si no cumple", "Si <condición>,", "En caso contrario", "De lo contrario". Se convierte en una tarea dentro de la rama de la última compuerta. El texto de la condición pasa a ser la etiqueta del flujo ("Cumple" / "No cumple").
- **Ramas:** todas salen de la misma compuerta, así que toda XOR queda con 2 salidas o más. Si una decisión no tiene ramas escritas, se crean "Sí" (continúa) y "No" (termina en un evento de fin).
- **Rama negativa** ("no cumple", "rechaza", "deniega", "no corresponde"): termina en su propio evento de fin ("Trámite rechazado"). La positiva continúa con la frase siguiente. Si ninguna rama es negativa, todas confluyen en la frase siguiente.
- **Plazos:** "en 1 día", "en 3 días hábiles", "en 48 horas" → SLA de la tarea. El texto del plazo se quita del título.
- **Responsable (carril):**
  - primero, el catálogo de Roles;
  - si no hay coincidencia, el sujeto de la frase ("Mesa de Entradas", "Asuntos Jurídicos", "Dirección General");
  - como último recurso, las palabras clave actuales.
- **Datos inventados:** se eliminan el riesgo de ejemplo y las entradas genéricas.
- **Caso de aceptación:** el texto del pedido debe dar **0 errores y 0 advertencias** en el Auditor. Queda como test automático.

**2. Identificadores**
- Un solo formato y prefijos iguales para generador y paleta: `INI-`, `TSK-`, `SRV-`, `MNL-`, `GTW-`, `PAR-`, `QCP-`, `SUB-`, `FIN-`, con dos dígitos.
- Proceso principal: `TSK-03`. Dentro de un subproceso se mantiene el prefijo jerárquico (`P02-N01-TSK-01`) para distinguir diagramas.
- El próximo número es "el mayor existente + 1": no se repiten IDs después de borrar. El generador numera sin saltos.

**3. Layout sin superposiciones** (`src/utils/layoutGeometry.ts`, puro y testeable)
- Tamaño estimado por tipo de nodo (o el medido por React Flow cuando existe).
- Columnas con el ancho de su nodo más ancho, más un margen.
- Nodos del mismo carril y la misma columna apilados con su alto real.
- Alto de cada carril según su contenido.
- **Paleta y "agregar siguiente":** si la posición está ocupada, se busca el espacio libre más cercano dentro del mismo carril.
- Test: ningún par de nodos se superpone, ni al generar ni tras Auto-Ordenar, en el caso de aceptación y en grafos con ramas.

**4. RACI**
- **Filas:** solo actividades (tareas, subprocesos, controles de calidad y decisiones). Se excluyen los eventos de inicio y fin.
- **Valores por defecto:** el carril responsable de cada actividad queda como **"A/R"** (nuevo valor: ejecuta y rinde cuentas). Los demás carriles quedan en "C" o "I", con la regla actual.
- **Aviso:** se muestra un aviso con la lista de actividades que tengan 0 o más de un "A" (contando "A/R").
- **Persistencia:** las ediciones manuales se guardan en el proyecto (`raciOverrides`), así no se pierden al cambiar de vista.

**5. SIPOC:** se excluyen carriles (`PoolLane`), notas y eventos de inicio y fin de las filas de etapas.

**6. Simulador determinista** (sin `Math.random`)
- **Probabilidad de paso:** cada nodo recibe los casos según sus caminos. Las ramas XOR se reparten en partes iguales; las paralelas reciben todos los casos.
- **Carga y capacidad:**
  - carga por carril = casos × tiempo de proceso;
  - capacidad = personas por carril × horas por día × días del período.
  - Dos parámetros nuevos y editables en la vista: **personas por carril** (por defecto 1) y **días del período** (por defecto 20 hábiles).
- **Utilización** por carril = carga / capacidad. La media se calcula con esos valores.
- **Efectividad** = casos completados / casos totales. Un carril saturado limita los casos que se completan.
- **"h / caso"** = tiempo de ciclo esperado por caso: suma ponderada de proceso más espera, con la espera estimada según la utilización.
- Los supuestos se muestran en la vista.

**7. Comparador:** por defecto compara la versión abierta con la **versión anterior del mismo proyecto** (mismo `projectId`). El selector lista primero las versiones del proyecto. Si hay una sola versión, se muestra un aviso.

**8. Auditor:** nueva regla **WARN-QUAL-002 "Tarea sin título"** (advertencia) para tareas con título vacío o con el texto por defecto de la paleta.

### 33.3. Archivos a tocar

- **Servicios:**
  - nuevo `src/services/textToBpmn.ts`;
  - nuevo `src/utils/layoutGeometry.ts`;
  - `autoLayoutAndGeneratorService.ts`;
  - `processHierarchyService.ts` (IDs);
  - `useCanvasStore.ts` (`addNode`, agregar siguiente);
  - `raciCalculator.ts`, `sipocEngine.ts`, `processSimulator.ts`, `qualityLinter.ts`.
- **Vistas:** `RaciMatrixView.tsx`, `SimulationModal.tsx`, `VersionDiffModal.tsx`.
- **Tipos:** `raci.ts` (valor `A/R`) y `project.ts` (`raciOverrides`, opcional).
- **Tests:** nueva carpeta `tests-client/` con tests puros de generador + auditor, layout, IDs, RACI, SIPOC y simulador.

### 33.4. Riesgos

- **Generador:** se basa en reglas de texto, no en IA. Cubre las formas habituales ("si…", "en caso contrario", plazos); frases muy libres pueden requerir ajuste manual.
- **IDs existentes:** los proyectos guardados conservan sus IDs actuales. Solo cambian los nodos nuevos. Renumerar proyectos existentes queda fuera de alcance, salvo pedido.
- **RACI:** la matriz mostrada cambia respecto de la actual (por ejemplo, desaparece el "A" del primer carril en actividades de otros carriles).
- **Simulador:** sus números cambian respecto de los actuales (que eran aleatorios).

### 33.5. Historias previstas

- `PST-112` – Generador Texto a BPMN con decisiones, ramas y plazos.
- `PST-113` – Identificadores correlativos unificados.
- `PST-114` – Layout sin superposiciones.
- `PST-115` – RACI con un único "A", SIPOC sin carriles y regla de tareas sin título.
- `PST-116` – Simulador determinista y comparador por versiones.

---

## 34. Hoja de Ruta Técnica: Exportación PNG de Alta Resolución fiel al lienzo (`PST-117`)

> **Estado:** aprobado por el usuario el 2026-11-26, con una observación: **las notas adhesivas (`StickyNote`) NO se exportan**, porque son propias del proceso de desarrollo y no material de muestra (se mantiene el criterio de la sección de exportaciones anterior). También se aprobaron las fuentes locales y el fondo sin grilla por defecto.
> **Alcance:** solo "Centro de Exportación → Imagen PNG de Alta Resolución". El PDF multi-hoja, el SVG y el Manual Oficial PDF quedan **fuera** de esta fase (ver 34.7).

### 34.1. Diagnóstico (causa raíz)

- `ExportCenterModal.tsx:66` llama a `downloadPngFile()` (`imageExportService.ts:345`), que **no captura el lienzo**: rasteriza el SVG de `generateProcessSvg()` (`imageExportService.ts:46-330`), un **renderizador paralelo** escrito a mano que dibuja los nodos de otra forma.
- Cada defecto del reporte de prueba (PRC-002-2026, 38 nodos) viene de ese renderizador:

| # | Defecto observado | Origen en `generateProcessSvg` |
|---|---|---|
| 1 | Títulos truncados | `wrapText(rawTitle, 26, 2)` corta por cantidad de caracteres, no por ancho real (L285) |
| 2 | Descripciones cortadas en una columna angosta | `wrapText(description, 32, 2)` con 32 caracteres fijos (L286) |
| 3 | Pie con sistema/responsable en vez de "☰ N etapas"; sin ícono de tipo | Pie fijo `⚙️ sistema / 👤 rol` (L313-314); no hay íconos por tipo |
| 4 | Temporizadores como tarjeta azul con el ID superpuesto | `TimerBoundaryEvent` no tiene rama propia: cae en "tarjeta de tarea" (L245) |
| 5 | Rombo transparente, etiqueta truncada, conectores desde la caja | Rombo fijo de 64 px y `wrapText(…, 18, 2)`. Los conectores salen siempre del borde derecho e izquierdo del rectángulo del nodo (L113-116), no de los handles |
| 6 | Falta la nota adhesiva y su asociación | Filtro explícito `n.type !== 'StickyNote'` (L49). **Es intencional y se conserva** (decisión del usuario): la exportación excluye las notas y los conectores que llegan o salen de ellas |
| 7 | Conectores azules y gruesos, etiqueta en negrita | Color fijo `#38BDF8` y `stroke-width 2.5` (L119, L140); etiqueta en negrita (L156) |
| 8 | Selección y handles visibles (en el PDF/visor) | — (en el PNG actual no aplica: se resuelve con la nueva captura, ver 34.2) |
| 15 | DPI no verificable | El PNG no declara densidad (sin chunk `pHYs`) y el escalado es fijo `×3` sin control de límites del canvas |

- Conclusión: corregir el SVG paralelo es perseguir una copia que siempre diverge. La solución es **capturar los mismos componentes React del lienzo**.

### 34.2. Solución propuesta: "escenario de exportación" con los componentes reales

1. **Fuente única de tipos de nodo y conector.** Mover `NODE_TYPES` y `EDGE_TYPES`, que hoy están duplicados en `ProcessCanvas.tsx:42-60` y `ProcessDiagramPrintView.tsx:39-57`, a un módulo compartido `src/components/canvas/flowTypes.ts`. El lienzo, el visor de impresión y la exportación usan exactamente los mismos componentes.
2. **Mismo grafo que el lienzo.** Extraer el ordenamiento jerárquico (`ProcessCanvas.tsx:516-544`) a una función pura compartida. Se exporta el **nivel activo** (`getActiveGraph()`), es decir, lo mismo que se ve en el lienzo (raíz o subproceso abierto).
3. **Nuevo componente `ExportStage`** (`src/components/export/ExportStage.tsx`):
   - monta un `ReactFlow` propio, en su propio `ReactFlowProvider`, **fuera de pantalla** (`position: fixed`, fuera del viewport visible);
   - funciona aunque el lienzo no esté montado: el Centro de Exportación también se abre desde Dashboard, Reporte, etc.;
   - nodos con `selected: false`, `selectable/draggable/connectable: false`;
   - sin `MiniMap`, `Controls`, `QuickAddNodeToolbar`, `RadialNodeMenu`, guías de alineación, `PrintFrameOverlay`, banners ni migas de pan;
   - viewport a zoom 1, con traslación al bounding box real;
   - mismo `canvasBg` del tema activo.
4. **Modo exportación para los conectores.** `SequenceFlowEdge.tsx:227-228` toma la selección del store (`selectedEdgeId`), así que un conector seleccionado en el lienzo saldría resaltado. Se agrega un contexto `ExportRenderContext` (`useIsExportRender()`): en modo exportación el conector se dibuja como **no seleccionado** y sin puntos de control ni burbujas de arrastre. Los handles de los nodos se ocultan con CSS bajo la clase `.ps-export-stage` y además con el `filter` de la captura.
5. **Espera de renderizado completo** antes de capturar:
   - `useNodesInitialized()` (todos los nodos medidos);
   - `document.fonts.ready`;
   - dos `requestAnimationFrame` para que se asienten etiquetas y rutas.
6. **Bounding box real.** Unión de:
   - `getNodesBounds()` de React Flow (nodos y carriles, sin notas);
   - los rectángulos DOM de las etiquetas de conectores (`.react-flow__edgelabel-renderer > *`);
   - el `getBBox()` de los trazados (`.react-flow__edge-path`), para rutas que salen del área de los nodos.

   Con margen uniforme (40 px lógicos).
7. **Captura** con `html-to-image` (`toCanvas` sobre `.react-flow__viewport`). Es el método que documenta React Flow para descargar imágenes. Versión **fijada `1.11.11`**, la que recomienda la documentación de React Flow porque versiones posteriores tuvieron regresiones.
8. **Resolución real y verificable:**
   - escala configurable `2× / 3× / 4×` (por defecto `3×`); dimensiones del PNG = tamaño lógico × escala, exactas;
   - **límite de seguridad del canvas del navegador** (máx. 16 384 px por lado y ~120 MP de área): si la escala pedida no entra, se baja a la máxima posible y se avisa ("Se exportó a 2,4× por el tamaño del diagrama");
   - se escribe el chunk **`pHYs` = 300 ppp** en el PNG, para que las aplicaciones de impresión lo interpreten a 300 DPI. Es una función pura con test.
9. **Tipografías locales (requisito de fidelidad).** Hoy Inter, JetBrains Mono y Plus Jakarta Sans vienen de Google Fonts (`index.html:8-10`). La captura necesita incrustar las fuentes leyendo sus reglas CSS, y la CSP (`connect-src 'self'`) bloquea descargarlas de `fonts.googleapis.com`. Sin las fuentes, el PNG usa una fuente de sistema y **cambian los cortes de línea**, que es justo el defecto 1 y 2.
   - Propuesta: servirlas desde el propio sitio con `@fontsource/inter`, `@fontsource/jetbrains-mono` y `@fontsource/plus-jakarta-sans` (versiones fijadas) e importarlas en `main.tsx`.
   - Se quita el `<link>` a Google Fonts y se simplifica la CSP de `vercel.json` (se eliminan `fonts.googleapis.com` y `fonts.gstatic.com`).
   - Efecto secundario positivo: la app deja de depender de un tercero para las fuentes.
10. **Opciones en la tarjeta PNG del Centro de Exportación** (panel compacto antes de generar):
    - Resolución: `2× / 3× (recomendada) / 4×`.
    - Fondo: `Color del lienzo, sin grilla (recomendado)` / `Con grilla de puntos` / `Transparente`.
    - Las notas adhesivas se excluyen siempre (sin opción): son material interno de desarrollo.
    - Al terminar, notificación con las dimensiones reales: "PNG 9.840 × 4.212 px · 300 ppp · 3×".

### 34.3. Archivos a tocar

- **Nuevos:**
  - `src/components/canvas/flowTypes.ts` (tipos compartidos);
  - `src/components/export/ExportStage.tsx` (escenario fuera de pantalla);
  - `src/components/export/ExportRenderContext.ts`;
  - `src/services/pngExportService.ts` (orquestación: montar escenario → esperar → medir → capturar → `pHYs` → descargar);
  - `src/utils/pngMetadata.ts` (escritura del chunk `pHYs` con CRC);
  - `src/utils/exportBounds.ts` (unión de bounding boxes y cálculo de escala segura).
- **Modificados:**
  - `ProcessCanvas.tsx` y `ProcessDiagramPrintView.tsx` (importan `flowTypes.ts`; sin cambio visual);
  - `SequenceFlowEdge.tsx` (respeta `useIsExportRender()`);
  - `ExportCenterModal.tsx` (opciones y nuevo flujo PNG);
  - `src/styles/index.css` (reglas `.ps-export-stage`);
  - `main.tsx` e `index.html` (fuentes locales);
  - `vercel.json` (CSP);
  - `package.json` (`html-to-image@1.11.11` y `@fontsource/*` como dependencias de producción).
- **Sin cambios en esta fase:** `generateProcessSvg`, `downloadSvgFile` y `renderProjectToPngDataUrl` siguen existiendo porque los usan el SVG y el Manual PDF (34.7). `downloadPngFile` deja de usarse y se elimina.
- **Tests (`tests-client/`):**
  - `pngMetadata.test.ts`: el chunk `pHYs` queda bien formado, con CRC válido y 11 811 px/m;
  - `exportBounds.test.ts`: unión de rectángulos, margen y escala segura ante límites de canvas;
  - `flowTypes.test.ts`: el lienzo y la exportación comparten los mismos componentes por tipo.

### 34.4. Verificación

1. `npm run test` y `npm run build:ci` en verde.
2. Prueba manual con `npm run dev:local`, importando `src/data/defaultProjects/gestion-de-actas.json` (PRC-002-2026: 38 nodos, 5 subprocesos, 2 temporizadores, 1 nota):
   - comparar el lienzo con "Ajustar vista" contra el PNG generado: cada nodo, etiqueta y conector debe coincidir en forma, texto, color y posición (la nota adhesiva y su asociación no deben aparecer);
   - casos puntuales del reporte: título completo de "Proceso de Labrado del Acta Manual e Ingreso al Sistema"; descripciones a 2 líneas con "…"; pie "☰ N etapas" en subprocesos; TMR-01 y TMR-02 como círculo ámbar punteado con reloj y "21 días háb."; rombos de GTW-06, GTW-10 y GTW-11 con fondo y conectores desde los vértices; conectores grises finos con etiqueta mono; nada seleccionado ni handles visibles;
   - dimensiones del PNG = tamaño lógico × escala, y metadato de 300 ppp verificado (propiedades del archivo).
3. Repetir con tema claro y oscuro, y dentro de un subproceso abierto.

### 34.5. Riesgos

- **`html-to-image` serializa el DOM en un SVG `foreignObject`.** Los filtros CSS complejos (`backdrop-filter`) pueden no reproducirse exactamente; en los nodos se usan poco. Si alguno difiere, se ajusta su estilo con la clase `.ps-export-stage`.
- **Diagramas muy grandes:** el límite de canvas del navegador obliga a bajar la escala (se avisa, nunca se recorta en silencio).
- **Fuentes locales:** el bundle crece alrededor de 300-400 KB (woff2 de los pesos usados). Se importan solo los pesos que hoy pide `index.html`.
- **Sin cambio de datos:** no hay migraciones ni cambios de API ni del formato del proyecto.

### 34.6. Historia de usuario prevista

- `PST-117` – Exportación PNG de alta resolución idéntica al lienzo (captura de los componentes reales, bounding box real, resolución configurable con 300 ppp declarados, sin notas adhesivas internas, sin selección ni controles).

### 34.6.1. Resultado de la implementación (2026-11-26)

- Verificado en navegador (Chrome, `dev:local`) con el proyecto de ejemplo de Gestión de Actas (38 nodos: 5 subprocesos, 2 temporizadores, 11+1 compuertas, 1 nota): PNG de 15 684 × 1 803 px a 3× con 300 ppp declarados, en unos 5 s; dentro de `SUB-01`, 6 072 × 1 266 px. Tema claro, oscuro y fondo con grilla.
- Ajustes descubiertos al verificar:
  - **Conectores flotando:** los handles del lienzo quedan 12-23 px fuera de la tarjeta y React Flow termina el conector en su borde exterior; el círculo visible tapa ese tramo. En la exportación el extremo se apoya en el borde real del nodo (`src/utils/edgeAnchors.ts`), salvo en compuertas, cuyos handles están en los vértices.
  - **Etiquetas de conectores:** en el lienzo no tienen fondo real (`bg-theme-surface/95` no genera color porque Tailwind no aplica opacidad a una variable CSS, y además React Flow agrega la clase `.light`, que redefine `--theme-*`). Solo las tapa un `backdrop-blur`, que no se puede capturar. En la exportación llevan como fondo sólido el color del lienzo del tema.
- Pendiente detectado (no corregido, fuera de alcance): en el lienzo, la clase `.light` que React Flow agrega a su contenedor hace que las variables `--theme-*` dentro del diagrama tomen los valores claros fijos de `index.css`, aunque el tema activo sea oscuro.

### 34.7. Fuera de alcance (fases siguientes sugeridas)

- **PDF multi-hoja** (puntos 9-14 del reporte: vectorial o PNG sin pérdida, tema coherente, paginación sin partir nodos, membrete o cajetín, selector de tamaño). Reutilizará `ExportStage` de esta fase.
- **SVG vectorial y diagrama del Manual Oficial PDF:** hoy usan el mismo renderizador paralelo y tienen los mismos defectos. Se migran después del PDF y entonces se elimina `generateProcessSvg`.

---

## 35. Hoja de Ruta Técnica: Experiencia Móvil y Tablet (mobile-first, 360–430 px) (`PST-118` a `PST-122`)

> **Estado:** aprobado por el usuario el 2026-12-03, con las 6 recomendaciones de 35.8 tal como están propuestas.
> **Restricciones:** no cambia la lógica de negocio, los stores de datos ni el formato JSON de los proyectos. En escritorio (`lg:` ≥ 1024 px) la interfaz se ve igual que hoy.
> **Breakpoints:** base = móvil (< 768), `md:` = tablet (768–1023), `lg:` = escritorio (≥ 1024). Son los valores por defecto de Tailwind 3.4, así que no hace falta tocar `tailwind.config.js`.

### 35.1. Diagnóstico (causa raíz de cada problema reportado)

| # | Problema (prueba en 376 px) | Causa en el código |
|---|---|---|
| 1 | Lienzo con 0 px de ancho | `App.tsx:176-180` monta en fila `SidebarPalette` (ancho fijo de 260 px, `SidebarPalette.tsx:181`) + `ProcessCanvas` (`flex-1`) + `RightSidebar` (360 px, `RightSidebar.tsx:24`), los dos con `shrink-0`. |
| 2 | El botón "Cerrar panel" queda fuera de pantalla | Consecuencia del #1: el `aside` de 360 px desborda el `main` (`overflow-hidden`). |
| 3 | Al tocar un nodo se reabre el panel a 360 px, en "Navegador" | `ProcessCanvas.tsx:128` y `:149` llaman a `setPropertiesPanelOpen(true)` sin cambiar de pestaña. Además, `useUiStore.ts:113-114` arranca con el panel abierto y la pestaña `NAVIGATOR`. |
| 4 | Header de 807 px | `Header.tsx:208-731` es una sola fila sin `flex-wrap` ni variantes por breakpoint. Solo el título se oculta (`hidden lg:flex`). |
| 5 | 20 controles de Propiedades cortados | `PropertiesPanel.tsx` usa 12 grillas fijas `grid-cols-2/3` sin `min-w-0`, dentro de un panel que ya desborda (#1). |
| 6 | Nodos fuera de vista, minimapa encima, zoom de 26 px | `getCanvasCenter()` (`SidebarPalette.tsx:186`) mide el `.react-flow__pane`, que mide 0 px por el #1. El `MiniMap` (`ProcessCanvas.tsx:614`) siempre está visible, y `Controls` usa el tamaño por defecto de React Flow. |
| 7 | Áreas táctiles < 36 px, texto de 6,5–12 px, zoom en iOS | Clases `p-1.5` + iconos `w-3.5`, `text-[10px]`, `text-xs` en los inputs. iOS hace zoom en inputs de menos de 16 px. El texto de 6,5 px es el subtítulo de `LogoPS.tsx:52`. |
| 8 | Lista de proyectos | Placeholder largo (`ProjectDashboard.tsx:202`) y 5–7 botones de icono por tarjeta (`ProjectCard.tsx:288-331`). |
| — | `100vh` y scroll horizontal | `h-screen` en `index.html:10`, `App.tsx:137/153/164`, `ErrorBoundary.tsx:38` y `max-h-[calc(100vh-2rem)]` en los modales. En móvil, `100vh` incluye la barra del navegador. |

### 35.2. Piezas reutilizables nuevas (entregable 3)

1. **`src/hooks/useBreakpoint.ts`** (sin dependencias nuevas). Usa `useSyncExternalStore` + `matchMedia`, así que no hay parpadeo ni listeners de `resize`:

   ```ts
   export const BREAKPOINTS = { md: 768, lg: 1024 } as const; // = Tailwind por defecto

   export function useMediaQuery(query: string): boolean {
     return useSyncExternalStore(
       (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
       () => window.matchMedia(query).matches,
       () => false
     );
   }
   export const useIsMobile  = () => useMediaQuery(`(max-width: ${BREAKPOINTS.md - 0.02}px)`);
   export const useIsTablet  = () => useMediaQuery(`(min-width: ${BREAKPOINTS.md}px) and (max-width: ${BREAKPOINTS.lg - 0.02}px)`);
   export const useIsDesktop = () => useMediaQuery(`(min-width: ${BREAKPOINTS.lg}px)`);
   export const useIsCoarsePointer = () => useMediaQuery('(pointer: coarse)');
   export type LayoutMode = 'mobile' | 'tablet' | 'desktop';
   export const useLayoutMode = (): LayoutMode => (useIsDesktop() ? 'desktop' : useIsTablet() ? 'tablet' : 'mobile');
   /** Lectura puntual fuera de React (inicialización de stores). */
   export const getLayoutMode = (): LayoutMode => …
   ```

   Se usa solo donde cambia la **estructura** (qué componente se monta). Lo puramente visual va con clases `md:` / `lg:`.
2. **`src/components/common/BottomSheet.tsx`**: hoja inferior genérica, sin librerías.
   - Puntos de anclaje `['40%', '90%']` en `dvh`. El asa se arrastra con Pointer Events.
   - Al soltar se elige el anclaje más cercano según posición y velocidad. Un gesto hacia abajo desde el 40 % cierra la hoja.
   - El botón **Cerrar** está siempre visible en la cabecera.
   - `padding-bottom: env(safe-area-inset-bottom)`, `role="dialog"`, cierre con `Esc`.
   - Sin fondo oscuro en el 40 % (el lienzo sigue usable). Con fondo en el 90 %.
   - La lógica de anclaje queda en una función pura `resolveSheetSnap()`, con test.
3. **`src/components/common/MobileDrawer.tsx`**: panel lateral superpuesto con fondo, para el menú del header en móvil y los paneles en tablet.
4. **`src/components/layout/paletteItems.ts`**: se mueve `PALETTE_GROUPS` fuera de `SidebarPalette.tsx` para compartirlo con la hoja de paleta móvil. Es el mismo contenido.

### 35.3. Plan por componente (entregable 1)

**Fase 1: bloqueantes (B, C, A, D + `dvh`)**

| Archivo | Cambio | Por qué |
|---|---|---|
| `src/store/useUiStore.ts` | **Estado inicial:** `isPropertiesPanelOpen` arranca abierto solo en escritorio (`getLayoutMode()`).<br>**Estado nuevo, solo de interfaz y no persistido:** `rightSheetSnap: 'peek' \| 'full'`, `isMobilePaletteOpen`, `isMinimapVisible`, `isConnectMode` + `connectSourceId`.<br>**Nueva acción** `openPropertiesForSelection()`: pestaña `PROPERTIES` + panel abierto + anclaje `peek`. | Problemas 1–3. No toca el store de proyectos. |
| `src/App.tsx` | Ramifica según `useLayoutMode()`:<br>• **escritorio:** igual que hoy;<br>• **tablet:** lienzo a pantalla completa, con la paleta y el panel derecho como `MobileDrawer` superpuestos y excluyentes (abrir uno cierra el otro);<br>• **móvil:** lienzo + `MobilePaletteFab` + `RightPanelSheet`.<br>Además, `h-screen` pasa a `h-dvh` y el toast se mueve sobre el área segura. | B, C, D, I |
| `src/components/layout/RightSidebar.tsx` | Se extrae `RightPanelContent` (pestañas + contenido). `RightSidebar` (escritorio) lo envuelve igual que hoy. | Una sola implementación para los tres contenedores. |
| **Nuevo** `src/components/layout/RightPanelSheet.tsx` | `BottomSheet` con `RightPanelContent`. Pestañas de 44 px. | C |
| **Nuevo** `src/components/layout/MobilePaletteFab.tsx` | FAB "+" de 56 px (abajo a la derecha, sobre el área segura). Abre un `BottomSheet` con grilla de 3–4 columnas: iconos de 48 px con etiqueta visible. Al tocar un elemento:<br>• crea el nodo con el `addNode` existente, en el centro del rectángulo visible del lienzo (`screenToFlowPosition` sobre `reactFlowWrapper`, no sobre `.react-flow__pane`);<br>• cierra la hoja;<br>• centra la vista en el nodo nuevo.<br>Respeta los mismos permisos que la paleta (`isItemEnabled`). | B, problema 6 |
| `src/components/layout/SidebarPalette.tsx` | Usa `paletteItems.ts`. En tablet se monta dentro de `MobileDrawer`. `getCanvasCenter` mide el contenedor del lienzo. | B, D |
| `src/components/canvas/ProcessCanvas.tsx` | `onNodeClick` / `onEdgeClick` llaman a `openPropertiesForSelection()`.<br>En móvil, además, se centra la vista en el nodo dentro del 60 % superior libre: `setCenter(x, y + sheetPx/2/zoom)`, así la hoja del 40 % no lo tapa. | C, problema 3 |
| `src/components/layout/Header.tsx` | **Móvil (< md):** logo + título corto (`truncate`, máx. ~40 % del ancho) + Guardar (44 px) + botón ☰. El ☰ abre `MobileNavDrawer` con Proyectos, Lienzo, Vistas (4 vistas), Herramientas (los 8 ítems actuales), Buscar, Exportar, Permisos, Nueva versión, Nuevo proyecto y Usuario. Se reutilizan las **mismas** funciones `handle*` y las mismas banderas de permisos (`canAccess*`).<br>**Tablet (md):** las etiquetas se acortan ("Vistas"), y los botones secundarios pasan a solo icono con `aria-label`.<br>**Escritorio:** sin cambios. | A, problema 4 |
| **Nuevo** `src/components/layout/MobileNavDrawer.tsx` | Menú agrupado con etiquetas visibles, filas de 48 px e indicador de la vista activa. | A |
| **Nuevo** `src/components/canvas/MobileCanvasToolbar.tsx` | Barra flotante del editor en móvil (arriba a la izquierda): Deshacer, Rehacer, Navegador, Minimapa y Conectar. Botones de 44 px con etiqueta accesible. | A ("deshacer/rehacer visibles"), E |
| `index.html` | `#root` con `h-dvh`. Viewport con `viewport-fit=cover` (para `safe-area`). **No** se agrega `maximum-scale` (bloquearía el zoom de accesibilidad). | I, G |
| `src/styles/index.css` | `html, body { overflow-x: hidden; }`. Utilidades `.pb-safe` / `.pt-safe`. Las reglas táctiles van en la Fase 2. | I |

**Fase 2: lienzo táctil, accesibilidad táctil y lista de proyectos (E, F, H)**

| Archivo | Cambio |
|---|---|
| `ProcessCanvas.tsx` | **Gestos:**<br>• `zoomOnPinch` (ya está), `panOnDrag` con un dedo en el fondo, `zoomOnDoubleClick={false}` en móvil.<br>• Pellizco + arrastre con dos dedos (zoom y paneo, d3-zoom de React Flow).<br>**Encuadre:**<br>• `fitView` con `padding: 0.15` al abrir el proyecto.<br>• `minZoom` 0.1 en móvil (0.2 en escritorio) y zoom inicial que muestra los nodos más compactos.<br>**Controles:**<br>• `MiniMap` oculto por defecto (< lg) con botón para mostrarlo; tamaño 140×100 en móvil.<br>• `Controls` de 44 px.<br>• `connectionRadius` mayor en pantallas táctiles. |
| **Modo "Conectar"** (`MobileCanvasToolbar` + `ProcessCanvas`) | Se activa con el botón "Conectar". Tocar el nodo origen lo resalta; tocar el destino llama al `onConnect` existente (misma validación de permisos de `handleConnect`); `Esc` o el botón cancela. Los handles se eligen por geometría (lado enfrentado). La forma exacta se define al implementar, reutilizando `utils/edgeAnchors.ts` si aplica. |
| `src/styles/index.css` | Dentro de `@media (pointer: coarse)`:<br>• `.react-flow__handle` de 20 px con zona táctil invisible de 44 px (`::after`);<br>• `.react-flow__controls-button` de 44 px.<br>Dentro de `@media (max-width: 767px)`:<br>• `input, select, textarea { font-size: 16px }` (evita el zoom de iOS). |
| `src/components/layout/PropertiesPanel.tsx` | **Solo clases CSS:**<br>• contenedor `w-full min-w-0`;<br>• `grid-cols-2/3` de campos → `grid-cols-1 sm:grid-cols-2`. Las grillas de botones de opción se mantienen si caben a 360 px;<br>• botones de icono `min-h-11 min-w-11 md:min-h-0 md:min-w-0`;<br>• texto de metadatos mínimo 12 px en móvil (`text-xs`).<br>Sin cambios de lógica. |
| `LogoPS.tsx` | En el header móvil se usa sin subtítulo (hoy el subtítulo es de 6,5 px). |
| `ProjectDashboard.tsx` | **Buscador:**<br>• placeholder "Buscar proyectos";<br>• input de 16 px y 44 px de alto en móvil.<br>**Banner:**<br>• botones a ancho completo en móvil;<br>• "Nuevo Proyecto" como acción principal. |
| `ProjectCard.tsx` | **Móvil:**<br>• tarjeta a ancho completo;<br>• "Abrir" como botón principal de 48 px a ancho completo;<br>• menú "⋯" con las acciones secundarias: respaldo JSON, duplicar, eliminar, editar ficha y participantes (las mismas funciones y los mismos permisos).<br>**Escritorio:** sin cambios. |
| Filtros de 20 px de alto | Se revisan los chips/filtros de `ProcessHierarchyNavigator.tsx` y del panel, y pasan a `min-h-11` en móvil. |
| Tooltips (`title=`) | En móvil no existen. En las superficies móviles nuevas cada acción lleva **etiqueta visible**. En los botones de icono que quedan, se agrega `aria-label`. No se implementa una pulsación larga genérica: se propone solo si alguna acción queda sin etiqueta. |

**Fase 3: formularios (G)**

- Modales prioritarios: `NewProjectModal`, `EditProjectModal`, `NewRevisionModal`, `ProjectParticipantsModal`, `AuthModal`, `ExportCenterModal` y `CommandPaletteModal`.
- En móvil pasan a pantalla completa (`h-dvh`):
  - una columna, ancho 100 % y labels arriba;
  - pie con los botones primarios `sticky bottom-0` + `pb-safe`;
  - `max-h-[calc(100vh-2rem)]` pasa a `dvh`.
- Los ~15 modales restantes (catálogos, admin, presentación, simulación…) quedan **fuera** de esta fase (ver 35.7), salvo el arreglo genérico de `dvh` y ancho máximo `100%`.

### 35.4. Orden de implementación y entregas

| Paso | Historia | Contenido | Commit |
|---|---|---|---|
| 1 | `PST-118` | `useBreakpoint`, `BottomSheet`, `MobileDrawer`, estado nuevo de `useUiStore`, editor móvil (B), Propiedades/Navegador en hoja (C), tablet con un solo panel superpuesto (D), `dvh` | `feat(mobile): editor móvil con hoja inferior y paleta FAB` |
| 2 | `PST-119` | Header responsive + `MobileNavDrawer` + barra del editor (A) | `feat(mobile): header responsive con menú hamburguesa` |
| 3 | `PST-120` | Lienzo táctil: gestos, encuadre, minimapa, controles de 44 px, handles y modo Conectar (E) | `feat(mobile): lienzo táctil y modo conectar` |
| 4 | `PST-121` | Accesibilidad táctil global (F) + lista de proyectos (H) | `feat(mobile): áreas táctiles de 44px y lista de proyectos` |
| 5 | `PST-122` | Formularios prioritarios (G) | `feat(mobile): formularios móviles con acciones fijas` |

Después de cada paso: `npm run test`, `npm run build` (actualiza el Excel de historias), `git add -A`, `git commit` y `git push`, según AGENTS.md. Al final se sube la versión a `3.3.0` en `version.ts` y se agrega una entrada en `CHANGELOG.md`.

### 35.5. Tests automáticos nuevos (`tests-client/`)

- `useBreakpoint.test.ts`: con `matchMedia` simulado, devuelve el modo correcto en 360, 768, 1023 y 1024 px, y reacciona al evento `change`.
- `bottomSheetSnap.test.ts`: `resolveSheetSnap()` elige el anclaje según posición y velocidad, y cierra con un gesto hacia abajo desde `peek`.
- `useUiStore.test.ts`: `openPropertiesForSelection()` deja la pestaña `PROPERTIES` y el anclaje `peek`. En tablet, abrir la paleta cierra el panel derecho y viceversa.

### 35.6. Checklist de QA móvil (entregable 4)

**Dispositivos:**
- Chrome DevTools en 360×740, 390×844, 430×932 (vertical y horizontal), 768×1024 y 1440×900.
- Si se puede, también un iPhone real (Safari) y un Android real (Chrome).

| # | Verificación | Tamaños |
|---|---|---|
| I-1 | Sin scroll horizontal en ninguna vista (`document.documentElement.scrollWidth === innerWidth`). | Todos |
| I-2 | La altura total coincide con la pantalla visible al mostrar u ocultar la barra del navegador (sin hueco ni corte inferior). | Móviles |
| A-1 | El header mide como máximo el ancho de pantalla. Se ven logo, título truncado, Guardar y ☰. | 360–430 |
| A-2 | El ☰ abre el menú y cada entrada funciona (Proyectos, Lienzo, las 4 vistas, los 8 ítems de Herramientas, Buscar, Exportar, Permisos, Nueva versión, Nuevo proyecto, Usuario). Un usuario sin permisos no ve las entradas que hoy tampoco ve. | 390 |
| A-3 | En el editor, Deshacer y Rehacer están visibles y funcionan. | Móviles |
| A-4 | El header de escritorio queda igual que antes (comparar captura). | 1440 |
| B-1 | Al abrir un proyecto, el lienzo ocupa todo el ancho y alto debajo del header. | Móviles |
| B-2 | El FAB "+" abre la grilla. Los iconos miden ≥ 48 px y tienen etiqueta. | Móviles |
| B-3 | Al tocar un elemento se crea el nodo en el centro de la vista actual y se ve completo. | Móviles |
| B-4 | En modo Comentarios solo está habilitada la Nota Adhesiva. En Solo Lectura no hay FAB, o está deshabilitado. | 390 |
| C-1 | Al tocar un nodo se abre **Propiedades** (no Navegador) al 40 %, y el nodo queda visible encima de la hoja. | Móviles |
| C-2 | El asa lleva la hoja al 90 % y de vuelta al 40 %. Un gesto hacia abajo desde el 40 % la cierra. | Móviles |
| C-3 | El botón Cerrar se ve en los dos anclajes. | Móviles |
| C-4 | Los 20 controles de Propiedades (Título, Descripción, Carril, Eliminar, Estilo & Apariencia…) están dentro de la pantalla y son operables. | 360 |
| C-5 | El Navegador se abre desde la barra del editor y navega a un subproceso. | 390 |
| D-1 | Nunca hay dos paneles a la vez. Abrir la paleta cierra Propiedades y viceversa. Los paneles se superponen al lienzo (no lo achican). | 768 |
| E-1 | Pellizco = zoom. Dos dedos = paneo. Un dedo sobre el fondo = paneo. Un dedo sobre un nodo = mover. | Móvil real |
| E-2 | Al abrir el proyecto se encuadra el diagrama completo. | Todos |
| E-3 | Minimapa oculto por defecto, con un botón que lo muestra y lo oculta. | Móviles y 768 |
| E-4 | Los controles de zoom miden 44×44 px. | Móviles |
| E-5 | Se puede conectar dos nodos arrastrando desde un handle y también con el modo Conectar (tocar origen → tocar destino). | Móvil real |
| F-1 | Todos los controles interactivos miden ≥ 44×44 px (auditoría con DevTools) y están separados ≥ 8 px. | Móviles |
| F-2 | Ningún texto mide menos de 12 px (tampoco el logo) y el texto base es de 14 px. | Móviles |
| F-3 | Al enfocar cualquier input en iOS no se hace zoom (inputs de 16 px). | iPhone |
| G-1 | Nuevo proyecto, Editar ficha, Nueva versión, Participantes, Login y Exportar: una columna, labels arriba, botón principal fijo abajo y visible con el teclado abierto, sin quedar tapado por la barra de inicio del iPhone. | Móviles |
| H-1 | El placeholder "Buscar proyectos" se ve completo. | 360 |
| H-2 | Las tarjetas ocupan todo el ancho. "Abrir" es grande y el resto de las acciones está en "⋯", con los mismos permisos (eliminar solo para el administrador o el propietario). | Móviles |
| R-1 | **Regresión de escritorio:** paleta con arrastrar y soltar, redimensionado de los paneles, atajos (Ctrl+S/Z/Y/K/C/V, Supr), minimapa, exportaciones y guardado funcionan igual que antes. | 1440 |
| R-2 | El JSON guardado de un proyecto editado en móvil tiene la misma estructura que el editado en escritorio (diff de claves). | — |

### 35.7. Riesgos y fuera de alcance

- **`PropertiesPanel.tsx` (124 KB):** solo se tocan clases CSS. Riesgo bajo, pero es el archivo con más superficie. Se verifica con C-4 y R-1.
- **El arrastrar y soltar nativo (HTML5 DnD) no existe en táctil:** por eso en móvil la paleta funciona con un toque y no con arrastre.
- **Sin dependencias nuevas:** la hoja inferior y el menú son propios (~200 líneas). Alternativa, si preferís una librería probada: `vaul` (≈ 10 KB, depende de Radix Dialog).
- **Fuera de alcance:** el modo móvil de las vistas analíticas (SIPOC, RACI, Flujograma, Reporte técnico: tablas anchas que ya tienen scroll propio), los ~15 modales secundarios, la presentación y la consola de administración. Se propone una fase siguiente.

### 35.7.1. Resultado de la entrega 1 (`PST-118`, 2026-12-03)

- **Implementado:**
  - `useBreakpoint`, `BottomSheet`, `MobileDrawer`, `EditorLayout`, `RightPanelSheet`, `MobilePaletteFab` y `MobileCanvasToolbar`;
  - `paletteItems.ts` (elementos y permisos de la paleta, compartidos);
  - `canvasViewport.ts` (zona visible del lienzo descontando paneles).
- **Verificado en navegador** (Edge headless, `dev:local`, proyecto Gestión de Actas):
  - **376×812:** lienzo de 376×756 px (antes 0 px). Al tocar un nodo se abre Propiedades al 40 % y el nodo queda encima de la hoja. 0 controles de Propiedades fuera de pantalla. El "+" crea el nodo en la zona visible.
  - **768×1024:** un solo panel a la vez y el nodo centrado en la parte libre.
  - **1440×900:** lienzo de 820 px (= 1440 − 260 − 360), sin cambios.
- **Ajustes descubiertos al verificar:**
  - las migas de pan del lienzo se acortan para no quedar debajo de la barra flotante;
  - la insignia de versión se oculta por debajo de `md` (tapaba la hoja inferior);
  - los campos de texto permiten selección en iOS: `select-none` de los contenedores impedía editarlos.
- **Diferencia con 35.5:** los tests de 35.5 que dependían de `matchMedia` y de `useUiStore` no se agregaron, porque el entorno de Vitest es `node` (sin DOM ni `localStorage`). La lógica se extrajo a funciones puras y esas sí tienen test: `getLayoutModeForWidth`, `resolveSheetSnap`, `computeVisibleCanvasRect` y `centerTargetForVisibleArea`.

### 35.7.2. Resultado de la entrega 2 (`PST-119`, 2026-12-03)

- **Implementado:**
  - `MobileNavDrawer` (menú ☰ con secciones armadas por el header y la sección de Usuario);
  - variantes del header por breakpoint;
  - Deshacer y Rehacer en `MobileCanvasToolbar`.
- **Verificado en navegador:** el ancho del header es igual al de la pantalla en 360, 390, 430, 768, 1024, 1280 y 1440 px, con un proyecto abierto. El menú ☰ tiene 25 entradas para el administrador y 8 para el lector sin proyecto (mismos permisos que en escritorio). Elegir "Matriz SIPOC" cambia de vista y cierra el menú.
- **Cambios respecto del plan:**
  - en tablet el logo queda solo con el isotipo y Deshacer/Rehacer pasan a la barra del lienzo, porque con botones de 44 px el header medía 858 px en 768;
  - entre 1024 y 1279 px la etiqueta "Vistas & Manual PDF" se acorta a "Vistas".
- **Defecto previo corregido:** en escritorio, con un proyecto abierto, el header desbordaba (1480 px en 1440 y 1075 en 1024) y el menú de usuario quedaba fuera. Ahora el bloque del título puede achicarse.

### 35.7.3. Resultado de la entrega 3 (`PST-120`, 2026-12-03)

- **Implementado:**
  - **gestos:** `zoomOnDoubleClick` desactivado por debajo de escritorio y `connectionRadius` de 40 px con puntero táctil;
  - **encuadre:** `fitView` con zoom mínimo de 35 % al abrir y `minZoom` de 10 % por debajo de escritorio;
  - **minimapa:** ocultable desde la barra del lienzo;
  - **CSS táctil:** controles de 44 px y zona táctil de 44 px en los handles;
  - **modo "Conectar"** (tocar origen → tocar destino), que reutiliza `handleConnect` y su validación de permisos.
- **Verificado en navegador:**
  - **390×844 y 844×390:** zoom inicial de 35 %, minimapa oculto y visible con el botón, controles de 44×44. "Conectar" crea el conector (de 44 a 45) sin abrir el panel y resalta el origen.
  - **1440×900:** sin cambios (zoom 20 %, minimapa visible, controles de 26 px).
- **Ajustes descubiertos al verificar:** en pantallas bajas (celular en horizontal) la barra del lienzo pasa a ser una fila, las migas de pan se acortan y el aviso del modo "Conectar" baja para no tapar nodos.
- **Pendiente de prueba en un dispositivo real:** pellizco y paneo con dos dedos (E-1 del checklist). En el navegador automatizado no se pueden simular gestos multitáctiles; la configuración usada es la nativa de React Flow (`zoomOnPinch`, `panOnDrag`).

### 35.7.4. Resultado de la entrega 4 (`PST-121`, 2026-12-03)

- **Implementado:**
  - **clase `.ps-touch`** (en Propiedades, Navegador y la lista de proyectos): por debajo de escritorio o con puntero táctil, controles de 44 px mínimo, botones de solo ícono de 44×44, textos de 6–11 px llevados a 12 px. Las muestras de color quedan en 32 px.
  - **campos en celular a 16 px** (evita el zoom de iOS al enfocar).
  - **lista de proyectos:** buscador "Buscar proyectos" a todo el ancho, botones de importar y crear adaptados, tarjeta con "Abrir" grande y menú "⋯" con las acciones secundarias según permisos.
  - **aviso emergente:** arriba en celular, con botón de cierre de 44 px.
- **Verificado en navegador:**
  - **360×740:** Propiedades (32 controles), Navegador (18) y lista (8) con 0 controles bajo 44 px, 0 textos bajo 12 px y 0 campos bajo 16 px. El menú "⋯" muestra las 5 acciones dentro de la pantalla; sin scroll horizontal.
  - **768×1024:** mismos resultados de 44 px y 12 px; sin scroll horizontal. En tableta los campos conservan su tamaño (la regla de 16 px es solo para celular, según F).

### 35.7.5. Resultado de la entrega 5 (`PST-122`, 2026-12-03)

- **Implementado:**
  - **clases compartidas en `index.css`:** `.ps-modal-overlay`, `.ps-modal-panel`, `.ps-modal-header`, `.ps-modal-body`, `.ps-modal-footer` y `.ps-modal-scroll`. Solo actúan por debajo de 768 px: modal a pantalla completa (100dvh), cabecera fija, cuerpo con scroll propio y pie de acciones fijo abajo con área segura y botones de 48 px. En formularios cortos el pie baja hasta el borde inferior.
  - **7 formularios prioritarios:**
    - Iniciar sesión (el panel entero desplaza);
    - Nuevo proyecto;
    - Editar ficha;
    - Nueva versión (opciones en una columna);
    - Participantes;
    - Exportar;
    - Paleta de comandos (texto de ayuda corto en celular).
  - **en los 7:** `role="dialog"`, `aria-label` en los botones de ícono y `.ps-touch`. `max-h-[calc(100vh-2rem)]` pasa a `100dvh`.
  - **regla de 16 px:** gana sobre la de 12 px de `.ps-touch` (caso: selector "Fondo" de Exportar).
- **Verificado en navegador:**
  - **360×740 y 430×932:** los 7 ocupan la pantalla, el pie queda pegado abajo, 0 controles bajo 44 px, 0 campos bajo 16 px y nada desborda a la derecha.
  - **1440×900:** tarjeta centrada con las medidas de antes.

### 35.8. Decisiones a confirmar antes de implementar

1. **Al tocar un nodo, abrir "Propiedades" también en escritorio.** Hoy abre la última pestaña usada. *Recomendado: sí, en todos los tamaños.*
2. **"Nodos más compactos en móvil" con zoom inicial menor**, sin cambiar el ancho y alto guardados de los nodos. Esos valores son parte del JSON y del auto-layout por carril; cambiarlos alteraría los proyectos. *Recomendado: zoom.*
3. **Al agregar un nodo, centrar la vista en ese nodo** en lugar de `fitView` de todo el diagrama. En diagramas grandes, `fitView` lo dejaría diminuto. *Recomendado: centrar en el nodo nuevo* (`fitView` completo solo al abrir).
4. **Un dedo sobre el fondo del lienzo = paneo.** La selección por recuadro queda solo en escritorio. *Recomendado: sí.*
5. **Alcance de G:** solo los 7 formularios prioritarios en esta entrega. *Recomendado: sí.*
6. **Entregas:** un commit y push por paso (5 commits), con la versión `3.3.0` al final. *Recomendado: sí.*

---

## 36. Hoja de Ruta Técnica: Generador "Texto a BPMN" de alta precisión (`PST-123` a `PST-126`)

**Estado:** aprobado por el usuario el 2026-12-03 ("Hagamos lo que consideres"), con todas las recomendaciones de 36.8 tal como están propuestas.

**Restricciones del pedido:**
- no cambia el esquema JSON del proyecto (`ProcessProjectFile`, `BpmnNodeData`, `SequenceFlowData`, `LaneDefinition`);
- no cambia el deshacer: una sola instantánea (`pushSnapshot`) antes de aplicar, como hoy.

### 36.1. Diagnóstico del código actual

| Archivo / función | Qué hace hoy | Problema (n.º de error del pedido) |
|---|---|---|
| `src/services/textToBpmn.ts` → `splitSentences` | Corta por salto de línea, `.` y `;`, y quita viñetas y numeración. | Pierde el número de paso (necesario para "vuelve al paso 4"). No separa ", si no", "caso contrario" dentro de la misma oración si no hay `;`. No quita comillas. |
| `splitSubject` | Sujeto = palabras iniciales en mayúscula. Solo excluye `se, luego, después…` como **primera palabra**. | Toma "El", "En", "Fin" como rol (1). Deja "Luego, el Área Técnica" (2). En "Rol: Verbo" el verbo en mayúscula entra en el sujeto (3). No ve roles después de una cláusula inicial ("Después del informe, Asuntos Jurídicos…") (4, 6). |
| `LaneRegistry.resolve` + `keywordProfile` | Busca en el catálogo por `includes` y, si no, arma un perfil por palabras clave. | Inventa rol ("Responsable de X", "Analista Contable") y sistema ("GDE", "ERP Financiero", "Portafirmas") (5). Si no hay sujeto, hereda el carril anterior sin avisar (4). |
| `makeTask` | Título = resto de la frase en mayúscula inicial; `ServiceTask` si dice "sistema". | Sin infinitivo ni limpieza ("El expediente", "Que la documentación…") (6). "carga en el sistema SAP" pasa a Service Task (7). No hay Manual, Quality Checkpoint, Temporizador ni SubProcess (7). |
| `classifySentence` / `BRANCH_RE` | Rama = "Si …, …"; decisión = "verifica si…" o "¿…?". | La pregunta repite la condición ("¿Ninguna cotización cumple?") (13, 14). Las etiquetas son la condición, no "Sí"/"No" (9). |
| Construcción del grafo | Toda rama negativa termina en "Trámite rechazado". | "si no, pasa directo a Compras" acaba en un fin (10). "vuelve al paso 4" pasa a ser una tarea (11). Sin AND (12). Sin evento de inicio con disparador (8). "termina como 'X'", "Fin: X" y "se archiva" se ignoran (16, 17). |
| `extractDuration` | "en/dentro de/en un plazo de" + N + unidad. | No acepta "dentro de **los** 5 días hábiles", "N días corridos" sin "en", "antes de las 48 h" (15). |
| `TextToDiagramModal.tsx` → `handleGenerateFromText` | Genera y reemplaza el diagrama de inmediato. | Sin vista previa, sin confirmación y sin opción de agregar (18). |
| `autoLayoutAndGeneratorService.ts` → `calculateProcessReadinessScore` | 6 controles de presencia (inicio, fin, ≥2 tareas, carril, n.º de conectores, descripciones). | No consulta al Auditor (`qualityLinter.ts`): da 100 % con ramas muertas o compuertas sin etiquetas (18). |

**Medición inicial con el parser actual** (ejecutado sobre los 3 casos del pedido):

| Caso | Carriles correctos | Carriles sobrantes | Tipos correctos | Conexiones correctas | Etiquetas de compuerta correctas |
|---|---|---|---|---|---|
| 1 (numerado) | 6 / 7 (falta Tesorería) | 2 ("En", "Fin") | 12 / 19 (+4 nodos sobrantes) | 10 / 21 | 0 / 6 |
| 2 (prosa) | 2 / 4 (faltan Asuntos Jurídicos y Dirección) | 3 ("El", "Luego, el Área Técnica", "Finalmente, Mesa de Entradas") | 11 / 11 (+1 sobrante) | 9 / 10 | 0 / 2 |
| 3 (Rol: tarea) | 4 / 4 | 5 ("Mesa de Entradas: Recibe"…) | 11 / 15 (+1 sobrante) | 12 / 17 | 0 / 5 |

> **Criterio de conteo:** se compara contra el grafo esperado de 36.6 (nodo por nodo y conexión por conexión). Una conexión es correcta si une los nodos que corresponden, aunque el título no coincida. Las etiquetas se cuentan aparte. La entrega 1 incluye un script que recalcula esta tabla de forma automática.

### 36.2. Arquitectura propuesta: pipeline por etapas (funciones puras)

El módulo pasa de un archivo a una carpeta. Se conserva la importación `./textToBpmn` (el `index.ts` reexporta `buildDiagramFromText` con la misma firma), así que `autoLayoutAndGeneratorService.ts` no cambia de contrato.

```
src/services/textToBpmn/
  lexicon.ts      stopwords que nunca son rol, conectores, verbos de control/espera/fin, herramientas, irregulares
  normalize.ts    1) normalizar y separar oraciones y cláusulas (conserva el n.º de paso)
  connectors.ts   2) quitar conectores iniciales ("Luego,", "Después del informe,", "Cuando …,", "En paralelo,")
  roles.ts        3) extraer rol: "Rol: acción" → catálogo ABM (acentos, alias, fuzzy) → sujeto antes del verbo
  action.ts       4) título = verbo en infinitivo + objeto (≤ 8 palabras, sin rol, artículos ni herramienta)
  classify.ts     5) tipo por léxico: Service, User, Manual, QualityCheckpoint, Timer, SubProcess, Start, End
  attributes.ts   7) plazo (SLA) y herramienta nombrada en el texto
  flow.ts         6) representación intermedia (IR): pasos, compuertas XOR/AND, ramas, bucles, uniones
  build.ts        IR → lanes/nodes/edges con el esquema actual (ids INI/TSK/SRV/MAN/QC/TMR/SUB/GTW/FIN)
  lint.ts         C) validación y correcciones del resultado generado + advertencias de ambigüedad
  ai.ts           B) modo IA opcional (Gemini) → misma IR → mismo build y lint
  index.ts        buildDiagramFromText(text, roles) y analyzeText(text, roles) → { ir, diagram, warnings }
```

**Detalle por etapa:**

1. **Normalización:**
   - quita viñetas, numeración (guardando `stepNumber` para los bucles), comillas tipográficas y espacios dobles;
   - separa oraciones por `.`/salto de línea y cláusulas por `;`, `, si no`, `caso contrario`, `en caso contrario`, `de lo contrario`;
   - cuida no cortar montos como `$500.000`.
2. **Conectores:** elimina al inicio `luego, después (de …), finalmente, entonces, a continuación, posteriormente, cuando …, una vez que …, en paralelo, simultáneamente, al mismo tiempo`. "En paralelo/simultáneamente/al mismo tiempo" se registra como marca de paralelismo para la etapa 6.
3. **Rol (en orden de prioridad):**
   - (a) `Rol: acción`, solo si lo que está antes de `:` no es una stopword como "Fin" o "Nota";
   - (b) catálogo ABM de roles y unidades, normalizando acentos y mayúsculas, con alias (sin artículos ni plural simple) y fuzzy (Levenshtein ≤ 20 %);
   - (c) secuencia de palabras en mayúscula antes del primer verbo conjugado, en cualquier posición después de la cláusula inicial ("…, la Dirección firma");
   - **stopwords que nunca son rol:** El, La, Los, Las, Se, En, Fin, Si, Luego, Proceso, Cuando, Después, Finalmente, Una, Un…;
   - sin rol → hereda el carril del paso anterior y queda marcado como **inferido** (se muestra en la vista previa).
4. **Acción:**
   - 3.ª persona → infinitivo (reglas `-a→-ar`; `-e→-er/-ir` con una lista de verbos en `-ir` e irregulares: resuelve→resolver, devuelve→devolver, pide→pedir…);
   - quita artículos, clíticos ("le", "la"), complementos de herramienta ("en el sistema SAP", "por correo electrónico") y el plazo;
   - "controla que la documentación esté completa" → "Controlar documentación";
   - límite de 8 palabras.
5. **Tipo:**

   | Tipo | Pistas en el texto |
   |---|---|
   | Service Task | "el sistema …", "automáticamente", "mail automático" |
   | User Task | persona + sistema ("carga en SAP") o caso por defecto |
   | Manual Task | recibe mercadería/bienes, firma en papel, traslada, devuelve mercadería |
   | Quality Checkpoint | controla, verifica, inspecciona, audita, valida |
   | Temporizador | "se espera", "esperar X", "transcurridos X días" |
   | SubProcess | "(subproceso)", "subproceso de", "se ejecuta el procedimiento" |
   | Inicio | "el proceso comienza/inicia cuando …": el nombre es el disparador en participio ("Reclamo presentado por la web") |
   | Fin | "Fin: X", "termina como 'X'", "se archiva el expediente" → "Expediente archivado" |

   Una oración "X y Y" del mismo rol se separa en dos nodos solo si el segundo verbo es de control (→ Quality Checkpoint) o de cierre (→ Fin). Si no, queda un título compuesto ("Registrar factura y pagar al proveedor").
6. **Flujo:**
   - **XOR de 2 vías:** pregunta afirmativa y sin artículo ("¿Monto > $500.000?", "¿Alguna cotización cumple?", "¿Documentación completa?", "¿Mercadería conforme?"), con salidas **Sí/No**.
   - **Rama sin acción** ("pasa directo a X", "continúa"): se une al paso siguiente o al primer paso del carril X; **no** a un fin.
   - **XOR de N vías:** "si es bajo…; si es medio…; si es alto…" → "¿Nivel de riesgo?" con salidas Bajo/Medio/Alto y compuerta de unión.
   - **Bucles:** "vuelve al paso N" busca por número de paso; "vuelve a recibir…" busca por título (similitud). Si el destino no existe, la rama sigue y se agrega una advertencia.
   - **Paralelo:** marca de paralelismo o "X … y Y …" con dos roles distintos → AND de división + una tarea por rol + AND de unión.
   - **Uniones:** con 2 o más ramas que continúan y tienen tareas → compuerta de unión; con una sola rama con tareas, conexión directa.
   - **Fin:** una rama solo termina en un fin si el texto lo dice. El flujo principal cierra con el fin explícito o, si no lo hay, con uno nombrado según 36.8-3.
7. **Atributos:**
   - **SLA:** `N horas|hs|h`, `N días hábiles|corridos`, `N semanas`, con `en/dentro de (los)/en un plazo de/antes de (las)`; también acepta números en palabras.
   - **Herramienta:** solo si el texto la nombra: SAP, GDE, ERP, correo electrónico/mail, Excel, portal web/la web, sistema X. Si no, queda vacía.
   - **Responsable:** vacío salvo coincidencia real con el catálogo.

### 36.3. Validación del resultado (C)

`lint.ts` recorre el diagrama generado antes de mostrarlo:

| Regla | Acción |
|---|---|
| Exactamente un inicio | Advertencia si hay 0 o más de 1 |
| Cada nodo alcanza un fin (recorrido inverso desde los fines, contemplando bucles) | Advertencia con el nombre del nodo |
| Sin nodos huérfanos | Advertencia |
| Cada XOR con ≥ 2 salidas etiquetadas | Advertencia |
| Carril sin tareas | Se elimina automáticamente (se informa) |
| Carriles duplicados por alias ("Mesa de Entradas" / "Mesa de entrada") | Se fusionan automáticamente (se informa) |
| Ambigüedad del parser | "No encontré el rol del paso 7 (se usó *Compras*)", "El paso 6 vuelve al paso 12, que no existe", "No entendí la oración: …" |

### 36.4. Vista previa antes de aplicar (D)

`TextToDiagramModal.tsx` pasa a tener dos pasos:
1. El botón **"Analizar texto"** muestra la vista previa.
2. La vista previa contiene:
   - **Carriles detectados:** cada uno se puede renombrar en línea o fusionar con otro desde un selector.
   - **Pasos:** n.º, ícono de tipo, título, carril (cambiable desde un selector), SLA, herramienta y la marca "rol inferido".
   - **Advertencias** del linter.
   - Botones **"Reemplazar diagrama"** (pide confirmación si el lienzo tiene nodos), **"Agregar al diagrama"** (ver 36.8-2), **"Volver a editar"** y **"Cancelar"**.
   - El modo IA (si está activo) usa la misma vista previa.
3. **Deshacer** sigue igual: una sola instantánea antes de aplicar.
4. Usa las clases móviles de `PST-122` (pantalla completa en celular).

### 36.5. "Salud PDF" refleja el Auditor (E)

`calculateProcessReadinessScore` suma dos controles:
- **Sin errores críticos del Auditor:** usa `runQualityAudit`, ya existente.
- **Sin advertencias de topología/BPMN:** compuertas sin etiqueta, ramas sin fin.

El indicador del encabezado muestra el primer problema en el tooltip. Al Auditor se le agrega la regla `ERR-TOP-005` ("el elemento no alcanza ningún fin"), para que los bucles sin salida también cuenten. Ver 36.8-5.

### 36.6. Tests (F)

`tests-client/textToBpmn.cases.test.ts` toma los 3 textos como fixtures y verifica lo indicado como ESPERADO en el pedido. Los títulos se comparan normalizados: "empieza con" verbo + sustantivo clave.

**Caso 1:**
- 7 carriles exactos, sin "En" ni "Fin";
- SAP en el paso 1 y 48 h en el paso 2;
- XOR "¿Monto > $500.000?": Sí → Autorizar compra → Solicitar cotizaciones; No → Solicitar cotizaciones;
- XOR "¿Alguna cotización cumple?" con No de vuelta a "Solicitar cotizaciones";
- AND de división y unión con "Emitir orden de compra" (Compras) y "Reservar fondos" (Tesorería);
- "Inspeccionar calidad" como Quality Checkpoint;
- XOR "¿Mercadería conforme?": No → Devolver al proveedor → Fin "Compra rechazada"; Sí → Registrar factura… → Fin "Compra cerrada".

**Caso 2:**
- inicio "Reclamo presentado por la web";
- 4 carriles;
- SLA de 5 días hábiles en "Emitir dictamen";
- No → "Notificar rechazo" → Fin "Expediente archivado";
- "correo electrónico" como herramienta de la última tarea;
- ningún título con "Luego", "Después del informe", "Cuando…" ni "Finalmente".

**Caso 3:**
- 4 carriles;
- "Controlar documentación" como Quality Checkpoint;
- XOR "¿Documentación completa?": No → Solicitar subsanación, que vuelve a "Recibir expediente";
- "Realizar inspección en campo" como SubProcess;
- XOR "¿Nivel de riesgo?" con salidas Bajo, Medio y Alto, y unión;
- Temporizador "10 días corridos";
- Fin "Expediente archivado".

**Casos borde:**
- texto vacío → `null` sin excepción;
- un solo paso → inicio, tarea y fin;
- rol inexistente → hereda y advierte;
- bucle a un paso inexistente → advertencia y la rama continúa;
- "Fin: X" sin tareas;
- sin herramienta en el texto → `itSystem` vacío.

**Unitarios por etapa:** infinitivo, conectores, rol, SLA, herramienta y pregunta afirmativa.

**Además:**
- `0` errores críticos de `runQualityAudit` y `0` superposiciones tras `autoLayoutProcessCanvas` en los 3 casos;
- los 4 tests actuales de `textToBpmn.test.ts` se revisan: los que esperan "Trámite rechazado" en toda rama negativa cambian, porque ese comportamiento es justamente el error 10;
- un script de precisión recalcula la tabla de 36.1 con el parser nuevo, y el resultado se anota en este plan.

**Modo IA:** tests con respuestas de Gemini simuladas: una válida, una con JSON inválido, una que no cumple el esquema y un error de red. En los tres últimos casos se usa el parser.

### 36.7. Modo IA opcional (B)

- `ai.ts` arma el pedido para el proxy ya existente `/api/ai/generate`; la clave sigue solo en el servidor. Usa:
  - instrucción de sistema BPMN en español;
  - `responseMimeType: application/json` y `responseSchema` estricto: lanes, nodes (type, title, lane, sla, tool) y edges (from, to, label).
- La respuesta se valida a mano (tipos permitidos, referencias de carril y nodo existentes, sin ciclos sin salida) y se convierte a la misma IR. Pasa por `build` y `lint`, y se muestra en la misma vista previa.
- **Bandera:** constante `TEXT_TO_BPMN_AI_ENABLED` más un interruptor "Usar IA (Gemini)" en el modal, visible solo si `hasGeminiAccess()` y apagado por defecto.
- **Fallback:** si hay error, tiempo agotado (25 s) o validación fallida, se usa el parser y aparece el aviso "La IA no devolvió un diagrama válido; se usó el analizador local".

### 36.7.1. Resultado de la entrega 1 (`PST-123`, 2026-12-03)

- **Implementado:**
  - `src/services/textToBpmn/` con las etapas de 36.2 (`lexicon`, `normalize`, `roles`, `action`, `attributes`, `flow`, `build`, `index`). Reemplaza a `textToBpmn.ts` con la misma firma de `buildDiagramFromText`, y suma `analyzeText`, que devuelve el diagrama intermedio y las advertencias para la vista previa.
  - **Auditor:** las compuertas de unión (2 o más entradas) ya no se marcan como "Compuerta con única salida".
  - **Carriles:** el encabezado no repite el nombre cuando el rol coincide ("Compras — Compras") y no completa "GDE" por defecto.
- **Tabla de precisión** (recalculada por `tests-client/textToBpmnCases.test.ts`):

  | Caso | Carriles | Tipos | Conexiones | Etiquetas |
  |---|---|---|---|---|
  | 1 (numerado) | antes 6/7 (+2) → **7/7 (+0)** | antes 12/19 (+4) → **19/19 (+0)** | antes 10/21 → **21/21 (+0)** | antes 0/6 → **6/6** |
  | 2 (prosa) | antes 2/4 (+3) → **4/4 (+0)** | antes 11/11 (+1) → **11/11 (+0)** | antes 9/10 → **10/10 (+0)** | antes 0/2 → **2/2** |
  | 3 (Rol: tarea) | antes 4/4 (+5) → **4/4 (+0)** | antes 11/15 (+1) → **15/15 (+0)** | antes 12/17 → **17/17 (+0)** | antes 0/5 → **5/5** |

  "Tipos" exige además el carril correcto en cada tarea. Los 3 casos dan 0 errores y 0 advertencias del Auditor, y 0 superposiciones tras Auto-Ordenar.
- **Tests:**
  - 25 nuevos: 3 casos × 2, 3 verificaciones de atributos, la tabla, 6 por etapa (infinitivo, conectores, rol, SLA/herramienta, preguntas, títulos) y 9 casos borde;
  - 2 tests anteriores actualizados: las salidas pasan a ser "Sí"/"No" y el título "Emitir dictamen";
  - total del cliente: 70.
- **Prueba de robustez:** 9 textos que no son fixtures (viñetas, prosa sin roles, punto y coma, "de lo contrario", "el sistema…", un texto de 5000 caracteres sin espacios). Ninguno produjo excepciones. Se corrigieron:
  - actores externos en minúscula ("El cliente envía…");
  - cierres sin objeto ("y se rechaza" → "Pedido rechazado");
  - "el sistema" en el título;
  - tope de 120 caracteres en títulos y nombres.
- **Pendiente para la entrega 2:** el modal sigue aplicando el diagrama directamente; la vista previa y la confirmación llegan con `PST-124`.

### 36.7.2. Resultado de la entrega 2 (`PST-124`, 2026-12-03)

- **Validación (`textToBpmn/lint.ts`):**
  - fusiona carriles alias y quita los carriles vacíos;
  - avisa si falta el inicio o hay más de uno, si hay elementos huérfanos o elementos desde los que no se llega a ningún fin, y si una decisión XOR tiene menos de 2 salidas o salidas sin etiqueta.
- **Ediciones de la vista previa:** `renameLane`, `mergeLanes` y `setNodeLane`. Devuelven copias, y asignar el carril de un paso a mano quita su aviso de "rol inferido".
- **Modal en dos pasos:**
  1. Texto o documento, con el botón "Analizar texto". Nada cambia en el lienzo en este paso.
  2. Vista previa:
     - resumen;
     - advertencias;
     - carriles editables (renombrar y "Fusionar con…");
     - pasos con número del texto, tipo, título, carril editable, SLA, herramienta, marca "rol inferido" y salidas de cada decisión;
     - botones "Volver a editar", "Agregar al diagrama" y "Reemplazar diagrama".

  En celular la vista previa ocupa la pantalla completa, con la barra de acciones fija al pie.
- **Reemplazar:** si el lienzo tiene figuras, pide una confirmación en línea ("Sí, reemplazar") que recuerda que se puede deshacer con Ctrl+Z.
- **Agregar (`applyGeneratedDiagram(..., 'append')`):**
  - el fragmento se ordena solo y se ubica a la derecha del contenido actual, sin mover lo existente;
  - reutiliza los carriles con el mismo nombre (alias incluidos) y agrega los nuevos al final;
  - si un carril existente necesita más alto, crece y lo de abajo baja en bloque;
  - los ids, los códigos (`TSK-07` sigue a `TSK-06`) y las conexiones son únicos;
  - si el lienzo no tiene franjas de carril dibujadas, el fragmento se agrega como bloque a la derecha.
- **Deshacer:** cada aplicación toma una sola instantánea, así que Ctrl+Z vuelve exactamente al estado anterior. El esquema JSON no cambia.
- **Tests:** 9 nuevos en `tests-client/textToBpmnPreview.test.ts`:
  - validación de alias, carriles vacíos y topología;
  - ediciones;
  - Reemplazar;
  - Agregar sobre un lienzo vacío, con carriles reutilizados, con carriles nuevos y sin franjas: sin mover lo existente, con ids y códigos únicos y sin superposiciones.

  Total del cliente: 79.
- **Prueba en navegador** (Edge, 1366×860 y 390×844) sobre el proyecto de ejemplo:
  - la vista previa muestra 2 carriles, 7 pasos y 0 advertencias, sin desborde horizontal;
  - el carril renombrado se reutiliza al agregar;
  - Agregar suma 7 figuras (38 → 45) y Ctrl+Z vuelve a 38;
  - Reemplazar pide confirmación y deja 7;
  - 0 errores en la consola.

### 36.7.3. Resultado de la entrega 3 (`PST-125`, 2026-12-03)

- **Auditor, regla `ERR-TOP-005` "Bucle sin salida" (crítica):** detecta los elementos desde los que no se llega a ningún Evento de Fin.
  - Se informa una sola vez por diagrama y la descripción enumera los elementos atrapados.
  - Las ramas muertas cuentan como salida porque ya las informa `ERR-TOP-004`, así un mismo error no resta dos veces.
  - Solo se evalúa si existe algún fin; si no hay ninguno, ya lo informa `ERR-TOP-002`.
- **Salud PDF:** pasa de 6 a 8 controles.
  - **Nuevo 1, sin errores críticos del Auditor.** Va primero, así que el tooltip muestra "Corrige en el Auditor: <primer error> (+N)".
  - **Nuevo 2, sin advertencias de topología o BPMN.** Cubre compuertas sin etiquetas o con una sola salida y el inicio con entradas.
  - **Tope:** con un error crítico, el puntaje no supera 60 %.
  - **Color del indicador:** verde desde 80 %, ámbar desde 50 % y rojo por debajo.
- **Impacto en los proyectos de ejemplo:**
  - "Gestión de Actas" sigue en 100 %;
  - "WiseCX Soporte" baja a 88 % por 2 compuertas XOR sin etiquetas, un problema real que antes no se reflejaba.
- **Tests:** 8 nuevos en `tests-client/readinessScore.test.ts`:
  - bucle sin salida (una sola vez), bucle con salida (no se marca), rama muerta sin duplicar, proyectos de ejemplo sin falsos positivos;
  - los 3 casos generados al 100 %, tope de 60 % con error crítico, descuento por decisión sin etiquetas, proyecto nulo.

  Total del cliente: 87.

### 36.7.4. Resultado de la entrega 4 (`PST-126`, 2026-12-03)

- **`textToBpmn/ai.ts`:**
  - `generateDraftWithAi(texto, catálogo)` llama a Gemini por el servidor (`/api/ai/generate`, la clave nunca llega al navegador) con `responseMimeType: application/json` y un `responseSchema` estricto:
    - carriles;
    - nodos con id, tipo permitido, título, carril, paso, frase de origen, plazo y herramienta;
    - conexiones con etiqueta.
  - El prompt fija las mismas reglas del analizador (infinitivo, preguntas afirmativas, Sí/No, uniones, bucles, sin roles inventados) y pasa los nombres del catálogo de roles.
- **Validación manual (`aiJsonToDraft`):**
  - **Rechaza:** estructura incompleta, tipos no permitidos, ids repetidos, tareas sin título, referencias a nodos inexistentes, falta de inicio o fin, nodos sueltos y bucles sin salida.
  - **Corrige:**
    - fusiona alias de carriles y normaliza con el catálogo;
    - asigna el carril del predecesor a los nodos con carril desconocido, con aviso "rol inferido";
    - descarta conexiones duplicadas y autoconexiones;
    - marca los bucles;
    - convierte el plazo al formato del proyecto.
  - El resultado es el mismo diagrama intermedio del analizador local: pasa por la misma validación y la misma vista previa.
- **Bandera:** `TEXT_TO_BPMN_AI_ENABLED`. El interruptor "Usar IA (Gemini)" solo aparece si el servidor tiene la IA configurada y arranca apagado. La vista previa indica el origen: "Generado con IA (Gemini)" o "Analizador local".
- **Fallback:** ante un error del servicio, un tiempo agotado (25 s), una respuesta cortada, vacía o que no es JSON, o un diagrama incoherente, se usa el analizador local. Aparece el aviso "La IA no devolvió un diagrama válido (motivo); se usó el analizador local".
- **Tests:** 21 nuevos en `tests-client/textToBpmnAi.test.ts`, con respuestas simuladas:
  - conversión completa (0 errores del Auditor) y catálogo;
  - 10 rechazos;
  - payload con esquema y JSON envuelto en ```;
  - 5 fallbacks, tiempo agotado y texto vacío.

  Total del cliente: 108.
- **Prueba en navegador:** con la IA simulada como disponible y el servicio devolviendo error, el interruptor aparece apagado, el botón muestra "Analizando con IA…" y la vista previa sale del analizador local con el aviso. Hubo 1 llamada y 0 errores en la consola. No se probó contra Gemini real porque el entorno local no tiene clave.

### 36.8. Decisiones a confirmar antes de implementar

1. **Temporizador:** no existe un evento intermedio de temporizador en el esquema. Se usaría el tipo `TimerBoundaryEvent` ya existente como nodo dentro del flujo (los proyectos de ejemplo ya lo usan así), sin tipos nuevos. *Recomendado: sí.*
2. **"Agregar al diagrama"** (los carriles son franjas horizontales y "Auto-Ordenar" reacomoda todo el lienzo):
   - el fragmento se ubica a la derecha del contenido actual, sin mover los nodos existentes;
   - los carriles con el mismo nombre se reutilizan y los nuevos se agregan abajo;
   - el fragmento **no** se conecta solo al flujo existente (queda con su propio inicio y fin para que el usuario lo enlace).

   *Recomendado: así.* Alternativa: agregar y ejecutar Auto-Ordenar sobre todo el lienzo.
3. **Fin del flujo principal cuando el texto no lo nombra:** usar el participio de la última tarea ("Resolución notificada") y, si no se puede, "Fin del proceso". *Recomendado: sí* (hoy es "Fin del procedimiento").
4. **Rol y sistema del carril:**
   - el rol del carril es el texto detectado (el carril "Jefe de Área" tiene rol "Jefe de Área"); se deja de inventar "Responsable de…" y "Analista…";
   - sistema del carril vacío salvo coincidencia con el catálogo.

   *Recomendado: sí.*
5. **Salud PDF:**
   - pasa de 6 a 8 controles (36.5);
   - con algún error crítico del Auditor, el puntaje queda topeado en 60 % y el indicador en ámbar o rojo.

   *Recomendado: sí.*
6. **Edición en la vista previa:** carriles (renombrar o fusionar) y carril de cada paso. El tipo y el título se corrigen luego en el lienzo. *Recomendado: sí*, para no duplicar el panel de Propiedades.
7. **Alcance y expectativa:** el parser sigue siendo de reglas, en español. Se exige 100 % en los 3 casos y en los casos borde. Textos con estructuras muy distintas pueden necesitar ajustes; las advertencias de la vista previa indican dónde. Conviene sumar más textos reales como fixtures a futuro.
8. **Entregas:** un commit y push por entrega, con la versión `3.4.0` al final:

   | Entrega | Historia | Contenido |
   |---|---|---|
   | 1 | `PST-123` | Pipeline A + tests de los 3 casos y casos borde + tabla de precisión |
   | 2 | `PST-124` | Linter C + vista previa D + Reemplazar/Agregar con confirmación |
   | 3 | `PST-125` | Salud PDF E + regla `ERR-TOP-005` |
   | 4 | `PST-126` | Modo IA B con bandera, validación y fallback |

   *Recomendado: sí.*

---

## 37. Pantalla "Comandos de Carga" en el generador Texto a BPMN (`PST-127`)

**Fecha de propuesta:** 2026-12-03  
**Estado:** Implementado / Producción (2026-12-03).

### 37.6. Resultado de la implementación (`PST-127`, 2026-12-03)

- **Implementado:**
  - `src/services/textToBpmn/commandsCatalog.ts` y re-exportación en `src/services/textToBpmn/index.ts`: catálogo tipado con las 5 reglas de oro, los 13 comandos con plantilla `[ ]` y ejemplo `{ }`, el ejemplo práctico integrador de 14 pasos y el helper `stripExampleBraces`.
  - `src/components/modals/TextToBpmnCommandsView.tsx`: pantalla **Comandos de Carga** con leyenda de formatos `[ ]` / `{ }`, buscador y filtro por categoría, resaltado de tokens, copia/inserción de plantillas y carga directa del ejemplo integrador limpio en el editor.
  - `src/components/modals/TextToDiagramModal.tsx`: botón **"Comandos de Carga"** en el Paso 1 preservando todo el contenido del editor al volver.
  - `scripts/generate-user-stories.cjs` y `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`: historia `PST-127` registrada.
- **Verificación:**
  - `npm test`: **22 archivos / 185 tests en verde**, incluidos los 3 nuevos en `tests-client/textToBpmnCommands.test.ts` (verifica 13 comandos, `stripExampleBraces` y que el ejemplo integrador genera los 10 tipos BPMN, bucle, SLAs, herramientas y **0 advertencias**).
  - `npm run build`: `tsc`, `tsc -p tsconfig.server.json`, `vite build`, `check-bundle.cjs` y generación del Excel exitosos sin errores.

### 37.1. Objetivo

Incorporar dentro del modal **"Texto a BPMN"** (`TextToDiagramModal.tsx`) una opción visible llamada **"Comandos de Carga"** que abra una pantalla dedicada de referencia rápida. Desde esa pantalla el usuario podrá consultar todos los comandos soportados por el analizador local y la IA integrada (Gemini), junto con las reglas de redacción, el formato de plantilla con campos a completar encerrados entre `[ ]`, el ejemplo de cada comando con los valores completados entre `{ }`, y un ejemplo práctico integrador de punta a punta.

### 37.2. Alcance y diseño funcional

1. **Punto de acceso en "Texto a BPMN":**
   - En el Paso 1 del modal (`Generador de Diagramas BPMN desde Texto`), agregar un botón destacado **"Comandos de Carga"** (con ícono de guía/comandos) en la cabecera o junto al encabezado del campo de texto.
   - Al navegar hacia "Comandos de Carga" y regresar mediante **"Volver al editor"**, se preserva intacto todo el estado actual del formulario (`customTitle`, `inputText`, `loadedFileName`, `useAi`).

2. **Pantalla "Comandos de Carga" (vista dedicada dentro del modal):**
   - **Encabezado propio**: título *"Comandos de Carga — Guía de Texto a BPMN"*, subtítulo explicativo y botón **"Volver al editor"** en la barra inferior fija (manteniendo consistencia con el Paso 2 de Vista Previa y soporte móvil responsive sin desborde horizontal).
   - **Leyenda de formatos y reglas de oro**:
     - Convención visual explícita: los bloques **`[campo]`** indican las partes que el usuario debe completar en la plantilla; los bloques **`{valor}`** indican esas mismas partes ya completadas en cada ejemplo (aclarando que al cargar el texto real no se escriben las llaves `{ }`).
     - Resumen compacto de las 5 reglas de oro (un paso numerado por línea, consistencia de roles en Mayúscula Inicial, acciones breves en 3.ª persona, un cambio de flujo por línea, herramientas y plazos al final).
   - **Filtro / búsqueda rápida**: campo de búsqueda instantánea y/o pestañas por categoría (*Estructura*, *Tareas y Eventos*, *Decisiones y Flujo*, *Atributos*) para localizar rápidamente cualquier comando (ej. `paralelo`, `bucle`, `SLA`, `SAP`, `subproceso`).
   - **Tarjetas de comandos (13 comandos cubiertos)**:
     1. Inicio del proceso (`StartEvent` — `INI`)
     2. Tarea de usuario (`UserTask` — `TSK`)
     3. Herramientas / sistemas IT y plazos SLA (`attributes`)
     4. Punto de control de calidad (`QualityCheckpointEvent` — `QCP`)
     5. Tarea automática / de sistema (`ServiceTask` — `SRV`)
     6. Tarea manual física (`ManualTask` — `MNL`)
     7. Subproceso (`SubProcess` — `SUB`)
     8. Temporizador / espera (`TimerBoundaryEvent` — `TMR`)
     9. Decisión binaria — 2 vías (`ExclusiveGateway` — `GTW`)
     10. Decisión múltiple — N vías (`ExclusiveGateway` — `GTW` + unión)
     11. Bucle / retorno a paso anterior (`loop`)
     12. Tareas en paralelo (`ParallelGateway` — `PAR` apertura y cierre)
     13. Cierre en rama y Fin del proceso (`EndEvent` — `FIN`)
   - **Contenido de cada tarjeta**:
     - Badge del tipo BPMN con ícono y prefijo (`INI`, `TSK`, `QCP`, `SRV`, `MNL`, `SUB`, `TMR`, `GTW`, `PAR`, `FIN`).
     - **Formato / plantilla** con resaltado visual diferenciado para cada segmento `[...]`.
     - **Ejemplo práctico del comando** con resaltado visual diferenciado para cada segmento `{...}`.
     - **Palabras clave admitidas / notas breves** (verbos de calidad, comparadores, herramientas reconocidas, unidades de plazo).
     - Acciones rápidas por tarjeta: **Copiar plantilla** y **Agregar al editor** (inserta la plantilla o ejemplo limpio al final del texto del usuario y notifica confirmación).
   - **Sección "Ejemplo práctico integrador"**:
     - Proceso completo de 14 pasos aplicando los 13 comandos con los segmentos completados encerrados entre `{ }` y resaltados visualmente.
     - Botones **"Copiar ejemplo"** (listo para pegar sin `{ }`) y **"Cargar ejemplo en el editor"** (vuelca el ejemplo limpio sin `{ }` en el editor y vuelve al Paso 1 para probar *"Analizar texto"* en un clic).

### 37.3. Arquitectura y archivos a crear / modificar

| Archivo | Acción | Responsabilidad |
|---|---|---|
| `src/services/textToBpmn/commandsCatalog.ts` | Crear | Catálogo tipado y puro con reglas de oro, los 13 comandos (`id`, `category`, `title`, `nodeType`, `prefix`, `template`, `example`, `keywords`, `tip`), ejemplo práctico integrador y helper `stripExampleBraces(text)` para obtener texto limpio sin `{ }`. |
| `src/services/textToBpmn/index.ts` | Modificar | Re-exportar `commandsCatalog.ts` (`TEXT_TO_BPMN_COMMANDS`, `TEXT_TO_BPMN_FULL_EXAMPLE`, `stripExampleBraces`, tipos). |
| `src/components/modals/TextToBpmnCommandsView.tsx` | Crear | Componente presentacional de la pantalla "Comandos de Carga" (leyenda de formatos `[ ]` / `{ }`, buscador y filtro por categoría, resaltador de tokens `[...]` y `{...}`, tarjetas de comandos y bloque de ejemplo integrador con acciones rápidas). |
| `src/components/modals/TextToDiagramModal.tsx` | Modificar | Agregar el botón **"Comandos de Carga"** en el Paso 1 y conmutar hacia `TextToBpmnCommandsView` preservando el estado del formulario; conectar callbacks de *"Volver al editor"*, *"Agregar al editor"* y *"Cargar ejemplo en el editor"*. |
| `tests-client/textToBpmnCommands.test.ts` | Crear | Tests unitarios que validan el catálogo: integridad de marcadores `[ ]` y `{ }`, limpieza de llaves y verificación con `analyzeText(...)` de que el ejemplo integrador genera los 10 tipos BPMN (`StartEvent`, `UserTask`, `ServiceTask`, `ManualTask`, `QualityCheckpointEvent`, `SubProcess`, `TimerBoundaryEvent`, `ExclusiveGateway`, `ParallelGateway`, `EndEvent`), bucles, SLAs, herramientas y **0 advertencias**. |
| `scripts/generate-user-stories.cjs` y `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` | Modificar | Registrar la historia de usuario `PST-127` y regenerar el Excel durante `npm run build`. |

### 37.4. Criterios de aceptación y verificación

1. En el modal **"Texto a BPMN"** existe un botón claramente rotulado **"Comandos de Carga"**.
2. Al hacer clic, se muestra la pantalla con las reglas de redacción, los 13 comandos con sus formatos (`[ ]`), sus ejemplos individuales (`{ }`) y el ejemplo práctico integrador (`{ }`).
3. Al volver al editor no se pierde el texto ni el título que el usuario ya hubiera escrito.
4. Al usar **"Cargar ejemplo en el editor"** y luego **"Analizar texto"**, el generador local produce un diagrama válido con **0 advertencias** y todos los tipos BPMN representados.
5. `npm test` y `npm run build` pasan sin errores, el archivo `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx` incluye `PST-127`, y no hay desbordes visuales en desktop ni móvil.

### 37.5. Puntos a confirmar antes de implementar

1. **Botones de acción rápida ("Agregar al editor" / "Cargar ejemplo en el editor"):** además de consultar y leer los comandos, ¿querés incluir estos botones para cargar un comando o el ejemplo completo directamente en el campo de texto (ya sin llaves `{ }`)? *Recomendado: sí.*
2. **Ubicación del botón "Comandos de Carga":** colocarlo en el Paso 1 del modal "Texto a BPMN" junto al título/label del editor de pasos (visible siempre apenas se abre el modal). *Recomendado: sí.*
3. **Resaltado visual de `[ ]` y `{ }`:** mostrar literalmente los corchetes `[...]` en las plantillas y las llaves `{...}` en los ejemplos, además de estilizarlos con color distintivo para lectura rápida. *Recomendado: sí.*

---

## 38. Política obligatoria de versionado semántico por cambio y Release `3.5.0` (`PST-127`)

**Fecha de propuesta:** 2026-12-03  
**Estado:** Implementado / Producción (`V 03.05.00`, 2026-12-03).

### 38.1. Objetivo

1. Formalizar como regla permanente del proyecto que **todo cambio implementado debe registrarse en la aplicación con una nueva versión semántica (SemVer `Mayor.Menor.Parche`)** según la naturaleza del cambio.
2. Registrar el release correspondiente a **`PST-127`** (pantalla **"Comandos de Carga"** en *Texto a BPMN*) como versión **`3.5.0`** (`V 03.05.00`) —nueva funcionalidad retrocompatible (`feat`)—, sincronizando todos los puntos de versión del repositorio.

### 38.2. Criterio SemVer obligatorio por tipo de cambio

| Incremento | Formato | Cuándo aplica |
|---|---|---|
| **Mayor (`MAJOR`)** | `X.0.0` | Cambios incompatibles con versiones anteriores, rediseños mayores de arquitectura o cambios disruptivos en el esquema JSON/DB. |
| **Menor (`MINOR`)** | `x.Y.0` | Nuevas funcionalidades retrocompatibles (`feat`), nuevas pantallas, módulos o capacidades visibles para el usuario (como `PST-127`). |
| **Parche (`PATCH`)** | `x.y.Z` | Correcciones de errores (`fix`), ajustes visuales menores, mejoras de textos, rendimiento o refactors internos sin nueva funcionalidad. |

### 38.3. Archivos a modificar

| Archivo | Cambio |
|---|---|
| `src/constants/version.ts` | Actualizar `APP_VERSION` de `'3.4.0'` a `'3.5.0'` (`V 03.05.00`). |
| `package.json` | Actualizar `"version": "3.5.0"`. |
| `package-lock.json` | Actualizar las referencias de versión raíz (`"version": "3.5.0"`). |
| `CHANGELOG.md` | Agregar entrada de la versión `3.5.0 – Pantalla "Comandos de Carga" en Texto a BPMN (2026-12-03) · PST-127`. |
| `AGENTS.md` | Incorporar la **Directiva 4: Versionado Semántico Obligatorio tras Cada Cambio** (criterio `MAJOR` / `MINOR` / `PATCH` y archivos a sincronizar). |
| `.agents/rules/directivas.md` | Incorporar la regla #4 de versionado semántico obligatorio en sintonía con `AGENTS.md`. |

### 38.4. Verificación y publicación

1. Ejecutar `npm run build` (`tsc`, `tsc -p tsconfig.server.json`, `vite build`, `check-bundle.cjs` y `generate-user-stories.cjs`).
2. Ejecutar `npm test` para confirmar que los 185 tests siguen en verde.
3. Realizar `git add -A`, commit (`chore(release): versión 3.5.0 - Comandos de Carga y regla de versionado obligatorio (PST-127)`) y `git push origin main`.

### 38.5. Punto a confirmar antes de implementar

- **Número de versión para `PST-127`:** al tratarse de una nueva funcionalidad retrocompatible (`feat`, nueva pantalla dentro de *Texto a BPMN*), se propone **`3.5.0`** (`V 03.05.00`). Si preferís registrarlo como parche **`3.4.1`** (`V 03.04.01`), indicalo y ajustamos el número antes de ejecutar.

---

## 39. Hoja de Ruta Técnica: Módulo Independiente de Organigramas Organizacionales (`PST-128` a `PST-132`)

> **Estado:** ✅ Implementado / Producción (`V 03.06.00` – 2026-12-09). Migración `007_org_charts.sql` aplicada en Neon.
> **Restricción clave de diseño:** **Organigramas** es un módulo independiente de **Proyectos**. Un usuario puede crear y gestionar organigramas sin tener procesos, y puede modelar procesos sin vincular ningún organigrama. La conexión entre ambos es **opcional**.

### 39.1. Objetivo y Alcance Funcional

1. **Módulo propio de Organigramas por oficina/área:**
   - Permite crear, editar, duplicar, versionar/aprobar, exportar y eliminar **organigramas independientes** de distintas oficinas o dependencias de una organización (ej. *Organigrama General*, *Dirección de Asuntos Jurídicos*, *Mesa de Entradas*, *Dirección de Administración*).
   - Cada organigrama tiene su propio listado (**Panel de Organigramas**), separado del Dashboard de **Proyectos**, con acceso directo desde la barra superior (**Proyectos** | **Organigramas**).
2. **Editor visual jerárquico dedicado (no BPMN):**
   - Nodos organizacionales (`OrgUnitNode`): **Dirección / Gerencia**, **Departamento**, **Oficina / Sección**, **Puesto / Cargo** y **Asesoría / Staff** (conexión punteada lateral).
   - Atributos por unidad/cargo: código interno (`UO-01`, `CRG-02`), nombre de oficina/cargo, titular o responsable, dotación (`headcount`), descripción de funciones, color institucional y enlace opcional a un **sub-organigrama detallado** (para navegar desde una dirección del organigrama general hacia el organigrama interno de esa oficina).
   - **Auto-ordenamiento jerárquico automático** (orientación vertical **Arriba → Abajo** o horizontal **Izquierda → Derecha**) sin superposiciones.
3. **Conexión opcional con Proyectos (bidireccional y sin acoplamiento obligatorio):**
   - **Desde Proyectos hacia Organigramas:** un proyecto puede asociarse opcionalmente a uno o más organigramas (`linkedOrgChartId`) y vincular cada **Carril / Swimlane** (`LaneDefinition.orgNodeId`) con una oficina o cargo concreto del organigrama (autocompletando área, rol y color al crear o editar el carril).
   - **Desde Organigramas hacia Proyectos:** al seleccionar una oficina/nodo en el organigrama, un panel lateral muestra en tiempo real los **procesos vinculados a esa oficina** (con acceso rápido para abrir el diagrama BPMN correspondiente), siempre respetando los permisos de lectura que el usuario tenga sobre esos proyectos.
   - **Independencia total:** si no se vincula ningún organigrama, los proyectos funcionan exactamente igual que hoy (sin campos obligatorios ni migración destructiva).

### 39.2. Modelo de Datos y Esquema de Base de Datos

#### A. Nuevos tipos en cliente (`src/types/orgChart.ts`)
- `OrgUnitKind = 'EXECUTIVE' | 'MANAGEMENT' | 'DEPARTMENT' | 'OFFICE' | 'POSITION' | 'STAFF'`
- `OrgChartNode`:
  - `id: string`
  - `code: string` (ej. `UO-01`, `STF-01`, correlativo)
  - `name: string` (nombre de la oficina / unidad / cargo)
  - `roleTitle?: string` (cargo formal si difiere del nombre de oficina)
  - `holderName?: string` (persona titular opcional)
  - `unitKind: OrgUnitKind`
  - `parentId: string | null` (jerarquía lógica; `null` para la raíz o nodos independientes)
  - `isStaff?: boolean` (si es unidad asesora/staff con línea punteada lateral bajo el padre)
  - `headcount?: number` (dotación estimada)
  - `colorHex?: string`
  - `description?: string`
  - `linkedOrgChartId?: string` (opcional: salto al organigrama específico de esta oficina)
  - `position: { x: number; y: number }`
- `OrgChartFile`:
  - `schemaVersion: '1.0.0'`
  - `id: string` (UUID estable asignado por servidor)
  - `code: string` (correlativo único `ORG-0001`, `ORG-0002`...)
  - `title: string`
  - `organizationName: string`
  - `scopeUnit: string` (oficina o jurisdicción que representa)
  - `layoutDirection: 'TB' | 'LR'`
  - `version: string`, `status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'EFFECTIVE'`
  - `authorName: string`, `ownerUserId?: string | null`
  - `createdAt: string`, `updatedAt: string`
  - `nodes: OrgChartNode[]`

#### B. Extensiones opcionales y retrocompatibles en Proyectos
- En `src/types/project.ts` (`ProcessProjectFile`):
  - `linkedOrgChartId?: string` (opcional)
- En `src/types/process.ts` (`LaneDefinition`):
  - `orgChartId?: string`
  - `orgNodeId?: string`
  - `orgNodeCode?: string`
  - `orgNodeName?: string`
- Los JSON existentes y la exportación/importación siguen siendo 100 % válidos sin cambios.

#### C. Migración de Base de Datos (`db/migrations/007_org_charts.sql`)
- Mantiene la arquitectura de seguridad de ProcesStudio (rol `processtudio_app` sin DDL, RLS habilitado y auditoría en `audit_logs`):
  - **`org_charts`**: `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `code VARCHAR(50) NOT NULL UNIQUE`, `title VARCHAR(200) NOT NULL`, `organization_name VARCHAR(200) NOT NULL DEFAULT ''`, `scope_unit VARCHAR(160) NOT NULL DEFAULT ''`, `status VARCHAR(25) NOT NULL DEFAULT 'DRAFT'`, `version VARCHAR(25) NOT NULL DEFAULT '1.0'`, `node_count SMALLINT NOT NULL DEFAULT 0`, `owner_user_id UUID NULL`, `author_name VARCHAR(150) NOT NULL DEFAULT ''`, `chart_data JSONB NOT NULL`, `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`.
  - **`org_chart_members`**: `(org_chart_id UUID REFERENCES org_charts(id) ON DELETE CASCADE, user_id UUID NOT NULL, permission_level VARCHAR(20) CHECK (permission_level IN ('READ_ONLY', 'EDITOR')), assigned_by UUID NULL, assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (org_chart_id, user_id))`.
  - Permisos explícitos `GRANT SELECT, INSERT, UPDATE, DELETE ON org_charts, org_chart_members TO processtudio_app;`.
  - Se actualiza también `scripts/neon_schema.sql` para mantener consistencia en entornos nuevos y tests con PGlite.

### 39.3. Backend API (dentro de `api/index.ts` / `server/`)

Respetando el límite de 1 función serverless del plan Vercel Hobby, las rutas se registran en `server/app.ts` dentro de un nuevo módulo `server/routes/orgCharts.ts`:
- `GET /api/org-charts`: lista resúmenes de organigramas accesibles para el usuario actual (con `nodeCount`, `ownerUserId`, `myPermission`).
- `GET /api/org-charts/:id`: devuelve el `OrgChartFile` completo.
- `POST /api/org-charts`: crea un organigrama nuevo, asigna código correlativo `ORG-XXXX` en servidor y registra propietario.
- `PUT /api/org-charts/:id`: guarda cambios validando permiso de `EDITOR` / propietario / `ADMIN` y registra evento en `audit_logs`.
- `POST /api/org-charts/:id/duplicate`: clona un organigrama existente con nuevo UUID y nuevo código `ORG-XXXX`.
- `DELETE /api/org-charts/:id`: elimina el organigrama (reservado a propietario o `ADMIN`).
- `GET / PUT / DELETE /api/org-charts/:id/members`: gestión de participantes (reutilizando las reglas de propietario fijo y protección del último editor de Fase 2).
- `GET /api/org-charts/:id/linked-projects`: devuelve los proyectos visibles para el usuario que referencian este `orgChartId` (por `linkedOrgChartId` o por `lane.orgChartId`), agrupados por `orgNodeId`.

### 39.4. Arquitectura Frontend y Experiencia de Usuario

1. **Permisos y Navegación (`src/types/auth.ts`, `src/store/useUiStore.ts`, `src/components/layout/Header.tsx`, `MobileNavDrawer.tsx`):**
   - Nuevo permiso modular `ORG_CHARTS` en `SystemModuleKey` (configurable por usuario en la Consola de Administración, habilitado por defecto para `ADMIN` y configurable para `USER`).
   - Nuevas vistas de primer nivel en `ActiveView`: `'ORG_DASHBOARD'` y `'ORG_EDITOR'`.
   - En el Header principal (y en el menú móvil), pestaña/botón **"Organigramas"** independiente junto a **"Proyectos"**, accesible en cualquier momento sin necesidad de tener un proyecto abierto.
2. **Panel de Organigramas (`src/components/orgchart/OrgChartDashboard.tsx`):**
   - Buscador por nombre, código (`ORG-XXXX`), organización u oficina.
   - Tarjetas con: código, título, organización/oficina, cantidad de unidades, versión/estado, procesos vinculados y acciones (**Abrir**, **Duplicar**, **Participantes**, **Exportar JSON**, **Eliminar**).
   - Modal **"Nuevo Organigrama"** (`NewOrgChartModal.tsx`) con 3 modos de arranque:
     1. *En blanco* (un nodo raíz listo para editar).
     2. *Plantilla jerárquica estándar* (Dirección + 3 Departamentos + Asesoría/Staff).
     3. *Importar desde Catálogo Maestro de Unidades (`ORG_UNITS`)* para aprovechar áreas ya cargadas en la organización si existen.
3. **Editor Visual de Organigramas (`src/components/orgchart/OrgChartEditor.tsx` + `OrgUnitNode.tsx`):**
   - Basado en `@xyflow/react` con `ReactFlowProvider` propio, minimapa, controles de zoom, ajuste de vista y soporte responsive móvil/tablet.
   - **Tarjetas `OrgUnitNode`:** muestran código (`UO-01`), badge de tipo de unidad, nombre de oficina/cargo, titular, dotación, banda de color jerárquica, indicador de sub-organigrama enlazado y contador de procesos vinculados.
   - **Edición estructurada sin frustración geométrica:**
     - Al seleccionar un nodo: acciones rápidas **"+ Subordinado"**, **"+ Asesor / Staff"**, **"+ Par"**, **"Cambiar superior"** y **"Eliminar rama"** (con confirmación si tiene hijos).
     - **Auto-Layout jerárquico puro (`src/services/orgChartLayout.ts`):** algoritmo determinista de árbol que calcula subárboles centrados, ubica nodos *Staff* lateralmente con aristas punteadas bajo su superior y permite alternar entre vista **Vertical (`TB`)** y **Horizontal (`LR`)** en 1 clic sin superposiciones.
   - **Panel lateral de propiedades del Organigrama (`OrgChartPropertiesPanel.tsx`):**
     - **Ficha de la unidad seleccionada:** nombre, código, tipo, cargo, titular, dotación, descripción, color, vínculo a sub-organigrama (`linkedOrgChartId`).
     - **Procesos vinculados:** lista las actividades/carriles de proyectos conectados a esa oficina; al hacer clic en uno, permite abrir directamente ese proyecto en el Lienzo BPMN.
   - **Exportación del organigrama:** descarga en **PNG de alta resolución** (reutilizando `html-to-image` + `pngMetadata.ts` a 300 ppp) y **JSON** portable (con opción de importar JSON).
4. **Conexión opcional desde Proyectos:**
   - **En `EditProjectModal` / `NewProjectModal` (opcional):** selector *"Organigrama de referencia"* (`Ninguno` por defecto).
   - **En `ManageLanesModal` y `PropertiesPanel` (carriles):** botón opcional **"Vincular desde Organigrama"** que abre un selector jerárquico de oficinas/cargos del organigrama elegido (o de cualquier organigrama disponible) para completar nombre del carril, rol responsable y color, guardando `orgChartId` y `orgNodeId`.
   - **Indicador no intrusivo de desactualización:** si el nombre de la oficina vinculada cambió en el organigrama, en el carril se muestra un aviso con opción manual *"Actualizar nombre desde organigrama"* (nunca sobrescribe proyectos aprobados automáticamente).

### 39.5. Plan de Entregas Incrementales (`PST-128` a `PST-132`)

| Entrega | Historia | Alcance |
|---|---|---|
| **1** | `PST-128` | **Base de datos, Backend y Modelo:** migración `007_org_charts.sql`, `neon_schema.sql`, `src/types/orgChart.ts`, `server/routes/orgCharts.ts`, registro en `server/app.ts` y tests en `tests/org-charts.test.ts` (CRUD, códigos `ORG-XXXX`, permisos, miembros y auditoría). |
| **2** | `PST-129` | **Motor de Layout, Store y Dashboard:** módulo puro `src/services/orgChartLayout.ts` (árbol `TB`/`LR` + staff sin superposiciones) + tests en `tests-client/orgChartLayout.test.ts`, `orgChartService.ts`, `useOrgChartStore.ts`, permiso `ORG_CHARTS`, navegación en `Header.tsx` y `OrgChartDashboard.tsx` + `NewOrgChartModal.tsx`. |
| **3** | `PST-130` | **Editor Visual y Exportación:** `OrgChartEditor.tsx`, `OrgUnitNode.tsx`, `OrgChartPropertiesPanel.tsx`, acciones de agregar subordinado/staff/par, reasignar superior, salto a sub-organigrama de oficina y exportación PNG 300 ppp / JSON. |
| **4** | `PST-131` | **Vinculación Opcional con Proyectos:** campos opcionales en `project.ts` y `process.ts`, selector en `ManageLanesModal.tsx` / `PropertiesPanel.tsx` / `EditProjectModal.tsx`, endpoint y panel de "Procesos vinculados" en el editor de organigramas, e importación inicial desde Catálogo `ORG_UNITS`. |
| **5** | `PST-132` | **Pruebas integrales, QA responsive y Release:** verificación E2E en navegador (`dev:local`), suite completa (`npm test` + `npm run build`), actualización de Excel de historias, `CHANGELOG.md` y publicación con versión SemVer. |

### 39.6. Riesgos y Cuidados Técnicos

- **Despliegue de migración `007`:** al agregar tablas nuevas (`org_charts`, `org_chart_members`), la migración `007_org_charts.sql` deberá ejecutarse en Neon **antes** de promover el código de la Entrega 1 a producción (igual que se hizo en Fase 1 y Fase 2).
- **Límite de Vercel Hobby:** toda la API nueva debe quedar dentro de `api/index.ts` vía `server/routes/orgCharts.ts`, sin crear archivos serverless adicionales en `api/`.
- **Cero regresión en Proyectos:** los campos de vínculo en `ProcessProjectFile` y `LaneDefinition` son estrictamente opcionales; ningún servicio actual (`sipocEngine`, `raciCalculator`, `qualityLinter`, `processSimulator`, `textToBpmn`) exige organigrama.
- **Ciclos al reasignar superior:** al cambiar el `parentId` de un nodo, una validación pura en `orgChartLayout.ts` debe impedir mover una oficina dentro de su propio subárbol descendiente.

### 39.7. Decisiones a Confirmar Antes de Empezar la Entrega 1

1. **Visibilidad por defecto de los organigramas:** ¿querés que los organigramas creados sean **visibles en modo lectura para todos los usuarios habilitados en `ORG_CHARTS`** (y solo los editores/propietario/ADMIN puedan modificarlos), o preferís **privacidad por participante** igual que en Proyectos (un usuario común solo ve los organigramas donde fue agregado)?
   *Recomendado:* visibilidad de lectura compartida dentro de la organización para organigramas en estado `APPROVED` / `EFFECTIVE` (o todos, con edición restringida a propietario/editores/ADMIN), porque la estructura orgánica suele ser referencia común para todos los analistas.
2. **Importación desde Catálogo Maestro (`ORG_UNITS`):** ¿incluimos la opción de generar un organigrama inicial desde el Catálogo de Unidades Organizativas existente como punto de partida opcional?
   *Recomendado:* sí (copia inicial desacoplada, sin romper la independencia).
3. **Navegación jerárquica entre organigramas (Macro → Oficina):** ¿incluimos en cada nodo la propiedad opcional *"Sub-organigrama de detalle"* para saltar con un clic desde una gerencia del organigrama general hacia el organigrama específico de esa oficina?
   *Recomendado:* sí.
4. **Versión SemVer al completar el módulo:** siendo una nueva capacidad mayor totalmente retrocompatible con proyectos existentes, ¿lo planificamos como **`3.6.0`** (`MINOR`) o preferís **`4.0.0`** (`MAJOR`)?
   *Recomendado:* `3.6.0` (según la regla SemVer de `AGENTS.md`: `MINOR` para nuevas funcionalidades/módulos retrocompatibles).

---

## 40. Hoja de Ruta Técnica: Ajuste de Jerarquía Visual en Tarjetas de Organigrama (`PST-133`)

> **Estado:** ✅ Implementado / Producción (`V 03.06.01` – 2026-12-09).
> **Tipo de cambio SemVer:** `PATCH` (`3.6.0` → **`3.6.1`** / `V 03.06.01`). **Sin migraciones de base.**

### 40.1. Diagnóstico

Actualmente, en `src/components/orgchart/OrgUnitNode.tsx` (líneas 75–117), la tarjeta del organigrama muestra la información en el siguiente orden:
1. **Encabezado superior:** código (`UO-01`) + etiqueta genérica de tipo (`KIND_LABELS[node.unitKind]`, p. ej. `"Dirección"` o `"Asesoría / Staff"`).
2. **Texto principal destacado (en negro / negrita):** `node.name` (nombre de la oficina / unidad, p. ej. `"Sistemas, Tecnología e Innovación"`).
3. **Línea inferior (gris):** `node.holderName || node.roleTitle || 'Sin titular'` (p. ej. `"Santiago Celis"`).

El usuario solicita invertir el foco para priorizar a la persona y su cargo dentro de cada tarjeta, ubicando el nombre de la oficina en el encabezado:
1. **Encabezado superior (junto al código `UO-01`):** mostrar el **Nombre de la oficina / unidad** (`node.name`, con ícono de unidad/staff) en lugar de `"Dirección"` o `"Asesoría / Staff"`.
2. **Texto principal destacado (en negro / negrita):** mostrar el **nombre de la persona / titular** (`node.holderName || 'Sin titular'`).
3. **Debajo del nombre:** mostrar el **cargo** (`node.roleTitle || KIND_LABELS[node.unitKind]`), manteniendo a la derecha la dotación (`headcount`) si corresponde.

### 40.2. Cambios Propuestos

1. **`src/components/orgchart/OrgUnitNode.tsx`:**
   - **Fila superior:** junto al badge de `node.code`, reemplazar `{KIND_LABELS[node.unitKind]}` por `{node.name || 'Sin oficina'}` (con `title={node.name}` para ver el nombre completo si se trunca).
   - **Cuerpo principal (negrita negra `font-extrabold text-theme-text`):** renderizar `{node.holderName?.trim() || 'Sin titular'}`.
   - **Fila inferior (texto secundario):** renderizar `{node.roleTitle?.trim() || KIND_LABELS[node.unitKind] || 'Sin cargo'}` (con ícono `User` / `Briefcase` o etiqueta limpia) y conservar el contador de dotación (`headcount`) a la derecha cuando sea `> 0`.
2. **Versionado y Documentación (`AGENTS.md`):**
   - Registrar historia `PST-133` en `scripts/generate-user-stories.cjs` y regenerar `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`.
   - Actualizar a versión `3.6.1` (`V 03.06.01`) en `src/constants/version.ts`, `package.json`, `package-lock.json` y `CHANGELOG.md`.
   - Correr `npm run build` y `npm test`, commitear y pushear a `main`.

### 40.3. Verificación

1. `npm run build` (`tsc`, `tsc -p tsconfig.server.json`, `vite build`, `check-bundle.cjs` y Excel de historias) sin errores.
2. `npm test` completo en verde.
3. Validación visual en el editor de organigramas: la tarjeta muestra `[UO-01] [🏢 Nombre de la oficina / unidad]`, debajo el **nombre del titular en negro/negrita** y debajo su **cargo**.

---

## 41. Hoja de Ruta Técnica: Remediación Integral QA del Módulo de Organigramas (`P0` a `P3`, `PST-134` a `PST-137`)

> **Estado:** ✅ **Completado, verificado y publicado en producción (`V 3.10.0`, `PST-134` a `PST-137` en `main`)**. Migración `008_org_chart_governance.sql` aplicada en Neon.
> **Rama:** `fix/organigramas-qa` (1 commit por fase `P0 → P1 → P2 → P3`; en `P2` se agrega la migración `008_org_chart_governance.sql`, que debe aplicarse en Neon antes del merge final a `main`).
> **Compatibilidad:** todos los organigramas ya guardados en Neon (`schemaVersion: '1.0.0'`) siguen abriendo sin pérdida de datos; los campos nuevos son opcionales y se hidratan con valores seguros al leer.

### 41.1. Diagnóstico Resumido del Estado Actual

- **Eliminación y selección:** `OrgChartPropertiesPanel.tsx` usa `window.confirm` solo si la unidad tiene hijos; al eliminar, `deleteUnitSubtree` selecciona automáticamente `laidOut[0]` (la raíz). `openOrgChart` también selecciona `nodes[0]` al abrir.
- **Historial:** `useOrgChartStore.ts` no posee pila de Deshacer/Rehacer; el autoguardado (`900 ms`) dispara `saveCurrentOrgChart` sin historial.
- **Validaciones y códigos:** no hay validación obligatoria de nombre ni `trim()` sistemático ni unicidad de código dentro del organigrama. `nextOrgUnitCode` toma `max + 1` sobre los nodos vivos, por lo que al borrar la última unidad se reutiliza su código.
- **Reglas jerárquicas y Staff:** el botón **+ Staff** y **+ Subordinado** siguen visibles en nodos Staff; "Depende de" incluye Staff y Puestos; no hay avisos de jerarquía invertida ni de múltiples raíces ni detección de ciclos entre sub-organigramas.
- **Layout Staff y orientación:** en `orgChartLayout.ts`, `placeTB` coloca los Staff entre el padre y la columna de hijos usando una banda horizontal donde las aristas `smoothstep` pueden cruzarse; cambiar de orientación recalcula desde cero y puede perder ajustes manuales; no hay `fitView` tras Auto-Ordenar/orientación/Nueva Raíz ni centrado en nodos nuevos.
- **React Flow Dark Mode y UI:** `OrgChartEditor.tsx` usa `<Controls />` y `<MiniMap />` sin estilos de tema ni textos en español; la clase `.light` de React Flow genera contraste roto en controles y minimapa; el `VersionBadge` (`bottom-2 right-3 z-40`) queda tapado por el toast (`md:bottom-5 md:right-5 z-50`).
- **Control documental ISO 9001/45001 (7.5):** faltan campos de control (`preparedBy`, `reviewedBy`, `approvedBy`, `approvedAt`, `effectiveDate`, `changeReason`), versionado automático `mayor.menor`, bloqueo de edición en `APPROVED`/`EFFECTIVE`, flujo *"Crear nueva revisión"*, tabla/historial de versiones y rol `APPROVER` (*Revisor/Aprobador*) en `org_chart_members`. `OrgChartMembersModal.tsx` desborda horizontalmente el botón "Agregar" y no cierra con `Escape`/clic afuera.
- **Búsqueda, teclado, móvil y accesibilidad:** `CommandPaletteModal.tsx` no indexa organigramas; `OrgChartDashboard.tsx` no busca por titulares/unidades; falta `Delete`/`Escape`/flechas/drag-to-reparent en el lienzo, breadcrumbs de sub-organigramas, menú compacto en móvil (`< lg`) y `htmlFor`/`aria-label` completos.

---

### 41.2. Fase P0 · Integridad y Seguridad de los Datos (`PST-134`)

1. **Modal accesible de eliminación (`src/components/orgchart/OrgChartDeleteModal.tsx`):**
   - Reemplaza `window.confirm` al eliminar unidades desde el panel o con `Suprimir`/`Retroceso`.
   - `role="dialog"`, `aria-modal="true"`, foco atrapado (`Tab`/`Shift+Tab`) y cierre con `Escape`.
   - Pide confirmación **siempre** (con o sin dependientes), mostrando `code` y `name` de la unidad.
   - Si tiene dependientes, muestra el conteo exacto de unidades afectadas y ofrece dos opciones:
     - **(a) Eliminar toda la rama** (`unit + N dependientes`);
     - **(b) Reasignar dependientes** a otra unidad elegida de un `<select>` válido (excluyendo la unidad eliminada y sus descendientes, o moviéndolos a nivel raíz).
   - Al confirmar, deja `selectedNodeId: null` (el panel queda en `"Seleccioná una unidad…"`), nunca selecciona la raíz automáticamente.
2. **Deshacer / Rehacer (`src/services/orgChartHistory.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartEditor.tsx`):**
   - Pila `past` / `future` en memoria de hasta **50 pasos** (`MAX_ORG_HISTORY = 50`).
   - Captura snapshot antes de: crear unidad, editar propiedades (con coalescing de 600 ms para no saturar al tipear), mover nodo (`onNodeDragStart` / `onNodeDragStop`), reasignar superior, eliminar/reasignar, `Auto-Ordenar` y cambiar orientación.
   - El autoguardado (`saveCurrentOrgChart`) no borra ni bloquea el historial.
   - Atajos `Ctrl/Cmd+Z` y `Ctrl/Cmd+Shift+Z` / `Ctrl+Y` (cuando el foco no está editando texto en un `<input>`/`<textarea>`) + botones visibles **Deshacer** y **Rehacer** en la barra del editor.
3. **Validaciones y códigos persistentes (`src/types/orgChart.ts`, `src/services/orgChartLayout.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgUnitNode.tsx`, `server/routes/orgCharts.ts`):**
   - **Nombre obligatorio:** validación en cliente (`aria-invalid` + mensaje inline en el campo y aviso visual en el nodo si viniera vacío) y rechazo en servidor (`400`) si alguna unidad tiene `name.trim() === ''`.
   - **`trim()` sistemático:** se aplica `.trim()` a `title`, `organizationName`, `scopeUnit`, `changeReason`, y a `code`, `name`, `roleTitle`, `holderName`, `description` de cada nodo antes de guardar en cliente y en servidor.
   - **Código único en el organigrama:** validación instantánea (case-insensitive) en el panel con `aria-invalid` y rechazo `400` en servidor si hay duplicados.
   - **Contador persistente `codeCounters`:** nuevo campo opcional `codeCounters?: Record<string, number>` en `OrgChartFile` (ej. `{ UO: 5, STF: 2, CRG: 1 }`). Al generar un código nuevo se usa `Math.max(codeCounters[prefix], maxExistente) + 1`, se guarda en `codeCounters` y **nunca se reutilizan códigos eliminados**; los organigramas ya guardados inicializan el contador automáticamente sin alterar sus códigos actuales.
4. **Reglas estructurales (`src/services/orgChartLayout.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgUnitNode.tsx`, `server/routes/orgCharts.ts`):**
   - **Staff sin subordinados de línea:** cuando la unidad es `STAFF` (`isStaff || unitKind === 'STAFF'`), se ocultan/deshabilitan **+ Subordinado** y **+ Par** tanto en la tarjeta como en el panel; el cargo por defecto de un Staff nuevo pasa a ser **`"Asesor/a"`**.
   - **Filtro de superiores en "Depende jerárquicamente de":** excluye unidades `STAFF`, `POSITION` (*Puesto / Cargo*), la propia unidad y todos sus descendientes; cada opción se formatea como `"UO-10 — Datos · F. Martínez (Empleado)"`.
   - **Avisos no bloqueantes en el panel:**
     - más de una raíz (`nodes.filter(n => !n.parentId).length > 1`);
     - unidad dependiente de otra de **igual o menor jerarquía** (`EXECUTIVE` > `MANAGEMENT` > `DEPARTMENT` > `OFFICE` > `POSITION`).
   - **Sin referencias circulares en Sub-organigrama:** impide vincular un organigrama a sí mismo y recorre la cadena `linkedOrgChartId` (cliente + validación en `PUT /api/org-charts/:id`) para rechazar ciclos `A → B → A`.

**Archivos P0:** `src/types/orgChart.ts`, `src/services/orgChartLayout.ts`, `src/services/orgChartHistory.ts` (nuevo), `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartDeleteModal.tsx` (nuevo), `src/components/orgchart/OrgUnitNode.tsx`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgChartEditor.tsx`, `server/routes/orgCharts.ts`, `tests-client/orgChartLayout.test.ts`, `tests-client/orgChartHistory.test.ts` (nuevo), `tests/org-charts.test.ts`.

---

### 41.3. Fase P1 · Diseño y Visualización (`PST-135`)

1. **Disposición geométrica limpia del Staff (`src/services/orgChartLayout.ts`, `src/components/orgchart/OrgChartEditor.tsx`):**
   - **Vertical (`TB`):** el Staff se ubica al **costado derecho** de su superior (separado horizontalmente del tronco central), a mitad de camino vertical entre la tarjeta del superior y el nivel de los hijos regulares (`y = parentY + ORG_NODE_HEIGHT + STAFF_MID_Y`), unido mediante una línea punteada horizontal/ortogonal desde el lateral del superior (`right` → `left`), garantizando que nunca se cruce ni tape la línea vertical hacia los hijos.
   - **Horizontal (`LR`):** el Staff se ubica debajo de su superior, a mitad de camino horizontal entre el superior y la columna siguiente, unido con línea punteada limpia desde el borde inferior (`bottom` → `top` o `left`) sin cruzar conectores de línea.
   - Al crear un Staff nuevo desde cualquier nodo, se aplica inmediatamente esta misma regla geométrica.
2. **Orientación reversible, `fitView` y centrado inteligente (`src/types/orgChart.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartEditor.tsx`):**
   - Campo opcional `positionsByDirection?: Partial<Record<'TB' | 'LR', Record<string, { x: number; y: number }>>>` en `OrgChartFile`: cada orientación conserva sus posiciones manuales de forma independiente (o recalcula determinísticamente para nodos nuevos), de modo que alternar `TB → LR → TB` restaura exactamente el diseño previo.
   - Tras cambiar orientación, `Auto-Ordenar` o `Nueva Raíz`, ejecutar `fitView({ padding: 0.15, duration: 300 })`.
   - Al crear una unidad nueva, si su centro queda fuera del área visible actual del lienzo, centrar suavemente la vista sobre ella con `setCenter(..., { duration: 300 })`.
3. **Tema oscuro de React Flow y controles en español (`src/components/orgchart/OrgChartEditor.tsx`, `src/styles/index.css`):**
   - Configurar `colorMode={theme}` y estilos con variables `--theme-*` para `.ps-org-flow`:
     - Controles propios/estilizados con `bg-theme-surface`, `border-theme-border`, `text-theme-text` y `title`/`aria-label` en español: **Acercar**, **Alejar**, **Ajustar vista**, **Bloquear edición** / **Desbloquear edición**.
     - `<MiniMap>` con fondo oscuro/del tema (`bgColor`), `maskColor` semitransparente y `nodeColor` usando el `colorHex` de cada unidad.
4. **Textos en tarjetas y encabezado (`src/components/orgchart/OrgUnitNode.tsx`, `src/components/layout/Header.tsx`):**
   - Agregar `title` con el texto completo en cada campo truncado (oficina, titular, cargo).
   - Permitir hasta **2 líneas** (`line-clamp-2`) en el nombre de la unidad/oficina y ajustar `ORG_NODE_HEIGHT` (`132 px`) para mantener holgura en el layout.
   - En `Header.tsx`, ampliar el contenedor del título del organigrama (`max-w-md xl:max-w-xl`) y agregar `title={currentOrgChart.title}` para evitar cortes prematuros como `"Dir…"`.
5. **Avisos emergentes sin tapar la versión (`src/App.tsx`):**
   - Ajustar la posición del toast en escritorio de `md:bottom-5` a `md:bottom-12` para que quede siempre por encima de `VersionBadge` (`bottom-2 right-3`).

**Archivos P1:** `src/types/orgChart.ts`, `src/services/orgChartLayout.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgUnitNode.tsx`, `src/components/orgchart/OrgChartEditor.tsx`, `src/components/layout/Header.tsx`, `src/App.tsx`, `src/styles/index.css`, `tests-client/orgChartLayout.test.ts`.

---

### 41.4. Fase P2 · Control de Documentos ISO 9001 7.5 / ISO 45001 7.5 (`PST-136`)

1. **Migración `db/migrations/008_org_chart_governance.sql` + `scripts/neon_schema.sql`:**
   - Amplía el `CHECK` de `org_chart_members.permission_level` para permitir `'APPROVER'` (`Revisor/Aprobador`), manteniendo retrocompatibilidad con `'EDITOR'` y `'READ_ONLY'`.
   - Crea la tabla `org_chart_revisions` (`id`, `org_chart_id`, `version`, `status`, `author_name`, `reviewed_by`, `approved_by`, `approved_at`, `effective_date`, `change_reason`, `snapshot JSONB`, `created_at`), con RLS y `GRANT SELECT, INSERT, UPDATE, DELETE TO processtudio_app`.
   - Realiza *backfill* idempotente de una revisión inicial para los organigramas ya existentes que no tengan historial.
2. **Ficha documental y versionado automático `mayor.menor` (`src/types/orgChart.ts`, `server/routes/orgCharts.ts`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/layout/Header.tsx`, `src/components/orgchart/OrgChartDashboard.tsx`):**
   - Nuevos campos opcionales en `OrgChartFile`: `preparedBy` (*Elaborado por*), `reviewedBy` (*Revisado por*), `reviewedAt`, `approvedBy` (*Aprobado por*, usuario + fecha registrados por el servidor al aprobar), `approvedAt`, `effectiveDate` (*Fecha de vigencia*), `changeReason` (*Motivo del cambio*).
   - **Versión de solo lectura** normalizada siempre a formato `mayor.menor` (`1.0`, `1.1`, `2.0`), mostrada unificadamente como `v1.0` en encabezado, dashboard y ficha.
   - Regla automática en servidor (y reflejada en store):
     - al guardar modificaciones de contenido en `DRAFT` o `IN_REVIEW`, sube la versión menor (`1.0 → 1.1`);
     - al aprobar (`→ APPROVED`), sube la versión mayor (`1.x → 2.0`) y registra una entrada inmutable en `org_chart_revisions`.
3. **Flujo de estados y bloqueo de solo lectura (`server/routes/orgCharts.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartEditor.tsx`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`):**
   - Transiciones controladas: `DRAFT` → `IN_REVIEW` → `APPROVED` → `EFFECTIVE`.
   - En estado `APPROVED` o `EFFECTIVE`, el lienzo y el panel quedan en **solo lectura** (en UI y rechazado con `403` en `PUT /api/org-charts/:id`).
   - Solo usuarios con rol `APPROVER` en `org_chart_members` o `ADMIN` pueden pasar a `APPROVED` / `EFFECTIVE` (registrando `approvedBy` + `approvedAt` desde la sesión del servidor).
   - Botón **"Crear nueva revisión"** (`POST /api/org-charts/:id/revisions`): conserva la versión aprobada en `org_chart_revisions`, pasa el organigrama activo a `DRAFT` y sube la versión menor (`2.0 → 2.1`) para poder editar.
4. **Historial de versiones (`src/components/orgchart/OrgChartPropertiesPanel.tsx` / `OrgChartHistoryModal.tsx`, `server/routes/orgCharts.ts`):**
   - Endpoints `GET /api/org-charts/:id/revisions` y `POST /api/org-charts/:id/revisions/:revId/restore`.
   - Lista de revisiones con fecha, versión, autor, revisor/aprobador, estado y motivo, con acciones **Ver** (vista previa de solo lectura) y **Restaurar** (con modal de confirmación, generando nueva revisión en `DRAFT` para no destruir el historial).
5. **Modal de Editores y Revisores/Aprobadores (`src/components/orgchart/OrgChartMembersModal.tsx`):**
   - Incorpora el rol **`APPROVER` ("Revisor/Aprobador")**.
   - Corrige el desborde horizontal del formulario de alta (`min-w-0` y grid/flex adaptable para que el botón **Agregar** siempre entre completo).
   - Cierra con `Escape` y clic afuera (sobre el backdrop).
   - Al ser todos los organigramas visibles en lectura para la organización, el selector de alta ofrece **Editor** y **Revisor/Aprobador** (y quitar permiso revierte a lectura base), conservando compatibilidad de lectura si algún registro previo tenía `READ_ONLY`.

**Archivos P2:** `db/migrations/008_org_chart_governance.sql` (nuevo), `scripts/neon_schema.sql`, `tests/helpers.ts`, `src/types/orgChart.ts`, `server/routes/orgCharts.ts`, `src/services/orgChartService.ts`, `src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgChartEditor.tsx`, `src/components/orgchart/OrgChartMembersModal.tsx`, `src/components/orgchart/OrgChartDashboard.tsx`, `src/components/layout/Header.tsx`, `tests/org-charts.test.ts`.

---

### 41.5. Fase P3 · Usabilidad, Búsqueda, Celular, Accesibilidad y Validación de Calidad (`PST-137`)

1. **Búsqueda global y en listado (`server/routes/orgCharts.ts`, `src/services/orgChartService.ts`, `src/components/modals/CommandPaletteModal.tsx`, `src/components/orgchart/OrgChartDashboard.tsx`):**
   - Nuevo endpoint `GET /api/org-charts/search-index` (devuelve `orgChartId`, `orgCode`, `orgTitle`, `nodeId`, `nodeCode`, `unitName`, `holderName`, `roleTitle`) y campo `searchText` en `GET /api/org-charts` para filtrar también por titular y unidad en `OrgChartDashboard.tsx`.
   - En `CommandPaletteModal.tsx`, al elegir una unidad de organigrama, abre el organigrama, selecciona `nodeId` y centra el lienzo en ese nodo.
2. **Interacción en el lienzo (`src/components/orgchart/OrgChartEditor.tsx`, `src/components/orgchart/OrgUnitNode.tsx`, `src/store/useOrgChartStore.ts`):**
   - `Delete` / `Backspace` (fuera de inputs) abren `OrgChartDeleteModal` para el nodo seleccionado.
   - `Escape` quita la selección (`selectNode(null)`).
   - **Arrastrar sobre otro nodo para cambiar superior:** en `onNodeDragStop`, si la tarjeta cae sobre otro nodo válido (no Staff, no Puesto, no descendiente), abre confirmación accesible para reasignar `parentId`; si se cancela, vuelve a su posición. Además, se ocultan los puntos visuales engañosos de los handles (`opacity-0 pointer-events-none`) para que no parezcan conectables a mano.
   - **Corrección de condición de carrera tras Subordinado / Par / Staff:** `addUnitNode` actualiza grafo y `selectedNodeId` atómicamente; `onNodesChange` ignora cambios de selección internos de React Flow para evitar que un re-render borre la selección recién creada.
3. **Navegación en Sub-organigramas (`src/store/useOrgChartStore.ts`, `src/components/orgchart/OrgChartEditor.tsx`):**
   - Pila `orgBreadcrumbs` en store + barra de ruta en el editor (`"ORG-0002 › UO-02 › ORG-0001"`) con clic a cualquier nivel y botón **"Volver al origen"**.
   - Al abrir cualquier organigrama o sub-organigrama, `selectedNodeId` arranca en `null` (sin autoseleccionar la raíz).
4. **Experiencia móvil y tablet (`< lg`, `360 / 390 / 768 px`) (`src/components/orgchart/OrgChartEditor.tsx`, `src/components/common/MobileDrawer.tsx`):**
   - Por debajo de `lg`, panel lateral como `BottomSheet` (móvil) o `MobileDrawer` (tablet), abierto al seleccionar una unidad y con cierre por gesto o botón.
   - Barra de acciones secundaria colapsada en un menú **"⋯"** en móvil/tablet; botones táctiles con mínimo `44×44 px` (`min-h-11 min-w-11`); lienzo al 100 % del ancho sin scroll horizontal.
5. **Accesibilidad (`src/components/orgchart/OrgUnitNode.tsx`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgChartEditor.tsx`):**
   - `aria-label` completo en cada tarjeta (`"UO-02, Infraestructura y Tecnología, Rodolfo Jabase, Director"`).
   - `aria-label` en todos los botones de acción del panel y en cada muestra de color.
   - `<label htmlFor="...">` + `id` en todos los campos de formulario del módulo.
   - Navegación por teclado entre nodos con `Tab` y flechas (`ArrowUp` → superior, `ArrowDown` → primer hijo, `ArrowLeft`/`ArrowRight` → hermanos).
6. **Ayuda de calidad de datos (`src/services/orgChartQuality.ts` nuevo, `src/components/orgchart/OrgChartQualityModal.tsx` nuevo, `tests-client/orgChartQuality.test.ts` nuevo):**
   - Botón **"Validar organigrama"** con informe navegable (clic en un ítem → selecciona y centra el nodo) detectando:
     - unidades sin titular o sin dotación;
     - nombres duplicados o con espacios múltiples/en extremos;
     - errores frecuentes de ortografía/abreviaturas en cargos en español;
     - Staff con subordinados;
     - niveles jerárquicos invertidos/iguales;
     - más de una raíz;
     - ciclos entre sub-organigramas.

**Archivos P3:** `server/routes/orgCharts.ts`, `src/services/orgChartService.ts`, `src/services/orgChartQuality.ts` (nuevo), `src/store/useOrgChartStore.ts`, `src/components/modals/CommandPaletteModal.tsx`, `src/components/orgchart/OrgChartDashboard.tsx`, `src/components/orgchart/OrgChartEditor.tsx`, `src/components/orgchart/OrgUnitNode.tsx`, `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgChartQualityModal.tsx` (nuevo), `tests-client/orgChartQuality.test.ts` (nuevo).

---

### 41.6. Evaluación de Diseño Futura (Solo para Evaluar — No Incluida en Implementación)

> **Propuesta conceptual ISO 9001 7.2 (no se implementa sin confirmación explícita):**
> Actualmente cada tarjeta `OrgChartNode` combina la **Unidad organizativa** (área, dotación, dependencias) con el **Puesto/Titular** (cargo, persona). A futuro, separar **`OrgUnit` (Unidad/Oficina)** como contenedor de **`OrgPosition` (Puesto/Cargo, persona, perfil y competencias ISO 9001 7.2)** evitaría repetir el nombre del área cuando una misma oficina tiene varios cargos o puestos vacantes, y permitiría vincular procesos tanto a una oficina completa como a un puesto específico dentro de ella. Si te interesa, lo planificamos aparte después de cerrar P0–P3.

---

### 41.7. Versionado SemVer Propuesto por Fase

- `P0` (`PST-134`): **`3.7.0`** (`MINOR`: agrega Undo/Redo, modal de reasignación, contadores persistentes y validaciones).
- `P1` (`PST-135`): **`3.8.0`** (`MINOR`: nuevo layout lateral de Staff, posiciones por orientación y soporte dark mode).
- `P2` (`PST-136`): **`3.9.0`** (`MINOR`: flujo documental ISO 9001/45001, historial de revisiones, rol Aprobador y migración `008`).
- `P3` (`PST-137`): **`3.10.0`** (`MINOR`: búsqueda global, drag-to-reparent, breadcrumbs, móvil 44 px, teclado y validador de calidad).

---

## 42. Hoja de Ruta Técnica: Remediación QA de Regresión · Conectores, Organigramas y Lienzo BPMN (`P0` a `P2`, `PST-138` a `PST-140`)

> **Estado:** 📝 Propuesta – pendiente de revisión y aprobación explícita del usuario. No se modifica código ni base hasta recibir confirmación.
> **Rama sugerida:** `fix/regresion-qa-3-10` (1 commit por fase en orden **`P0 → P1 → P2`**; en `P1` se incorpora la migración idempotente `db/migrations/009_org_chart_fixes.sql`).
> **Compatibilidad:** todos los proyectos BPMN (`schemaVersion: '1.0.0'`) y organigramas existentes seguirán abriendo sin pérdida de datos; se incluye migración automática en memoria para convertir `controlPoints` absolutos heredados a coordenadas relativas al abrir un proyecto.

### 42.1. Diagnóstico del Estado Actual en Código

- **Conectores (`SequenceFlowEdge.tsx`, `smartRouting.ts`, `useCanvasStore.ts`, `ProcessCanvas.tsx`, `PropertiesPanel.tsx`):**
  - `SequenceFlowEdge.tsx` descarta `isHovered` (`const [, setIsHovered] = useState(false)`), renderiza handles de `16×16 px` dentro de `<EdgeLabelRenderer>` que **escalan con el zoom** (`3.2 px` con zoom `0.2`) y no soporta crear/arrastrar un punto directamente con `pointerdown` sobre el trazado.
  - `data.controlPoints` / `controlPoint` se guardan en **coordenadas absolutas** del lienzo: al mover nodos, usar `Auto-Ordenar Lienzo` o cambiar de carril, quedan desfasados formando rulos gigantes. No existe `routingMode` (`CURVED` Catmull-Rom centrípeta vs `ORTHOGONAL` por defecto para BPMN) ni `reconnectable` / `onReconnect` en `<ReactFlow>`.
  - `useCanvasStore.onNodesChange` y `onEdgesChange` invocan `setActiveGraph(...)` → `setProjectData(...)` incluso cuando solo llega `{ type: 'select' }` o mediciones de dimensiones, marcando erróneamente `hasUnsavedChanges: true`.
- **Organigramas y Responsive (`OrgChartEditor.tsx`, `OrgChartPropertiesPanel.tsx`, `Header.tsx`, `orgCharts.ts`, `orgChartQuality.ts`):**
  - `OrgChartPropertiesPanel.tsx` filtra `validParents` con `canBeParentUnit(n)` y excluye un superior heredado no permitido (ej. `POSITION` en `UO-07`), provocando que el `<select>` caiga visualmente en `"(Nivel raíz / sin superior)"`.
  - `PUT /api/org-charts/:id` incrementa versión menor y crea registros en `org_chart_revisions` en cada guardado automático; `POST /revisions` autocompleta un motivo genérico en lugar de limpiar `changeReason`; falta modal/confirmación de aprobación ISO 9001 7.5.2 (motivo obligatorio, aviso/bloqueo con alertas abiertas, opción anti-autoaprobación del autor, `"Revisado por"` sin autocompletar y horas 24 h).
  - En `APPROVED`/`EFFECTIVE` siguen habilitados `Auto-Ordenar`, `Horizontal/Vertical` y `Nueva Raíz`; en `OrgChartEditor.tsx`, `flowNodes` omite `width`/`height` explícitos en los objetos `Node`, lo que impide que `<MiniMap />` pinte los rectángulos hasta ciertas mediciones; `Header.tsx` tiene `min-w-[10rem]` y puede chocar con los controles centrales; falta Levenshtein en `orgChartQuality.ts`.
  - A `360 / 390 / 768 px` (`< lg`), verificar sincronía del colapso de paneles en ambos editores (Organigrama y Lienzo BPMN).
- **Lienzo BPMN, Auditor, SIPOC/RACI y Flujograma (`ProcessCanvas.tsx`, `FlowchartView.tsx`, `SidebarPalette.tsx`, `qualityLinter.ts`, `sipocEngine.ts`, `SipocMatrixView.tsx`, `RaciMatrixView.tsx`):**
  - `fitView` en `ProcessCanvas.tsx` y `FlowchartView.tsx` usa padding `0.15` (y `ProcessCanvas` incluye carriles enormes que deforman el encuadre).
  - `SidebarPalette.tsx` delega en `getCanvasCenter()`, pero conviene calcular el centro real visible del viewport actual con selección inmediata y `standardId` jerárquico; `PropertiesPanel.tsx` muestra `'Inicio'` como fallback del nodo origen cuando el título está vacío (`'Sin título'`).
  - `qualityLinter.ts` cuenta `functionalNodes` sin explicar la exclusión de `PoolLane` / `StickyNote`, no marca tareas sin flujo de entrada y no detecta trayectorias con auto-intersección/rulos.
  - `sipocEngine.ts` incluye compuertas en la tabla SIPOC principal y las tablas `SipocMatrixView` / `RaciMatrixView` permiten quiebre de línea en la columna de código. Al eliminar un nodo en `ProcessCanvas`, no aparece toast `"Nodo eliminado · Deshacer"`.

---

### 42.2. Fase P0 · Conectores del Lienzo BPMN (`PST-138` · `V 3.11.0`)

1. **Agarre independiente del zoom + visibilidad en hover (`SequenceFlowEdge.tsx`):**
   - Leer `zoom` con `useViewport()` y compensar la escala de cada handle (`scale(${1 / zoom})`) dentro de `<EdgeLabelRenderer>`, con área de agarre invisible mínima de **`24×24 px`** y punto visible de **`12–14 px`** constantes en pantalla a cualquier zoom (`0.2` a `2.5`).
   - Reactivar estado `isHovered` para mostrar los puntos al pasar el mouse por un conector incluso sin seleccionarlo.
2. **Arrastrar directamente la línea y eliminar por punto (`SequenceFlowEdge.tsx`, `PropertiesPanel.tsx`):**
   - `pointerdown` sobre el trazado invisible (`strokeWidth={24}`, clases `nodrag nopan`) con `setPointerCapture(e.pointerId)`: crea el punto en la posición del cursor (o toma el cercano si corresponde), selecciona el conector y continúa arrastrando en el mismo gesto hasta `pointerup`, registrando **un único paso** en `historyManager`.
   - Doble clic sobre un punto específico lo elimina de la lista (reacomodando la trayectoria); el botón **Restablecer** vuelve al trazado automático.
3. **Reparto ordenado de varios puntos (`src/utils/edgeControlPoints.ts` nuevo, `PropertiesPanel.tsx`, `SequenceFlowEdge.tsx`):**
   - Al elegir `2, 3 o 4` puntos, muestrear los nuevos a distancias `1/(n+1), 2/(n+1)…` sobre la curva/polilínea actual (`getPointOnSvgPath`), evitando colisión (< 18 px) con puntos ya existentes y manteniendo el orden estricto del recorrido origen → destino (`t` creciente).
4. **Tipo de trazado `Ortogonal` / `Curvo` (`src/types/process.ts`, `src/types/project.ts`, `src/utils/smartRouting.ts`, `PropertiesPanel.tsx`, `EditProjectModal.tsx`):**
   - Agregar `routingMode?: 'ORTHOGONAL' | 'CURVED'` en `SequenceFlowData` y `defaultRoutingMode?: 'ORTHOGONAL' | 'CURVED'` en `ProcessProjectFile` (por defecto **`'ORTHOGONAL'`** en diagramas BPMN).
   - Implementar **Curvo** mediante **Catmull-Rom centrípeta** ($\alpha = 0.5$) para eliminar rulos, y **Ortogonal** con segmentos en ángulo recto (vertical/horizontal) que pasan por todos los puntos de control con esquinas redondeadas.
5. **Puntos relativos al conector + migración retrocompatible (`src/utils/edgeControlPoints.ts`, `src/store/useProjectStore.ts`, `src/store/useCanvasStore.ts`):**
   - Guardar puntos relativos al segmento origen → destino (`RelativeControlPoint`: progreso `t` a lo largo del eje y desplazamiento perpendicular `offset`, más respaldo proporcional si origen y destino coinciden), de modo que acompañen automáticamente al mover nodos, cambiar de carril o reordenar.
   - Ejecutar migración idempotente (`migrateProjectEdgeControlPoints`) al cargar proyectos con `controlPoints` / `controlPoint` absolutos heredados hacia coordenadas relativas, conservando intactas las trayectorias previas.
6. **Auto-Ordenar Lienzo interactivo (`src/components/modals/AutoLayoutPromptModal.tsx` nuevo, `Header.tsx`, `autoLayoutAndGeneratorService.ts`):**
   - Antes de ejecutar `autoLayoutProcessCanvas`, si el nivel actual tiene conectores con puntos personalizados, abrir un modal preguntando si se desea **"Conservar trayectorias personalizadas (ajustadas a la nueva posición)"** o **"Restablecer todas a automático"**.
7. **Reconectar extremos (`ProcessCanvas.tsx`, `useCanvasStore.ts`):**
   - Activar `edgesReconnectable={!isReadOnly && !isComments && !isCanvasLocked}` e implementar `onReconnect` validando reglas BPMN (impedir `EndEvent` como origen, `StartEvent` como destino, carriles `PoolLane` y auto-bucle inválido; actualizar `relatedNodeId` si involucra `StickyNote`), dentro de un snapshot de historial.
8. **Estado de guardado limpio (`useCanvasStore.ts`):**
   - Evitar invocar `setActiveGraph` / `setProjectData` cuando `onNodesChange` / `onEdgesChange` solo notifican selecciones (`type === 'select'`) o mediciones sin cambios geométricos/estructurales reales; seleccionar nodos o conectores no marcará nunca `hasUnsavedChanges`.

**Archivos P0:** `src/types/process.ts`, `src/types/project.ts`, `src/utils/edgeControlPoints.ts` (nuevo), `src/utils/smartRouting.ts`, `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`, `src/components/canvas/ProcessCanvas.tsx`, `src/components/layout/PropertiesPanel.tsx`, `src/components/modals/EditProjectModal.tsx`, `src/components/modals/AutoLayoutPromptModal.tsx` (nuevo), `src/components/layout/Header.tsx`, `src/store/useCanvasStore.ts`, `src/store/useProjectStore.ts`, `src/services/autoLayoutAndGeneratorService.ts`, `tests-client/edgeControlPoints.test.ts` (nuevo).

---

### 42.3. Fase P1 · Organigramas + Responsivo Móvil/Tablet `< lg` (`PST-139` · `V 3.12.0`)

1. **"Depende jerárquicamente de" con superior heredado no recomendado (`OrgChartPropertiesPanel.tsx`):**
   - Incluir al `parentId` actual en el `<select>` aunque sea `STAFF` o `POSITION` (caso `UO-07`), etiquetado **`"(no recomendado)"`**, evitando que aparezca erróneamente como `"(Nivel raíz / sin superior)"`.
2. **Versiones e ISO 9001 7.5.2 (`server/routes/orgCharts.ts`, `db/migrations/009_org_chart_fixes.sql`, `tests/helpers.ts`, `useOrgChartStore.ts`, `OrgChartPropertiesPanel.tsx`, `OrgChartApproveModal.tsx` nuevo, `OrgChartRevisionModal.tsx`):**
   - Separar guardado automático (`saveMode: 'auto'`) de versiones formales: el autoguardado persiste el borrador en BD **sin** incrementar versión ni crear fila en `org_chart_revisions`. Solo sube versión / registra revisión al cambiar de estado o al presionar **"Guardar versión"** con un motivo explícito.
   - Limpiar `"Motivo del cambio"` al ejecutar **Crear nueva revisión**; formatear todas las horas en **24 h** (`hour12: false`).
   - Migración `009_org_chart_fixes.sql`: normalizar organigramas en `APPROVED`/`EFFECTIVE` sin `approvedBy` manteniéndolos en `APPROVED` sin fabricante de aprobador (o migración segura sin pérdida) e inicializar flags de configuración (`preventSelfApproval`, `blockApprovalWithWarnings`).
   - Aprobación ISO 9001 7.5.2: desvincular `"Revisado por"` de la autoasignación por el autor/aprobador; al aprobar abrir `OrgChartApproveModal` con **confirmación** + **motivo obligatorio**, alerta (o bloqueo configurable vía `blockApprovalWithWarnings`) ante avisos de estructura abiertos, y opción `preventSelfApproval` (*Impedir que el autor apruebe su propio documento*) validada también en backend.
3. **Solo lectura estricto en Aprobado/Vigente (`OrgChartEditor.tsx`, `useOrgChartStore.ts`):**
   - En `APPROVED` o `EFFECTIVE`, deshabilitar visual y lógicamente **Auto-Ordenar**, **Horizontal / Vertical** y **Nueva Raíz** (también en menú `⋯`), dejando operativos **Validar**, **PNG**, **JSON** y **Nueva revisión**.
4. **MiniMap con nodos visibles (`OrgChartEditor.tsx`):**
   - Declarar `width: ORG_NODE_WIDTH`, `height: ORG_NODE_HEIGHT` (e `initialWidth`/`initialHeight`) explícitos en `flowNodes`, junto con `nodeColor` y `nodeStrokeColor` visibles sobre fondo oscuro/claro para asegurar el renderizado de todos los rectángulos.
5. **Validador con diccionarios + Levenshtein (`src/services/orgChartQuality.ts`):**
   - Ampliar detección ortográfica a cargos **y nombres de unidad**, combinando diccionario en español y **distancia de Levenshtein (`<= 2`)** contra el resto de cargos/unidades del organigrama (ej. `"Empelado"` vs `"Empleado"`).
6. **Interfaz, foco y accesibilidad (`Header.tsx`, `OrgChartPropertiesPanel.tsx`, `OrgChartEditor.tsx`, modales):**
   - Evitar superposición entre título + badge de solo lectura y los botones centrales del `Header` (`min-w-0 flex-1` + truncado con tooltip); reservar espacio mínimo (`min-h-[16px]`) para mensajes de error de campos sin desplazar el formulario.
   - Asegurar `setCenter` + zoom legible (`>= 1`) desde búsqueda global y botón *Validar* sin colisión con `fitView` inicial; agregar `aria-label` explícito en todo botón `×` de cierre de modales/hojas.
7. **Experiencia celular/tablet `< lg` (`360 / 390 / 768 px`) en Organigrama y Lienzo (`OrgChartEditor.tsx`, `EditorLayout.tsx`, `MobileCanvasToolbar.tsx`, `RightPanelSheet.tsx`, `MobileDrawer.tsx`):**
   - Garantizar uso consistente de `useLayoutMode()` (`< 1024 px`) para que por debajo de `lg` nunca quede el `<aside>` fijo lateral, abriendo el panel como hoja deslizable desde abajo (`BottomSheet`), con barra secundaria colapsada en menú **`⋯`**, paleta/propiedades deslizables en el Lienzo BPMN y cero scroll horizontal a `360`, `390` y `768 px`.

**Archivos P1:** `db/migrations/009_org_chart_fixes.sql` (nuevo), `tests/helpers.ts`, `src/types/orgChart.ts`, `server/routes/orgCharts.ts`, `src/services/orgChartService.ts`, `src/store/useOrgChartStore.ts`, `src/services/orgChartQuality.ts`, `src/components/orgchart/OrgChartApproveModal.tsx` (nuevo), `src/components/orgchart/OrgChartPropertiesPanel.tsx`, `src/components/orgchart/OrgChartRevisionModal.tsx`, `src/components/orgchart/OrgChartEditor.tsx`, `src/components/layout/Header.tsx`, `src/components/layout/EditorLayout.tsx`, `src/components/canvas/MobileCanvasToolbar.tsx`, `src/components/common/BottomSheet.tsx`, `tests/org-charts.test.ts`, `tests-client/orgChartQuality.test.ts`, `tests-client/orgChartHistory.test.ts`.

---

### 42.4. Fase P2 · Lienzo BPMN, Auditor, Flujograma y SIPOC/RACI (`PST-140` · `V 3.13.0`)

1. **Ajuste de vista `fitView` (`ProcessCanvas.tsx`, `FlowchartView.tsx`):**
   - Encuadrar todos los nodos visibles del nivel actual (priorizando nodos funcionales y límites reales sin márgenes fantasma de carriles vacíos), aplicando `padding: 0.1` tanto al abrir/cambiar de nivel como al pulsar el botón de ajuste en `<Controls>` y **Ajustar** en `FlowchartView.tsx`.
2. **Nodo desde paleta y panel de conector (`SidebarPalette.tsx`, `useCanvasStore.ts`, `ProcessCanvas.tsx`, `PropertiesPanel.tsx`):**
   - Registrar el lector de centro visible actual de React Flow para que al agregar un nodo desde la paleta se ubique en un lugar libre cerca del **centro real visible** (usando `placeNodeWithoutOverlap`), quede **seleccionado** (`selected: true`, `selectedNodeId`), y reciba su código jerárquico del proyecto (`P01-N00-TSK-xx`, etc.).
   - En `PropertiesPanel.tsx`, mostrar el título real del nodo origen/destino del conector o **`"Sin título"`** si está vacío (nunca `"Inicio"` ni `"Destino"` por defecto).
3. **Auditor de Calidad (`src/services/qualityLinter.ts`, `src/components/quality/QualityAuditModal.tsx`):**
   - Mostrar claramente el total de nodos del nivel frente a nodos funcionales evaluados (explicando que `PoolLane` y `StickyNote` se excluyen del análisis topológico, o incluir su conteo desglosado en la cabecera de métricas).
   - Reportar tareas sin flujo de entrada (`ERR-TOP-006`) además de sin salida, y reportar conectores cuya trayectoria forma rulos o auto-intersecciones geométricas (`WARN-GEO-001`).
4. **SIPOC y RACI (`src/services/sipocEngine.ts`, `src/components/sipoc/SipocMatrixView.tsx`, `src/components/raci/RaciMatrixView.tsx`):**
   - Aplicar `whitespace-nowrap min-w-[116px]` en la columna de código en SIPOC y RACI para impedir cortes de línea.
   - Excluir compuertas de decisión (`ExclusiveGateway`, `ParallelGateway`) de las etapas principales en `generateSipocMatrix` (con indicación informativa opcional de compuertas omitidas).
5. **Aviso al eliminar nodo en el Lienzo (`src/store/useUiStore.ts`, `src/App.tsx`, `src/store/useCanvasStore.ts`, `src/components/canvas/ProcessCanvas.tsx`):**
   - Ampliar las notificaciones (`showNotification`) con acción opcional (`{ label: 'Deshacer', onClick }`) y al eliminar nodos en el Lienzo mostrar `"Nodo eliminado"` con el botón **`Deshacer`** en el mismo aviso, en sintonía con Organigrama.

**Archivos P2:** `src/components/canvas/ProcessCanvas.tsx`, `src/components/flowchart/FlowchartView.tsx`, `src/components/layout/SidebarPalette.tsx`, `src/components/layout/PropertiesPanel.tsx`, `src/store/useCanvasStore.ts`, `src/store/useUiStore.ts`, `src/App.tsx`, `src/services/qualityLinter.ts`, `src/components/quality/QualityAuditModal.tsx`, `src/services/sipocEngine.ts`, `src/components/sipoc/SipocMatrixView.tsx`, `src/components/raci/RaciMatrixView.tsx`, `tests-client/raciSipocAuditor.test.ts`, `tests-client/processHierarchy.test.ts`, `tests-client/edgeControlPoints.test.ts`.

---

### 42.5. Estado de Ejecución (2026-12-09)
- **Fase P0 (`V 3.11.0` · `PST-138`):** Implementado, verificado y commiteado en `fix/regresion-qa-3-10` (`ebcbf67`).
- **Fase P1 (`V 3.12.0` · `PST-139`):** Implementado, verificado y commiteado en `fix/regresion-qa-3-10` (`62db61b`). Requiere aplicar `db/migrations/009_org_chart_fixes.sql` en Neon antes de pasar a `main`.
- **Fase P2 (`V 3.13.0` · `PST-140`):** Implementado y verificado en `fix/regresion-qa-3-10` y mergeado a `main` (`ba238a3`).

---

## 43. Remediación Urgente de Regresión en Conectores del Lienzo BPMN (`PST-141` · `V 3.14.0`) · Rama `fix/conectores-edge-style`

### 43.1. Diagnóstico raíz del problema
1. En `V 3.11.0` (`PST-138`) se introdujo `DEFAULT_BPMN_ROUTING_MODE = 'ORTHOGONAL'` en `edgeControlPoints.ts` como fallback global cuando un proyecto no tenía definido el estilo de conector. Como ningún proyecto guardado antes de `v03.11` tenía ese campo persistido (como **PRC-002-2026 · Proceso de Gestión de Actas**), todos pasaron automáticamente de **Curvo** a **Ortogonal**.
2. La conversión automática de puntos absolutos a relativos (`estimateEdgeEndpointsFromNodes`) no contemplaba dimensiones diferenciadas por tipo de nodo (`StartEvent`, `EndEvent`, `ExclusiveGateway`, `ParallelGateway`), orientaciones `vertical`/`title_only` ni anclajes de `sourceHandle`/`targetHandle`, pudiendo desplazar unos píxeles los puntos heredados respecto de su posición exacta en pantalla antes de la migración.
3. En modo ortogonal automático (`getSmoothStepPath` y desvíos), múltiples flechas que comparten tramo o salen por el mismo lado de un nodo pueden superponerse en el mismo carril/puerto.
4. `useProjectStore.openProject` / `createNewProject` no resetean el estado de selección (`selectedNodeId`, `selectedNodeIds`, `selectedEdgeId`) en `useCanvasStore`, haciendo que la selección de un proyecto se arrastre al abrir otro.
5. En exportación PDF (*Láminas del Manual PDF*, `pdfDiagramExportService.ts`), las conexiones seguían dibujándose con una curva Bezier fija sin consultar `edgeStyle`, excepciones por conector ni `controlPoints`/`relativeControlPoints`, y en PNG (`ExportStage.tsx` / `pngExportService.ts`) el estilo dependía del store del proyecto abierto en vez del proyecto exportado.

---

### 43.2. Hoja de Ruta Técnica (`PST-141` · `V 3.14.0` — incremento MINOR retrocompatible)

1. **Campo `edgeStyle` del proyecto y migración conservadora (`src/types/project.ts`, `src/types/process.ts`, `src/utils/edgeControlPoints.ts`, `src/store/useProjectStore.ts`, `src/components/modals/EditProjectModal.tsx`):**
   - Agregar `edgeStyle?: 'curved' | 'orthogonal'` en `ProcessProjectFile` (sincronizado internamente con `defaultRoutingMode` para mantener compatibilidad).
   - **Migración automática idempotente al abrir o importar (`migrateProjectEdgeControlPoints`):**
     - Todo proyecto existente creado **antes** de este cambio sin `edgeStyle` explícito (incluyendo los previos a `v03.13` con `defaultRoutingMode === undefined` o `'CURVED'`) queda fijado en `edgeStyle: 'curved'` (`defaultRoutingMode: 'CURVED'`).
     - Si un proyecto guardado entre `v03.11` y `v03.13` ya tenía `defaultRoutingMode: 'ORTHOGONAL'` explícito, se mapea a `edgeStyle: 'orthogonal'`.
     - Solo los proyectos **nuevos** (`createNewProject`) nacen con `edgeStyle: 'orthogonal'` (`defaultRoutingMode: 'ORTHOGONAL'`).
   - En **Editar Ficha del Proceso (`EditProjectModal.tsx`)**, mostrar selector visible **Estilo de conectores (`Curvo` / `Ortogonal`)** y ofrecer botón **"Aplicar estilo a todos los conectores"** con confirmación y paso en historial (`Undo`).

2. **Selector individual como excepción y herencia del proyecto (`src/components/layout/PropertiesPanel.tsx`, `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`, `src/store/useCanvasStore.ts`):**
   - En el panel de propiedades del conector, cuando no tiene excepción propia (`edge.data.routingMode` indefinido), mostrar explícitamente **`Hereda del proyecto (Curvo)`** o **`Hereda del proyecto (Ortogonal)`** según el proyecto.
   - Al elegir manualmente `Ortogonal` o `Curvo`, guardarlo como excepción de ese conector y mostrar el botón **`Volver al del proyecto`** para limpiar la excepción (`routingMode: undefined`).
   - Agregar en el panel (y en la ficha del proyecto) la acción **`Aplicar estilo a todos los conectores`** mediante modal accesible de confirmación (`role="dialog"`, cierre con `Escape`), aplicando el estilo elegido a todo el grafo (limpiando excepciones individuales de conectores y subprocesos si el usuario confirma) con `pushSnapshot` previo para poder deshacer con `Ctrl+Z`.

3. **Conversión exacta a coordenadas relativas sin desplazamiento en pantalla (`src/utils/edgeControlPoints.ts`, `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`):**
   - Mejorar `estimateEdgeEndpointsFromNodes` usando `estimateNodeSize` y el lado real de `sourceHandle`/`targetHandle` (`left`/`right`/`top`/`bottom`).
   - Guardar en `edge.data.migratedAnchor` las posiciones `{ sourcePos, targetPos }` de origen y destino al migrar puntos absolutos heredados hacia `relativeControlPoints`. Mientras ninguno de los dos nodos se haya movido en pantalla, conservar exactamente las coordenadas originales (`0 px` de desvío en pantalla); en cuanto un nodo se mueva o se arrastre un punto, recalcular desde `relativeControlPoints`.
   - Mantener trazado curvo Centripetal Catmull-Rom sin rulos para conectores con puntos de control en modo `curved`.

4. **Separación de tramos y puertos múltiples en trazado ortogonal (`src/utils/smartRouting.ts`, `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`, `src/services/imageExportService.ts`, `src/services/pdfDiagramExportService.ts`, `src/components/export/ExportStage.tsx`):**
   - Calcular canales y distribución por lado a nivel de grafo (`computeOrthogonalEdgeLayoutHints(edges, nodes)`):
     - Repartir varias salidas (o entradas) que comparten el mismo lado de un nodo (`Right`, `Left`, `Top`, `Bottom`) en distintos puntos a lo largo de ese borde (pasos proporcionales separados para evitar superposición de arranque/llegada).
     - Separar con un desplazamiento de **`10 px`** (dentro del rango `8–12 px`) las líneas ortogonales cuyos tramos intermedios o desvíos horizontales/verticales compartan corredor o eje (`centerX` en `getSmoothStepPath` y `detourY`/`stubX` en `calculateBackwardLoopBypass` / `calculateCleanBypass`), tanto para conectores automáticos como en cruces paralelos.

5. **Limpieza de selección al cambiar de proyecto (`src/store/useCanvasStore.ts`, `src/store/useProjectStore.ts`):**
   - Agregar `clearSelection()` en `useCanvasStore` e invocarlo al abrir un proyecto (`openProject`), crear uno nuevo (`createNewProject`) o cerrar el proyecto actual, garantizando `selectedNodeId = null`, `selectedNodeIds = []`, `selectedEdgeId = null` y `subProcessPath = []`.

6. **Exportación PDF (Láminas del Manual) y PNG fiel al estilo (`src/services/pdfDiagramExportService.ts`, `src/components/export/ExportRenderContext.tsx`, `src/components/export/ExportStage.tsx`, `src/services/pngExportService.ts`, `src/services/pdfFullManualExportService.ts`, `src/components/export/ExportCenterModal.tsx`):**
   - Propagar `edgeStyle` / `defaultRoutingMode` del proyecto exportado a `ExportRenderContext` y `ExportStage` (por si se exporta desde el Dashboard sin tener el proyecto abierto en `useProjectStore`), y pasar el conjunto completo de nodos/aristas para aplicar los mismos hints ortogonales y `getSmartEdgePath`.
   - Actualizar `pdfDiagramExportService.ts` (*Láminas del Manual PDF*) y `imageExportService.ts` para usar `resolveEdgeRoutingMode`, `resolveEdgeControlPoints` y `computeOrthogonalEdgeLayoutHints` + `getSmartEdgePath` idénticos al lienzo.

---

### 43.3. Archivos a crear o modificar y verificaciones
- **Archivos:** `src/types/project.ts`, `src/types/process.ts`, `src/utils/edgeControlPoints.ts`, `src/utils/smartRouting.ts`, `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`, `src/components/layout/PropertiesPanel.tsx`, `src/components/modals/EditProjectModal.tsx`, `src/components/modals/ApplyEdgeStyleConfirmModal.tsx` (nuevo), `src/store/useProjectStore.ts`, `src/store/useCanvasStore.ts`, `src/components/export/ExportRenderContext.tsx`, `src/components/export/ExportStage.tsx`, `src/services/pngExportService.ts`, `src/services/imageExportService.ts`, `src/services/pdfDiagramExportService.ts`, `src/components/export/ExportCenterModal.tsx`, `tests-client/edgeControlPoints.test.ts`, `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `scripts/generate-user-stories.cjs`.
- **Tests:** Verificar migración conservadora (`curved` en proyectos pre-v3.13 y `orthogonal` en nuevos), exactitud pixel-a-pixel de puntos convertidos con fixture de proyecto existente, herencia + excepción + botón *Volver al del proyecto*, aplicar a todos con Undo, separación de tramos ortogonales (`8–12 px`) y múltiples puertos en mismo lado, selección vacía tras `openProject`, y SVG de Láminas PDF + PNG respetando `edgeStyle`.

### 43.4. Estado de Ejecución (2026-12-09)
> **Estado:** ✅ Aprobado ("vamos") e implementado en `fix/conectores-edge-style` (`PST-141` · `V 3.14.0`). Sin migraciones SQL requeridas.

---

## 44. Corrección de Timeout en Exportación PNG (`PST-142` · `V 3.14.1`)

> **Estado:** ✅ Aprobado ("Vamos!") e implementado en `main` (`PST-142` · `V 3.14.1`). Sin migraciones SQL requeridas.

### 44.1. Diagnóstico raíz del error
El mensaje *"Error al generar imagen PNG: Error: El diagrama tardó demasiado en prepararse para exportar"* (`READY_TIMEOUT_MS = 20000` en `src/services/pngExportService.ts`) se dispara cuando `ReadySignal` dentro de `src/components/export/ExportStage.tsx` nunca invoca `onReady(viewport)`.

Al analizar `@xyflow/react` y `ExportStage.tsx` se identificó la causa exacta:
1. `<ExportStage>` monta `<ReactFlow nodes={nodes} edges={edges} ... />` en **modo controlado pero sin pasar `onNodesChange`** (ni `defaultNodes`/`defaultEdges`).
2. Cuando un diagrama contiene **cualquier nodo sin `measured: { width, height }`** (por ejemplo: diagramas guardados antes de que React Flow persistiera `measured`, proyectos generados por *Texto a BPMN*, importados desde JSON, o subprocesos que todavía no se abrieron en el lienzo — como en *Tratamiento de Emplazamientos*), `adoptUserNodes` marca `nodesInitialized = false` en el store interno de React Flow.
3. A continuación `ResizeObserver` mide cada nodo del DOM y dispara cambios de tipo `dimensions` mediante `triggerNodeChanges`, pero como `hasDefaultNodes === false` y `onNodesChange` es `undefined`, React Flow descarta esos cambios de medición. En consecuencia, `useNodesInitialized()` queda trabado en **`false` de forma indefinida** hasta cumplirse los 20 segundos.
4. De forma complementaria, `prepareGraphForExport` (`src/utils/exportGraph.ts`) no limpia referencias `parentId` huérfanas ni descarta hijos de padres `hidden: true`, y `document.fonts?.ready` en `ExportStage.tsx` no tiene tope de tiempo propio.

### 44.2. Hoja de Ruta Técnica (`PST-142` · `V 3.14.1` — incremento PATCH)
1. **Habilitar medición interna real en `src/components/export/ExportStage.tsx`:**
   - Pasar `defaultNodes={nodes}` y `defaultEdges={edges}` (modo no controlado, dado que cada exportación monta y desmonta una instancia nueva de `ExportStage`) o manejar `useNodesState` con `onNodesChange`, permitiendo que React Flow aplique los cambios `dimensions` de `ResizeObserver` y actualice `nodesInitialized = true`.
   - Agregar límite de espera seguro (~3 s) sobre `document.fonts?.ready` para que fuentes lentas nunca bloqueen el `ReadySignal`.
2. **Saneamiento de padres ocultos o huérfanos en `src/utils/exportGraph.ts`:**
   - En `prepareGraphForExport`, excluir también hijos de nodos `hidden: true` y quitar `parentId` huérfano si el padre no existe entre los nodos retenidos, evitando que React Flow omita la inicialización de nodos hijos.
3. **Tests automatizados en `tests-client/exportStage.test.ts` (o `exportGraph.test.ts`):**
   - Verificar que `prepareGraphForExport` limpia hijos de nodos ocultos y `parentId` huérfanos.
   - Montar `ExportStage` en JSDOM (con mock de `ResizeObserver` disparando medidas reales) usando nodos **sin `measured`** (caso *Tratamiento de Emplazamientos*) y comprobar que `onReady` se dispara sin esperar al timeout.
4. **Versionado y publicación (`AGENTS.md`):**
   - Sincronizar versión **PATCH `3.14.1`** (`V 03.14.01`) en `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md` y `scripts/generate-user-stories.cjs` (`PST-142`).
   - Ejecutar `npm test`, `npm run build` (actualiza `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`), commit, merge/push a `main` y verificación en producción (`graficador-de-procesos.vercel.app`).

### 44.3. Archivos a modificar
- `src/components/export/ExportStage.tsx`
- `src/utils/exportGraph.ts`
- `tests-client/exportGraph.test.ts` (y nuevo test de componente/montaje para `ExportStage`)
- `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `scripts/generate-user-stories.cjs`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`, `PLAN_ACCION.md`.

---

## 45. Alineación Exacta de Conectores y Compuertas en Exportación PNG (`PST-143` · `V 3.14.2`)

> **Estado:** ✅ Aprobado ("vamos") e implementado en `main` (`PST-143` · `V 3.14.2`). Sin migraciones SQL requeridas.

### 45.1. Diagnóstico raíz del problema
Al comparar la imagen PNG descargada (*Tratamiento de Emplazamientos*) contra la captura en vivo del lienzo y el acercamiento de `GTW-01`, se detectaron tres causas geométricas y de sincronización:
1. **Compuertas (`ExclusiveGateway` / `ParallelGateway`) sin ajuste al borde en `src/utils/edgeAnchors.ts`:**
   - `snapToNodeBorder` omitía explícitamente las compuertas (`if (box.type?.includes('Gateway')) return point;`).
   - Como `GatewayNode` dibuja un rombo `w-16 h-16` (`64×64` px) rotado `45°` con `<Handle>` en `left: -7px` / `right: -7px` y `-rotate-45`, al ocultar los handles con `opacity: 0` en `.ps-export-stage`, React Flow dejaba los extremos de las aristas en el borde exterior del rectángulo del handle (~`10–17 px` flotando fuera del rombo, como se observa en `GTW-01` y `GTW-02`).
2. **Desfasaje por `measured` desactualizado o ausente en `ExportStage.tsx` / `SequenceFlowEdge.tsx`:**
   - Si los nodos ingresan con un `measured` previo desactualizado respecto del renderizado de exportación, `useNodesInitialized()` se marca `true` antes de que `ResizeObserver` aplique las dimensiones reales de la tarjeta, haciendo que `snapToNodeBorder` dibuje líneas por dentro o desconectadas de la tarjeta (`toBox` usaba solo `n.measured?.width ?? 0` sin fallback a `n.width` / estilo ni esperaba remediación).
3. **Handles ocultos vs. uniones continuas en exportación (`PST-117`):**
   - Al mantenerse ocultos los círculos de handle en la exportación PNG (criterio de `PST-117`), tanto los nodos rectangulares/circulares (`TaskNode`, `StartEventNode`, `EndEventNode`, `SubProcessNode`) como las compuertas rotadas deben anclar el trazo exactamente en el borde visible donde apoya cada handle en pantalla.

### 45.2. Hoja de Ruta Técnica (`PST-143` · `V 3.14.2` — incremento PATCH)
1. **Anclaje geométrico de compuertas rotadas en `src/utils/edgeAnchors.ts`:**
   - Calcular para `ExclusiveGateway` y `ParallelGateway` el centro del rombo `64×64` (`cx = box.x + box.width / 2`, `cy = box.y + 32`) y los puntos medios reales de sus aristas rotadas (`± 16 * Math.SQRT2`), apoyando el conector exactamente sobre la cara superior-izquierda (`Left`) e inferior-derecha (`Right`) del rombo igual que las uniones mostradas en el acercamiento de pantalla.
2. **Re-medición limpia garantizada en `src/components/export/ExportStage.tsx` y respaldo en `SequenceFlowEdge.tsx`:**
   - Limpiar cualquier `measured` previo heredado al preparar `defaultNodes` en `ExportStage.tsx`, forzando a React Flow a medir con `ResizeObserver` los anchos y altos reales antes de disparar `onReady`.
   - En `SequenceFlowEdge.tsx` (`toBox`), agregar fallback seguro a `n.width` / `n.height` cuando `n.measured` aún esté pendiente.
3. **Verificación visual en Chrome y tests unitarios (`tests-client/edgeAnchors.test.ts`, `tests-client/exportGraph.test.ts`):**
   - Agregar tests para `snapToNodeBorder` en `ExclusiveGateway` / `ParallelGateway` (`left`, `right`, `top`, `bottom`) y verificar en navegador que no queden espacios ni superposiciones en ningún conector del diagrama.
4. **Versionado y publicación (`AGENTS.md`):**
   - Sincronizar versión **PATCH `3.14.2`** (`V 03.14.02`) en `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md` y `scripts/generate-user-stories.cjs` (`PST-143`).
   - Ejecutar `npm test`, `npm run build` (actualiza `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`), commit, push a `main` y verificación en producción (`graficador-de-procesos.vercel.app`).

### 45.3. Archivos a modificar
- `src/utils/edgeAnchors.ts`
- `src/components/export/ExportStage.tsx`
- `src/components/canvas/custom-edges/SequenceFlowEdge.tsx`
- `tests-client/edgeAnchors.test.ts`, `tests-client/exportGraph.test.ts`
- `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `scripts/generate-user-stories.cjs`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`, `PLAN_ACCION.md`.

---

## 46. Soporte y Normalización de Conectores `smartStep` (Texto-a-BPMN) para Exportación PNG y Lienzo (`PST-144` · `V 3.15.0`)

> **Estado:** ✅ Aprobado e implementado en `main` (`PST-144` · `V 3.15.0`). Sin migraciones SQL requeridas.

### 46.1. Diagnóstico raíz del problema
Al reproducir en Chrome headless el caso real de **"Tratamiento de Emplazamientos"** tras publicar `V 03.14.02`, se comprobó por qué las líneas seguían apareciendo desconectadas (`~13 px` fuera de las tarjetas/eventos y `~3 px` fuera de las compuertas):

1. **Tipo de conector huérfano (`type: 'smartStep'`) generado por Texto-a-BPMN:**
   - El generador en `src/services/textToBpmn/build.ts` (línea 69, introducido en `PST-123`) emitía todas las aristas con `type: 'smartStep'`.
   - Sin embargo, el registro `EDGE_TYPES` de `src/components/canvas/flowTypes.ts` (compartido por `ProcessCanvas.tsx`, `ExportStage.tsx` y `ProcessDiagramPrintView.tsx`) y el de `src/components/presentation/ProcessPresentationModal.tsx` solo registran `sequenceFlow: SequenceFlowEdge` (no existe `smartStep`).
   - A su vez, `prepareGraphForExport` (`src/utils/exportGraph.ts`) conservaba `e.type || 'sequenceFlow'`, manteniendo `smartStep` intacto.
2. **Consecuencia en pantalla y en exportación PNG:**
   - Al no encontrar `'smartStep'` en `EDGE_TYPES`, React Flow hacía *fallback* silencioso a su conector nativo **`BezierEdge`** (`stroke: rgb(177, 177, 183)`, `1px`, sin `SequenceFlowEdge`).
   - Por ese motivo, en la pantalla en vivo se veían curvas grises finas tocando los círculos de `<Handle>`, mientras que en el PNG exportado (`.ps-export-stage .react-flow__handle { opacity: 0 }`) **`SequenceFlowEdge` ni `snapToNodeBorder` llegaban a ejecutarse nunca** sobre diagramas creados con Texto-a-BPMN.
   - Al renderizar el mismo diagrama con `SequenceFlowEdge`, tanto el lienzo como el PNG muestran el trazado correcto del conector (respetando `edgeStyle: 'curved'` en proyectos existentes, `strokeColor`, `strokeWidth`, etiquetas condicionales y uniones con `0 px` de separación en tarjetas, eventos y rombos de compuerta).

### 46.2. Hoja de Ruta Técnica (`PST-144` · `V 3.14.3` — incremento PATCH)
1. **Alias retrocompatible en `EDGE_TYPES`:**
   - En `src/components/canvas/flowTypes.ts` y `src/components/presentation/ProcessPresentationModal.tsx`, mapear `smartStep: SequenceFlowEdge` junto a `sequenceFlow: SequenceFlowEdge` para que ninguna arista existente vuelva a caer en el `BezierEdge` nativo.
2. **Emisión canónica y normalización segura de proyectos existentes:**
   - En `src/services/textToBpmn/build.ts`, corregir la generación nueva a `type: 'sequenceFlow'`.
   - En `src/utils/exportGraph.ts` (`prepareGraphForExport`), normalizar `(!e.type || e.type === 'smartStep') ? 'sequenceFlow' : e.type` al preparar la exportación.
   - En `src/utils/edgeControlPoints.ts` (`migrateProjectEdgeControlPoints`), normalizar `'smartStep'` (y tipo vacío) a `'sequenceFlow'` al abrir proyectos existentes, conservando intactos `edgeStyle: 'curved'`, colores, etiquetas y puntos de control existentes.
3. **Verificación y tests automatizados:**
   - Agregar tests en `tests-client/exportGraph.test.ts`, `tests-client/edgeControlPoints.test.ts` y `tests-client/textToBpmn.test.ts` validando que `build.ts` emite `'sequenceFlow'` y que tanto `prepareGraphForExport` como `migrateProjectEdgeControlPoints` normalizan aristas legadas `'smartStep'`.
   - Verificar visualmente en Chrome headless con el grafo de prueba que todos los conectores anclan a `0 px` del borde de tarjetas, eventos y compuertas.
4. **Versionado y publicación (`AGENTS.md`):**
   - Sincronizar versión **PATCH `3.14.3`** (`V 03.14.03`) en `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md` y `scripts/generate-user-stories.cjs` (`PST-144`).
   - Ejecutar `npm test` y `npm run build` (actualiza `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`), commit, push a `main` y verificación en producción (`graficador-de-procesos.vercel.app`).

### 46.3. Archivos a modificar
- `src/components/canvas/flowTypes.ts`
- `src/components/presentation/ProcessPresentationModal.tsx`
- `src/services/textToBpmn/build.ts`
- `src/utils/exportGraph.ts`
- `src/utils/edgeControlPoints.ts`
- `tests-client/exportGraph.test.ts`, `tests-client/edgeControlPoints.test.ts`, `tests-client/textToBpmn.test.ts`
- `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md`, `scripts/generate-user-stories.cjs`, `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`, `PLAN_ACCION.md`.

---

## 47. PDF Multi-Hoja Fiel como Mosaico / Póster de la Imagen PNG para Imprimir y Unir (`PST-145` · `V 3.15.0`)

> **Estado:** ✅ Aprobado e implementado en `main` (`PST-145` · `V 3.15.0`, junto con Sección 46). Sin migraciones SQL requeridas.

### 47.1. Diagnóstico del PDF actual (`pdfDiagramExportService.ts`)
Al revisar el código de [pdfDiagramExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfDiagramExportService.ts) y compararlo con la captura de **Tratamiento de Emplazamientos** (`HOJA 1 DE 3`):
1. **Motor duplicado e inexacto (`generateFrameSvg`):** el PDF no usaba `ExportStage` (la imagen fiel de pantalla/PNG), sino un SVG artesanal aparte que dibuja tarjetas simplificadas, trunca textos (*"Entregar copia d forma"*, *"al"*), ignora dimensiones reales de nodos/compuertas y desincroniza trazos de conectores.
2. **Encuadre y unión entre hojas:** `calculateAutoFrames` aplica un solape fijo arbitrario (`actualFrameWidth - 40`) y `pdf.addImage` estira cada cuadro al tamaño total del área imprimible, dificultando imprimir varias hojas a escala idéntica para recortar y pegarlas borde con borde.
3. **Compresión con pérdida:** rasterizaba el SVG como JPEG `0.95` en vez de recortes PNG sin pérdida desde el canvas de alta resolución.

### 47.2. Hoja de Ruta Técnica (`PST-145` · `V 3.15.0` — incremento MINOR)
1. **Reutilizar el motor fiel del PNG en [pngExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pngExportService.ts):**
   - Extraer `renderDiagramToCanvas(graph, options)` para obtener el `HTMLCanvasElement` exacto del diagrama (`ExportStage` + `html-to-image`, con conectores `smartStep` ya corregidos por Sección 46, fuentes embebidas, fondo del lienzo o con grilla, y escala `2×`/`3×` segura frente a límites del navegador).
   - Mantener `exportDiagramPng` como consumidor directo de `renderDiagramToCanvas` sin duplicar lógica.
2. **Motor de teselado / póster exacto y testeable (`computePosterTiles` en [pdfDiagramExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfDiagramExportService.ts)):**
   - **Modo Mosaico Automático (por defecto):** divide la imagen rasterizada única en una grilla exacta de `cols × rows` hojas (`A4`, `Carta`, `A3` en horizontal o vertical) con **escala física uniforme (`px/mm` idéntica en todas las páginas)** y corte limpio borde-a-borde (`0 px` perdidos ni deformados).
   - Permite fijar **cantidad de hojas de ancho** (`Automático`, `2`, `3`, `4`, `5`) o dejar que `Automático` calcule las columnas y filas óptimas manteniendo texto legible (por ejemplo, un diagrama horizontal tipo *Tratamiento de Emplazamientos* queda en `3 × 1` hojas continuas).
   - **La última columna o fila parcial no se estira**: se dibuja a su ancho/alto proporcional exacto para que al unir las hojas en papel las líneas de carriles, conectores y tarjetas coincidan al milímetro.
   - **Marcas de corte y guía de unión opcionales** en los márgenes de la lámina (`Hoja X de Y · Fila F, Col C`), más recorte sin pérdida en PNG por cada hoja desde el canvas fuente.
   - **Compatibilidad con recuadros manuales (`printFrames`):** si el usuario elige usar sus recuadros personalizados de [PrintFrameOverlay.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/PrintFrameOverlay.tsx), cada frame también se recorta desde el **mismo canvas fiel** (`ExportStage`) mapeando coordenadas de flujo a píxeles del canvas (sin `generateFrameSvg`).
3. **Opciones claras en [ExportCenterModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/export/ExportCenterModal.tsx) y callers (`PrintFrameOverlay.tsx`, `ProcessDiagramPrintView.tsx`):**
   - En la tarjeta **"Láminas del Diagrama en PDF (Multi-Hoja)"** del Centro de Exportación, incorporar selectores compactos en español rioplatense:
     - **Tamaño / orientación:** `A4 Horizontal`, `A4 Vertical`, `A3 Horizontal`, `Carta Horizontal`.
     - **División:** `Automática (Póster)`, `2 hojas de ancho`, `3 hojas de ancho`, `4 hojas de ancho` (y opción `Recuadros manuales` si hay frames guardados).
     - **Guías y membrete:** opciones compactas para `Membrete técnico` y `Marcas de corte para unir`.
   - Pasar el grafo del nivel activo (`getGraphForPath`), colores activos del tema (`activeColors.canvasBg`, `dotGridColor`) y `edgeStyle` del proyecto desde los 3 puntos de disparo (`ExportCenterModal`, `ProcessDiagramPrintView`, `PrintFrameOverlay`).
4. **Tests y verificación:**
   - Tests unitarios en `tests-client/pdfPosterTiling.test.ts` verificando: escala uniforme entre todas las teselas, suma exacta de recortes igual a `(pixelWidth, pixelHeight)` sin solapes ni huecos, cálculo de `cols × rows` en diagramas apaisados y altos, y mapeo de `printFrames` manuales.
   - Verificación en Chrome headless generando un PDF multi-hoja real sobre el diagrama *Tratamiento de Emplazamientos* y comprobando que la reconstrucción de sus páginas coincide pixel a pixel con la imagen PNG completa.
5. **Versionado y publicación (`AGENTS.md`):**
   - Implementar junto con la Sección 46 (`PST-144` + `PST-145`), sincronizando versión **MINOR `3.15.0`** (`V 03.15.00`) en `src/constants/version.ts`, `package.json`, `package-lock.json`, `CHANGELOG.md` y `scripts/generate-user-stories.cjs`.
   - Ejecutar `npm test` y `npm run build` (actualiza `HISTORIAS_DE_USUARIO_PROCESSTUDIO.xlsx`), commit, push a `main` y verificación en producción.

### 47.3. Archivos a modificar / crear
- `src/services/pngExportService.ts` (extraer `renderDiagramToCanvas`)
- `src/services/pdfDiagramExportService.ts` (`computePosterTiles`, slicing PNG fiel y marcas de corte)
- `src/components/export/ExportCenterModal.tsx` (controles de formato, columnas/división, membrete y marcas de corte)
- `src/components/report/ProcessDiagramPrintView.tsx` y `src/components/canvas/PrintFrameOverlay.tsx` (pasar tema activo y `edgeStyle`)
- `tests-client/pdfPosterTiling.test.ts`
- (Junto con Sección 46): `src/components/canvas/flowTypes.ts`, `src/components/presentation/ProcessPresentationModal.tsx`, `src/services/textToBpmn/build.ts`, `src/utils/exportGraph.ts`, `src/utils/edgeControlPoints.ts`, `tests-client/exportGraph.test.ts`, `tests-client/edgeControlPoints.test.ts`, y archivos de versión/documentación (`3.15.0`).

---

## 48. Plan Maestro de Remediación en 7 Etapas (Especificación 21/12/2026 sobre `V 03.15.00`)

> **Estado:** ⏳ Plan registrado para revisión y aprobación por etapas de Edgar. **Ningún código ha sido modificado aún.** Todo cambio se ejecutará **de a un solo ID por vez**, presentando diagnóstico y alcance mínimo antes de editar cada punto.

### 48.1. Reglas de resguardo (Lo que NO debe cambiar — Sección 2)
- **Compatibilidad y datos existentes:** no alterar proyectos ni organigramas ya guardados ni ejecutar migraciones automáticas al abrirlos; respetar la importación de JSON de `03.15.00`, todos los nombres de campos del JSON de procesos y organigramas, y los prefijos/numeración de códigos (`PRC-`, `ORG-`, `UO-`, `STF-`, `TSK-`, `QCP-`, `GTW-`, `PAR-`, `INI-`, `FIN-`, `CAR-`, `SUB-`, `TMR-`, `RSK-`).
- **Seguridad y módulos excluidos:** no tocar autenticación, 2FA, roles, permisos, administración ni auditoría; no modificar funciones operativas listadas en Sección 2.3 ni lo listado en Anexo B.
- **Referencias base intactas:** respetar distribución del SVG, resultados del flujograma sin retornos, estética/temas/tamaños manuales del usuario.

### 48.2. Planificación por etapas (orden estricto Sección 5, 1 ID por vez)
1. **Etapa 1 — Contenido confiable (`C1` → `C6` → `C4` → `C5`):**
   - `C1`: Flujograma secuencial con detección de retornos y vista paginada consistente (`flowchartLayout.ts`, `FlowchartPrintDocument.tsx`).
   - `C6`: Conteo unificado de etapas, exclusión de carriles/compuertas de unión en secuencia y RACI, formato español de plazos (`topologicalSort.ts`, `raciCalculator.ts`, `leadTimeCalculator.ts` / listado, `pdfFullManualExportService.ts`, `TechnicalReportView.tsx`, `docxExportService.ts`).
   - `C4`: Eliminar textos inventados reemplazando por *"Sin definir"*, pasar sugerencias automáticas a opcionales aprobables, RACI por defecto solo con `A/R` del carril y aviso de datos faltantes previo a exportar (`defaultProjects.ts`, `raciCalculator.ts`, `sipocEngine.ts`, `topologicalSort.ts`, `pdfFullManualExportService.ts`, `TechnicalReportView.tsx`, `docxExportService.ts`, `ProcessDocumentationModal.tsx`).
   - `C5`: Matrices RACI y SIPOC y firmas sin cortes ni caracteres rotos en Manual PDF (`pdfFullManualExportService.ts`).
   - *Hito de avance:* Aprobación de Edgar sobre el manual y flujograma de Compras (`PRC-5354`/`PRC-5356`).
2. **Etapa 2 — Diagrama legible (`C3` → `C2` → `U3`):**
   - `C3`: Ancho máximo `320 px` (`D4`) con salto de línea, cálculo con tamaño real al Auto-Ordenar y al agregar con `+`, evitando solapar el encabezado de carril (`TaskNode.tsx`, `layoutGeometry.ts`, `autoLayoutAndGeneratorService.ts`, `useCanvasStore.ts`).
   - `C2`: Puntas de flecha visibles en destino heredando el color del conector en lienzo, PNG y PDF multi-hoja sin ser tapadas por handles (`SequenceFlowEdge.tsx`, `ProcessCanvas.tsx`, `ExportStage.tsx`).
   - `U3`: Evitar truncado de etiquetas cortas (`Sí`/`No`) y ocultar íconos de edición de carriles en exportación PNG (`SequenceFlowEdge.tsx`, `SwimlaneNode.tsx`, `pngExportService.ts`).
3. **Etapa 3 — Generación e integración (`C7` → `A1` → `A10` → `U13`):**
   - `C7`: Reconocimiento completo de áreas con `"y"` según prioridad (organigrama vinculado → carriles → catálogo → texto previo a `:`), sin tareas falsas, con edición de título y borrado de pasos en vista previa (`src/services/textToBpmn/*`, `TextToDiagramModal.tsx`).
   - `A1`: Vincular carriles con organigrama desde ambos formularios, coincidencia exacta insensible a mayúsculas/tildes en texto a BPMN, sugerencia de titulares/cargos en Responsable (`ManageLanesModal.tsx`, `PropertiesPanel.tsx`, `autoLayoutAndGeneratorService.ts`).
   - `A10`: Aviso explícito con botón de reintento cuando `/api/ai/generate` responda `503` + diagnóstico de la causa del `503` (`TextToDiagramModal.tsx`, `src/services/textToBpmn/ai.ts`, `server/`).
   - `U13`: Abrir el generador vacío en proyectos nuevos (`TextToDiagramModal.tsx`).
4. **Etapa 4 — Control documental (`A4` → `A5` → `A3` → `A13` → `A14`):**
   - `A4`: Motivo obligatorio al guardar versión y eliminación de referencias a Git / PC Casa / PC Trabajo.
   - `A5`: Versiones guardadas inmutables separadas del borrador activo + comparador completo (conectores, etiquetas, carriles, RACI).
   - `A3`: Circuito de estados (`Borrador → Revisión → Aprobado → Vigente`) con solo lectura al aprobar y opción configurable de exigir revisor distinto del autor (`D2`).
   - `A13`: Selector de edición ISO 9001 por proyecto (`2015` por defecto / `2026`, `D3`) aplicado a todas las salidas.
   - `A14`: Documentar explícitamente en una línea junto al sello SHA-256 qué datos exactos cubre según el código.
5. **Etapa 5 — Archivos de salida (`C8` → `A6` → `A9` → `A8` → `A7`):**
   - `C8`: Exportador `.bpmn` válido con `BPMNEdge`, `BPMNShape` de participante, tamaños estándar por tipo, `timerEventDefinition`, contenido de subproceso, `documentation` y `extensionElements` propios (`bpmnXmlExporter.ts`).
   - `A6`: Reducción de peso del Manual PDF (< 5 MB) manteniendo legibilidad al `400 %` (`pdfFullManualExportService.ts`).
   - `A9`: En PDF multi-hoja, cortar entre figuras cuando sea posible, descartar franjas vacías y usar fondo blanco por defecto con opción de fondo del lienzo (`pdfPosterTiling.ts`, `pdfDiagramExportService.ts`, `ExportCenterModal.tsx`).
   - `A8`: Secciones de subproceso con diagrama y actividades numeradas dentro del Manual (`pdfFullManualExportService.ts`, `TechnicalReportView.tsx`, `topologicalSort.ts`).
   - `A7`: Generación de archivo `.docx` real y editable con tablas, diagrama, SIPOC, RACI e historial (`docxExportService.ts`).
6. **Etapa 6 — Alcance para empresas (`A2` → `A12` → `A11`):**
   - `A2`: Permitir subordinados bajo unidades Staff conservando su ubicación lateral y línea punteada (`OrgChartPropertiesPanel.tsx`, `orgChartLayout.ts`, `orgChartQuality.ts`).
   - `A12`: Selector de plantilla de organigrama (Empresa vs. Organismo Público) sin términos estatales en plantilla empresa (`NewOrgChartModal.tsx`, `orgChartService.ts`).
   - `A11`: Tiempo de trabajo opcional por tarea separado del plazo SLA, porcentajes de rama configurables y exclusión de compuertas como cuellos de botella en simulador (`processSimulator.ts`, `PropertiesPanel.tsx`, `SimulationModal.tsx`).
7. **Etapa 7 — Usabilidad (`U1, U2, U4, U5, U6, U7, U8, U9, U10, U11, U12, U14, U15, U16, U17` + diagnóstico `U18`):**
   - Resolución estricta uno por vez siguiendo la tabla de sección 4.3, ejecutando el control obligatorio posterior a cada punto.

### 48.3. Primer punto a intervenir (`C1` — Orden del flujograma secuencial con retornos)
- **Estado:** ✅ Implementado en `V 3.15.1` (`PST-146`), pendiente de revisión de pantalla en Compras y aprobación de Edgar para continuar con `C6`.
- **Archivos intervinientes:** [src/services/flowchartLayout.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/flowchartLayout.ts), [src/components/flowchart/FlowchartPrintDocument.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/flowchart/FlowchartPrintDocument.tsx), [FlowchartView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/flowchart/FlowchartView.tsx) y [FlowchartNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/flowchart/FlowchartNode.tsx).
- **Causa confirmada:** Ambos archivos asignaban rangos mediante BFS *longest-path* con límite `MAX_VISITS` sin detectar aristas de retorno (`back-edges`), por lo que los lazos de retorno incrementaban los rangos del ciclo y desplazaban nodos tempranos al final y el `FIN-01` al medio.
- **Cambio mínimo aplicado:** Detección de retornos vía DFS desde `StartEvent` (o raíces sin entradas) excluyéndolos únicamente del cálculo de rangos/capas en ambos modos, trazado lateral ámbar punteado en lienzo interactivo e indicación `"Vuelve a ..."` en vista paginada.

### 48.4. Segundo punto a intervenir (`C6` — Pasos e indicadores mal contados)
- **Estado:** ✅ Implementado en `V 3.15.2` (`PST-147`), pendiente de revisión en pantalla y aprobación de Edgar para avanzar a `C4`.
- **Archivos modificados:** [leadTimeCalculator.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/leadTimeCalculator.ts), [quality.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/quality.ts), [topologicalSort.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/topologicalSort.ts), [raciCalculator.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/raciCalculator.ts), [TechnicalReportView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/report/TechnicalReportView.tsx), [pdfFullManualExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfFullManualExportService.ts), [docxExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/docxExportService.ts), [server/routes/projects.ts](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/projects.ts) y [processMetricsC6.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/processMetricsC6.test.ts).

### 48.5. Tercer punto a intervenir (`C4` — Datos que nadie cargó)
- **Estado:** ✅ Implementado en `V 3.15.3` (`PST-148`), pendiente de verificación en navegador y aprobación de Edgar para avanzar con `C5`.
- **Archivos modificados:** [sipocEngine.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/sipocEngine.ts), [SipocMatrixView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/sipoc/SipocMatrixView.tsx), [topologicalSort.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/topologicalSort.ts), [raciCalculator.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/raciCalculator.ts), [pdfFullManualExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfFullManualExportService.ts), [docxExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/docxExportService.ts), [autoLayoutAndGeneratorService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/autoLayoutAndGeneratorService.ts), [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts), [MissingDataWarningModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/MissingDataWarningModal.tsx), [TechnicalReportView.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/report/TechnicalReportView.tsx), [ExportCenterModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/export/ExportCenterModal.tsx), [CommandPaletteModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/CommandPaletteModal.tsx), [raciSipocAuditor.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/raciSipocAuditor.test.ts) y [missingDataC4.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/missingDataC4.test.ts).

### 48.6. Cuarto punto a intervenir (`C5` — Matrices cortadas en el manual PDF)
- **Estado:** ✅ Implementado en `V 3.15.4` (`PST-149`), cerrando **Etapa 1** (`C1`, `C6`, `C4`, `C5`) pendiente de verificación en navegador por Edgar antes de iniciar **Etapa 2 (`C3`)**.
- **Archivos modificados/creados:** [pdfTableLayout.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/pdfTableLayout.ts), [pdfFullManualExportService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/pdfFullManualExportService.ts) y [pdfTableLayoutC5.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/pdfTableLayoutC5.test.ts).

### 48.7. Quinto punto a intervenir (`C3` — Figuras encimadas al auto-ordenar o agregar, Etapa 2)
- **Estado:** ✅ Implementado en `V 3.15.5` (`PST-150`), pendiente de verificación en navegador por Edgar antes de continuar con `C2`.
- **Archivos modificados:** [TaskNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/TaskNode.tsx), [SubProcessNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/SubProcessNode.tsx), [QualityCheckpointNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/QualityCheckpointNode.tsx), [layoutGeometry.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/layoutGeometry.ts), [useCanvasStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts), [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [CommandPaletteModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/CommandPaletteModal.tsx) y [layoutGeometry.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/layoutGeometry.test.ts).

### 48.8. Sexto punto a intervenir (`C2` — Puntas de flecha en los conectores, Etapa 2)
- **Estado:** ✅ Implementado en `V 3.15.6` (`PST-151`), pendiente de verificación visual por Edgar antes de continuar con `U3`.
- **Archivos modificados/creados:** [edgeArrowhead.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/edgeArrowhead.ts), [SequenceFlowEdge.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-edges/SequenceFlowEdge.tsx) y [edgeArrowheadC2.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/edgeArrowheadC2.test.ts).

### 48.9. Séptimo punto a intervenir (`U3` — Etiquetas cortadas e íconos de edición en PNG, Etapa 2)
- **Estado:** ✅ Implementado en `V 3.15.7` (`PST-152`), cerrando **Etapa 2** (`C3`, `C2`, `U3`) pendiente de verificación en navegador por Edgar antes de iniciar **Etapa 3 (`C7`)**.
- **Archivos modificados/creados:** [SequenceFlowEdge.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-edges/SequenceFlowEdge.tsx), [SwimlaneNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/SwimlaneNode.tsx) y [exportStageU3.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/exportStageU3.test.ts).

### 48.10. Octavo punto a intervenir (`C7` — Áreas con «y», títulos deformados y vista previa editable, Etapa 3)
- **Estado:** ✅ Implementado en `V 3.15.8` (`PST-153`), pendiente de verificación visual por Edgar antes de continuar con `A1`.
- **Archivos modificados:** [lexicon.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/lexicon.ts), [roles.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/roles.ts), [action.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/action.ts), [flow.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/flow.ts), [lint.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/lint.ts), [index.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/index.ts), [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx), [textToBpmnCases.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/textToBpmnCases.test.ts) y [textToBpmnPreview.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/textToBpmnPreview.test.ts).

### 48.11. Noveno punto a intervenir (`A1` — Vincular carriles con el organigrama y sugerir responsables, Etapa 3)
- **Estado:** ✅ Implementado en `V 3.15.9` (`PST-154`), pendiente de verificación en navegador por Edgar antes de continuar con `A10`.
- **Archivos modificados/creados:** [orgChartProjectSuggestions.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/utils/orgChartProjectSuggestions.ts), [PropertiesPanel.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx), [roles.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/roles.ts), [build.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/build.ts), [flow.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/flow.ts), [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx) y [orgChartProjectLinkA1.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/orgChartProjectLinkA1.test.ts).

### 48.12. Décimo punto a intervenir (`A10` — Error 503 del servicio de IA y reintento en vista previa, Etapa 3)
- **Estado:** ✅ Implementado en `V 3.15.10` (`PST-155`), pendiente de verificación visual por Edgar antes de continuar con `U13`.
- **Archivos modificados:** [ai.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/ai.ts), [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx) y [textToBpmnAi.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/textToBpmnAi.test.ts).
- **Causas confirmadas en el código:**
  1. **Diagnóstico del `503` en [server/routes/misc.ts:12,283-316](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/misc.ts#L283-L316):** el proxy apunta a `gemini-3.5-flash` (vigente) y responde `HTTP 503` exclusivamente cuando falta `GEMINI_API_KEY` en el servidor o cuando Gemini upstream responde `429`/`503` (alta demanda/saturación) en el primer intento y en el reintento tras `1500 ms`.
  2. **Ocultamiento en UI ([TextToDiagramModal.tsx:191-212,468-476](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx#L191-L212)):** cuando `generateDraftWithAi` devuelve `{ error }`, el modal dispara únicamente un toast pasajero (`showNotification`), cae al analizador local (`setDraftSource('local')`) y muestra solo la pastilla `"Analizador local"` en el Paso 2 sin explicar el fallo ni ofrecer un botón para reintentar.
- **Cambio mínimo propuesto:**
  - Registrar `aiFallbackError` en `TextToDiagramModal.tsx` cuando falle el análisis con IA y mostrar en el Paso 2 un bloque `role="alert"` visible: **"La IA no respondió. Se usó el analizador local."** junto con el motivo del error (`aiFallbackError`) y un botón **"Reintentar con IA"** que relance la llamada a Gemini sobre el mismo `inputText` conservado.
  - Preservar el estado HTTP (`503` / `429` / `502`) cuando `ApiError` provenga de `/api/ai/generate` en `ai.ts`.
  - *No toca:* el respaldo automático mediante el analizador local, `server/routes/misc.ts` ni la lógica del proxy de IA ya validada en `tests/ai-proxy.test.ts`.

### 48.13. Undécimo punto a intervenir (`U13` — Abrir el generador vacío en proyectos nuevos, Etapa 3)
- **Estado:** ✅ Implementado en `V 3.15.11` (`PST-156`), cerrando la **Etapa 3** (`C7`, `A1`, `A10`, `U13`) pendiente de verificación en navegador por Edgar antes de iniciar **Etapa 4 (`A4`)**.
- **Archivos modificados:** [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx) y [textToBpmnAi.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/textToBpmnAi.test.ts).

### 48.14. Duodécimo punto a intervenir (`A4` — Motivo obligatorio del cambio de versión sin referencias a equipos ni Git, Etapa 4)
- **Estado:** ✅ Implementado en `V 3.15.12` (`PST-157`), pendiente de verificación en navegador por Edgar antes de continuar con `A5`.
- **Archivos modificados/creados:** [processVersionManager.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/processVersionManager.ts), [NewRevisionModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/NewRevisionModal.tsx), [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts) y [revisionReasonA4.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/revisionReasonA4.test.ts).

### 48.15. Decimotercer punto a intervenir (`A5` — Versiones congeladas separadas del borrador y comparador completo, Etapa 4)
- **Estado:** ✅ Implementado en `V 3.15.13` (`PST-158`), pendiente de verificación en navegador por Edgar antes de continuar con `A3`.
- **Archivos modificados/creados:** [project.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/project.ts), [diff.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/diff.ts), [projectDiffService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/projectDiffService.ts), [processVersionManager.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/processVersionManager.ts), [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts), [useAuthStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useAuthStore.ts), [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [ProjectCard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectCard.tsx), [ProcessCanvas.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx), [VersionDiffModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/diff/VersionDiffModal.tsx), [projects.ts](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/projects.ts), [frozenVersionsDiffA5.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/frozenVersionsDiffA5.test.ts) y [project-identity.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests/project-identity.test.ts).
- **Causas confirmadas en el código:**
  1. **La versión guardada se sobrescribía con el autoguardado:** en [useProjectStore.ts:246-275](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts#L246-L275), `saveProjectAsNewRevision` guarda la nueva fila `newFileName` (`v1.1`) pero deja el lienzo posicionado sobre ese mismo archivo `updatedProject` (`fileName: newFileName`), por lo que cualquier edición posterior dispara `setProjectData` -> `persistSilently` (`PUT /projects/:newFileName`) y pisa `v1.1`. Además no existe marca de versión congelada (`isFrozenVersion`) ni protección del servidor en [server/routes/projects.ts:328-370](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/projects.ts#L328-L370) para rechazar escrituras sobre versiones congeladas.
  2. **Comparador incompleto ([projectDiffService.ts:80-136](file:///d:/Proyectos/Graficador-de-Procesos/src/services/projectDiffService.ts#L80-L136) y [VersionDiffModal.tsx:200-284](file:///d:/Proyectos/Graficador-de-Procesos/src/components/diff/VersionDiffModal.tsx#L200-L284)):** `projectDiffService.ts` calcula únicamente `ADDED`/`REMOVED` de conectores (sin comparar etiquetas `conditionText`/`label`, origen/destino ni estilo), no compara carriles (`pools[0].lanes`) ni matriz RACI (`computeRaciMatrix`), y `VersionDiffModal.tsx` ignora por completo `edgeDiffs` (solo renderiza `nodeDiffs` y los 3 contadores de nodos).
- **Cambio mínimo propuesto:**
  - **Versiones congeladas + Borrador activo (sin migración SQL, usando `graph_data` JSONB):**
    - Agregar campos opcionales `isFrozenVersion?: boolean` e `isWorkingDraft?: boolean` en [project.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/project.ts) (`ProcessProjectFile` y `ProjectSummary`).
    - En [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts): `saveProjectAsNewRevision` guarda la nueva instantánea `newFileName` con `isFrozenVersion: true` y mantiene al usuario editando sobre el **borrador activo** (`fileName` original con `isWorkingDraft: true`, versión sincronizada e historial actualizado). Al abrir una versión con `isFrozenVersion === true`, el lienzo abre en **Solo Lectura** (y ofrece botón para volver al borrador), impidiendo `setProjectData`/`saveCurrentProject` sobre versiones congeladas.
    - En [server/routes/projects.ts](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/projects.ts): en `PUT /projects/:fileName`, rechazar con HTTP `409 Conflict` si `stored.isFrozenVersion === true`; en `GET /projects`, exponer `isFrozenVersion` e `isWorkingDraft` desde `graph_data` (compatible con Neon y PGlite sin `ALTER TABLE`).
    - En [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [ProjectCard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectCard.tsx) y [VersionDiffModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/diff/VersionDiffModal.tsx): identificar claramente **Borrador** y **Congelada** en encabezado, historial y selectores de comparación.
  - **Comparador completo (`diff.ts`, `projectDiffService.ts`, `VersionDiffModal.tsx`):**
    - Extender `EdgeDiffItem` / `LaneDiffItem` / `RaciDiffItem` y `summary` en [diff.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/diff.ts) y `compareProjects` en [projectDiffService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/projectDiffService.ts) para detectar:
      - Conectores agregados, eliminados y modificados (cambio en `conditionText`/`label`, origen/destino, asociación, trazado o por defecto).
      - Carriles agregados, eliminados y modificados (nombre, rol, sistema, color, unidad de organigrama vinculada).
      - Celdas RACI agregadas, eliminadas o modificadas comparando el resultado real de `computeRaciMatrix(base)` vs `computeRaciMatrix(target)` (incluyendo `raciOverrides`).
    - Renderizar todas las secciones (Actividades, Conectores/Etiquetas, Carriles y RACI) en [VersionDiffModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/diff/VersionDiffModal.tsx) con contadores globales y detalle claro `"antes → después"`.
  - *No toca:* las versiones ya guardadas con anterioridad a `A5` (`isFrozenVersion` indefinido), el autoguardado normal del borrador ni el esquema SQL de PostgreSQL.
- **Archivos previstos:** [project.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/project.ts), [diff.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/types/diff.ts), [projectDiffService.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/services/projectDiffService.ts), [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts), [useAuthStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useAuthStore.ts) / [ProjectDashboard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectDashboard.tsx), [Header.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/Header.tsx), [ProjectCard.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/dashboard/ProjectCard.tsx), [VersionDiffModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/diff/VersionDiffModal.tsx), [server/routes/projects.ts](file:///d:/Proyectos/Graficador-de-Procesos/server/routes/projects.ts), y tests en `tests/` + `tests-client/`.
- **Causas confirmadas en el código:**
  1. [NewRevisionModal.tsx:66-71,146-201,226-229](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/NewRevisionModal.tsx#L66-L229): el modal se titula `"Guardar Nueva Versión (Multi-Equipo)"`, menciona `"evita conflictos de Git entre Casa y Trabajo"` y `"Cero colisiones en Git"`, e incluye el selector **"Origen / Equipo Actual"** con `"PC Casa"`, `"PC Trabajo"` y `"Personalizado"`.
  2. [NewRevisionModal.tsx:45](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/NewRevisionModal.tsx#L45) y [useProjectStore.ts:228](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts#L228): cuando el usuario deja vacío el campo de descripción del cambio, el modal permite enviar igualmente el formulario y autogenera `"Revisión 1.1 creada desde equipo (casa)"` (y el store cae en `"Revisión guardada el ..."`), quedando grabado ese texto en `revisionHistory` y luego impreso en el Manual PDF (`7.1. Historial de Versiones y Control de Cambios`) y el Reporte Técnico.
- **Cambio mínimo propuesto:**
  - En [NewRevisionModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/NewRevisionModal.tsx):
    - Actualizar título a `"Guardar Nueva Versión"`, subtítulo sin alusión a equipos/Git, y nota de vista previa a `"La versión anterior se conserva intacta en el historial del proceso."`.
    - Eliminar por completo el selector **"Origen / Equipo Actual"** (`PC Casa`, `PC Trabajo`, `Personalizado`, `deviceTag`, `customTag`) e íconos sin uso.
    - Convertir **"Motivo del cambio *"** (`htmlFor` + `required`) en campo obligatorio validado con `.trim()`: impedir el envío vacío o con solo espacios, mostrar error accesible (`aria-invalid` + mensaje claro en español rioplatense), deshabilitar el guardado o señalar el campo vacío, y limpiar el texto al cerrar/guardar. Pasar `changeDescription.trim()` sin `customTag` ni texto autogenerado.
  - En [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts#L220-L245) (`saveProjectAsNewRevision`): exigir `changeDescription.trim()` no vacío (eliminando el texto automático `"Revisión guardada el ..."` y devolviendo `null` con aviso si falta motivo), manteniendo intactos el esquema `bumpVersion` (`minor`/`patch`/`major`), `generateRevisionFilename(title, version)` y el historial ya guardado en proyectos existentes.
  - *No toca:* el esquema de incrementos (`minor`/`patch`/`major`), el historial ya guardado en proyectos existentes ni la lógica de versiones inmutables que se abordará en `A5`.
- **Archivos previstos:** [NewRevisionModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/NewRevisionModal.tsx), [useProjectStore.ts](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useProjectStore.ts) y test unitario de validación/render en `tests-client/`.
- **Causa confirmada en el código:**
  1. [App.tsx:298](file:///d:/Proyectos/Graficador-de-Procesos/src/App.tsx#L298) mantiene montado `<TextToDiagramModal />` de forma permanente aunque esté cerrado (`if (!isTextToDiagramModalOpen) return null` en la línea 138).
  2. [TextToDiagramModal.tsx:115-128](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx#L115-L128) conserva `customTitle`, `inputText`, `loadedFileName`, `draft`, `draftSource`, `aiFallbackError`, `showCommandsGuide` y `confirmReplace` en estados locales `useState` que nunca se reinician al cambiar o crear un proyecto (`currentProject?.projectId` / `fileName` / `createdAt`), ni al cerrar/aplicar hacia otro proyecto distinto.
- **Cambio mínimo propuesto:**
  - En [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx): extraer el helper puro `resolveProjectGeneratorKey(project)` (`projectId || fileName || documentControl?.createdAt || null`) y agregar un `useEffect` que, cuando cambie el proyecto activo (o pase a `null`), reinicie a valores vacíos `customTitle`, `inputText`, `loadedFileName`, `draft`, `draftSource`, `aiFallbackError`, `showCommandsGuide` y `confirmReplace` (conservando el borrador únicamente mientras el usuario siga trabajando dentro del mismo proyecto).
  - *No toca:* la persistencia en servidor/localStorage, `NewProjectModal.tsx`, `useProjectStore.ts` ni las reglas de análisis del generador.
- **Archivos previstos:** [TextToDiagramModal.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/TextToDiagramModal.tsx) y test unitario en [textToBpmnAi.test.ts](file:///d:/Proyectos/Graficador-de-Procesos/tests-client/textToBpmnAi.test.ts) (o test específico de cliente para U13).
- **Causas confirmadas en el código:**
  1. [PropertiesPanel.tsx:1984-2070](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx#L1984-L2070): el formulario rápido `+ Nuevo` carril (a diferencia de [ManageLanesModal.tsx:253-290](file:///d:/Proyectos/Graficador-de-Procesos/src/components/modals/ManageLanesModal.tsx#L253-L290)) no carga ni ofrece las unidades del organigrama vinculado y crea el carril sin `orgNodeId`/`orgNodeCode`/`orgNodeName`.
  2. [build.ts:21-31](file:///d:/Proyectos/Graficador-de-Procesos/src/services/textToBpmn/build.ts#L21-L31): `draftToDiagram` construye cada `LaneDefinition` copiando solo `name`, `role`, `system`, `colorHex`, pero omite los metadatos de vínculo (`orgChartId`, `orgNodeId`, `orgNodeCode`, `orgNodeName`), por lo que ningún carril generado desde texto queda vinculado al organigrama aunque coincida exactamente en nombre. Tampoco emite aviso cuando un carril (ej. `"Calidad"` frente a `"Asesoría Legal y Calidad"`) no coincide exactamente.
  3. [PropertiesPanel.tsx:2144-2222](file:///d:/Proyectos/Graficador-de-Procesos/src/components/layout/PropertiesPanel.tsx#L2144-L2222): `Responsable` es un `<select>` cerrado limitado a `currentProject.catalogs?.responsibles` (sin texto libre directo ni sugerencias de titulares/cargos del organigrama vinculado).
- **Cambio mínimo propuesto:**
  - En `roles.ts` / `build.ts` / `lint.ts` / `TextToDiagramModal.tsx`: propagar vinculación `orgChartId` / `orgNodeId` / `orgNodeCode` / `orgNodeName` en carriles generados únicamente cuando `fold(lane.name) === fold(unit.name)` (coincidencia exacta insensible a mayúsculas y tildes). Para carriles sin coincidencia exacta en un proyecto con organigrama vinculado, dejar sin `orgNodeId` y mostrar aviso no bloqueante. Mantener intactos los carriles existentes y proyectos sin organigrama.
  - En `PropertiesPanel.tsx`: agregar el selector opcional `"Vincular desde Organigrama"` en el formulario rápido `+ Nuevo` (y edición rápida de carril) cuando existan organigramas, y convertir `Responsable` en campo editable de texto libre con `<datalist>` que sugiere titulares y cargos del organigrama vinculado (priorizando la unidad del carril) junto con los responsables ya usados del proyecto.
  - *No toca:* carriles existentes ni proyectos sin `linkedOrgChartId`, ni `ManageLanesModal.tsx`.
- **Causas confirmadas en el código:**
  1. `flow.ts:153-180` (`splitSegments`) corta indiscriminadamente en `\s+(?:y|e)\s+` cuando detecta mayúsculas o verbo a la derecha sin reconocer primero áreas completas con `"y"` (`"Compras y Abastecimiento"`, `"Administración y Finanzas"`), generando segmentos sueltos (`"Compras"`, `"Administración"`) que crean tareas falsas y carriles partidos incluso en decisiones (`"si no, Administración y Finanzas:..."`) y paralelos.
  2. `roles.ts:78-159` no incluye `"y"` dentro de áreas conocidas y `TextToDiagramModal.tsx:162` solo envía el catálogo ABM al analizador local, ignorando el organigrama vinculado, los carriles ya existentes del proyecto y la pre-pasada de `"Área:"` declaradas a la izquierda de `:`.
  3. `lexicon.ts:159-164` (`looksLikeVerb('área') === true` por terminar en `-a`) y `action.ts:123` (`participlePhrase`) toman `"área"` como verbo en `"cuando un área detecta una necesidad de compra"`, generando *"Detecta areada una necesidad de compra"*. Además `action.ts:84-91` quita `"a proveedores"` dejando suelto el adjetivo *"aprobados"* en *"Solicitar tres cotizaciones aprobados"*.
  4. `TextToDiagramModal.tsx:514-547` muestra el título de cada paso como `<span>` fijo sin edición inline ni botón para quitar pasos manteniendo la continuidad de conectores (`lint.ts` solo tiene edición/fusión de carriles).
- **Cambio mínimo propuesto:**
  - Reconocer áreas completas antes de dividir por `"y"`, usando prioridad exacta insensible a mayúsculas y tildes (`fold`) conservando el nombre original: **organigrama vinculado → carriles del proyecto → catálogo → texto a la izquierda de `:`**. Mantener la separación por `"y"` solo entre dos acciones o dos responsables distintos y descartar cualquier residuo que sea solo un área sin acción.
  - Corregir `participlePhrase` / `looksLikeVerb` para no tomar sustantivos tras artículo (`un área`) como verbos y limpiar adjetivos modificadores de destinatarios omitidos (`a proveedores aprobados`).
  - Agregar `renameDraftNodeTitle` y `removeDraftStep` en `lint.ts` (reconectando entradas con salidas y preservando etiquetas) y habilitar edición de título y botón para quitar paso en `TextToDiagramModal.tsx`.
  - *No toca:* el resto de la vista previa, la guía de comandos ni los tipos BPMN ya reconocidos.
- **Causas confirmadas en el código:**
  1. [SequenceFlowEdge.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-edges/SequenceFlowEdge.tsx#L473-L483) renderiza el texto de condición dentro de un `<div style={{ position: 'absolute', ... }}>` flex con `<span className="truncate max-w-[140px]">`. El uso de `truncate` (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap`) sumado a diferencias subpíxel en el clonado de `html-to-image` sobre nodos `position: absolute` sin `width: max-content` trunca incluso etiquetas de 2 letras (`"Sí"` → `"S…"`, `"No"` → `"N…"`).
  2. [SwimlaneNode.tsx](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/custom-nodes/SwimlaneNode.tsx#L129-L174) no consulta `useIsExportRender()`, por lo que dentro de `ExportStage` (PNG y PDF multi-hoja) renderiza los botones de control (`Lock`/`Unlock`, `RotateCcw` y `Edit2`).
- **Cambio mínimo propuesto:**
  - En `SequenceFlowEdge.tsx`: reemplazar `truncate max-w-[140px]` por texto completo sin elipsis (`whitespace-normal break-words leading-tight`), dar `width: 'max-content'` y `maxWidth` amplio (`220 px` en exportación, `160 px` en lienzo) para que `"Sí"`, `"No"` y cualquier condición se dibujen completas sin `"…"`.
  - En `SwimlaneNode.tsx`: leer `useIsExportRender()` y omitir el bloque de botones de control del carril (`Lock`/`Unlock`, `RotateCcw`, `Edit2`) y handlers de edición cuando `isExportRender === true`.
  - Agregar test de componente bajo `ExportRenderContext` verificando que `"Sí"` / `"No"` no llevan `truncate` ni recorte y que los botones de edición del carril no se renderizan durante la exportación.
  - *No toca:* trazados de conectores, puntas de flecha (`C2`), datos de etiquetas en JSON ni la edición de carriles en el lienzo interactivo.
- **Causas confirmadas en el código:**
  1. [ProcessCanvas.tsx:703-706](file:///d:/Proyectos/Graficador-de-Procesos/src/components/canvas/ProcessCanvas.tsx#L703-L706) y [ExportStage.tsx:97](file:///d:/Proyectos/Graficador-de-Procesos/src/components/export/ExportStage.tsx#L97) definen `defaultEdgeOptions={{ type: 'sequenceFlow', animated: false }}` sin `markerEnd`.
  2. [useCanvasStore.ts:852-867](file:///d:/Proyectos/Graficador-de-Procesos/src/store/useCanvasStore.ts#L852-L867) (`onConnect`) y la mayoría de proyectos guardados no incluyen `markerEnd`, por lo que `SequenceFlowEdge.tsx:392` pasa `markerEnd={undefined}` a `<BaseEdge>`, dibujando líneas sin punta en lienzo, PNG y PDF multi-hoja.
  3. Usar un `<marker>` global de React Flow tampoco garantiza heredar dinámicamente `var(--theme-edge-color)` / `data.strokeColor` en `html-to-image` ni evita que el círculo `<Handle>` (`w-3.5 h-3.5 z-40`) tape los últimos píxeles de la punta.
- **Cambio mínimo propuesto:**
  - Calcular la dirección real de llegada al extremo final de `edgePath` mediante el helper puro `computeArrowheadPath(edgePath, { targetPosition, strokeWidth, tipBackoffPx })` y dibujarlo como `<path className="react-flow__edge-path" d={arrowPath} style={{ fill: defaultStroke, stroke: 'none', pointerEvents: 'none' }} />` hermano dentro de `SequenceFlowEdge` siempre que `!data?.isAssociation`.
  - Dejar `tipBackoffPx = isExportRender ? 0 : 2` para que en lienzo quede completamente despejado del `<Handle>` destino y en PNG/PDF multi-hoja apoye sobre el borde del nodo capturado por `snapToNodeBorder` y `measureDiagramBounds`.
  - *No toca:* trazados (`smartRouting.ts`), puntos de ajuste, etiquetas, el exportador SVG (`imageExportService.ts`), el Flujograma (`flowchartLayout.ts`) ni los datos JSON guardados.
- **Causas confirmadas en el código:**
  1. **Ancho de tarjetas sin tope (`D4 = 320px`):** `TaskNode.tsx`, `SubProcessNode.tsx` y `QualityCheckpointNode.tsx` solo definen `min-w-[210px]` / `min-w-[200px]` sin `max-w-[320px]`, permitiendo que textos largos estiren la tarjeta por encima de los `210–220 px` supuestos.
  2. **Pérdida de dimensiones medidas (`useCanvasStore.ts:638-673`):** `onNodesChange` descarta cambios `type: 'dimensions'` cuando `hasRealMutation` es `false`, por lo que `currentProject.nodes` carece de `measured.width`/`height` y `estimateNodeSize` cae al fallback fijo (`220×135`) al auto-ordenar o agregar con `+`.
  3. **Estimación insuficiente y hardcoded `210px` en `+`:** `useCanvasStore.ts:1276` usa fallback `210` para `sourceWidth`, y `placeNodeWithoutOverlap` estima el nuevo nodo sin sus dimensiones ni la reserva del encabezado del carril.
  4. **Encabezado del carril invade la columna 0 (`SwimlaneNode.tsx:101` vs `layoutGeometry.ts:239`):** el banner lateral de `SwimlaneNode` mide `w-64` (`256 px`), mientras `LAYOUT.laneHeaderWidth` está fijado en `150 px`, ubicando `INI-01` `106 px` encima del encabezado del carril.
- **Cambio mínimo propuesto:**
  - Limitar automáticamente a `320 px` (`D4`) el ancho de `TaskNode`, `SubProcessNode` y `QualityCheckpointNode` cuando no tengan ancho manual fijado por `NodeResizer` (`width` prop indefinido), asegurando salto de línea multilínea sin cortar texto.
  - Guardar las dimensiones medidas por React Flow en memoria (`measuredDimensionsById` en `useCanvasStore.ts`, sin ensuciar el proyecto ni alterar posiciones existentes al abrir), y usarlas + estimación acorde a `D4` tanto en `autoLayoutProcessCanvas` como en `addNode` y `addConnectedNode` (`+`).
  - Ajustar `LAYOUT.laneHeaderWidth` a `296 px` (`256 px` del banner + `40 px` de aire) y resguardar esa zona (y los `128 px` superiores si el carril es vertical) también en `placeNodeWithoutOverlap`.
  - Agregar tests unitarios en `tests-client/layoutGeometry.test.ts` sobre un grafo estilo Compras y No Conformidades garantizando `findOverlaps === []`, respeto de tamaños medidos/tope `320 px`, y evento de inicio fuera del encabezado (`x >= 296`).
- **Causas confirmadas en el código:**
  1. `pdfFullManualExportService.ts:538-540`: SIPOC se renderiza en un texto lineal con el carácter `➔` (`U+2794`, no soportado en fuente Helvetica WinAnsi de `jsPDF`, imprimiéndose como `'”`) y toma únicamente `splitLine[0]` descartando las líneas restantes (corta Cliente).
  2. `pdfFullManualExportService.ts:560-573`: RACI trunca títulos con `.substring(0, 48)` y todas las asignaciones de áreas en una sola línea fija con `.substring(0, 75)`, cortándose desde la 3.ª área, sin columnas ni encabezados repetidos por página.
  3. `pdfFullManualExportService.ts:620,625`: las cajas de firmas truncan nombres a 28 caracteres y cargos a 32 con `.substring(...)`.
  4. `pdfFullManualExportService.ts:643-686`: el bucle de encabezados y pies foliados usa `pageWidth`/`pageHeight` fijos del inicio (`210×297`) sin consultar el tamaño real de cada página si se intercalan hojas apaisadas.
- **Cambio mínimo propuesto:**
  - Reemplazar la lista SIPOC lineal por una tabla real con columnas (`ID`, `Proveedor`, `Entrada`, `Actividad`, `Salida`, `Cliente`), ajuste de texto multilínea por celda, sin `➔` y con repetición automática de encabezados en saltos de página.
  - Renderizar la matriz RACI en formato tabla real; cuando haya más de 4 áreas, cambiar la sección a A4 horizontal (`landscape`) y, si aún superan el ancho legible (por ej. 10 áreas), dividir automáticamente en bloques de columnas repitiendo `ID` y `Actividad`, repitiendo encabezados completos en cada hoja y volviendo luego a A4 vertical para firmas/sello.
  - Reemplazar `.substring(...)` en el cuadro de firmas por `splitTextToSize` con altura dinámica de caja y adaptar el bucle de foliado al tamaño de cada página (`getWidth()` / `getHeight()`).
  - *No toca:* datos de matrices, cálculo RACI/SIPOC, CSV ni Excel.
