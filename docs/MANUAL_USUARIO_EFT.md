# Manual de Usuario — Cierre EFT (DSY1104)

**Proyecto:** Aquachile-EV-Psicolaboral
**Versión:** Entrega Final Transversal (EFT)
**Fecha:** 15 de diciembre de 2026

> Manual para demostración con datos ficticios. No usar credenciales reales ni documentos personales reales. Las credenciales indicadas son de **demo/desarrollo** y no se versionan en el repositorio.

---

## 1. Perfiles y acceso

| Perfil | Acceso | Permisos |
|---|---|---|
| Postulante | Portal público | Postular y consultar estado por folio + RUT |
| Evaluador (`psicologo`) | Login interno / Entra ID simulado | Evaluar, agenda/Meet, documentos, observaciones, IA (con revisión humana) |
| Analista | Login interno / Entra ID simulado | Ofertas, candidatos, Kanban y exportación; sin acceso al panel de Jefatura ni evaluación psicológica |
| Jefatura | Login interno / Entra ID simulado | **Solo lectura**: Jefatura, Kanban, fichas; sin mutaciones |

### Cuentas de demostración

Las cuentas internas y sus credenciales se configuran por entorno; consultar los valores locales de desarrollo y `backend/.env.example`. No incluir contraseñas reales ni reutilizadas en documentación, capturas, repositorios o entregables públicos.

**Entra ID simulado:** el flujo corporativo acepta las cuentas internas habilitadas del dominio `@aquachile.cl` según la configuración de la aplicación. Este mecanismo es una simulación y no equivale a autenticación Microsoft Entra ID real. Un dominio externo o una cuenta no habilitada se rechaza.

---

## 2. Portal público: ofertas, postulación y consulta

1. Ir a **Ofertas**: se listan solo las ofertas **activas** (las `cerrada` y `despublicada` se excluyen automáticamente).
2. Abrir el detalle de una oferta y presionar **Postular** (precarga oferta/cargo/familia).
3. Completar datos obligatorios (incluye **formación**). Adjuntar **CV** (PDF/DOC/DOCX) y antecedentes opcionales según formato permitido.
4. Marcar el consentimiento informado y, si corresponde, la autorización para transcripción de notas.
5. Enviar y guardar el **folio** mostrado. La **consulta pública** usa folio + RUT para mostrar el estado.
6. Al recibir la postulación, el sistema envía un correo de **confirmación al postulante** y avisa al **analista** (ver sección 9).

**Evidencia visual del portal público y la postulación:**

![Listado de ofertas públicas](capturas/01_listado_ofertas_publico.png)

![Detalle de oferta pública](capturas/02_detalle_oferta_publico.png)

![Formulario de postulación con CV](capturas/03_formulario_postulacion_cv.png)

![Confirmación de postulación con folio](capturas/04_confirmacion_postulacion_folio.png)

![Consulta pública de estado por folio y RUT](capturas/18-consulta-folio-rut.png)

---

## 3. Login interno y Entra ID simulado

1. Abrir **Acceso evaluadores**.
2. Opción A: correo + contraseña (cuenta interna).
3. Opción B: **Continuar con Microsoft Entra ID (simulado)** con correo corporativo `@aquachile.cl` habilitado.
4. Si el dominio no es corporativo o la cuenta no está habilitada, se muestra un error claro.
5. Cerrar sesión desde el menú lateral al finalizar.

**Evidencia visual del acceso:**

![Login de evaluadores](capturas/05_login_evaluadores.png)

![Panel autenticado con cierre de sesión](capturas/06_panel_autenticado_logout.png)

---

## 4. Tutorial guiado

- En el primer ingreso se muestra un tutorial adaptado al rol (analista/evaluador/jefatura).
- Se puede **Omitir/Finalizar**; el avance se recuerda en el navegador.
- Puede relanzarse desde el botón **Tutorial guiado** del menú lateral.

![Tutorial guiado por rol](capturas/15-tutorial-guiado.png)

---

## 5. Panel de Jefatura (solo lectura)

1. Ingresar exclusivamente con el rol `jefatura`. El rol `analista` no tiene acceso al panel de Jefatura.
2. Revisar **KPIs**: postulaciones, solicitudes pendientes, entrevistas agendadas, procesos en curso, evaluaciones finalizadas y casos atrasados.
3. Ver **carga por evaluador** y **casos atrasados** (SLA de 7 días) con fecha límite y días de atraso.
4. Filtrar por evaluador, estado real del proceso y rango de fechas; usar el filtro de carga (`Con pendientes`/`Con atrasos`) y la columna de atrasos por evaluador; limpiar filtros.
5. **Jefatura no ve acciones de edición**, cambio de estado ni carga documental; recibe `403` si intenta mutar vía API. El rol `analista` no puede abrir este panel.

![Panel de Jefatura con KPIs, filtros activos y carga por evaluador](capturas/13-panel-jefatura.png)

---

## 6. Tablero Kanban

1. Abrir **Tablero Kanban**.
2. Ver columnas: **Pendiente**, **En proceso**, **Finalizada**.
3. Filtrar por estado, evaluador o búsqueda (nombre/folio/cargo).
4. Analista/evaluador puede **mover tarjetas** (drag & drop o selector accesible), asignar evaluador y registrar motivo opcional; cada movimiento queda en la bitácora con responsable y fecha.
5. Jefatura ve el tablero en **solo lectura** (sin arrastrar ni mover).

![Tablero Kanban con tarjetas en Pendiente, En proceso y Finalizada](capturas/14-tablero-kanban.png)

