# Informe de pruebas EA3 / Cierre EFT — DSY1104

## Alcance

Verificación separada por capas (backend Node.js/Express + frontend React/Vite) y smoke E2E controlado sobre backend real con variables de entorno configuradas (sin exponer secretos).

## Comandos reproducibles

```powershell
npm run test:cobertura --prefix backend
npm run test:coverage --prefix frontend
npm run build --prefix frontend
```

## Resultados registrados (evidencia final)

| Capa | Resultado | Evidencia |
|---|---:|---|
| Backend (`node:test` + c8) | 253/253 PASS (0 fail) | Cobertura líneas **86.70%** (umbral >=85%) |
| Frontend (`Vitest` + RTL) | 177/177 PASS (37 archivos, 0 fail) | Cobertura líneas **92.15%** (umbral >=85%) |
| Build frontend | OK | `vite build` completado sin errores |
| **Total automatizado** | **430/430 PASS (0 fail)** | Backend + Frontend |

> Los porcentajes corresponden a la ejecución registrada en esta versión del repositorio; pueden variar si cambia código o pruebas.

## Smoke test E2E (backend real, entorno actual)

| Componente | Estado | Evidencia exacta |
|---|---|---|
| BD | OK | PostgreSQL/Supabase conectado (PostgreSQL 17.11; consulta real OK; candidatos existentes). |
| Swagger | OK | `GET /api-docs/` HTTP 200. |
| Ofertas públicas | OK | `GET /api/ofertas/publicas` HTTP 200, ofertas=11. |
| Entra ID + RBAC jefatura | OK | `POST /api/auth/entra-id` (jefatura `@aquachile.cl`) HTTP 200 token emitido; `GET /api/jefatura/resumen` 200; `GET /api/kanban` 200; `PATCH /api/kanban/:id` 403. |
| OpenRouter/IA | OK | Consulta mínima autenticada/configurada => HTTP 200 (modelo configurado respondió). |
| Storage | PARCIAL | Proveedor activo local; Supabase Storage no configurado en entorno (variables faltantes). Verificación no destructiva `existe()` OK. |
| Resend | PARCIAL | API key válida (`/domains` HTTP 200, sin dominios verificados visibles) => operación en modo sandbox/limitado según configuración. |
| Google Calendar/Meet | FALLO (config externa) | Estado backend: habilitado/configurado pero no conectado. Refresh OAuth => HTTP 400 `invalid_grant` (token expirado/revocado); requiere reautorización. |

## Casos EFT cubiertos (resumen)

- **Auth/RBAC:** login tradicional y Entra ID simulado; guardas por rol; jefatura solo lectura (403 en mutaciones).
- **Postulación:** formación obligatoria, ofertas dinámicas, consentimiento transcripción, validaciones.
- **Jefatura/Kanban:** resumen con filtros/KPIs/carga/SLA; kanban columnas, mover estado, trazabilidad, motivo opcional.
- **Carpeta privada ampliada:** tipos `cv/antecedentes/informe/prueba/informe_psicolaboral/notas_entrevista`, consentimiento/autorización notas, PDF obligatorio informe psicolaboral.
- **Ofertas:** validación categoría/familia/modalidad; cierre con motivo/fecha; bloqueo escritura jefatura.
- **IA responsable:** transparencia (modelo/criterios/sesgos/límites), revisión humana obligatoria, sin descarte automático, jefatura solo lectura.
- **Agenda/Meet:** visualización estado/meet/enlace; acciones de escritura bloqueadas para jefatura.
- **Notificaciones:** feedback de resultado Resend visible cuando API lo entrega (enviado/error-modo prueba), sin exponer secretos.

## Riesgos / limitaciones honestas

- Google Calendar/Meet requiere reautorización OAuth (refresh token inválido en entorno actual).
- Resend en sandbox/dominio no verificado limita destinatarios reales.
- Supabase Storage no configurado en este entorno (usa almacenamiento local).
- Las pruebas automatizadas no reemplazan UAT, revisión legal/privacidad ni juicio profesional.
