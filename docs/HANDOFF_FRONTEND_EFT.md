# Handoff Frontend — Evaluación Psicolaboral AquaChile (EFT)

Documento de traspaso para el equipo frontend sobre los endpoints nuevos y modificados del backend en la entrega EFT. Todo el backend está en la rama `David/Backend`.

---

## 1. Cómo levantar el backend

```powershell
# 1. Instalar dependencias (solo backend)
npm install --prefix backend

# 2. Configurar variables de entorno
#    Copia backend/.env.example a backend/.env y define al menos JWT_SECRET.
#    Para pruebas locales basta NODE_ENV=development y SEED_DEMO=true.

# 3. Iniciar el servidor (puerto por defecto 5000)
npm start --prefix backend
# o en modo desarrollo:
npm run dev --prefix backend
```

- URL base de la API: `http://localhost:5000/api`
- Documentación Swagger/OpenAPI interactiva: `http://localhost:5000/api-docs`
- OpenAPI en JSON: `http://localhost:5000/api-docs.json`
- Frontend de desarrollo: `http://localhost:5173` (configurable con `PUBLIC_APP_URL`).

### Ejecutar pruebas y cobertura

```powershell
# Backend: pruebas + cobertura (umbral 85% líneas)
npm test --prefix backend
npm run test:cobertura --prefix backend

# Frontend: lint + pruebas + cobertura
npm run lint --prefix frontend
npm test --prefix frontend
npm run test:coverage --prefix frontend
```

---

## 2. Credenciales demo (solo entorno local)

Estas cuentas las siembra el backend al iniciar con `SEED_DEMO=true`. Son ficticias y solo para desarrollo.

| Rol       | Correo                     | Contraseña         | Acceso |
|-----------|----------------------------|--------------------|--------|
| psicologo | `evaluador@aquachile.cl`   | `AquaChile2026!`   | Operación completa de evaluaciones, entrevistas y documentos |
| analista  | `analista@aquachile.cl`    | `AquaChile2026!`   | Gestión de ofertas, tablero y métricas |
| jefatura  | `jefatura@aquachile.cl`    | `Jefatura2026!`    | Solo lectura: métricas y tablero (403 en mutaciones) |

> La contraseña de jefatura es el valor por defecto de desarrollo. En producción se define con `JEFATURA_PASSWORD`.

Las cuentas demo se configuran en `backend/.env`:

```env
EVALUADOR_EMAIL=evaluador@aquachile.cl
EVALUADOR_PASSWORD=AquaChile2026!
ANALISTA_EMAIL=analista@aquachile.cl
ANALISTA_PASSWORD=AquaChile2026!
JEFATURA_EMAIL=jefatura@aquachile.cl
JEFATURA_PASSWORD=Jefatura2026!
SEED_DEMO=true
```

---

## 3. Roles y reglas de autorización

- `psicologo` (evaluador): puede crear/editar evaluaciones, entrevistas, documentos y mover tarjetas del Kanban.
- `analista`: administra ofertas (crear, editar, publicar, cerrar), accede al tablero y al resumen de jefatura.
- `jefatura`: **solo lectura**. Puede consultar `GET /api/jefatura/resumen` y `GET /api/kanban`. Cualquier `POST/PUT/PATCH/DELETE` sobre evaluaciones, entrevistas, ofertas o documentos responde `403`.
- Todas las rutas privadas requieren el header `Authorization: Bearer <token>`.
- El JWT incluye el rol; el backend valida rol y permisos en cada endpoint.

---

## 4. Autenticación

### POST `/api/auth/login`
Inicio de sesión tradicional con correo y contraseña.

- Roles: público
- Body:

```json
{ "email": "evaluador@aquachile.cl", "password": "AquaChile2026!" }
```

- Respuesta `200`:

```json
{
  "ok": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "usuario": {
    "id": "uuid",
    "nombre": "Evaluador Psicolaboral",
    "email": "evaluador@aquachile.cl",
    "rol": "psicologo"
  }
}
```

- Errores: `400` datos faltantes, `401` credenciales inválidas, `429` demasiados intentos.

### POST `/api/auth/entra-id` (nuevo)
Inicio de sesión simulado con Entra ID. No requiere contraseña; valida el dominio corporativo `@aquachile.cl`.

- Roles: público
- Body:

```json
{ "email": "jefatura@aquachile.cl" }
```

- Respuesta `200`:

```json
{
  "ok": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "authProvider": "entra_id_simulado",
  "usuario": {
    "id": "uuid",
    "nombre": "Jefatura de Reclutamiento",
    "email": "jefatura@aquachile.cl",
    "rol": "jefatura"
  }
}
```

