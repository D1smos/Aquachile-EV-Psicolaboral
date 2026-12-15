# Informe Técnico — Cierre EFT (DSY1104)

**Proyecto:** Aquachile-EV-Psicolaboral
**Versión:** Entrega Final Transversal (EFT)
**Fecha:** 15 de diciembre de 2026
**Equipo:** David Soto (backend) · Vicente Krausse (frontend)

---

## 1. Propósito y arquitectura

Aquachile-EV-Psicolaboral es una aplicación web monolítica Full Stack. El frontend **React 18 + Vite** consume una **API REST Node.js 24 + Express**. El backend concentra rutas, controladores, validaciones, servicios y acceso a datos. La persistencia usa **PostgreSQL/Supabase** cuando `DATABASE_URL` está configurada; si no, un adaptador **SQLite local** (`node:sqlite`). El almacenamiento de archivos soporta proveedor **local** o **Supabase Storage**. En desarrollo Vite corre separado; en despliegue Express puede servir `frontend/dist` con `SERVE_FRONTEND=true`.

```mermaid
flowchart LR
  Browser[Postulante / Equipo interno] -->|HTTPS JSON + multipart| UI[React + Vite]
  UI -->|REST /api + JWT| API[Node.js + Express]
  API --> AUTH[JWT + RBAC 4 roles]
  API --> DB{Adaptador BD}
  DB --> PG[(PostgreSQL / Supabase)]
  DB --> SQLite[(SQLite local)]
  API --> STORE{Almacenamiento}
  STORE --> Local[(Disco local privado)]
  STORE --> Supabase[(Supabase Storage)]
  API --> MAIL[Resend / SMTP opcional]
  API --> GOOGLE[Google Calendar/Meet OAuth2]
  API --> IA[OpenRouter / LLM]
  API --> DOCS[Swagger / OpenAPI]
```

### Capas del backend
- `src/routes/`: definición de endpoints y guardas de rol.
- `src/controllers/`: validación de entrada y orquestación.
- `src/services/`: reglas de negocio (candidatos, evaluación, ofertas, documentos, notificaciones, jefatura, kanban, entrevistas, IA, Google, almacenamiento).
- `src/config/`: entorno, selección de base de datos y esquemas (sqlite/postgres).
- `src/middlewares/`: autenticación/RBAC, carga de archivos, manejo de errores y limitadores.
- `src/domain/`: constantes y catálogos (estados, tipos de documento, estados Kanban, motivos de cierre).

### Capas del frontend
- `pages/publico`: Inicio, Ofertas, Postulación, Consulta, Privacidad.
- `pages/privado`: Dashboard, JefaturaDashboard, Kanban, FichaCandidato, Documentos, Agenda, Login.
- `components`: tablas, modales, panel IA, documentos, tutorial guiado, selector de idioma.
- `context`: autenticación, idioma y notificaciones (toasts).
- `services`: cliente `api.js` (fetch + JWT), agenda/calendar y análisis IA.
- `i18n`: diccionarios ES/EN.

### Almacenamiento privado y protección de CV

- Los archivos se guardan fuera de cualquier ruta estática pública: en desarrollo usan `backend/uploads` (proveedor local) y en la nube `Supabase Storage` con bucket privado.
- La carga valida tipo de documento, extensión/MIME permitidos y tamaño máximo (`LIMITE_ARCHIVO_MB`, por defecto 5 MB; `LIMITE_DOCUMENTO_MB`, por defecto 10 MB). El informe psicolaboral exige PDF y las notas de entrevista exigen autorización explícita de transcripción.
- La descarga y previsualización requieren JWT y RBAC. `GET /api/candidatos/:id/cv` entrega el CV con `Content-Type` y `Content-Disposition: attachment`; `.../archivos/:archivoId`, `.../preview` y `.../url` aplican las mismas guardas.
- En Supabase Storage se emiten URLs firmadas con TTL (`STORAGE_SIGNED_URL_TTL`); en almacenamiento local la API resuelve la ruta con `rutaLocalArchivo`, que bloquea traversal fuera del directorio de uploads.
- El CV nunca se adjunta a las notificaciones por correo; solo se comparte mediante los endpoints autorizados.

### Infraestructura, despliegue y limitaciones

