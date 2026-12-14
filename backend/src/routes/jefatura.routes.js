import { Router } from 'express';
import { requiereAutenticacion, requiereRol } from '../middlewares/autenticacion.js';
import { ROL_JEFATURA } from '../services/auth.service.js';
import { resumen } from '../controllers/jefatura.controller.js';

export const rutasJefatura = Router();

rutasJefatura.use(requiereAutenticacion);
rutasJefatura.get('/resumen', requiereRol(ROL_JEFATURA), resumen);