- Reglas:
  - `400` si el correo no es válido.
  - `403` si el dominio no es `aquachile.cl` o la cuenta interna no está habilitada.
  - Cuentas internas habilitadas: `analista@aquachile.cl`, `psicologo@aquachile.cl`, `jefatura@aquachile.cl`.
  - `psicologo@aquachile.cl` se resuelve a la cuenta del evaluador sembrado.

### GET `/api/auth/perfil`
Devuelve el perfil del usuario autenticado.

- Roles: autenticado

```json
{ "ok": true, "usuario": { "id": "uuid", "nombre": "...", "email": "...", "rol": "psicologo" } }
```

---

## 5. Métricas de jefatura (nuevo)

### GET `/api/jefatura/resumen`
Resumen de métricas, carga por evaluador y casos atrasados. Solo lectura.

- Roles: `jefatura`, `analista`
- Query opcional:

| Parámetro    | Tipo   | Ejemplo                 | Descripción |
|--------------|--------|-------------------------|-------------|
| `evaluadorId`| string | `evaluador@aquachile.cl`| Correo o id del evaluador |
| `estado`     | string | `En Proceso`            | Filtra por estado del proceso |
| `desde`      | date   | `2026-11-01`            | Fecha de postulación mínima |
| `hasta`      | date   | `2026-12-31`            | Fecha de postulación máxima |

- Respuesta `200`:

```json
{
  "ok": true,
  "generadoEn": "2026-12-10T12:00:00.000Z",
  "filtros": {
    "evaluadorId": "evaluador@aquachile.cl",
    "evaluadorEmail": "evaluador@aquachile.cl",
    "estado": "En Proceso",
    "desde": "2026-11-01",
    "hasta": "2026-12-31"
  },
  "totales": {
    "postulaciones": 42,
    "solicitudesPendientes": 10,
    "entrevistasAgendadas": 8,
    "procesosEnCurso": 15,
    "evaluacionesFinalizadas": 17,
    "casosAtrasados": 3
  },
  "cargaPorEvaluador": [
    { "evaluador": "evaluador@aquachile.cl", "total": 20, "pendientes": 5, "enProceso": 8, "finalizadas": 7 }
  ],
  "casosAtrasados": [
    {
      "id": "uuid",
      "folio": "AQ-2026-00000001",
      "candidato": "Ana Pérez",
      "oferta": "Monitor Producción",
      "evaluador": "evaluador@aquachile.cl",
      "estado": "En Proceso",
      "fechaPostulacion": "2026-11-20T09:00:00.000Z",
      "fechaLimite": "2026-11-27T09:00:00.000Z",
      "diasAtraso": 13
    }
  ]
}
```

- `casosAtrasados` cuenta procesos sin finalizar cuya fecha de postulación supera el SLA de 7 días.
- Errores: `401` sin token, `403` rol no permitido.

---

## 6. Tablero Kanban (nuevo)

Estados Kanban exactos: `Pendiente`, `En proceso`, `Finalizada`.

### GET `/api/kanban`
Lista las tarjetas agrupadas por estado Kanban.

- Roles: autenticado (incluye `jefatura` en solo lectura)
- Query opcional: `estado`, `evaluadorId`, `q` (búsqueda por nombre/folio/cargo)

```json
{
  "ok": true,
  "total": 2,
  "conteos": { "Pendiente": 1, "En proceso": 1, "Finalizada": 0 },
  "columnas": {
    "Pendiente": [],
    "En proceso": [],
    "Finalizada": []
  },
  "tarjetas": [
    {
      "id": "uuid",
      "folio": "AQ-2026-00000001",
      "candidato": "Ana Pérez",
      "oferta": "Monitor Producción",
      "cargo": "Monitor Producción",
      "evaluador": "evaluador@aquachile.cl",
      "evaluadorEmail": "evaluador@aquachile.cl",
      "estado": "En proceso",
      "estadoProceso": "En Proceso",
      "actualizadoPor": "evaluador@aquachile.cl",
      "actualizadoEn": "2026-12-09T15:00:00.000Z"
    }
  ]
}
```

### PATCH `/api/kanban/:id`
Mueve una evaluación en el tablero y registra trazabilidad (bitácora `historial_etapas`).

- Roles: `analista`, `psicologo`
- Body:

```json
{
  "estado": "En proceso",
  "evaluadorId": "evaluador@aquachile.cl",
  "motivo": "Asignación de evaluador"
}
```

| Campo         | Requerido | Descripción |
|---------------|-----------|-------------|
| `estado`      | sí        | `Pendiente` \| `En proceso` \| `Finalizada` |
| `evaluadorId` | no        | Correo o id de usuario; si es desconocido responde `400` |
| `motivo`      | no        | Texto para la bitácora |

