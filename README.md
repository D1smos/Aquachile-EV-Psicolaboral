# Sistema de Evaluación Psicolaboral - AquaChile

## Equipo de Desarrollo
* **Vicente Krausse / David Soto**
  * **Vicente Krausse**: Desarrollo del frontend, componentes React, validaciones, estilos, experiencia de usuario y pruebas con Vitest.
  * **David Soto**: Desarrollo del backend, API REST, persistencia SQLite/PostgreSQL, autenticación y seguridad.

### Trazabilidad de aportes

El archivo [`.mailmap`](.mailmap) normaliza la autoría de los commits para que `git shortlog`, `git log` y GitHub atribuyan los aportes a los integrantes del equipo.

| Integrante | Identidades normalizadas en Git | Aportes principales |
|---|---|---|
| **Vicente Krausse** | `mardram <vi.krausse@duocuc.cl>`, `vicente <vi.krausse@duocuc.cl>`, `vicente <vicentekraussehaase@gmail.com>` | Frontend React, UX/UI, Kanban, panel de Jefatura, tutorial guiado, i18n y pruebas Vitest. |
| **David Soto** | `David <davidisotomora@gmail.com>` | Backend, API REST, persistencia, autenticación, seguridad, notificaciones, Calendar/Meet, IA y OpenAPI. |

## Descripción del Proyecto
Plataforma web corporativa diseñada para la gestión integral, seguimiento y análisis de las evaluaciones psicolaborales de los candidatos en los procesos de selección de AquaChile.

El sistema centraliza la información de los postulantes y digitaliza el proceso de evaluación psicológica. Permite a los reclutadores y psicólogos del área de Recursos Humanos administrar perfiles, registrar resultados de pruebas y generar informes estructurados para la toma de decisiones.

El MVP se compone de un portal público para postulantes y módulos privados para Analista, Psicólogo evaluador y Jefatura, con permisos aplicados también en la API.

## Tecnologías Utilizadas
* **Frontend**: React 18, Vite 5, React Router 6, Bootstrap 5 y Bootstrap Icons.
* **Backend**: Node.js 24, Express, JWT, bcryptjs, Multer, Resend y Nodemailer (SMTP alternativo).
* **Base de datos**: SQLite local con `node:sqlite` o PostgreSQL/Supabase mediante `DATABASE_URL`.
* **Almacenamiento**: disco local o Supabase Storage con bucket privado, URLs firmadas y deduplicación por SHA-256.
* **Pruebas**: `node:test` en backend y Vitest + Testing Library + jsdom en frontend.

## Estructura del Repositorio
* `/frontend`: Contiene el código fuente de la aplicación cliente, componentes React, vistas, contextos y pruebas Vitest.
* `/backend`: Contiene la lógica del servidor, API REST, servicios, validadores y configuración de base de datos.
  * `src/services/almacenamiento/`: adaptadores local y Supabase Storage.
  * `src/scripts/migrar-archivos-storage.js`: migración idempotente de archivos existentes.
* `/docs`: Contiene el ERS, manual, informes, registro de correcciones EFT, documentos históricos y capturas.
* `/scripts`: Contiene el script de verificación del entorno.
* `SETUP.md`: Guía detallada de instalación, variables de entorno y solución de problemas.
* `.gitignore`: Configuración de exclusión de archivos temporales, dependencias, variables de entorno y cargas.

## Módulos Principales
* **Autenticación y Autorización**: Acceso seguro para reclutadores y psicólogos evaluadores mediante JWT y roles.
* **Dashboard de Gestión**: Panel de control con métricas de candidatos, postulaciones, evaluaciones completadas y aprobados.
* **Gestión de Candidatos**: Tabla centralizada con búsqueda, filtros, orden, paginación y estado del proceso.
* **Ficha Técnica**: Vista propia por candidato con datos, evaluación, documentos e historial; permite imprimir, descargar PDF y compartir solo dentro del equipo interno.
* **Sección de Documentos**: Búsqueda centralizada de CV y antecedentes por candidato, folio o archivo, con filtros, paginación y acciones de ver/descargar.
* **Postulación Pública**: Formulario validado con carga de CV, generación de folio y aceptación de privacidad.
* **Consulta Pública**: Seguimiento del estado de la postulación mediante folio y RUT, sin exponer datos sensibles.
* **Evaluación Psicolaboral**: Cuestionario de 10 preguntas en 4 dimensiones, cálculo de puntaje e idoneidad.
* **Apoyo Automático**: Análisis de afinidad entre el CV y el cargo postulado.
* **Historial de Etapas**: Registro de cambios de estado y responsables del proceso.
* **Tablero Kanban**: Seguimiento con trazabilidad independiente del estado del proceso.
* **Panel de Jefatura**: Indicadores y seguimiento de solo lectura, exclusivo para el rol `jefatura`.
* **Tutorial guiado**: Recorrido adaptado al rol y con posicionamiento responsive.
* **Generación de Informes**: Exportación CSV y ficha individual en PDF.
* **Notificaciones por Correo**: Confirmación al postulante, aviso al analista, asignación, avance y cierre mediante **Resend** (con SMTP como alternativa), sin adjuntar el CV.

