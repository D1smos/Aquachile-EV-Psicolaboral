# Documento técnico EA3 / Cierre EFT — DSY1104

## 1. Propósito y arquitectura

Aquachile-EV-Psicolaboral es una aplicación web monolítica Full Stack: frontend React 18 + Vite consume una API REST Node.js 24 + Express. El backend concentra rutas, controladores, validaciones, servicios y acceso a datos. La persistencia usa PostgreSQL/Supabase cuando `DATABASE_URL` está configurada; si no, usa adaptador SQLite local (`node:sqlite`). El almacenamiento de archivos soporta proveedor local o Supabase Storage según variables de entorno. En desarrollo, Vite corre separado; en despliegue Express puede servir `frontend/dist` con `SERVE_FRONTEND=true`.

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

## 2. Datos y relaciones (estado real)

Tablas físicas (PostgreSQL/SQLite): `usuarios`, `candidatos`, `archivos`, `historial_etapas`, `ofertas`, `notificaciones_correo`, `documento_textos`, `analisis_ia`, `entrevistas`, `google_credenciales`. `archivos` y `historial_etapas` referencian `candidatos.id`. La postulación crea candidato (no existe tabla física `postulaciones`). Evaluación/resultado IA se persiste en campos de `candidatos` y análisis en `analisis_ia`. `ofertas` se administra aparte (sin FK candidata).

```mermaid
erDiagram
  USUARIOS { TEXT id PK TEXT email UK TEXT rol }
  CANDIDATOS { TEXT id PK TEXT folio UK TEXT rut TEXT estado REAL puntaje TEXT idoneidad }
  ARCHIVOS { TEXT id PK TEXT candidatoId FK TEXT tipo TEXT storageKey TEXT autorizacionTranscripcion }
  HISTORIAL_ETAPAS { TEXT id PK TEXT candidatoId FK TEXT etapaAnterior TEXT etapaNueva TEXT responsable }
  OFERTAS { TEXT id PK TEXT titulo TEXT estado TEXT modalidad TEXT motivoCierre TEXT fechaCierre }
  ENTREVISTAS { TEXT id PK TEXT candidatoId FK TEXT fechaInicio TEXT meetUrl TEXT estadoSync }
  NOTIFICACIONES_CORREO { TEXT id PK TEXT candidatoId TEXT tipo TEXT estado TEXT error }
  ANALISIS_IA { TEXT id PK TEXT candidatoId FK TEXT modelo JSON resultado TEXT estado }
  CANDIDATOS ||--o{ ARCHIVOS : adjunta
  CANDIDATOS ||--o{ HISTORIAL_ETAPAS : traza
  CANDIDATOS ||--o{ ENTREVISTAS : agenda
  CANDIDATOS ||--o{ NOTIFICACIONES_CORREO : notifica
  CANDIDATOS ||--o{ ANALISIS_IA : analiza
```

## 3. API REST, Swagger y RBAC

- Swagger UI: `/api-docs` (OpenAPI JSON `/api-docs.json`).
- Auth: `Authorization: Bearer <token>` (JWT).
- Roles: `psicologo` (evaluador), `analista`, `jefatura` (solo lectura).

