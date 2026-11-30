import { useIdioma } from '../context/IdiomaContext.jsx';

const OPCIONES = [
  { id: 'en', etiqueta: 'EN', nombre: 'English' },
  { id: 'es', etiqueta: 'ES', nombre: 'Español' },
];

export default function SelectorIdioma() {
  const { idioma, setIdioma, t } = useIdioma();

  return (
    <div
      className="selector-idioma"
      role="group"
      aria-label={t('nav.selectorIdioma')}
    >
      {OPCIONES.map((opcion) => {
        const activa = idioma === opcion.id;
        return (
          <button
            key={opcion.id}
            type="button"
            className={`selector-idioma-opcion${activa ? ' activa' : ''}`}
            aria-pressed={activa}
            aria-label={opcion.nombre}
            title={opcion.nombre}
            onClick={() => setIdioma(opcion.id)}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
