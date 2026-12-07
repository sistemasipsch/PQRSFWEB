import React from 'react';
import Icon from '../common/Icon';

/**
 * Buscador en tiempo real de cada bandeja (PQRSF, Reintegros, Encuestas), junto a sus filtros.
 * Escape limpia. La búsqueda se hace en el servidor.
 */
export default function SearchBar({
  value,
  onChange,
  buscando,
  resultados,
  placeholder = 'Buscar…',
  ariaLabel = 'Buscar'
}) {
  return (
    <div className={`tail-search-input-group en-filtros ${value ? 'has-value' : ''}`}>
      <span className="tail-search-icon">{buscando ? <span className="tail-spinner" /> : <Icon name="search" size={18} />}</span>
      <input
        type="text"
        className="tail-search-input"
        placeholder={placeholder}
        title={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onChange('')}
        aria-label={ariaLabel}
      />
      {value && (
        <span className="tail-search-right">
          {typeof resultados === 'number' && !buscando && (
            <span className="tail-search-count">
              {resultados} resultado{resultados === 1 ? '' : 's'}
            </span>
          )}
          <button type="button" className="tail-search-clear" onClick={() => onChange('')} aria-label="Limpiar búsqueda">
            <Icon name="x" size={16} />
          </button>
        </span>
      )}
    </div>
  );
}
