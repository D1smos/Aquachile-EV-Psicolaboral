# Manual de usuario EA3 / Cierre EFT — DSY1104

## Equipo de Reclutamiento y Selección de AquaChile

Manual para demostración con datos ficticios. No usar credenciales reales ni documentos personales reales. Los nombres de variables de entorno se indican solo como referencia (`EVALUADOR_EMAIL`, `ANALISTA_EMAIL`, `JEFATURA_EMAIL`, etc.); nunca documentar valores secretos.

## Perfiles y acceso

| Perfil | Acceso | Permisos |
|---|---|---|
| Postulante | Portal público | Postular y consultar estado por folio+RUT |
| Evaluador (`psicologo`) | Login interno / Entra ID simulado | Evaluar, agenda/Meet, documentos, observaciones, IA (con revisión humana) |
| Analista | Login interno / Entra ID simulado | Ofertas, candidatos, Kanban y exportación; sin evaluación psicológica ni acceso a Jefatura |
| Jefatura | Login interno / Entra ID simulado | **Solo lectura**: jefatura, kanban, fichas; sin mutaciones |

## 1. Postulación pública (actualizada)

1. Ir a **Ofertas** y abrir una oferta publicada (carga dinámica desde backend).
2. Presionar **Postular**: el formulario precarga oferta/cargo/familia.
3. Completar datos obligatorios (incluye **formación**). Adjuntar CV (PDF/DOC/DOCX) y antecedentes opcionales según formato permitido.
4. Marcar consentimiento informado y, si corresponde, consentimiento/autorización para transcripción de notas/entrevista.
5. Enviar. Se persiste el ID de la oferta seleccionada junto al candidato y sus archivos. Guardar el **folio** mostrado; la consulta pública usa folio + RUT.

## 2. Login interno y Entra ID simulado

1. Abrir **Acceso evaluadores**.
2. Opción A: correo + contraseña (cuenta interna). Opción B: **Continuar con Microsoft Entra ID (simulado)** con correo corporativo `@aquachile.cl` habilitado.
3. Si el dominio no es corporativo o la cuenta no está habilitada, el sistema muestra error.
4. Cerrar sesión desde el menú lateral al finalizar.

## 3. Tutorial guiado

- Al primer ingreso se muestra tutorial por rol (analista/evaluador/jefatura).
- Se puede **Omitir/Finalizar**; queda recordado en el navegador.
- Puede relanzarse desde el botón **Tutorial guiado** en el menú lateral.

## 4. Panel de Jefatura (solo lectura)

1. Ingresar exclusivamente con rol `jefatura`. Analista y Psicólogo no tienen acceso a `/jefatura`; la API devuelve `403` aunque se solicite directamente.
2. Revisar KPIs, carga por evaluador y casos atrasados (SLA).
3. Filtrar por evaluador, estado y fechas; limpiar filtros.
4. El módulo es solo lectura: Jefatura no puede editar, cambiar estado ni cargar documentos; la API rechaza las mutaciones con `403`.

## 5. Tablero Kanban

1. Abrir **Tablero Kanban**.
2. Ver columnas: **Pendiente**, **En proceso**, **Finalizada**.
3. Filtrar por estado/evaluador/búsqueda.
4. Analista/evaluador puede mover tarjetas (drag & drop o selector accesible) y registrar motivo opcional; queda trazabilidad.
5. Jefatura ve el tablero en solo lectura.

## 6. Carpeta privada ampliada

1. Abrir ficha/documentos del candidato.
2. Seleccionar tipo: CV, Antecedentes, Informe, Prueba, **Informe psicolaboral (PDF)**, **Notas de entrevista**.
3. Para **Notas de entrevista**, marcar autorización de transcripción (obligatoria para subir).
4. Para **Informe psicolaboral**, subir PDF.
5. Revisar badges: tipo, consentimiento/autorización, estado extracción (según documento). Jefatura solo visualiza.

## 7. Cierre de ofertas (analista)

1. En **Gestión de Ofertas**, editar/crear oferta con categoría, familia, modalidad y datos requeridos.
2. Para cerrar, seleccionar estado **Cerrada** y completar **motivo de cierre** (ej. cupos cubiertos / decisión administrativa) y fecha de cierre.
3. Confirmar cierre. La oferta cerrada no debe aparecer como activa para postulación pública.

## 8. Panel IA responsable

1. En ficha de candidato (evaluador), usar panel **Análisis documental / IA**.
2. Revisar transparencia: modelo/fallback, criterios, sesgos y límites.
3. Leer aviso: **revisión humana obligatoria; prohibido descarte automático**.
4. Confirmar revisión humana antes de acciones derivadas. Registrar observación profesional.
5. Jefatura: acceso solo lectura.

## 9. Agenda y Google Meet

1. Evaluador puede crear/editar/reprogramar entrevistas.
2. La ficha de entrevista muestra estado, fecha/hora, estado de sincronización y enlace **Google Meet** cuando existe.
3. Si Google no está autorizado, la entrevista puede quedar/local registrarse con estado de sincronización pendiente/error según configuración.

## 10. Consideraciones operativas (demo/EFT)

- Google Calendar/Meet puede requerir reautorización OAuth si el refresh token expiró.
- Resend puede operar en sandbox si no hay dominio verificado.
- Storage puede operar local si Supabase Storage no está configurado.
- No subir datos personales reales en demostraciones.
