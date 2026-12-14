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

Tablas físicas (PostgreSQL/SQLite): `usuarios`, `candidatos`, `archivos`, `historial_etapas`, `ofertas`, `notificaciones_correo`, `documento_textos`, `analisis_ia`, `entrevistas`, `google_credenciales`. `archivos` y `historial_etapas` referencian `candidatos.id`. La postulación crea el registro de candidato (no existe tabla física `postulaciones`). Cuando se envía `ofertaId`, el identificador de la oferta publicada se persiste en `candidatos.ofertaId`; el candidato y sus archivos pertenecen a la misma carpeta por `candidatoId`. La aplicación valida la oferta al crear la postulación y usa cargo/familia de la oferta, no los valores enviados por el cliente. La columna no tiene una FK SQL porque el esquema de PostgreSQL existente administra `ofertas` por separado.

```mermaid
erDiagram
  USUARIOS { TEXT id PK TEXT email UK TEXT rol }
  CANDIDATOS { TEXT id PK TEXT folio UK TEXT ofertaId TEXT rut TEXT estado REAL puntaje TEXT idoneidad }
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
| Carpeta privada ampliada | `POST /api/candidatos/:id/documentos` (multipart `tipo`,`archivo`,`autorizacionTranscripcion?`), `GET /api/candidatos/:id/carpeta`, `GET /api/archivos` | La carpeta devuelve `candidato.ofertaId`; archivos se relacionan por `candidatoId`. Tipos: `cv`, `antecedentes`, `informe`, `prueba`, `informe_psicolaboral`, `notas_entrevista`. `informe_psicolaboral` exige PDF; `notas_entrevista` exige `autorizacionTranscripcion=true` |
| Kanban | `GET /api/kanban?estado&evaluadorId&q`, `PATCH /api/kanban/:id` `{estado,evaluadorId?,motivo?}` | Estados: `Pendiente`,`En proceso`,`Finalizada`. `GET` autenticado (incl. jefatura); `PATCH` solo `analista`/`psicologo` |
| Jefatura | `GET /api/jefatura/resumen?evaluadorId&estado&desde&hasta` | Exclusivamente `jefatura` (lectura); Analista y Psicólogo reciben 403 |
| Entrevistas/Calendar | CRUD `/api/entrevistas`, integración `/api/integraciones/google/*` | `psicologo`; sincroniza Google Calendar/Meet cuando OAuth está vigente |
| IA | Endpoints de análisis documental/asistente (`/api/analisis-ia`, asistencia candidato) | Autenticado; genera borrador, no decisión final |

Errores estándar: `400` validación, `401` no autenticado, `403` sin permiso/RBAC, `404` no encontrado.

## 4. Correcciones EA2/EA3/EFT cerradas (frontend+backend)

- Postulación pública: `formacion` obligatoria, carga dinámica de ofertas publicadas (`/api/ofertas/publicas`), envío de `ofertaId/cargo/familiaCargo` y consentimiento de transcripción.
- Asociación de postulación: `ofertaId` se valida contra una oferta publicada y se persiste en el candidato; la carpeta conserva la relación mediante el ID del candidato.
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

## 6. Inventario seguro de integraciones externas (14-12-2026)

El inventario revisó únicamente presencia de variables locales; no se leyeron ni mostraron valores y no se realizaron llamadas externas.

| Servicio | Configuración observada | Autorización / prueba externa |
|---|---|---|
| Resend | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` y configuración SMTP ausentes | Dominio y destinatarios autorizados no comprobables sin credenciales. No se envió correo; pruebas locales registran `omitido`. |
| Google Calendar/Meet | OAuth habilitado; client ID/secret, callback, secreto de estado, clave de cifrado, calendario y zona horaria presentes. No existe refresh token en variables de entorno; el token de usuario se almacena en la base de datos. | No se consultó la base de datos de credenciales, no se comprobó autorización vigente y no se creó/reprogramó evento. |
| OpenRouter | IA habilitada; proveedor, URL, modelo, API key y dos modelos fallback configurados. | No se hizo llamada al proveedor ni análisis externo. Las pruebas automáticas usan stubs/mocks. |

Configuración presente no equivale a autorización válida ni a operación externa acreditada.

## 7. Variables de entorno y operación (sin valores)

Configurar por entorno (ver `backend/.env.example`): `JWT_SECRET`, `PORT`, `DATABASE_URL`, `CORS_ORIGIN`, `PUBLIC_APP_URL`, cuentas/roles internos (`EVALUADOR_*`, `ANALISTA_*`, `JEFATURA_*`), almacenamiento (`STORAGE_PROVIDER`, `SUPABASE_*`, `SUPABASE_BUCKET`), correo (`RESEND_*` o `SMTP_*`), Google (`GOOGLE_*`), IA (`IA_*`/`LLM_*`), límites de archivo/documento. No versionar `.env` ni credenciales.

La disponibilidad de integraciones se documenta en el inventario seguro anterior. No usar informes históricos de otros entornos como comprobante de la configuración actual.

## 8. Ejecución

```powershell
npm run setup
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
npm run dev:backend
npm run dev:frontend
```

Frontend: `http://127.0.0.1:5173`. API: `http://127.0.0.1:5000`. Swagger: `http://127.0.0.1:5000/api-docs`.
