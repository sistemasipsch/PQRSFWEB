import { useEffect, useState } from 'react';
import { TAMANO_PAGINA } from '../constants/paginacion';

/**
 * Paginado de una lista que ya está completa en el navegador.
 * `reinicio`: al cambiar (búsqueda, filtros…) vuelve a la primera página.
 * Devuelve las filas `visibles` y las `props` para <Paginacion />.
 */
export default function usePaginado(lista = [], reinicio = '') {
  const [pagina, setPagina] = useState(0);
  useEffect(() => setPagina(0), [reinicio]);

  const totalPaginas = Math.max(1, Math.ceil(lista.length / TAMANO_PAGINA));
  const actual = Math.min(pagina, totalPaginas - 1); // p. ej. al eliminar el último de la última página
  return {
    visibles: lista.slice(actual * TAMANO_PAGINA, (actual + 1) * TAMANO_PAGINA),
    props: { pagina: actual, totalPaginas, total: lista.length, onPagina: setPagina }
  };
}