## Requisitos Previos
Para la ejecución del proyecto en un entorno local se requiere:

* Node.js 24 o superior. El backend utiliza el módulo nativo `node:sqlite`.
* npm, incluido con Node.js.
* Git.

## Instrucciones de Instalación y Ejecución Local
1. Clonar el repositorio y acceder al directorio raíz del proyecto:
   ```bash
   git clone https://github.com/D1smos/Aquachile-EV-Psicolaboral.git
   cd Aquachile-EV-Psicolaboral
   ```

2. Instalar las dependencias de backend y frontend:
   ```bash
   npm run setup
   ```

3. Crear los archivos de entorno:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   En Windows PowerShell:
   ```powershell
   copy backend\.env.example backend\.env
   copy frontend\.env.example frontend\.env
   ```

4. Completar en `backend/.env` las variables obligatorias:
   ```env
   JWT_SECRET=una_clave_larga_y_segura
   EVALUADOR_PASSWORD=clave_del_evaluador
   ANALISTA_PASSWORD=clave_del_analista
   SEED_DEMO=true
   ```

5. Verificar el entorno:
   ```bash
   npm run verificar
   ```

6. Iniciar backend y frontend en dos terminales:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

7. Abrir la aplicación:
   * Frontend: <http://127.0.0.1:5173>
   * API: <http://127.0.0.1:5000>

La guía completa de variables, base de datos, correo (Resend/SMTP), modo producción y solución de problemas está en [`SETUP.md`](SETUP.md).

## Cuentas de Demostración
Las cuentas se crean en el primer arranque con los valores definidos en `backend/.env`. Son **credenciales ficticias solo para demo/desarrollo**; en producción deben reemplazarse y no se versionan.

| Rol | Correo | Contraseña demo | Permisos principales |
|---|---|---|---|
| Evaluador (`psicologo`) | `evaluador@aquachile.cl` | `AquaChile2026!` | Crear, editar, evaluar, cambiar estado, eliminar y exportar |
| Analista | `analista@aquachile.cl` | `AquaChile2026!` | Ver, filtrar, descargar documentos y exportar; sin edición ni evaluación |
| Jefatura | `jefatura@aquachile.cl` | `Jefatura2026!` | Solo lectura: KPIs, carga y tablero (403 en mutaciones) |

### Entra ID simulado
El login corporativo simulado (`POST /api/auth/entra-id`) acepta cuentas `@aquachile.cl` sin contraseña: `analista@aquachile.cl`, `psicologo@aquachile.cl` (se resuelve al evaluador) y `jefatura@aquachile.cl`.

Las contraseñas se configuran en `backend/.env` mediante `EVALUADOR_PASSWORD`, `ANALISTA_PASSWORD` y `JEFATURA_PASSWORD`. No se versionan en el repositorio.

## Limitaciones de Servicios Gratuitos
- **Supabase Free**: el proyecto puede pausarse por inactividad (~7 días sin uso); la primera conexión tras reactivarlo puede tardar. Para demo estable, mantener actividad o usar SQLite local.
- **Resend**: en modo sandbox o con dominio no verificado solo permite enviar a destinatarios autorizados y con remitente de prueba; los envíos a terceros pueden rechazarse. El sistema registra el resultado (`enviado`/`omitido`/`error`) sin romper el flujo.
- **Google Calendar/Meet (OAuth en modo Testing)**: el token de actualización caduca a los 7 días y exige reautorización; además solo usuarios de prueba pueden autenticarse. Sin configuración, opera en modo local sin eventos externos.
- **OpenRouter / modelos gratuitos**: los modelos `:free` tienen cuotas y límites de tasa variables; ante saturación, el análisis IA responde con error controlado y siempre queda sujeto a revisión humana.