- Respuesta `200`:

```json
{
  "ok": true,
  "mensaje": "Evaluación movida a \"En proceso\"",
  "tarjeta": {
    "id": "uuid",
    "estado": "En proceso",
    "evaluador": "evaluador@aquachile.cl",
    "actualizadoPor": "evaluador@aquachile.cl",
    "actualizadoEn": "2026-12-10T12:00:00.000Z",
    "evento": {
      "id": "uuid",
      "etapaAnterior": "Pendiente",
      "etapaNueva": "En proceso",
      "responsable": "evaluador@aquachile.cl",
      "motivo": "Asignación de evaluador",
      "creadoEn": "2026-12-10T12:00:00.000Z"
    }
  }
}
```

- Errores: `400` estado inválido o evaluador inexistente, `403` rol `jefatura`, `404` evaluación inexistente.

---

## 7. Ofertas y cierre (modificado)

### GET `/api/ofertas/publicas`
Listado público de ofertas. **Excluye automáticamente las ofertas cerradas.**

- Roles: público

### GET `/api/ofertas`
Listado privado (incluye ofertas cerradas). Roles: autenticado.

### POST `/api/ofertas` — Roles: `analista`
### PUT `/api/ofertas/:id` — Roles: `analista`
### DELETE `/api/ofertas/:id` — Roles: `analista`

### PATCH `/api/ofertas/:id/estado` (modificado)
Publica, despublica o cierra una oferta.

- Roles: `analista`
- Body:

```json
{
  "estado": "cerrada",
  "motivoCierre": "cupos_cubiertos",
  "observacionCierre": "Se cubrieron los cupos del turno."
}
```

| Campo              | Requerido al cerrar | Descripción |
|--------------------|---------------------|-------------|
| `estado`           | sí                  | `borrador` \| `publicada` \| `cerrada` |
| `motivoCierre`     | **sí, si `cerrada`**| `cupos_cubiertos` \| `decision_administrativa` |
| `observacionCierre`| no                  | Máximo 500 caracteres |

- Reglas:
  - Al pasar a `cerrada` sin `motivoCierre` válido responde `400`.
  - Al cerrar se guardan `motivoCierre`, `observacionCierre`, `cerradaPor` y `fechaCierre`.
  - Al volver a `publicada` se limpian los campos de cierre.
  - Las ofertas cerradas ya no aparecen en `GET /api/ofertas/publicas`.

- Respuesta `200`:

```json
{
  "ok": true,
  "oferta": {
    "id": "uuid",
    "titulo": "Operador EFT",
    "estado": "cerrada",
    "motivoCierre": "cupos_cubiertos",
    "observacionCierre": "Se cubrieron los cupos del turno.",
    "cerradaPor": "analista@aquachile.cl",
    "fechaCierre": "2026-12-10T12:00:00.000Z"
  }
}
```

---

## 8. Carpeta privada por postulación (nuevo/ampliado)

Cada postulación tiene una carpeta privada identificada por nombre + código único (`folio`). Además del CV, guarda el informe psicolaboral (PDF) y las notas de entrevista.

### POST `/api/candidatos/:id/documentos`
Sube un documento. Multipart/form-data.

- Roles: `psicologo`
- Campos:

| Campo                      | Tipo    | Requerido | Descripción |
|----------------------------|---------|-----------|-------------|
| `tipo`                     | string  | sí        | `cv`, `antecedentes`, `informe`, `prueba`, `informe_psicolaboral`, `notas_entrevista` |
| `archivo`                  | file    | sí        | Archivo |
| `autorizacionTranscripcion`| boolean | solo `notas_entrevista` | Debe ser `true` |

- Reglas:
  - `informe_psicolaboral` exige archivo PDF (extensión `.pdf` y mimetype PDF); si no, `400`.
  - `notas_entrevista` exige `autorizacionTranscripcion=true`; si falta o es `false`, `400`. Se guarda la marca y la fecha de autorización (`fechaAutorizacion`).

- Respuesta `201`:

```json
{
  "ok": true,
  "mensaje": "Documento cargado y texto extraído",
  "archivo": {
    "id": "uuid",
    "tipo": "notas_entrevista",
    "nombreOriginal": "notas-ana.pdf",
    "autorizacionTranscripcion": true,
    "fechaAutorizacion": "2026-12-10T12:00:00.000Z"
  },
  "documento": { "id": "uuid", "caracteres": 1234 }
}
```

- Errores: `400` tipo inválido, archivo faltante, informe no PDF o falta de autorización; `401`/`403`; `404` candidato inexistente.

### GET `/api/candidatos/:id/carpeta` (nuevo)
Lista la carpeta privada de la postulación agrupada por tipo.