---

## 7. Carpeta privada ampliada

1. Abrir la ficha/documentos del candidato.
2. La carpeta se identifica por **nombre + código único (`folio`)**.
3. Seleccionar tipo: **CV**, **Antecedentes**, **Informe**, **Prueba**, **Informe psicolaboral (PDF)** o **Notas de entrevista**.
4. Para **Informe psicolaboral**, el archivo debe ser **PDF**.
5. Para **Notas de entrevista**, marcar **autorización de transcripción** (obligatoria); se guarda la marca y la fecha de autorización. Sin la autorización, el sistema rechaza la carga (`400`).
6. Revisar badges de tipo, consentimiento/autorización y estado de extracción. Jefatura solo visualiza.
7. Descarga y previsualización protegidas por JWT y RBAC. La descarga directa de CV usa `GET /api/candidatos/:id/cv`.
8. El cuestionario de evaluación permite revisar el estado del proceso y las respuestas registradas por el evaluador.

**Evidencia visual de candidatos, ficha, CV y evaluación:**

![Panel de candidatos](capturas/09_dashboard_candidatos.png)

![Ficha de evaluación con CV](capturas/10_ficha_evaluacion_cv.png)

![Cuestionario y estado de evaluación](capturas/11_cuestionario_estado.png)

---

## 8. Cierre de ofertas (analista)

1. En **Gestión de Ofertas**, crear/editar oferta con categoría, familia, modalidad y datos requeridos.
2. Para **publicar** o **despublicar**, cambiar el estado desde la gestión.
3. Para **cerrar**, seleccionar estado **Cerrada** y completar el **motivo de cierre**:
   - `cupos_cubiertos` (se cubrieron los cupos), o
   - `decision_administrativa` (decisión de negocio).
   - Observación opcional (máx. 500 caracteres).
4. Confirmar. La oferta cerrada registra quién y cuándo la cerró y **deja de aparecer** en el portal público. Al despublicarla (`despublicada`) también sale del portal sin reutilizar el estado `borrador`. Al reabrirla (`publicada`), se limpian los datos de cierre.

**Evidencia visual de gestión y formulario de ofertas:**

![Gestión de ofertas](capturas/07_gestion_ofertas.png)

![Formulario de oferta](capturas/08_formulario_oferta.png)

---

## 9. Notificaciones automáticas (Resend)

El sistema registra en base de datos y log los **5 hitos** con su estado (`enviado`/`omitido`/`error`); si el proveedor no está configurado, el evento queda como `omitido`:

1. **Confirmación al postulante** al recibir la postulación.
2. **Aviso al analista** de una nueva postulación.
3. **Asignación al evaluador** (entrevista/Kanban).
4. **Avance del proceso** al postulante.
5. **Cierre respetuoso** al postulante (aprobado o rechazado).

**Nunca se adjunta el CV.** La integración con Resend fue verificada funcionalmente en un entorno de prueba autorizado: los cinco hitos se enviaron y registraron con su estado en `notificaciones_correo` y en el log. Las capturas de postulación (`03`) y confirmación con folio (`04`) documentan el flujo que dispara los hitos.

![Correo transaccional enviado con Resend](capturas/16-correo-resend.png)

---

## 10. Agenda y Google Meet

1. El evaluador puede **crear, editar y reprogramar** entrevistas.
2. La ficha de entrevista muestra estado, fecha/hora, estado de sincronización y el enlace **Google Meet** cuando existe.
3. La integración con Google Calendar/Meet fue verificada funcionalmente en un entorno de prueba autorizado: creación y reprogramación de entrevista con invitado y **enlace Google Meet activo**, persistiendo `googleEventId`, `meetUrl` y `estadoSync`.
4. Si Google no está autorizado, está deshabilitado o el token expiró, la entrevista queda registrada localmente con `estadoSync` pendiente, sin romper el flujo.

![Agenda con Google Calendar conectado y enlace Meet](capturas/17-google-calendar-meet.png)

---

## 11. Panel IA responsable

1. En la ficha del candidato (evaluador), abrir **Análisis documental / IA**.
2. Revisar la transparencia: modelo/fallback, criterios, sesgos y límites.
3. Leer el aviso: **revisión humana obligatoria; prohibido el descarte automático**.
4. Confirmar la revisión humana antes de acciones derivadas y registrar la observación profesional.
5. Jefatura: acceso **solo lectura**.

**Evidencia visual del apoyo IA con revisión humana:**

![Apoyo IA con revisión humana](capturas/12_apoyo_ia_revision_humana.png)

---

## 12. Selector de idioma

- El selector **EN/ES** del encabezado traduce toda la interfaz.
- Los **valores internos de la API** (estados, roles, tipos) no se traducen; solo se presentan al usuario.

---

## 13. Consideraciones operativas (demo/EFT)

- **Supabase Free:** puede pausarse por inactividad (~7 días); usar SQLite local para demo estable o PostgreSQL gestionado para producción.
- **Resend:** en sandbox o con dominio no verificado se limita a destinatarios autorizados; la entrega efectiva depende de `RESEND_API_KEY`/SMTP y de la configuración del dominio.
- **Google Calendar/Meet:** en modo Testing solo usuarios de prueba pueden autenticarse y el refresh token caduca a los 7 días, por lo que puede requerir reautorización.
- **OpenRouter / modelos gratuitos:** cuotas y límites de tasa variables; el análisis IA siempre queda sujeto a revisión humana.
- No subir datos personales reales en demostraciones.
