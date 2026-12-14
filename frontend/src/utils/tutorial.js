export const claveTutorial = (usuario) =>
  `aquachile_tutorial_visto_${String(usuario?.email || usuario?.rol || 'usuario')
    .toLowerCase()
    .replace(/[^a-z0-9@._-]+/g, '_')}`;
