import { envolver } from '../utils/envolver.js';
import { listarKanban, moverKanban } from '../services/kanban.service.js';

export const listar = envolver(async (req, res) => {
  const datos = await listarKanban({
    estado: req.query?.estado ?? null,
    evaluadorId: req.query?.evaluadorId ?? null,
    q: req.query?.q ?? '',
  });
  res.json({ ok: true, ...datos });
});

export const mover = envolver(async (req, res) => {
  const tarjeta = await moverKanban(
    req.params.id,
    {
      estado: req.body?.estado,
      evaluadorId: req.body?.evaluadorId,
      motivo: req.body?.motivo,
    },
    req.usuario,
  );
  res.json({
    ok: true,
    mensaje: `Evaluación movida a "${tarjeta.estado}"`,
    tarjeta,
  });
});
