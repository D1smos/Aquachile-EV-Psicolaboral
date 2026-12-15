# Informe de Pruebas — Cierre EFT (DSY1104)

**Proyecto:** Aquachile-EV-Psicolaboral
**Versión:** Entrega Final Transversal (EFT)
**Fecha:** 15 de diciembre de 2026
**Equipo:** David Soto (backend) · Vicente Krausse (frontend)

---

## 1. Alcance

Verificación separada por capas (backend Node.js/Express + frontend React/Vite) y **prueba de integración de API** sobre backend real con base de datos temporal y seed limpio, sin exponer secretos ni tocar datos reales. La evidencia visual del recorrido funcional se conserva en `docs/capturas/` y se referencia en el manual de usuario.

## 2. Comandos reproducibles

```powershell
# Frontend
npm run lint --prefix frontend
npm test --prefix frontend
npm run test:coverage --prefix frontend
npm run build --prefix frontend

# Backend
npm test --prefix backend
npm run test:cobertura --prefix backend
```

## 3. Resultados exactos

| Capa | Resultado | Cobertura / estado | Exit code |
|---|---|---:|---:|
| Backend (`node:test` + c8) | **258/258 PASS** (0 fail) | Líneas **86,88 %** | 0 |
| Frontend (`Vitest` + RTL) | **219/219 PASS** (0 fail) | Líneas **92,47 %** | 0 |
| Lint frontend (`ESLint`) | **0 errores · 1 warning preexistente** (`react-hooks/exhaustive-deps`) | — | 0 |
| Build frontend (`vite build`) | **OK** | artefacto de producción generado correctamente | 0 |
| **Total automatizado** | **477/477 PASS (0 fail)** | Backend + Frontend | 0 |

> Cobertura de líneas medida con c8 (backend) y V8 (frontend). El umbral EFT de ≥85 % se cumple en ambas capas.

## 4. Prueba de integración de API

Suite `backend/test/eft.integration.test.js` (levanta la API en puerto efímero, SQLite temporal y seed limpio): **10/10 PASS, exit 0**. Cubre:

| Bloque | Evidencia |
|---|---|
| Entra ID simulado | correo inválido `400`; dominio externo `403`; cuenta no habilitada `403`; `jefatura/analista/psicologo @aquachile.cl` `200` con `authProvider: 'entra_id_simulado'` |
| Jefatura solo lectura | acceso al resumen reservado a `jefatura`; resumen `200` con 6 KPIs y filtros; `analista` y `psicologo` reciben `403`; las mutaciones restringidas reciben `403` |
| Kanban trazable | listado y conteos; filtro por búsqueda; estado inválido `400`; evaluador inválido `400`; inexistente `404`; movimiento con `evento.etapaAnterior/creadoEn/responsable`; transición a `Finalizada`; retorno a `Pendiente` |
| Cierre y despublicación de ofertas | sin motivo `400`; motivo inválido `400`; observación >500 `400`; cierre `200` con `motivoCierre/cerradaPor/fechaCierre`; excluida de `/ofertas/publicas`; reapertura limpia; estado `despublicada` `200` y exclusión del portal |
| Carpeta privada | informe no-PDF `400`; notas sin autorización `400`; notas con `autorizacionTranscripcion=true` `201` con `fechaAutorizacion`; `GET /carpeta` agrupa tipos por `folio` |
| Descarga de CV | `GET /api/candidatos/:id/cv` responde `200`, `Content-Type: application/pdf` y `Content-Disposition: attachment` desde almacenamiento local |
| Notificaciones Resend | 5 eventos registrados en `notificaciones_correo` (confirmación, aviso analista, asignación, avance, cierre), sin CV adjunto |
| Casos atrasados + Calendar | candidato fuera de SLA aparece con `diasAtraso`/`fechaLimite`; evento con fecha/hora, invitados y `hangoutsMeet` |
| OpenAPI | `/auth/entra-id`, `/jefatura/resumen`, `/kanban`, `/kanban/{id}`, `/candidatos/{id}/carpeta`, `/candidatos/{id}/cv` documentados; enum de estados Kanban correcto |

## 5. Pruebas de navegador

Se ejecutaron recorridos de interfaz con Playwright/Edge: **24/24 PASS en escritorio** y **7/7 PASS en móvil**. La evidencia visual de los flujos principales se encuentra en `docs/capturas/` e incluye portal público, postulación, login, gestión de ofertas, panel de candidatos, ficha con CV, cuestionario y apoyo IA con revisión humana.