- **Ejecución local reproducible:** `npm run setup`, base SQLite (`backend/data/aquachile.db`), uploads locales y variables de `.env.example`. No requiere servicios externos para demo; Resend, Google, Supabase y OpenRouter son opcionales.
- **Despliegue en servicios gratuitos:** el frontend puede publicarse en Vercel y la API en Render, con PostgreSQL/Supabase para persistencia y Supabase Storage para archivos. Como alternativa, `SERVE_FRONTEND=true` permite que Express sirva `frontend/dist` en un solo servicio.
- **Persistencia:** en Render/Vercel el disco local es efímero; para producción se debe usar PostgreSQL gestionado y almacenamiento de objetos. SQLite y uploads locales están pensados para demo/desarrollo.
- **Limitaciones de cuentas gratuitas:** Supabase Free puede pausarse por inactividad; Resend en sandbox restringe destinatarios; Google OAuth en modo Testing limita usuarios y caduca el refresh token a los 7 días; OpenRouter con modelos gratuitos tiene cuotas y límites de tasa variables.

---

## 2. Modelo de datos (estado real)

Tablas físicas (PostgreSQL/SQLite): `usuarios`, `candidatos`, `archivos`, `historial_etapas`, `ofertas`, `notificaciones_correo`, `documento_textos`, `analisis_ia`, `entrevistas`, `google_credenciales`.

- La postulación crea un **candidato** (no existe tabla física `postulaciones`).
- `candidatos.ofertaId` persiste la oferta seleccionada en la postulación; `archivos` e `historial_etapas` referencian `candidatos.id`. La carpeta privada se deriva del candidato y su `folio`, de modo que la asociación oferta–postulación–carpeta queda persistida y cubierta por las pruebas de integración.
- La carpeta privada se identifica por **nombre + código único (`folio`)**.
- `ofertas` incorpora `motivoCierre`, `observacionCierre`, `cerradaPor`, `fechaCierre`.
- `archivos` incorpora `autorizacionTranscripcion` y `fechaAutorizacion`.
- `notificaciones_correo` registra `tipo`, `destinatario`, `asunto`, `estado`, `error`, `candidatoId`.

```mermaid
erDiagram
  USUARIOS { TEXT id PK TEXT email UK TEXT rol }
  CANDIDATOS { TEXT id PK TEXT folio UK TEXT rut TEXT ofertaId FK TEXT estado REAL puntaje TEXT idoneidad }
  ARCHIVOS { TEXT id PK TEXT candidatoId FK TEXT tipo TEXT storageKey TEXT autorizacionTranscripcion TEXT fechaAutorizacion }
  HISTORIAL_ETAPAS { TEXT id PK TEXT candidatoId FK TEXT etapaAnterior TEXT etapaNueva TEXT responsable TEXT creadoEn }
  OFERTAS { TEXT id PK TEXT titulo TEXT estado TEXT modalidad TEXT motivoCierre TEXT fechaCierre }
  ENTREVISTAS { TEXT id PK TEXT candidatoId FK TEXT fechaInicio TEXT meetUrl TEXT estadoSync }
  NOTIFICACIONES_CORREO { TEXT id PK TEXT candidatoId TEXT tipo TEXT estado TEXT error }
  ANALISIS_IA { TEXT id PK TEXT candidatoId FK TEXT modelo JSON resultado TEXT estado }
  OFERTAS ||--o{ CANDIDATOS : recibe
  CANDIDATOS ||--o{ ARCHIVOS : adjunta
  CANDIDATOS ||--o{ HISTORIAL_ETAPAS : traza
  CANDIDATOS ||--o{ ENTREVISTAS : agenda
  CANDIDATOS ||--o{ NOTIFICACIONES_CORREO : notifica
  CANDIDATOS ||--o{ ANALISIS_IA : analiza
```

---

## 3. API REST, Swagger y RBAC

- **Swagger UI:** `/api-docs` · **OpenAPI JSON:** `/api-docs.json` (43 rutas documentadas).
- **Autenticación:** `Authorization: Bearer <token>` (JWT).
- **Roles:** `psicologo` (evaluador), `analista`, `jefatura` (solo lectura; panel exclusivo).

