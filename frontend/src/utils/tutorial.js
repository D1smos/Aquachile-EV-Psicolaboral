export const claveTutorial = (usuario) =>
  `aquachile_tutorial_visto_${String(usuario?.email || usuario?.rol || 'usuario')
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, '_')}`;

// Compara rutas ignorando barras finales y query/hash. Evita que un paso se
// considere fuera de ruta por un simple `/kanban/` vs `/kanban`.
export const normalizarRuta = (ruta) => {
  if (!ruta) return '';
  const sinConsulta = String(ruta).split(/[?#]/)[0];
  if (!sinConsulta || sinConsulta === '/') return '/';
  return sinConsulta.replace(/\/+$/, '') || '/';
};
