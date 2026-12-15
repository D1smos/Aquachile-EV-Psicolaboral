import crypto from 'node:crypto';
import { dbOfertas } from '../config/baseDatos.js';
import { LISTA_MOTIVOS_CIERRE } from '../domain/constantes.js';
import { ErrorHttp } from '../utils/ErrorHttp.js';
import { envolver } from '../utils/envolver.js';

const ESTADOS = new Set(['borrador', 'publicada', 'despublicada', 'cerrada']);
const CAMPOS_TEXTO = ['titulo', 'descripcion', 'ubicacion', 'familiaCargo', 'categoria', 'modalidad', 'fechaPublicacion', 'estado', 'funciones', 'requisitos', 'beneficios', 'sueldo'];
const CAMPOS_EDITABLES = new Set(['titulo', 'descripcion', 'ubicacion', 'familiaCargo', 'categoria', 'modalidad', 'fechaPublicacion', 'cupos', 'funciones', 'requisitos', 'beneficios', 'sueldo', 'estado']);
const limpiar = (datos = {}) => Object.fromEntries(CAMPOS_TEXTO.filter((campo) => Object.hasOwn(datos, campo)).map((campo) => [campo, String(datos[campo] ?? '').trim()]));
const validar = (oferta) => {
  const faltantes = ['titulo', 'descripcion', 'ubicacion', 'categoria', 'modalidad'].filter((campo) => !oferta[campo]);
  const errores = faltantes.map((campo) => ({ campo, mensaje: 'Este campo es obligatorio' }));
  if (oferta.estado && !ESTADOS.has(oferta.estado)) errores.push({ campo: 'estado', mensaje: 'Estado no válido' });
  if (!Number.isInteger(Number(oferta.cupos)) || Number(oferta.cupos) < 1) errores.push({ campo: 'cupos', mensaje: 'Debe ser un entero positivo' });
  if (errores.length) throw new ErrorHttp('Revisa los datos de la oferta', 400, errores);
};

export const listarOfertasPublicas = envolver(async (req, res) => {
  if (req.query.modalidad && !new Set(['Presencial', 'Híbrida', 'Remota']).has(req.query.modalidad)) {
    return res.json({ ok: true, total: 0, ofertas: [] });
  }
  const ofertas = await dbOfertas.listar({ q: req.query.q, categoria: req.query.categoria, modalidad: req.query.modalidad, estado: 'publicada' });
  res.json({ ok: true, total: ofertas.length, ofertas });
});

export const obtenerOfertaPublica = envolver(async (req, res) => {
  const oferta = await dbOfertas.obtener(req.params.id);
  if (!oferta || oferta.estado !== 'publicada') throw new ErrorHttp('Oferta no encontrada', 404);
  res.json({ ok: true, oferta });
});

export const listarOfertasPrivadas = envolver(async (req, res) => {
  const ofertas = await dbOfertas.listar(req.query);
  res.json({ ok: true, total: ofertas.length, ofertas });
});

export const crearOferta = envolver(async (req, res) => {
  const bodyFiltrado = Object.fromEntries(
    Object.entries(req.body).filter(([campo]) => CAMPOS_EDITABLES.has(campo))
  );
  const datos = limpiar(bodyFiltrado);
  datos.estado ||= 'borrador';
  datos.familiaCargo ||= datos.categoria;
  datos.fechaPublicacion ||= new Date().toISOString().slice(0, 10);
  datos.cupos = Number(req.body?.cupos ?? 1);
  for (const campo of ['funciones', 'requisitos', 'beneficios', 'sueldo']) datos[campo] ||= '';
  validar(datos);
  const ahora = new Date().toISOString();
  const oferta = await dbOfertas.insertar({ id: crypto.randomUUID(), ...datos, creadoEn: ahora, actualizadoEn: ahora });
  res.status(201).json({ ok: true, oferta });
});

export const actualizarOferta = envolver(async (req, res) => {
  const existente = await dbOfertas.obtener(req.params.id);
  if (!existente) throw new ErrorHttp('Oferta no encontrada', 404);
  const bodyFiltrado = Object.fromEntries(
    Object.entries(req.body).filter(([campo]) => CAMPOS_EDITABLES.has(campo))
  );
  const datos = { ...existente, ...limpiar(bodyFiltrado), cupos: Number(req.body?.cupos ?? existente.cupos) };
  validar(datos);
  const oferta = await dbOfertas.actualizar(req.params.id, { ...datos, actualizadoEn: new Date().toISOString() });
  res.json({ ok: true, oferta });
});

export const cambiarEstadoOferta = envolver(async (req, res) => {
  const estado = req.body?.estado;
  if (!ESTADOS.has(estado)) throw new ErrorHttp('Estado de oferta no válido', 400);

  const ahora = new Date().toISOString();
  const cambios = { estado, actualizadoEn: ahora };

  if (estado === 'cerrada') {
    const motivoCierre = String(req.body?.motivoCierre ?? '').trim();
    if (!LISTA_MOTIVOS_CIERRE.includes(motivoCierre)) {
      throw new ErrorHttp('Indica el motivo de cierre de la oferta', 400, [
        {
          campo: 'motivoCierre',
          mensaje: `Usa uno de: ${LISTA_MOTIVOS_CIERRE.join(', ')}`,
        },
      ]);
    }
    const observacionCierre = String(req.body?.observacionCierre ?? '').trim();
    if (observacionCierre.length > 500) {
      throw new ErrorHttp('La observación de cierre no supera los 500 caracteres', 400, [
        { campo: 'observacionCierre', mensaje: 'Máximo 500 caracteres' },
      ]);
    }
    cambios.motivoCierre = motivoCierre;
    cambios.observacionCierre = observacionCierre || null;
    cambios.cerradaPor = req.usuario?.email ?? null;
    cambios.fechaCierre = ahora;
  } else if (estado === 'publicada' || estado === 'despublicada') {
    cambios.motivoCierre = null;
    cambios.observacionCierre = null;
    cambios.cerradaPor = null;
    cambios.fechaCierre = null;
  }

  const oferta = await dbOfertas.actualizar(req.params.id, cambios);
  if (!oferta) throw new ErrorHttp('Oferta no encontrada', 404);
  res.json({ ok: true, oferta });
});

export const eliminarOferta = envolver(async (req, res) => {
  if (!(await dbOfertas.eliminar(req.params.id))) throw new ErrorHttp('Oferta no encontrada', 404);
  res.json({ ok: true, id: req.params.id });
});