## 6. Evidencia funcional y visual

- **Resend:** integración verificada funcionalmente en entorno de prueba autorizado. Se enviaron y registraron las notificaciones de los cinco hitos (confirmación al postulante, aviso al analista, asignación al evaluador, avance del proceso y cierre) con su estado en `notificaciones_correo` y en log. **Nunca se adjunta el CV.** La evidencia funcional se respalda en `backend/test/eft.integration.test.js` y en los registros persistidos; las capturas `03_formulario_postulacion_cv.png` y `04_confirmacion_postulacion_folio.png` documentan el flujo que dispara los hitos.
- **Google Calendar/Meet:** integración verificada funcionalmente en entorno de prueba autorizado: creación y reprogramación de entrevista con invitado y **enlace Google Meet activo**, con persistencia de `googleEventId`, `meetUrl`, `estadoSync` y datos de calendario. La evidencia se respalda en `backend/test/google.calendar.test.js`, `backend/test/eft.integration.test.js` y los registros persistidos.

**Evidencia visual de las vistas documentadas:**

![Panel de Jefatura con KPIs, filtros activos y carga por evaluador](capturas/13-panel-jefatura.png)

![Tablero Kanban con tarjetas en las tres columnas](capturas/14-tablero-kanban.png)

![Tutorial guiado por rol](capturas/15-tutorial-guiado.png)

![Correo transaccional enviado con Resend](capturas/16-correo-resend.png)

![Agenda con Google Calendar conectado y enlace Meet](capturas/17-google-calendar-meet.png)

![Consulta pública de estado por folio y RUT](capturas/18-consulta-folio-rut.png)

## 7. Casos EFT cubiertos

- **Auth/RBAC:** login tradicional y Entra ID simulado; guardas por rol; jefatura solo lectura (403 en mutaciones).
- **Postulación:** formación obligatoria, ofertas dinámicas, consentimiento de transcripción, validaciones.
- **Jefatura/Kanban:** resumen con filtros por evaluador, estado y rango de fechas; filtros funcionales por carga/atrasos; estados reales `Pendiente/En Proceso/Aprobado/Rechazado`; Kanban con columnas, movimiento y trazabilidad.
- **Carpeta privada ampliada:** tipos `cv/antecedentes/informe/prueba/informe_psicolaboral/notas_entrevista`; autorización de notas; PDF obligatorio del informe psicolaboral; descarga directa de CV autorizada.
- **Ofertas:** validación de categoría/familia/modalidad; cierre con motivo/fecha; estado `despublicada`; bloqueo de escritura para jefatura; exclusión del portal.
- **IA responsable:** transparencia, revisión humana obligatoria, sin descarte automático, jefatura solo lectura.
- **Agenda/Meet:** creación y reprogramación con invitado y enlace Meet; visualización de estado y sincronización; acciones de escritura bloqueadas para jefatura.
- **Notificaciones:** 5 hitos enviados/registrados con Resend, sin CV adjunto.
- **Frontend:** tutorial guiado por rol, selector EN/ES y modo solo lectura por rol en Dashboard, Kanban, Agenda, Ficha y gestión de ofertas.

## 8. Limitaciones conocidas

- **Google Calendar/Meet (OAuth en modo Testing):** el token de actualización caduca a los 7 días y requiere reautorización; solo usuarios de prueba pueden autenticarse.
- **Resend:** en sandbox o con dominio no verificado se limita a destinatarios autorizados.
- **Supabase Free:** puede pausarse por inactividad; usar SQLite local para demo estable.
- **OpenRouter / modelos gratuitos:** cuotas y límites de tasa variables; ante saturación el análisis IA devuelve error controlado.
- Las pruebas automatizadas no reemplazan UAT, revisión legal/privacidad ni juicio profesional.

## 9. Conclusión

La versión EFT cumple las metas de calidad: **0 fallos** en 477 pruebas, **lint 0 errores** (1 warning preexistente), **build OK** y **cobertura ≥85 %** en backend (86,88 %) y frontend (92,47 %). Las integraciones Resend y Google Calendar/Meet fueron verificadas funcionalmente en el entorno de prueba autorizado y su evidencia se respalda en las pruebas de integración y los registros persistidos.