| Área | Endpoints clave | Acceso / regla |
|---|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/entra-id` (simulado `@aquachile.cl`), `GET /api/auth/perfil` | Público login/entra-id; perfil autenticado |
| Ofertas públicas | `GET /api/ofertas/publicas`, `GET /api/ofertas/publicas/:id` | Público |
| Ofertas admin | `GET/POST/PUT/DELETE /api/ofertas`, `PATCH /api/ofertas/:id/estado` | JWT; mutaciones rol `analista`; cierre `estado=cerrada` exige `motivoCierre` (`cupos_cubiertos`/`decision_administrativa`) |
| Postulación/consulta | `POST /api/postulaciones`, `POST /api/postulaciones/consulta` | Público; multipart CV/antecedentes; validación server-side |
| Candidatos | `GET /api/candidatos`, `GET /api/candidatos/:id`, `PATCH /api/candidatos/:id/estado`, `POST /api/candidatos/:id/evaluacion`, historial, informe PDF/CSV | JWT; mutaciones no permitidas para `jefatura` |
| Carpeta privada ampliada | `POST /api/candidatos/:id/documentos` (multipart `tipo`,`archivo`,`autorizacionTranscripcion?`), `GET /api/candidatos/:id/carpeta`, `GET /api/candidatos/:id/documentos` | Tipos: `cv`, `antecedentes`, `informe`, `prueba`, `informe_psicolaboral`, `notas_entrevista`. `informe_psicolaboral` exige PDF; `notas_entrevista` exige `autorizacionTranscripcion=true` |
| Kanban | `GET /api/kanban?estado&evaluadorId&q`, `PATCH /api/kanban/:id` `{estado,evaluadorId?,motivo?}` | Estados: `Pendiente`,`En proceso`,`Finalizada`. `GET` autenticado (incl. jefatura); `PATCH` solo `analista`/`psicologo` |
| Jefatura | `GET /api/jefatura/resumen?evaluadorId&estado&desde&hasta` | Solo `jefatura` y `analista` (lectura) |
| Entrevistas/Calendar | CRUD `/api/entrevistas`, integración `/api/integraciones/google/*` | `psicologo`; sincroniza Google Calendar/Meet cuando OAuth está vigente |
| IA | Endpoints de análisis documental/asistente (`/api/analisis-ia`, asistencia candidato) | Autenticado; genera borrador, no decisión final |

Errores estándar: `400` validación, `401` no autenticado, `403` sin permiso/RBAC, `404` no encontrado.

## 4. Correcciones EA2/EA3/EFT cerradas (frontend+backend)

- Postulación pública: `formacion` obligatoria, carga dinámica de ofertas publicadas (`/api/ofertas/publicas`), envío de `ofertaId/cargo/familiaCargo` y consentimiento de transcripción.
- Entra ID simulado: login corporativo `@aquachile.cl` por rol (`analista/psicologo/jefatura`), sin exponer secretos.
- RBAC frontend: guardas por rol; `jefatura` en modo solo lectura (sin mutaciones UI).
- Panel Jefatura: KPIs, carga por evaluador y casos atrasados (SLA 7 días) con filtros.
- Kanban: columnas por estado, movimiento con trazabilidad (`historial_etapas`), filtros y motivo opcional.
- Carpeta privada ampliada: tipos documentales EFT, consentimiento/autorización para notas de entrevista, PDF obligatorio para informe psicolaboral, visibilidad por rol.
- Cierre de ofertas: motivo obligatorio + fecha de cierre en UI (backend registra cierre).
- Feedback Resend en UI: cuando API devuelve resultado de correo (`enviado`/error-modo prueba), se muestra estado sin exponer secretos.

## 5. IA responsable (obligatorio)

- La IA es **apoyo** para evaluación documental/psicolaboral; no reemplaza criterio profesional.
- Prohibido descarte automático: la UI no ofrece acción de descarte por IA y exige revisión humana.
- Panel de transparencia: modelo/fallback configurado, criterios usados, sesgos/limitaciones y estado de revisión humana.
- Revisión humana obligatoria antes de usar resultados en decisiones; rol `jefatura` solo visualiza.
- Si falla proveedor/modelo, el flujo debe degradar con control (error controlado/fallback según backend), sin decisión automática.

## 6. Variables de entorno y operación (sin valores)

Configurar por entorno (ver `backend/.env.example`): `JWT_SECRET`, `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `PUBLIC_APP_URL`, cuentas/roles internos (`EVALUADOR_*`, `ANALISTA_*`, `JEFATURA_*`), almacenamiento (`STORAGE_PROVIDER`, `SUPABASE_*`, `SUPABASE_BUCKET`), correo (`RESEND_*` o `SMTP_*`), Google (`GOOGLE_*`), IA (`IA_*`/`LLM_*`), límites de archivo/documento. No versionar `.env` ni credenciales.

Estado real verificado en smoke E2E (entorno actual): PostgreSQL/Supabase conectado, Swagger 200, ofertas públicas 200, Entra ID + RBAC 403 OK, OpenRouter/IA 200. Observaciones de configuración: Storage en modo local (variables Supabase Storage no configuradas), Resend con API key válida pero sin dominios verificados visibles (sandbox/limitado), Google OAuth requiere reautorización (`invalid_grant` token expirado/revocado).

## 7. Ejecución

```powershell
npm run setup
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
npm run dev:backend
npm run dev:frontend
```

Frontend: `http://127.0.0.1:5173`. API: `http://127.0.0.1:5000`. Swagger: `http://127.0.0.1:5000/api-docs`.
