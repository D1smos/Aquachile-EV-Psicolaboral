import { useIdioma } from '../context/IdiomaContext.jsx';

export default function FiltrosCandidatos({ filtros, onCambiar, cargos = [], estados = [], total, onLimpiar }) {
  const { t, traducirEstado } = useIdioma();
  const modificar = (evento) => {
    onCambiar({ ...filtros, [evento.target.name]: evento.target.value });
  };

  const hayFiltros = Object.values(filtros).some((valor) => String(valor).trim() !== '');

  return (
    <section className="panel-filtros" aria-label={t('filtros.aria')}>
      <div className="filtros-cabecera">
        <h2 className="filtros-titulo">
          <i className="bi bi-funnel" aria-hidden="true" /> {t('filtros.titulo')}
        </h2>
        <span className="filtros-total">{t(total === 1 ? 'filtros.total' : 'filtros.totalPlural', { n: total })}</span>
      </div>

      <div className="filtros-grid">
        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-busqueda">
            {t('filtros.busqueda')}
          </label>
          <div className="campo-con-icono">
            <i className="bi bi-search" aria-hidden="true" />
            <input
              id="filtro-busqueda"
              name="busqueda"
              type="search"
              className="control-campo"
              maxLength={80}
              placeholder={t('filtros.buscarPlaceholder')}
              value={filtros.busqueda}
              onChange={modificar}
            />
          </div>
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-cargo">
            {t('filtros.cargo')}
          </label>
          <select
            id="filtro-cargo"
            name="cargo"
            className="control-campo"
            value={filtros.cargo}
            onChange={modificar}
          >
            <option value="">{t('filtros.todosCargos')}</option>
            {cargos.map((cargo) => (
              <option key={cargo} value={cargo}>
                {cargo}
              </option>
            ))}
          </select>
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-estado">
            {t('filtros.estado')}
          </label>
          <select
            id="filtro-estado"
            name="estado"
            className="control-campo"
            value={filtros.estado}
            onChange={modificar}
          >
            <option value="">{t('filtros.todosEstados')}</option>
            {estados.map((estado) => (
              <option key={estado} value={estado}>
                {traducirEstado(estado)}
              </option>
            ))}
          </select>
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-experiencia">
            {t('filtros.experiencia')}
          </label>
          <input
            id="filtro-experiencia"
            name="minExperiencia"
            type="number"
            min="0"
            max="60"
            className="control-campo"
            placeholder={t('filtros.experienciaPlaceholder')}
            value={filtros.minExperiencia ?? ''}
            onChange={modificar}
          />
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-palabras">
            {t('filtros.palabras')}
          </label>
          <input
            id="filtro-palabras"
            name="palabrasClave"
            type="text"
            maxLength={200}
            className="control-campo"
            placeholder={t('filtros.palabrasPlaceholder')}
            value={filtros.palabrasClave ?? ''}
            onChange={modificar}
          />
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-desde">
            {t('filtros.desde')}
          </label>
          <input
            id="filtro-desde"
            name="desde"
            type="date"
            className="control-campo"
            value={filtros.desde}
            onChange={modificar}
          />
        </div>

        <div className="campo-filtro">
          <label className="etiqueta-campo" htmlFor="filtro-hasta">
            {t('filtros.hasta')}
          </label>
          <input
            id="filtro-hasta"
            name="hasta"
            type="date"
            className="control-campo"
            value={filtros.hasta}
            onChange={modificar}
          />
        </div>

        <div className="campo-filtro campo-accion">
          <button
            type="button"
            className="boton boton-secundario w-100"
            onClick={onLimpiar}
            disabled={!hayFiltros}
          >
            <i className="bi bi-arrow-counterclockwise" aria-hidden="true" /> {t('filtros.limpiar')}
          </button>
        </div>
      </div>
    </section>
  );
}
