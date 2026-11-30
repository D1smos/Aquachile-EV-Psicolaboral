import './Marca.css';
import { useIdioma } from '../context/IdiomaContext.jsx';

export default function Marca({ compacta = false }) {
  const { t } = useIdioma();
  return (
    <span className={`marca ${compacta ? 'marca-compacta' : ''}`}>
      <span className="marca-logo">
        <img
          className="marca-logo-img"
          src="/logo-aquachile.png"
          alt="AquaChile"
          width="200"
          height="43"
        />
      </span>
      <span className="marca-texto">
        <strong>AquaChile</strong>
        {!compacta && <small>{t('comun.marca')}</small>}
      </span>
    </span>
  );
}
