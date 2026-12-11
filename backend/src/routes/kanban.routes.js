import { Router } from 'express';
import { requiereAutenticacion, requiereRol } from '../middlewares/autenticacion.js';
import { ROL_ANALISTA, ROL_EVALUADOR } from '../services/auth.service.js';
import { listar, mover } from '../controllers/kanban.controller.js';

export const rutasKanban = Router();

rutasKanban.use(requiereAutenticacion);
rutasKanban.get('/', listar);
rutasKanban.patch('/:id', requiereRol(ROL_ANALISTA, ROL_EVALUADOR), mover);
