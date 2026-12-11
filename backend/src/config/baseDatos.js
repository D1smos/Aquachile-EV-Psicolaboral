import { entorno } from './entorno.js';

let pool;
if (entorno.db.url) {
  const { pool: poolPg } = await import('./postgres.js');
  pool = poolPg;
} else {
  pool = { query: async () => ({ rows: [], rowCount: 0 }) };
}
export { pool };

const modulo = entorno.db.url ? await import('./postgres.js') : await import('./sqlite.js');

export const {
  dbUsuarios,
  dbArchivos,
  dbCandidatos,
  dbOfertas,
  dbHistorial,
  dbDocumentosTexto,
  dbAnalisisIA,
  dbEntrevistas,
  dbGoogleCredenciales,
  dbNotificaciones,
} = modulo;

export const migrarJsonSiExiste = modulo.migrarJsonSiExiste ?? (async () => 0);

export const migrarLegado = modulo.migrarLegado ?? (async () => 0);

export const motorBaseDatos = entorno.db.url ? 'postgresql' : 'sqlite';
