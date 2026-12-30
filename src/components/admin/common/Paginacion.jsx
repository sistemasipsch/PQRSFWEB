import React, { useEffect } from 'react';
import Icon from './Icon';
import { TAMANO_PAGINA } from '../../../constants/paginacion';

/** Páginas a mostrar: primera, última y las cercanas a la actual; `null` son los puntos suspensivos. */
const numeros = (actual, total) => {
  const paginas = [...Array(total).keys()].filter((n) => total <= 7 || n === 0 || n === total - 1 || Math.abs(n - actual) <= 1);
  return paginas.flatMap((n, i) => (i && n - paginas[i - 1] > 1 ? [null, n] : [n]));
};

/** Pie de las tablas: «Mostrando 1–12 de 40» y los botones de página. `pagina` empieza en 0. */
export default function Paginacion({ pagina, totalPaginas, total, onPagina }) {
  // Si la página actual ya no existe (se eliminaron o movieron registros), va a la última
  useEffect(() => {
    if (total > 0 && pagina >= totalPaginas) onPagina(totalPaginas - 1);
  }, [pagina, totalPaginas, total, onPagina]);

  if (!total) return null;
  const desde = pagina * TAMANO_PAGINA + 1;

  return (
    <nav className="tail-pagination" aria-label="Paginación">
      <span>
        Mostrando {desde}–{Math.min(desde + TAMANO_PAGINA - 1, total)} de {total}
      </span>
      {totalPaginas > 1 && (
        <div>
          <button
            type="button"
            className="tail-icon-action-btn"
            disabled={pagina === 0}
            onClick={() => onPagina(pagina - 1)}
            aria-label="Página anterior"
          >
            <Icon name="chevronLeft" size={16} />
          </button>
          {numeros(pagina, totalPaginas).map((n, i) =>
            n === null ? (
              <span key={`p-${i}`} className="tail-pagination-puntos">
                …
              </span>
            ) : (
              <button
                key={n}
                type="button"
                className={`tail-icon-action-btn ${n === pagina ? 'actual' : ''}`}
                aria-current={n === pagina ? 'page' : undefined}
                aria-label={`Página ${n + 1}`}
                onClick={() => onPagina(n)}
              >
                {n + 1}
              </button>
            )
          )}
          <button
            type="button"
            className="tail-icon-action-btn"
            disabled={pagina + 1 >= totalPaginas}
            onClick={() => onPagina(pagina + 1)}
            aria-label="Página siguiente"
          >
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      )}
    </nav>
  );
}
