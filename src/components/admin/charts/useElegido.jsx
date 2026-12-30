import React, { useState } from 'react';
import { MUCHOS, enFrase } from '../../../utils/reportes';

/**
 * Listas largas (servicios, EPS, profesionales…): en vez de mostrarlas completas se elige uno.
 * `grupos`: [[nombre, filas]] de `agrupar`. Devuelve los `visibles` (todos si son pocos), el `selector` y el `aviso` mientras no se elige.
 */
export default function useElegido(grupos, dim) {
  const [nombre, setNombre] = useState('');
  if (grupos.length <= MUCHOS) return { visibles: grupos, selector: null, aviso: '' };

  const elegido = grupos.find(([n]) => n === nombre);
  const texto = `Seleccione ${enFrase(dim.label)}`;
  return {
    visibles: elegido ? [elegido] : [],
    selector: (
      <select value={elegido ? nombre : ''} onChange={(e) => setNombre(e.target.value)} aria-label={texto}>
        <option value="">
          {texto} ({grupos.length})
        </option>
        {[...grupos]
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'es'))
          .map(([n, l]) => (
            <option key={n} value={n}>
              {n} ({l.length})
            </option>
          ))}
      </select>
    ),
    aviso: elegido ? '' : `Hay ${grupos.length} en la lista: seleccione cuál quiere ver.`
  };
}
