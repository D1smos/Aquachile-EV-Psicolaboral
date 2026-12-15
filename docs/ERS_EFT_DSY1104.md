# Especificación de Requisitos de Software — EFT DSY1104 AquaChile

**Proyecto:** Aplicación web de reclutamiento y evaluación psicolaboral AquaChile  
**Versión:** 1.0  
**Fecha:** 15-12-2026  
**Estado:** Especificación de cierre para el MVP académico  
**Referencia prioritaria:** `DSY1104_EFT_AquaChile_2026.pdf` y decisiones de cierre EFT aprobadas por el equipo.

## 1. Propósito y alcance

La aplicación centraliza la recepción de postulaciones y el seguimiento de evaluaciones psicolaborales. Incluye portal público, módulos internos por rol, persistencia, API REST, almacenamiento documental e integraciones externas opcionales.

El producto es un MVP académico; no se considera una solución lista para producción. Solo se deben usar identidades, ofertas y documentos ficticios. La conexión real a infraestructura corporativa de AquaChile no forma parte del alcance.

## 2. Actores y autorización

| Actor | Acceso y capacidad |
|---|---|
| Postulante | Portal público: consultar ofertas, postular y consultar el proceso mediante folio y RUT. No requiere cuenta interna. |
| Analista | Gestionar ofertas, consultar candidatos y operar las capacidades asignadas en el flujo/Kanban. No accede a `/jefatura`. |
| Psicólogo evaluador (`psicologo`) | Revisar documentos, evaluar y registrar resultados; operar entrevistas y las capacidades asignadas en Kanban. No accede a `/jefatura`. |
| Jefatura (`jefatura`) | Acceso exclusivo al módulo `/jefatura` y su endpoint de resumen, solo lectura. No puede modificar información. |

El control de acceso se aplica tanto en la ruta React como en el backend. Una solicitud no autenticada a una ruta protegida devuelve `401`; un rol autenticado no autorizado devuelve `403`.

## 3. Requisitos funcionales

### EFT-E01 — Interfaz y experiencia de usuario

La interfaz SHALL usar React con Bootstrap 5, mantener la identidad visual AquaChile, ofrecer navegación clara y adaptación responsive para portal público y módulos internos. Los módulos disponibles se determinan por rol. El tutorial guiado SHALL permanecer disponible para los roles internos y no ofrecer rutas que el usuario no puede abrir.

### EFT-E02 — Formularios y validaciones

Los formularios de ofertas, postulaciones, candidatos, evaluaciones, entrevistas y autenticación SHALL validar los datos en frontend y backend. Los errores SHALL ser comprensibles y asociarse al campo cuando corresponda. La API SHALL rechazar datos inválidos aunque se omita la validación del navegador.

### EFT-E03 — Repositorio y documentación

La entrega SHALL incluir repositorio con aportes identificables, ERS final, manual, informe técnico, informe de pruebas, guía de instalación/despliegue y registro de correcciones. La documentación SHALL corresponder al commit que se entrega y distinguir configuración de una integración efectivamente probada.

### EFT-E04 — Backend, persistencia, API y OpenAPI

El backend SHALL ser una aplicación Node.js/Express con entidades persistentes en SQLite o PostgreSQL, reglas de negocio y operaciones REST documentadas. Swagger UI SHALL estar disponible en `/api-docs/` y el documento JSON en `/api-docs.json`. Las rutas y métodos publicados en OpenAPI SHALL coincidir con las rutas implementadas.

### EFT-E05 — JWT, roles y privacidad

Las rutas internas SHALL validar JWT y roles en frontend y API. Los archivos de candidatos SHALL servirse únicamente a usuarios internos autenticados y autorizados. Jefatura SHALL acceder solo al resumen de gestión en modo lectura; Analista y Psicólogo SHALL recibir `403` en `/jefatura` y `GET /api/jefatura/resumen`.

### EFT-E06 — Ofertas y portal público

Usuarios Analista autorizados SHALL crear, editar, publicar, despublicar y cerrar ofertas. El cierre SHALL registrar motivo y excluir la oferta del listado público. El portal público SHALL permitir buscar, filtrar, consultar detalles y postular sin login interno. Cuando una postulación selecciona una oferta, su `ofertaId` SHALL persistirse con el candidato y conservarse al consultar su carpeta.

### EFT-E07 — Postulación y carpeta privada

Una postulación válida SHALL crear un candidato con folio único y una carpeta lógica ligada al candidato. Los archivos SHALL asociarse mediante `candidatoId`; la postulación SHALL conservar `ofertaId` cuando fue seleccionada. El backend SHALL validar tipos, límites y permisos. El informe psicolaboral SHALL ser PDF y las notas/transcripción SHALL requerir autorización con fecha registrada.

### EFT-E08 — Notificaciones