- Roles: autenticado
- Respuesta `200`:

```json
{
  "ok": true,
  "candidato": { "id": "uuid", "nombre": "Ana Pérez", "folio": "AQ-2026-00000001", "cargo": "Monitor Producción" },
  "carpeta": { "nombre": "Ana Pérez", "codigo": "AQ-2026-00000001" },
  "documentos": {
    "cv": [],
    "informe_psicolaboral": [],
    "notas_entrevista": [],
    "antecedentes": []
  },
  "total": 0
}
```

---

## 9. Entrevistas y Calendar/Meet (comportamiento)

- `POST /api/entrevistas` y `PATCH /api/entrevistas/:id` (roles `psicologo`) persisten `meetUrl`, `fechaInicio/fin` y `estadoSync`.
- Con Google Calendar habilitado se crea/reprograma el evento y se guarda el enlace de Meet e invitaciones.
- Con Google deshabilitado (`GOOGLE_HABILITADO=false`) o sin credenciales, el evento queda en modo local (`estadoSync` pendiente) sin romper el flujo.
- La creación/reprogramación dispara el aviso "asignación de evaluador" al evaluador.

---

## 10. Notificaciones por correo (Resend)

Se registran en base de datos (`notificaciones_correo`) y en log con estado (`enviado`, `omitido`, `error`) y el error cuando corresponde. **Nunca se adjunta el CV.**

| Evento | Cuándo se dispara | Destinatario |
|--------|-------------------|--------------|
| `confirmacion_postulante` | Nueva postulación | Postulante |
| `nueva_postulacion_analista` | Nueva postulación | Analista |
| `asignacion_evaluador` | Asignación en entrevista/Kanban | Evaluador |
| `avance_proceso` | Cambio de estado no final | Postulante |
| `cierre_proceso` | Estado `Aprobado`/`Rechazado` | Postulante |

- Sin `RESEND_API_KEY` ni SMTP configurado, los envíos quedan en estado `omitido` (el flujo continúa).

---

## 11. Resumen de endpoints nuevos y modificados

| Método | Ruta | Roles | Query / Body | Ejemplo |
|--------|------|-------|--------------|---------|
| POST | `/api/auth/entra-id` | público | body `{email}` | `{ "email": "jefatura@aquachile.cl" }` |
| GET | `/api/jefatura/resumen` | jefatura, analista | query `evaluadorId,estado,desde,hasta` | `?estado=En%20Proceso&evaluadorId=evaluador@aquachile.cl` |
| GET | `/api/kanban` | autenticado | query `estado,evaluadorId,q` | `?estado=Pendiente&q=ana` |
| PATCH | `/api/kanban/:id` | analista, psicologo | body `{estado,evaluadorId?,motivo?}` | `{ "estado": "En proceso", "evaluadorId": "evaluador@aquachile.cl" }` |
| PATCH | `/api/ofertas/:id/estado` | analista | body `{estado,motivoCierre?,observacionCierre?}` | `{ "estado": "cerrada", "motivoCierre": "cupos_cubiertos" }` |
| POST | `/api/candidatos/:id/documentos` | psicologo | multipart `tipo,archivo,autorizacionTranscripcion?` | `tipo=informe_psicolaboral` + PDF |
| GET | `/api/candidatos/:id/carpeta` | autenticado | — | `GET /api/candidatos/uuid/carpeta` |

### Códigos de error estándar
- `400` validación (incluye arreglo `detalle` con `campo` y `mensaje`).
- `401` token ausente o inválido.
- `403` rol sin permiso (por ejemplo `jefatura` en mutaciones).
- `404` recurso inexistente.

---

## 12. Documentación Swagger/OpenAPI

- Interfaz interactiva: `http://localhost:5000/api-docs`
- JSON: `http://localhost:5000/api-docs.json`
- Incluye esquemas de request/response para todos los endpoints nuevos y modificados, con respuestas `400/401/403/404`.

---

## 13. Notas de integración para el frontend

1. Guarda el `token` tras `/auth/login` o `/auth/entra-id` y envíalo como `Authorization: Bearer <token>`.
2. Reacciona a `403` deshabilitando acciones de escritura cuando el rol sea `jefatura`.
3. Los estados Kanban se muestran tal cual: `Pendiente`, `En proceso`, `Finalizada`.
4. Para cerrar ofertas, exige seleccionar `motivoCierre` en la UI antes de llamar al endpoint.
5. Al subir `notas_entrevista`, incluye `autorizacionTranscripcion=true` solo si el usuario autorizó la transcripción.
6. Los estados internos de proceso pueden venir como `En Proceso` (con mayúscula); no los traduzcas en la capa de datos, solo preséntalos.
