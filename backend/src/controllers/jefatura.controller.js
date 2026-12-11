import { envolver } from '../utils/envolver.js';
import { resumenJefatura } from '../services/jefatura.service.js';

export const resumen = envolver(async (req, res) => {
  const datos = await resumenJefatura({
    evaluadorId: req.query?.evaluadorId ?? null,
    estado: req.query?.estado ?? null,
    desde: req.query?.desde ?? null,
    hasta: req.query?.hasta ?? null,
  });
  res.json({ ok: true, ...datos });
});