## Scripts Disponibles
| Comando | Descripción |
|---|---|
| `npm run setup` | Instala dependencias de backend y frontend |
| `npm run dev:backend` | Inicia la API en modo desarrollo |
| `npm run dev:frontend` | Inicia Vite en modo desarrollo |
| `npm run build` | Compila el frontend para producción |
| `npm start` | Inicia el backend; puede servir el frontend con `SERVE_FRONTEND=true` |
| `npm run lint` | Ejecuta ESLint sobre el frontend |
| `npm test` | Ejecuta las pruebas de backend y frontend |
| `npm run test:coverage` | Ejecuta Vitest con cobertura del frontend |
| `npm run verificar` | Verifica Node, entornos, dependencias y puerto |
| `npm run demo:reset` | Restaura la base local con datos ficticios |

## Pruebas Automatizadas
* **Backend**: pruebas de API, autenticación, permisos, postulaciones, evaluación, correo y validadores con `node:test`.
* **Frontend**: pruebas de utilidades, validaciones y componentes con **Vitest + Testing Library + jsdom**. No se utiliza Karma ni Jasmine.
* **Cobertura**: el reporte HTML del frontend se genera en `frontend/cobertura/`.

Comandos:
```bash
npm test
npm test --prefix backend
npm test --prefix frontend
npm run test:coverage --prefix frontend
npm run test:cobertura --prefix backend
```

La salida más reciente de cada comando es la evidencia de referencia para una entrega; no reutilizar las cifras históricas de EP2. La cobertura debe informarse por capa y corresponder al commit que se entrega.

## Roles y Permisos
| Acción / módulo | Analista | Psicólogo evaluador | Jefatura |
|---|---|---|---|
| Ver candidatos, filtrar y exportar | Sí | Sí | Solo lectura según permisos del endpoint |
| Gestionar ofertas | Sí | No | No |
| Evaluar y modificar evaluaciones | No | Sí | No |
| Tablero Kanban | Consultar y mover | Consultar y mover | Solo lectura |
| `/jefatura` y `GET /api/jefatura/resumen` | **No (403)** | **No (403)** | **Sí (solo lectura)** |

## Datos y Privacidad
* Los datos de demostración son ficticios.
* No se deben subir CV reales al repositorio.
* `backend/.env`, `frontend/.env`, `backend/data/` y `backend/uploads/` están excluidos por `.gitignore`.
* La consulta pública solo devuelve información mínima del proceso.
* El apoyo automático es una ayuda para el evaluador y no reemplaza su revisión profesional.

## Documentación

### Entrega EFT

* [`SETUP.md`](SETUP.md): instalación, entornos, base de datos, ejecución y solución de problemas.
* [`docs/ERS_EFT_DSY1104.md`](docs/ERS_EFT_DSY1104.md): ERS final, requisitos y criterios de aceptación EFT.
* [`docs/MANUAL_USUARIO_EFT.md`](docs/MANUAL_USUARIO_EFT.md): manual de usuario profesional con capturas y procedimientos.
* [`docs/INFORME_TECNICO_EFT.md`](docs/INFORME_TECNICO_EFT.md): arquitectura, modelo de datos, API/Swagger, seguridad, integraciones, infraestructura y mantenimiento.
* [`docs/INFORME_PRUEBAS_EFT.md`](docs/INFORME_PRUEBAS_EFT.md): comandos, resultados, cobertura, pruebas de interfaz y evidencias.
* [`docs/REGISTRO_CORRECCIONES_EFT.md`](docs/REGISTRO_CORRECCIONES_EFT.md): observaciones de EA2, EA3 y AquaChile, cambios, responsables y evidencias.
* [`docs/capturas/`](docs/capturas/): evidencia visual de los flujos EFT.

### Documentación histórica EA3/EP2

Estos documentos se conservan como antecedentes; no reemplazan la documentación EFT anterior.

* [`docs/ERS_EP2.md`](docs/ERS_EP2.md): especificación histórica de EP2.
* [`docs/DOCUMENTO_TECNICO_EA3.md`](docs/DOCUMENTO_TECNICO_EA3.md): arquitectura, modelo, API y permisos de EA3.
* [`docs/MANUAL_USUARIO_EA3.md`](docs/MANUAL_USUARIO_EA3.md): guía de uso de los módulos EA3.
* [`docs/INFORME_PRUEBAS_EA3.md`](docs/INFORME_PRUEBAS_EA3.md): comandos, resultados y limitaciones de EA3.

## Estado del Proyecto
La aplicación es un MVP académico. El Panel de Jefatura es exclusivo de `jefatura` tanto en frontend como en API. Las credenciales y disponibilidad de Resend, Google Calendar/Meet y OpenRouter deben verificarse por entorno; la presencia de variables no prueba una operación externa real. No cargar documentos personales reales ni publicar archivos `.env`, bases locales o `backend/uploads`.
