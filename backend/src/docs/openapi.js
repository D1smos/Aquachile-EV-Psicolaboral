const secured = [{ bearerAuth: [] }];
const error = (message) => ({ description: message, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' }, example: { ok: false, mensaje: message } } } });
const ok = (description) => ({ description, content: { 'application/json': { schema: { type: 'object' } } } });
const paramsId = [{ name: 'id', in: 'path', required: true, schema: { type: 'string', example: 'cand_abc123' } }];
const errors = { 400: error('Solicitud inválida'), 401: error('Autenticación requerida'), 403: error('Permisos insuficientes'), 404: error('Recurso no encontrado'), 500: error('Error interno del servidor') };
const body = (properties, required = []) => ({ required: true, content: { 'application/json': { schema: { type: 'object', required, properties } } } });
const multipart = (properties, required = []) => ({ required: true, content: { 'multipart/form-data': { schema: { type: 'object', required, properties } } } });
const path = (tag, summary, method, extra = {}) => ({ [method]: { tags: [tag], summary, responses: { ...errors, 200: ok(summary), ...extra } } });

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'AquaChile Evaluaciones Psicolaborales API',
    version: '1.0.0',
    description: 'API de postulaciones, candidatos y evaluaciones. Los resultados automatizados son apoyo y requieren revisión humana.',
  },
  servers: [{ url: '/api', description: 'API local' }],
  tags: [{ name: 'Auth' }, { name: 'Ofertas' }, { name: 'Postulaciones' }, { name: 'Candidatos' }, { name: 'Evaluaciones e IA' }, { name: 'Catálogos' }, { name: 'Jefatura' }, { name: 'Kanban' }],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Iniciar sesión',
        requestBody: body({ email: { type: 'string', format: 'email', example: 'evaluador@aquachile.cl' }, password: { type: 'string', example: 'ClaveSegura123!' } }, ['email', 'password']),
        responses: { 200: ok('Sesión iniciada'), 400: error('Credenciales inválidas'), 401: error('Correo o contraseña incorrectos'), 500: error('Error interno del servidor') },
      },
    },
    '/auth/entra-id': {
      post: {
        tags: ['Auth'], summary: 'Iniciar sesión con Entra ID simulado',
        requestBody: body({ email: { type: 'string', format: 'email', example: 'jefatura@aquachile.cl' } }, ['email']),
        responses: {
          200: { description: 'Sesión Entra ID simulada', content: { 'application/json': { schema: { type: 'object', properties: { ok: { type: 'boolean' }, token: { type: 'string' }, authProvider: { type: 'string', example: 'entra_id_simulado' }, usuario: { type: 'object' } } } } } },
          400: error('Correo de Entra ID no válido'),
          403: error('Dominio o cuenta interna no autorizada'),
          500: errors[500],
        },
      },
    },
    '/auth/perfil': { get: { tags: ['Auth'], summary: 'Obtener perfil autenticado', security: secured, responses: { ...errors, 200: ok('Perfil del usuario') } } },
    '/jefatura/resumen': {
      get: {
        tags: ['Jefatura'], summary: 'Resumen de métricas y casos atrasados (exclusivo de jefatura)', description: 'Solo el rol jefatura puede consultar este módulo. Analista, psicólogo y usuarios no autenticados reciben 403 o 401, respectivamente. Todas las operaciones del módulo son de solo lectura.', security: secured,
        parameters: [
          { name: 'evaluadorId', in: 'query', schema: { type: 'string', example: 'evaluador@aquachile.cl' } },
          { name: 'estado', in: 'query', schema: { type: 'string', example: 'En Proceso' } },
          { name: 'desde', in: 'query', schema: { type: 'string', format: 'date', example: '2026-11-01' } },
          { name: 'hasta', in: 'query', schema: { type: 'string', format: 'date', example: '2026-12-31' } },
        ],
        responses: {
          ...errors,
          200: ok('Totales, carga por evaluador y casos atrasados'),
        },
      },
    },
    '/kanban': {
      get: {
        tags: ['Kanban'], summary: 'Listar tablero Kanban de evaluaciones', security: secured,
        parameters: [
          { name: 'estado', in: 'query', schema: { type: 'string', enum: ['Pendiente', 'En proceso', 'Finalizada'] } },
          { name: 'evaluadorId', in: 'query', schema: { type: 'string', example: 'evaluador@aquachile.cl' } },
          { name: 'q', in: 'query', schema: { type: 'string', example: 'Camila' } },
        ],
        responses: { ...errors, 200: ok('Tarjetas agrupadas por estado Kanban') },
      },
    },
    '/kanban/{id}': {
      parameters: paramsId,
      patch: {
        tags: ['Kanban'], summary: 'Mover evaluación en el tablero Kanban', security: secured,
        requestBody: body({
          estado: { type: 'string', enum: ['Pendiente', 'En proceso', 'Finalizada'], example: 'En proceso' },
          evaluadorId: { type: 'string', example: 'evaluador@aquachile.cl' },
          motivo: { type: 'string', example: 'Asignación de evaluador' },
        }, ['estado']),
        responses: { ...errors, 200: ok('Tarjeta movida con trazabilidad') },
      },
    },
    '/ofertas/publicas': {
      get: { tags: ['Ofertas'], summary: 'Listar ofertas publicadas', parameters: ['q', 'categoria', 'modalidad'].map((name) => ({ name, in: 'query', schema: { type: 'string', example: name === 'q' ? 'operador' : name === 'modalidad' ? 'Presencial' : 'Operaciones' } })), responses: { 200: ok('Ofertas filtradas'), 500: errors[500] } },
    },
    '/ofertas/publicas/{id}': { parameters: paramsId, get: { tags: ['Ofertas'], summary: 'Ver oferta publicada', responses: { 200: ok('Detalle de oferta'), 404: errors[404], 500: errors[500] } } },
    '/ofertas': {
      get: { tags: ['Ofertas'], summary: 'Listar ofertas (privado)', security: secured, responses: { ...errors, 200: ok('Lista de ofertas') } },
      post: {
        tags: ['Ofertas'], summary: 'Crear oferta (privado)', description: 'Requiere rol analista; estado inicial borrador.', security: secured,
        requestBody: body({ titulo: { type: 'string', example: 'Operador de Planta' }, descripcion: { type: 'string', example: 'Operación segura de línea de proceso.' }, ubicacion: { type: 'string', example: 'Puerto Montt' }, familiaCargo: { type: 'string', example: 'Operaciones' }, categoria: { type: 'string', example: 'Operaciones' }, modalidad: { type: 'string', example: 'Presencial' }, fechaPublicacion: { type: 'string', format: 'date', example: '2026-11-23' }, cupos: { type: 'integer', example: 2 }, funciones: { type: 'string', example: 'Operar y monitorear la línea.' }, requisitos: { type: 'string', example: 'Experiencia en planta.' }, beneficios: { type: 'string', example: 'Capacitación.' }, sueldo: { type: 'string', example: 'A convenir' }, estado: { type: 'string', enum: ['borrador', 'publicada', 'cerrada'], example: 'publicada' } }, ['titulo', 'descripcion', 'ubicacion', 'categoria', 'modalidad']),
        responses: { ...errors, 201: ok('Oferta creada') },
      },
    },
    '/ofertas/{id}': {
      parameters: paramsId,
      put: {
        ...path('Ofertas', 'Actualizar oferta (analista)', 'put').put,
        security: secured,
        requestBody: body({
          titulo: { type: 'string' },
          descripcion: { type: 'string' },
          ubicacion: { type: 'string' },
          categoria: { type: 'string' },
          modalidad: { type: 'string' },
          fechaPublicacion: { type: 'string', format: 'date' },
          cupos: { type: 'integer' },
          funciones: { type: 'string' },
          requisitos: { type: 'string' },
          beneficios: { type: 'string' },
          sueldo: { type: 'string' },
          estado: { type: 'string', enum: ['borrador', 'publicada', 'cerrada'] },
        }),
      },
      delete: { ...path('Ofertas', 'Eliminar oferta (analista)', 'delete').delete, security: secured },
    },
    '/ofertas/{id}/estado': {
      parameters: paramsId,
      patch: {
        tags: ['Ofertas'], summary: 'Publicar, despublicar o cerrar oferta', security: secured,
        description: 'Al cerrar una oferta, motivoCierre es obligatorio (cupos_cubiertos o decision_administrativa). Las ofertas cerradas se excluyen del listado público.',
        requestBody: body({
          estado: { type: 'string', enum: ['borrador', 'publicada', 'cerrada'] },
          motivoCierre: { type: 'string', enum: ['cupos_cubiertos', 'decision_administrativa'] },
          observacionCierre: { type: 'string', maxLength: 500 },
        }, ['estado']),
        responses: { ...errors, 200: ok('Estado actualizado') },
      },
    },
    '/postulaciones': {
      post: {
        tags: ['Postulaciones'], summary: 'Enviar postulación pública',
        requestBody: multipart({
          ofertaId: { type: 'string', description: 'ID de la oferta publicada seleccionada; se persiste junto al candidato y la carpeta', example: 'oferta-demo-operador' }, nombre: { type: 'string', example: 'Ana Pérez' }, rut: { type: 'string', example: '12.345.678-5' }, correo: { type: 'string', format: 'email', example: 'ana@example.com' }, telefono: { type: 'string', example: '912345678' }, familiaCargo: { type: 'string', example: 'Técnico B/C' }, cargo: { type: 'string', example: 'Monitor Producción' }, formacion: { type: 'string', example: 'Técnico' }, disponibilidad: { type: 'string', example: 'Inmediata' }, aniosExperiencia: { type: 'integer', example: 4 }, motivacion: { type: 'string', example: 'Busco desarrollarme en producción.' }, aceptaPrivacidad: { type: 'boolean', example: true }, cv: { type: 'string', format: 'binary', description: 'PDF, DOC o DOCX' }, antecedentes: { type: 'array', items: { type: 'string', format: 'binary' }, description: 'Hasta 4 archivos PDF, DOC, DOCX o XLSX' },
        }, ['nombre', 'rut', 'correo', 'telefono', 'familiaCargo', 'cargo', 'formacion', 'disponibilidad', 'aniosExperiencia', 'motivacion', 'aceptaPrivacidad', 'cv']),
        responses: { ...errors, 201: ok('Postulación registrada') },
      },
    },
    '/postulaciones/consulta': {
      post: { tags: ['Postulaciones'], summary: 'Consultar estado con folio y RUT', requestBody: body({ folio: { type: 'string', example: 'AQ-2026-A1B2C3D4' }, rut: { type: 'string', example: '12.345.678-5' } }, ['folio', 'rut']), responses: { ...errors, 200: ok('Estado de postulación') } },
    },
    '/candidatos': {
      get: { tags: ['Candidatos'], summary: 'Listar candidatos', security: secured, responses: { ...errors, 200: ok('Lista de candidatos') } },
      post: { tags: ['Candidatos'], summary: 'Crear candidato manualmente (evaluador)', security: secured, requestBody: multipart({ nombre: { type: 'string', example: 'Ana Pérez' }, rut: { type: 'string', example: '12.345.678-5' }, correo: { type: 'string', example: 'ana@example.com' }, cargo: { type: 'string', example: 'Monitor Producción' }, cv: { type: 'string', format: 'binary' } }), responses: { ...errors, 201: ok('Candidato creado') } },
    },
    '/candidatos/exportar.csv': { get: { tags: ['Candidatos'], summary: 'Exportar candidatos a CSV', security: secured, responses: { 200: { description: 'Archivo CSV', content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } } }, 401: errors[401], 403: errors[403], 500: errors[500] } } },
    '/candidatos/comparar': { get: { tags: ['Evaluaciones e IA'], summary: 'Comparar afinidad por cargo', security: secured, parameters: [{ name: 'cargo', in: 'query', required: true, schema: { type: 'string', example: 'Monitor Producción' } }, { name: 'candidatoId', in: 'query', schema: { type: 'string', example: 'cand_abc123' } }], responses: { ...errors, 200: ok('Ranking por cargo') } } },
    '/candidatos/{id}': {
      parameters: paramsId,
      get: { tags: ['Candidatos'], summary: 'Obtener candidato', security: secured, responses: { ...errors, 200: ok('Ficha del candidato') } },
      put: { tags: ['Candidatos'], summary: 'Actualizar candidato (evaluador)', security: secured, requestBody: body({ nombre: { type: 'string', example: 'Ana Pérez' }, cargo: { type: 'string', example: 'Monitor Producción' } }), responses: { ...errors, 200: ok('Candidato actualizado') } },
      delete: { tags: ['Candidatos'], summary: 'Eliminar candidato (evaluador)', security: secured, responses: { ...errors, 200: ok('Candidato eliminado') } },
    },
    '/candidatos/{id}/ficha': { parameters: paramsId, get: { tags: ['Candidatos'], summary: 'Obtener ficha e historial del candidato', security: secured, responses: { ...errors, 200: ok('Ficha e historial del candidato') } } },
    '/candidatos/{id}/cv': { get: { tags: ['Candidatos'], summary: 'Descargar CV del candidato', security: secured, responses: { 200: { description: 'Archivo CV', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } }, 'application/msword': { schema: { type: 'string', format: 'binary' } }, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { schema: { type: 'string', format: 'binary' } } } }, 401: errors[401], 403: errors[403], 404: error('Candidato o CV no encontrado'), 500: errors[500] } } },
    '/candidatos/{id}/estado': { parameters: paramsId, patch: { tags: ['Candidatos'], summary: 'Actualizar estado de proceso', security: secured, requestBody: body({ estado: { type: 'string', example: 'En Proceso' }, motivo: { type: 'string', example: 'Revisión curricular' } }, ['estado']), responses: { ...errors, 200: ok('Estado actualizado') } } },
    '/candidatos/{id}/evaluacion': { parameters: paramsId, post: { tags: ['Evaluaciones e IA'], summary: 'Registrar evaluación psicolaboral', security: secured, requestBody: body({ respuestas: { type: 'object', example: { comunicacion: 4, trabajoEquipo: 5 } }, observaciones: { type: 'string', example: 'Buena colaboración en ejemplos conductuales.' }, estado: { type: 'string', example: 'En Proceso' } }, ['respuestas']), responses: { ...errors, 200: ok('Evaluación registrada') } } },
    '/candidatos/{id}/asistente': { parameters: paramsId, post: { tags: ['Evaluaciones e IA'], summary: 'Generar análisis asistido', description: 'Solo apoyo. Incluye criterios evaluados y limitaciones; no descarta candidatos automáticamente y requiere revisión humana.', security: secured, responses: { ...errors, 200: ok('Análisis asistido') } } },
    '/candidatos/{id}/informe.pdf': { parameters: paramsId, get: { tags: ['Evaluaciones e IA'], summary: 'Descargar informe PDF', security: secured, responses: { 200: { description: 'Informe PDF', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } }, 401: errors[401], 403: errors[403], 404: errors[404], 500: errors[500] } } },
    '/candidatos/{id}/historial': { parameters: paramsId, get: { tags: ['Candidatos'], summary: 'Ver historial del candidato', security: secured, responses: { ...errors, 200: ok('Historial') } } },
    '/catalogos': { get: { tags: ['Catálogos'], summary: 'Obtener catálogos públicos', responses: { 200: ok('Familias de cargo, disponibilidades, formaciones y estados'), 500: errors[500] } } },
    '/catalogos/evaluacion': { get: { tags: ['Evaluaciones e IA'], summary: 'Obtener cuestionario de evaluación', security: secured, responses: { ...errors, 200: ok('Cuestionario') } } },
    '/entrevistas': {
      get: { tags: ['Candidatos'], summary: 'Listar entrevistas', security: secured, responses: { ...errors, 200: ok('Lista de entrevistas') } },
      post: { tags: ['Candidatos'], summary: 'Agendar entrevista', security: secured, requestBody: body({ candidatoId: { type: 'string', example: 'cand_abc123' }, fechaInicio: { type: 'string', format: 'date-time', example: '2026-12-01T10:00:00-03:00' }, fechaFin: { type: 'string', format: 'date-time' }, lugar: { type: 'string', example: 'Sala 2 / https://meet.google.com/xxx' }, titulo: { type: 'string' }, notas: { type: 'string' } }, ['candidatoId', 'fechaInicio']), responses: { ...errors, 201: ok('Entrevista creada') } },
    },
    '/entrevistas/{id}': {
      parameters: paramsId,
      get: { tags: ['Candidatos'], summary: 'Obtener entrevista', security: secured, responses: { ...errors, 200: ok('Detalle de entrevista'), 404: errors[404] } },
      patch: { tags: ['Candidatos'], summary: 'Actualizar entrevista', security: secured, requestBody: body({ fechaInicio: { type: 'string', format: 'date-time' }, fechaFin: { type: 'string', format: 'date-time' }, lugar: { type: 'string' }, titulo: { type: 'string' }, notas: { type: 'string' }, estado: { type: 'string', enum: ['programada', 'realizada', 'cancelada'] } }), responses: { ...errors, 200: ok('Entrevista actualizada') } },
      delete: { tags: ['Candidatos'], summary: 'Eliminar entrevista', security: secured, responses: { ...errors, 200: ok('Entrevista eliminada'), 404: errors[404] } },
    },
    '/entrevistas/{id}/sincronizar': { parameters: paramsId, post: { tags: ['Candidatos'], summary: 'Sincronizar entrevista con Google Calendar', security: secured, responses: { ...errors, 200: ok('Sincronización ejecutada') } } },
    '/candidatos/{id}/archivos/{archivoId}': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }], get: { tags: ['Candidatos'], summary: 'Descargar archivo', security: secured, responses: { 200: { description: 'Archivo binario', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } }, 401: errors[401], 403: errors[403], 404: errors[404], 500: errors[500] } } },
    '/candidatos/{id}/archivos/{archivoId}/preview': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }], get: { tags: ['Candidatos'], summary: 'Previsualizar archivo', security: secured, responses: { 200: { description: 'Archivo para previsualización', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } }, 401: errors[401], 403: errors[403], 404: errors[404], 500: errors[500] } } },
    '/archivos': { get: { tags: ['Candidatos'], summary: 'Listar archivos (búsqueda global)', security: secured, responses: { ...errors, 200: ok('Archivos filtrados y paginados') } } },
    '/candidatos/{id}/archivos/{archivoId}/url': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }, { name: 'modo', in: 'query', schema: { type: 'string', enum: ['download', 'preview'] } }], get: { tags: ['Candidatos'], summary: 'Obtener URL firmada o de descarga del archivo', security: secured, responses: { ...errors, 200: ok('URL de acceso al archivo') } } },
    '/candidatos/{id}/analisis': {
      parameters: paramsId,
      get: { tags: ['Evaluaciones e IA'], summary: 'Listar análisis IA del candidato', security: secured, responses: { ...errors, 200: ok('Análisis del candidato con historial') } },
      post: { tags: ['Evaluaciones e IA'], summary: 'Generar análisis IA del candidato', security: secured, requestBody: body({ archivoId: { type: 'string' }, cargo: { type: 'string' }, forzar: { type: 'boolean' } }), responses: { ...errors, 200: ok('Análisis generado con revisión humana pendiente') } },
    },
    '/candidatos/{id}/analisis/{analisisId}/revision': { parameters: [...paramsId, { name: 'analisisId', in: 'path', required: true, schema: { type: 'string' } }], patch: { tags: ['Evaluaciones e IA'], summary: 'Registrar revisión humana del análisis del candidato', security: secured, requestBody: body({ estado: { type: 'string', enum: ['revisado', 'descartado'] }, comentario: { type: 'string' } }, ['estado']), responses: { ...errors, 200: ok('Análisis revisado') } } },
    '/candidatos/{id}/analisis-ia': {
      parameters: paramsId,
      get: { tags: ['Evaluaciones e IA'], summary: 'Listar análisis IA del candidato (ruta alternativa)', security: secured, responses: { ...errors, 200: ok('Análisis del candidato con historial') } },
      post: { tags: ['Evaluaciones e IA'], summary: 'Generar análisis IA del candidato (ruta alternativa)', security: secured, requestBody: body({ archivoId: { type: 'string' }, cargo: { type: 'string' }, forzar: { type: 'boolean' } }), responses: { ...errors, 200: ok('Análisis generado con revisión humana pendiente') } },
    },
    '/candidatos/{id}/analisis-ia/{analisisId}/revision': { parameters: [...paramsId, { name: 'analisisId', in: 'path', required: true, schema: { type: 'string' } }], patch: { tags: ['Evaluaciones e IA'], summary: 'Registrar revisión humana del análisis (ruta alternativa)', security: secured, requestBody: body({ estado: { type: 'string', enum: ['revisado', 'descartado'] }, comentario: { type: 'string' } }, ['estado']), responses: { ...errors, 200: ok('Análisis revisado') } } },
    '/candidatos/{id}/documentos/{archivoId}/texto': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }], get: { tags: ['Candidatos'], summary: 'Obtener texto extraído del documento', security: secured, responses: { ...errors, 200: ok('Texto del documento') } } },
    '/candidatos/{id}/documentos/{archivoId}/reprocesar': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }], post: { tags: ['Candidatos'], summary: 'Reprocesar texto del documento', security: secured, responses: { ...errors, 200: ok('Documento reprocesado') } } },
    '/candidatos/{id}/documentos/{archivoId}': { parameters: [...paramsId, { name: 'archivoId', in: 'path', required: true, schema: { type: 'string' } }], delete: { tags: ['Candidatos'], summary: 'Eliminar documento', security: secured, responses: { ...errors, 200: ok('Documento eliminado'), 404: errors[404] } } },
    '/candidatos/{id}/documentos': {
      parameters: paramsId,
      post: {
        tags: ['Candidatos'], summary: 'Subir documento adicional a la carpeta privada', security: secured,
        description: 'informe_psicolaboral exige PDF. notas_entrevista exige autorizacionTranscripcion=true y guarda marca y fecha de autorización.',
        requestBody: multipart({
          tipo: { type: 'string', enum: ['cv', 'antecedentes', 'informe', 'prueba', 'informe_psicolaboral', 'notas_entrevista'] },
          archivo: { type: 'string', format: 'binary' },
          autorizacionTranscripcion: { type: 'boolean', description: 'Obligatorio para notas_entrevista' },
        }, ['tipo', 'archivo']),
        responses: { ...errors, 201: ok('Documento cargado') },
      },
    },
    '/candidatos/{id}/carpeta': {
      parameters: paramsId,
      get: {
        tags: ['Candidatos'], summary: 'Listar carpeta privada de la postulación', security: secured,
        responses: { ...errors, 200: ok('CV, informe psicolaboral, notas de entrevista y antecedentes') },
      },
    },
    '/analisis-ia/{id}/revision': { parameters: paramsId, patch: { tags: ['Evaluaciones e IA'], summary: 'Revisar análisis IA (global)', security: secured, requestBody: body({ estado: { type: 'string', enum: ['revisado', 'descartado'] }, comentario: { type: 'string' } }, ['estado']), responses: { ...errors, 200: ok('Análisis actualizado') } } },
    '/integraciones/google/callback': { get: { tags: ['Auth'], summary: 'Callback público de Google OAuth', parameters: [{ name: 'code', in: 'query', schema: { type: 'string' } }, { name: 'state', in: 'query', schema: { type: 'string' } }, { name: 'error', in: 'query', schema: { type: 'string' } }], responses: { 302: { description: 'Redirige al frontend con el resultado de autorización' }, 400: errors[400], 500: errors[500] } } },
    '/integraciones/google/estado': { get: { tags: ['Auth'], summary: 'Estado de integración Google', security: secured, responses: { ...errors, 200: ok('Estado de integración') } } },
    '/integraciones/google/conectar': { get: { tags: ['Auth'], summary: 'Iniciar conexión Google OAuth', security: secured, responses: { ...errors, 200: ok('URL de autorización') } } },
    '/integraciones/google': { delete: { tags: ['Auth'], summary: 'Desconectar Google', security: secured, responses: { ...errors, 200: ok('Desconectado') } } },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'JWT devuelto por POST /auth/login' } },
    schemas: { Error: { type: 'object', required: ['ok', 'mensaje'], properties: { ok: { type: 'boolean', example: false }, mensaje: { type: 'string', example: 'Solicitud inválida' }, detalle: { type: 'array', items: { type: 'object', properties: { campo: { type: 'string', example: 'correo' }, mensaje: { type: 'string', example: 'Ingresa un correo válido' } } } } } } },
  },
};