El backend SHALL implementar los eventos de confirmación, aviso al Analista, asignación al evaluador, avance y cierre. Cada resultado SHALL distinguir `enviado`, `omitido` o `error` y persistir el estado. Ningún correo SHALL adjuntar el CV. Los tests con mocks no se consideran prueba de envío real.

### EFT-E09 — Google Calendar y Meet

La aplicación SHALL implementar OAuth, creación y reprogramación de entrevistas, invitados, enlace Meet e identificador de evento persistidos. Los estados local, pendiente, error y sincronizado SHALL distinguirse. Una entrevista local o un evento simulado no se considera evento real de Google.

### EFT-E10 — Evaluaciones, Kanban y Jefatura

El flujo SHALL mantener estados Kanban `Pendiente`, `En proceso` y `Finalizada`, historial y responsable. El estado Kanban SHALL conservarse separado del estado de proceso del candidato. Jefatura SHALL consultar KPIs, carga, filtros y SLA de siete días sin capacidad de escritura y sin acceso para otros roles.

### EFT-E11 — IA responsable

La IA SHALL ser apoyo explicable sobre documentos ficticios, mostrar modelo/criterios/limitaciones y persistir el resultado. Una persona evaluadora SHALL revisar el resultado; la IA SHALL no descartar automáticamente candidatos. Configuración de proveedor o mocks no equivalen a una ejecución externa acreditada.

### EFT-E12 — Pruebas y cobertura

El proyecto SHALL incluir pruebas unitarias, integración y componentes/UI. La cobertura de líneas SHALL ser al menos 85 % en backend y frontend, informadas por separado. Los resultados SHALL indicar comando, versión probada, conteo y limitaciones.

### EFT-E13 — Autenticación corporativa simulada y migración a Microsoft Entra ID

El sistema SHALL ofrecer un flujo de acceso corporativo simulado para cuentas habilitadas del dominio `@aquachile.cl`, alineado con Microsoft Entra ID. El flujo SHALL validar el dominio y la cuenta, resolver el rol interno y registrar el metadato `authProvider: 'entra_id_simulado'`, sin conexión real a la infraestructura de AquaChile. Los dominios externos y las cuentas no habilitadas SHALL rechazarse con un error comprensible. La simulación no SHALL presentarse como una integración productiva.

La entrega SHALL documentar el plan de migración a Microsoft Entra ID real: preparación de la aplicación y credenciales, adaptación del frontend, validación de tokens y roles en el backend, cutover, rollback y consideraciones de seguridad y privacidad. El detalle técnico SHALL mantenerse en el Informe Técnico, sección 6.

## 4. Requisitos no funcionales

- **Seguridad:** nunca versionar `.env`, claves, tokens, CV reales ni documentos personales.
- **Privacidad:** el portal público solo expondrá el seguimiento mínimo por folio y RUT; no usar información personal real en demos.
- **Integridad:** persistir oferta seleccionada, candidato y archivos relacionados; conservar histórico y diferenciar estados.
- **Resiliencia:** cuando un proveedor externo no está disponible, informar el estado real y no presentar el fallback como sincronización exitosa.
- **Mantenibilidad:** usar migraciones aditivas/idempotentes, documentación reproducible y pruebas después de cambios.
- **Accesibilidad/responsive:** controles operables y contenido legible en escritorio y móvil.

## 5. Criterios de aceptación clave

1. `GET /api/jefatura/resumen`: jefatura `200`; Analista `403`; Psicólogo `403`; sin token `401`. Mutaciones de Jefatura reciben `403`.
2. Oferta publicada seleccionada → postulación → candidato con `ofertaId` persistente → carpeta del candidato con archivos relacionados.
3. Oferta cerrada exige motivo y no aparece en el portal.
4. Archivos inválidos, informe no PDF o notas sin autorización son rechazados por API.
5. OpenAPI documenta cada ruta/método real y sus permisos, sin operaciones inexistentes.
6. Cambios de Kanban conservan trazabilidad y no confunden el estado Kanban con el estado del proceso.
7. Mensajes/integraciones reflejan `enviado`, `omitido`, `error`, `pendiente` o `sincronizado` según evidencia.
8. Pruebas reproducibles demuestran ≥85 % de cobertura de líneas por capa.
9. Entra ID simulado: una cuenta habilitada `@aquachile.cl` accede con su rol y `authProvider: 'entra_id_simulado'`; un dominio externo o una cuenta no habilitada se rechaza; el plan de migración a Entra ID real está documentado y no se presenta la simulación como integración productiva.

## 6. Límites de demostración externa

No enviar correos, crear eventos/invitaciones ni consumir API de IA sin autorización específica y cuentas/destinatarios de prueba aprobados. El informe de auditoría debe indicar configuración presente/ausente y distinguirla de autorización y prueba externa real.