| Área | Endpoints clave | Acceso / regla |
|---|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/entra-id` (simulado `@aquachile.cl`), `GET /api/auth/perfil` | Público login/entra-id; perfil autenticado |
| Ofertas públicas | `GET /api/ofertas/publicas`, `GET /api/ofertas/publicas/:id` | Público; excluye `cerrada` y `despublicada` |
| Ofertas admin | `GET/POST/PUT/DELETE /api/ofertas`, `PATCH /api/ofertas/:id/estado` | JWT; mutaciones `analista`; cierre exige `motivoCierre`; estados `borrador/publicada/despublicada/cerrada` |
| Postulación/consulta | `POST /api/postulaciones`, `POST /api/postulaciones/consulta` | Público; multipart CV/antecedentes |
| Candidatos | `GET /api/candidatos`, `GET /api/candidatos/:id`, `PATCH /:id/estado`, `POST /:id/evaluacion`, historial, informe PDF/CSV | JWT; mutaciones no permitidas a `jefatura` |
| Carpeta privada | `POST /api/candidatos/:id/documentos` (multipart `tipo`,`archivo`,`autorizacionTranscripcion?`), `GET /api/candidatos/:id/carpeta`, subrutas `documentos/:archivoId/texto`, `.../reprocesar`, `DELETE documentos/:archivoId` | `informe_psicolaboral` exige PDF; `notas_entrevista` exige `autorizacionTranscripcion=true` |
| Archivos | `GET /api/archivos` (búsqueda global), `GET /api/candidatos/:id/archivos/:archivoId`, `.../url`, `.../preview` | JWT |
| Análisis IA | `GET/POST /api/candidatos/:id/analisis`, `PATCH /api/analisis-ia/:id/revision` | JWT; revisión humana obligatoria; escritura `psicologo` |
| Kanban | `GET /api/kanban?estado&evaluadorId&q`, `PATCH /api/kanban/:id` `{estado,evaluadorId?,motivo?}` | `GET` autenticado (incl. jefatura); `PATCH` `analista`/`psicologo` |
| Jefatura | `GET /api/jefatura/resumen?evaluadorId&estado&desde&hasta` | Exclusivo de `jefatura` (lectura) |
| Entrevistas/Calendar | CRUD `/api/entrevistas`, `/api/integraciones/google/*` | `psicologo`; sincroniza Google Calendar/Meet |
| Catálogos | `GET /api/catalogos`, `GET /api/catalogos/evaluacion` | Público / autenticado |

Errores estándar: `400` validación (con `detalle`), `401` no autenticado, `403` sin permiso/RBAC, `404` no encontrado.

### Control de acceso (resumen)
- El panel `/jefatura` y `GET /api/jefatura/resumen` son exclusivos del rol `jefatura` y de solo lectura. El acceso de `analista` a las herramientas de gestión no implica acceso al panel de Jefatura.
- `jefatura` recibe **403** en cualquier `POST/PUT/PATCH/DELETE` sobre evaluaciones, entrevistas, ofertas y documentos.
- En Kanban, `jefatura` consulta en solo lectura; `analista` y `psicologo` pueden realizar las acciones autorizadas por la API.
- Las mutaciones de documentos y evaluaciones se reservan a `psicologo`.

---

## 4. Funcionalidades EFT destacadas

- **Panel de Jefatura:** KPIs (`postulaciones`, `solicitudesPendientes`, `entrevistasAgendadas`, `procesosEnCurso`, `evaluacionesFinalizadas`, `casosAtrasados`), carga por evaluador y casos atrasados (SLA 7 días) con filtros por evaluador, estado real del proceso (`Pendiente/En Proceso/Aprobado/Rechazado`) y rango de fechas, más filtros funcionales por carga y atrasos en la tabla de evaluadores.
- **Kanban trazable:** estados `Pendiente`, `En proceso`, `Finalizada`; cada movimiento registra `responsable`, fecha y motivo en `historial_etapas`.
- **Carpeta privada ampliada:** CV, antecedentes, informe, prueba, informe psicolaboral (PDF) y notas de entrevista con autorización de transcripción (marca y fecha).
- **Cierre y despublicación de ofertas:** motivo obligatorio (`cupos_cubiertos` / `decision_administrativa`), observación opcional, registro de quién y cuándo; estado `despublicada` para retirar una oferta sin reutilizar `borrador`; ambas quedan excluidas del portal público.
- **Notificaciones (5 hitos):** confirmación al postulante, aviso al analista, asignación al evaluador, avance del proceso y cierre (aprobado/rechazado). El envío y registro con Resend fue verificado funcionalmente en entorno de prueba autorizado, con estado en `notificaciones_correo` y log. **Nunca se adjunta el CV.**
- **Google Calendar/Meet:** creación y reprogramación de entrevistas con `meetUrl`, fecha/hora e invitaciones, verificadas funcionalmente en entorno de prueba autorizado con invitado y enlace Google Meet activo. Se persisten `googleEventId`, `meetUrl`, `estadoSync` y metadatos de calendario; si Google no está configurado, el registro local continúa con sincronización pendiente.
- **Descarga de CV:** `GET /api/candidatos/:id/cv` resuelve almacenamiento local o Supabase y entrega el archivo con cabeceras de adjunto, bajo JWT/RBAC.
- **IA responsable:** apoyo documental con revisión humana obligatoria, sin descarte automático.

---

## 5. IA responsable (obligatorio)

- La IA es **apoyo** para evaluación documental/psicolaboral; no reemplaza el criterio profesional.
- **Prohibido el descarte automático:** la UI no ofrece acción de descarte por IA y exige revisión humana.
- Panel de transparencia: modelo/fallback configurado, criterios usados, sesgos/limitaciones y estado de revisión.
- Si falla el proveedor/modelo, el flujo degrada con error controlado o fallback, sin decisión automática.

---

## 6. Plan de evolución y migración a Microsoft Entra ID real

La versión EFT implementa un **Entra ID simulado** (`POST /api/auth/entra-id`) que valida el dominio `@aquachile.cl`, resuelve cuentas internas (`analista`, `psicologo`, `jefatura`) y emite el JWT estándar con `authProvider: 'entra_id_simulado'`. Para migrar a Entra ID real se propone:

### 6.1 Fase 0 — Preparación
1. Registrar una **App Registration** en Microsoft Entra ID (tenant de AquaChile).
2. Configurar **Redirect URI** de la SPA (`https://<host>/auth/callback`) y permisos delegados: `openid`, `profile`, `email`, `User.Read`.
3. Definir **App Roles** (`psicologo`, `analista`, `jefatura`) y asignarlos a grupos/usuarios.

### 6.2 Fase 1 — Frontend
1. Integrar **MSAL** (`@azure/msal-browser` / `@azure/msal-react`) con flujo Authorization Code + PKCE.
2. Reemplazar el formulario simulado por el botón "Iniciar sesión con Microsoft".
3. Enviar el `id_token`/`access_token` al backend para validación; conservar el almacenamiento seguro del JWT propio.

### 6.3 Fase 2 — Backend
1. Nuevo endpoint `POST /api/auth/entra-id/real` que **valide la firma del token** contra las claves públicas (JWKS) del tenant, verificando `iss`, `aud`, `exp`, `tid`.
2. Mapear `roles`/`groups` del token a los roles internos; mantener `authProvider: 'entra_id'`.
3. Emitir el JWT propio (mismo contrato actual) para no romper el resto de la API.
4. Mantener el simulador solo en entornos de desarrollo (`NODE_ENV !== 'production'`).

### 6.4 Fase 3 — Cutover
1. Doble soporte temporal (simulado y real) con bandera de entorno.
2. Desplegar, validar login por los 3 roles y 403 de jefatura.
3. Retirar el simulador en producción; actualizar documentación y variables (`ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID`, `ENTRA_AUDIENCE`).

### 6.5 Consideraciones
- No exponer secretos de cliente en el frontend; usar PKCE y, si hay client secret, solo en backend.
- Auditar accesos y rotar configuraciones; registrar eventos de login.
- Validar que el rol `jefatura` siga siendo **solo lectura** en toda la API.

---

## 7. Mantenimiento y parchado

- **Dependencias:** ejecutar `npm audit` en backend y frontend; actualizar parches de seguridad y re-ejecutar lint/tests/cobertura antes de desplegar.
- **Base de datos:** cambios de esquema idempotentes (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`) en `sqlite.js`/`postgres.js`, incluida la creación reproducible de `ofertas` en PostgreSQL antes de sus índices; respaldar antes de migrar.
- **Secretos:** rotar `JWT_SECRET` y claves de servicios por entorno; nunca versionar `.env` (ya en `.gitignore`).
- **Observabilidad:** revisar logs de notificaciones (`enviado`/`omitido`/`error`) y estados de sincronización de Calendar.
- **Pruebas:** mantener el umbral de cobertura ≥85 % (backend y frontend) como control de regresión en cada cambio.
- **Parchado de seguridad:** aplicar actualizaciones de Express, dependencias de autenticación y almacenamiento; revalidar rutas protegidas y RBAC.

---

## 8. Variables de entorno y operación

Configurar por entorno (ver `backend/.env.example`): `JWT_SECRET`, `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `PUBLIC_APP_URL`; cuentas internas `EVALUADOR_*`, `ANALISTA_*`, `JEFATURA_*`; almacenamiento `STORAGE_PROVIDER`, `SUPABASE_*`, `SUPABASE_BUCKET`; correo `RESEND_*` o `SMTP_*`; Google `GOOGLE_*`; IA `IA_*`/`LLM_*`; límites de archivo/documento. No versionar `.env` ni credenciales.

---

## 9. Ejecución

```powershell
npm run setup
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
npm run dev:backend
npm run dev:frontend
```

- Frontend: `http://127.0.0.1:5173`
- API: `http://127.0.0.1:5000`
- Swagger: `http://127.0.0.1:5000/api-docs`
