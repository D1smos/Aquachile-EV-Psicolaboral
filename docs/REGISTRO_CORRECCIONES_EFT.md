# Registro de Correcciones — Cierre EFT (DSY1104)

**Proyecto:** Aquachile-EV-Psicolaboral
**Versión:** Entrega Final Transversal (EFT)
**Fecha:** 15 de diciembre de 2026
**Responsables:** David Soto (backend) · Vicente Krausse (frontend)

Este registro vincula las observaciones de EA2, EA3 y el feedback de AquaChile con el cambio implementado, el responsable y la evidencia verificable en la versión final.

## 1. Tabla de trazabilidad

| ID | Origen | Observación | Cambio implementado | Responsable | Evidencia en la versión final |
|----|--------|-------------|---------------------|-------------|-------------------------------|
| RC-01 | EA2 | La postulación pública permitía enviar sin formación | `formacion` obligatoria validada en backend y formulario; catálogos dinámicos | David Soto | `backend/test/api.integration.test.js` (postulación pública) |
| RC-02 | EA2 / EA3 | Ofertas no se cargaban dinámicamente en el portal | `GET /api/ofertas/publicas` + carga dinámica y envío de `ofertaId/cargo/familiaCargo` | Vicente Krausse | `backend/test/modulos.integration.test.js`; `Ofertas.test.jsx` |
| RC-03 | Feedback AquaChile | La jefatura necesita visibilidad sin poder editar | Rol `jefatura` exclusivo para el panel `/jefatura` y `GET /api/jefatura/resumen`, ambos de solo lectura; 403 en mutaciones | David Soto | `backend/test/eft.integration.test.js` (403 en 6 mutaciones); `JefaturaDashboard.test.jsx` |
| RC-04 | Feedback AquaChile | Seguimiento visual del avance de evaluaciones | Tablero Kanban con estados `Pendiente`/`En proceso`/`Finalizada` y trazabilidad en `historial_etapas` | David Soto (API) · Vicente Krausse (UI) | `eft.integration.test.js`; `Kanban.test.jsx` |
| RC-05 | Feedback AquaChile | Faltaba carpeta con informe psicolaboral y notas de entrevista | Nuevos tipos `informe_psicolaboral` (PDF obligatorio) y `notas_entrevista` (exige `autorizacionTranscripcion=true`) + `GET /candidatos/:id/carpeta` | David Soto | `eft.integration.test.js`; `documentos.integration.test.js` |
| RC-06 | Feedback AquaChile | El cierre de ofertas no registraba motivo | `PATCH /api/ofertas/:id/estado` exige `motivoCierre` (`cupos_cubiertos`/`decision_administrativa`) y persiste `cerradaPor`/`fechaCierre`; excluye cerradas del portal | David Soto | `eft.integration.test.js`; `oferta.controller.test.js` |
| RC-07 | EA3 | Se solicitó inicio de sesión corporativo Microsoft | `POST /api/auth/entra-id` simulado con dominio `@aquachile.cl`, roles y metadato `authProvider: 'entra_id_simulado'` | David Soto | `eft.integration.test.js` (dominio válido/inválido/cuentas) |
| RC-08 | EA3 / Feedback AquaChile | Notificaciones sin trazabilidad ni control de CV adjunto | Servicio `notificacion.service.js` con 5 hitos registrados en `notificaciones_correo` (estado/error), sin adjuntar CV; envío y registro verificados con Resend en entorno de prueba autorizado | David Soto | `eft.integration.test.js` (5 eventos); registros `notificaciones_correo` y log |
| RC-09 | Feedback AquaChile | Agenda sin enlace de videollamada | Flujo de creación/reprogramación de entrevistas con `meetUrl`, fecha/hora, invitaciones, `googleEventId` y `estadoSync`; verificado funcionalmente con invitado y enlace Google Meet activo | David Soto | `google.calendar.test.js`; `eft.integration.test.js`; registros de agenda |
| RC-10 | Feedback AquaChile | La IA no debe descartar automáticamente | Revisión humana obligatoria; UI sin acción de descarte por IA; panel de transparencia (modelo/criterios/sesgos) | David Soto | `analisis.integration.test.js`; descripción OpenAPI del endpoint |
| RC-11 | Feedback AquaChile | Falta onboarding y soporte bilingüe | Tutorial guiado por rol (`TutorialGuiado`) y selector de idioma EN/ES completo | Vicente Krausse | `TutorialGuiado.test.jsx`; `SelectorIdioma.test.jsx`; `IdiomaContext` |
| RC-12 | EA3 | Lint frontend con errores y cobertura a vigilar | Corrección de import sin usar, `react-refresh` y `exhaustive-deps`; cobertura ≥85 % en ambas capas | Vicente Krausse · David Soto | `npm run lint` exit 0 (0 errores, 1 warning preexistente); cobertura backend 86,88 % / frontend 92,47 % |
| RC-13 | EA3 | Swagger no reflejaba todas las rutas reales | Se documentaron rutas reales faltantes (`/archivos`, `/candidatos/{id}/archivos/{archivoId}/url`, `/candidatos/{id}/analisis`, `/analisis-ia/{id}/revision`, subrutas de documentos) y se eliminó `PATCH /analisis-ia` inexistente | David Soto | `backend/src/docs/openapi.js` (43 rutas); verificación de import |
| RC-14 | EA3 | Guías sin cuenta de jefatura ni limitaciones de servicios gratuitos | `README.md` y `SETUP.md` actualizados con credenciales demo por rol, Entra ID simulado y limitaciones (Supabase/Resend/Google/OpenRouter) | David Soto | `README.md`, `SETUP.md` |
| RC-15 | EFT | La descarga directa de CV no resolvía la ruta del archivo | `GET /api/candidatos/:id/cv` resuelve el archivo con `localizarArchivo`/`rutaLocalArchivo`, soporta redirección a URL firmada de Supabase y responde con `Content-Type` y `Content-Disposition: attachment` | David Soto | `backend/src/controllers/candidato.controller.js`; `eft.integration.test.js` (descarga de CV) |
| RC-16 | EFT | Filtros de Jefatura desalineados y sin carga/atrasos | Panel de Jefatura con estados reales `Pendiente/En Proceso/Aprobado/Rechazado`, filtro funcional por carga (`Con pendientes`/`Con atrasos`) y columna de atrasos por evaluador | Vicente Krausse | `JefaturaDashboard.jsx`; `JefaturaDashboard.test.jsx` |
| RC-17 | EFT | No existía un estado dedicado para ofertas despublicadas | Estado `despublicada` en backend y frontend; la acción Despublicar ya no reutiliza `borrador`; la oferta sale del portal público y conserva su trazabilidad | David Soto (API) · Vicente Krausse (UI) | `oferta.controller.js`; `GestionOfertas.jsx`; `eft.integration.test.js` (despublicación) |
| RC-18 | EFT | Esquema PostgreSQL no reproducible para ofertas | `CREATE TABLE IF NOT EXISTS ofertas` en el esquema de PostgreSQL antes de los `ALTER`/índices, con aseguramiento de columnas base y cierre para bases heredadas; `backend/schema.sql` alineado | David Soto | `backend/src/config/postgres.js`; `backend/schema.sql`; `backend/test/config/postgres.test.js` |

## 2. Nota sobre responsables

- **David Soto:** backend (API REST, RBAC, persistencia, notificaciones, Calendar/Meet, integración IA, OpenAPI).
- **Vicente Krausse:** frontend (pantallas, Kanban, panel Jefatura, tutorial, i18n, pruebas de componentes).
- Las tareas transversales (calidad, lint, cobertura) se cerraron en conjunto.

## 3. Estado

Todas las correcciones cuentan con evidencia verificable en la versión de cierre EFT: **backend 258/258 PASS (86,88 % de líneas)**, **frontend 219/219 PASS (92,47 % de líneas)**, **total 477/477 PASS**, lint con **0 errores** (1 warning preexistente) y build de producción correcto. Las integraciones Resend y Google Calendar/Meet fueron verificadas funcionalmente en entorno de prueba autorizado, con envío/registro de notificaciones y creación/reprogramación de entrevistas con invitado y enlace Meet activo; su evidencia se respalda en las pruebas de integración y en los registros persistidos.
