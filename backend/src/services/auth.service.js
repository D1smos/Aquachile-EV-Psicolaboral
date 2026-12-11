import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { dbUsuarios } from '../config/baseDatos.js';
import { entorno } from '../config/entorno.js';
import { ErrorHttp } from '../utils/ErrorHttp.js';

export const ROL_EVALUADOR = 'psicologo';
export const ROL_ANALISTA = 'analista';
export const ROL_JEFATURA = 'jefatura';
export const DOMINIO_INTERNO = 'aquachile.cl';
const RONDAS_HASH = 10;

const aUsuarioPublico = ({ id, nombre, email, rol }) => ({ id, nombre, email, rol });

const firmarToken = (usuario, extra = {}) =>
  jwt.sign(
    {
      sub: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      ...extra,
    },
    entorno.jwt.secreto,
    { expiresIn: entorno.jwt.expiracion },
  );

export const autenticar = async (email, password) => {
  const credencialesInvalidas = new ErrorHttp('Correo o contraseña incorrectos', 401);
  const usuario = await dbUsuarios.buscarPorEmail(email);

  if (!usuario) {
    throw credencialesInvalidas;
  }

  const coincide = await bcrypt.compare(String(password ?? ''), usuario.passwordHash);
  if (!coincide) {
    throw credencialesInvalidas;
  }

  return { token: firmarToken(usuario), usuario: aUsuarioPublico(usuario) };
};

export const autenticarEntraId = async (email) => {
  const normalizado = String(email ?? '').trim().toLowerCase();
  const patron = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  if (!patron.test(normalizado)) {
    throw new ErrorHttp('Correo de Entra ID no válido', 400, [
      { campo: 'email', mensaje: 'Ingresa un correo corporativo válido' },
    ]);
  }

  const dominio = normalizado.split('@')[1];
  if (dominio !== DOMINIO_INTERNO) {
    throw new ErrorHttp('El dominio del correo no está autorizado para Entra ID', 403, [
      { campo: 'email', mensaje: `Usa una cuenta @${DOMINIO_INTERNO}` },
    ]);
  }

  let usuario = await dbUsuarios.buscarPorEmail(normalizado);
  if (!usuario && normalizado === `psicologo@${DOMINIO_INTERNO}`) {
    usuario = await dbUsuarios.buscarPorEmail(entorno.evaluador.email);
  }
  if (!usuario) {
    throw new ErrorHttp('La cuenta interna no está habilitada en la plataforma', 403, [
      { campo: 'email', mensaje: 'Solicita la habilitación a Reclutamiento' },
    ]);
  }

  const token = firmarToken(
    { ...usuario, email: normalizado },
    { authProvider: 'entra_id_simulado' },
  );
  return {
    token,
    usuario: { ...aUsuarioPublico(usuario), email: normalizado },
    authProvider: 'entra_id_simulado',
  };
};

export const buscarPorEmail = async (email) => dbUsuarios.buscarPorEmail(email);

export const obtenerPerfil = async (id) => {
  const usuario = await dbUsuarios.obtenerPorId(id);
  if (!usuario) {
    throw new ErrorHttp('Usuario no encontrado', 404);
  }
  return aUsuarioPublico(usuario);
};

export const crearEvaluador = async ({ nombre, email, password }) => {
  const passwordHash = await bcrypt.hash(password, RONDAS_HASH);
  return dbUsuarios.insertar({
    id: crypto.randomUUID(),
    nombre,
    email: email.trim().toLowerCase(),
    rol: ROL_EVALUADOR,
    passwordHash,
    creadoEn: new Date().toISOString(),
  });
};

export const crearAnalista = async ({ nombre, email, password }) => {
  const passwordHash = await bcrypt.hash(password, RONDAS_HASH);
  return dbUsuarios.insertar({
    id: crypto.randomUUID(),
    nombre,
    email: email.trim().toLowerCase(),
    rol: ROL_ANALISTA,
    passwordHash,
    creadoEn: new Date().toISOString(),
  });
};

export const crearJefatura = async ({ nombre, email, password }) => {
  const passwordHash = await bcrypt.hash(password, RONDAS_HASH);
  return dbUsuarios.insertar({
    id: crypto.randomUUID(),
    nombre,
    email: email.trim().toLowerCase(),
    rol: ROL_JEFATURA,
    passwordHash,
    creadoEn: new Date().toISOString(),
  });
};

export const contarUsuarios = () => dbUsuarios.contar();
