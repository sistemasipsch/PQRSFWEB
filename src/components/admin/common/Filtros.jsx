import React from 'react';

/**
 * Distribución común de búsqueda y filtros en las bandejas (PQRSF, Reintegros, Encuestas):
 *  - fila superior: buscador (ocupa el espacio libre) y, a la derecha, conteo y acciones
 *  - fila inferior: filtros del mismo ancho, con su título encima, y "Limpiar filtros" al final
 */
export function BarraFiltros({ buscador, acciones, children, hayFiltros = false, onLimpiar }) {
  return (
    <div className="tail-filtros">
      <div className="tail-filtros-superior">
        <div className="tail-filtros-buscar">{buscador}</div>
        {acciones && <div className="tail-filtros-acciones">{acciones}</div>}
      </div>
      {children && (
        <div className="tail-filtros-campos">
          {children}
          {onLimpiar && (
            <div className="tail-filtro tail-filtro-limpiar">
              <button type="button" className="tail-btn-ghost" onClick={onLimpiar} disabled={!hayFiltros}>
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Un filtro con su título encima. */
export function Filtro({ label, children }) {
  return (
    <label className="tail-filtro">
      <span className="tail-filtro-label">{label}</span>
      {children}
    </label>
  );
}
