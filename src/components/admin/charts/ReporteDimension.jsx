import React from 'react';
import Barras from './Barras';
import Tarjeta from './Tarjeta';
import useElegido from './useElegido';
import { porcentaje } from '../../../utils/csv';
import { agrupar, contar, enFrase, textoDuracion, textoPct, tiemposDe } from '../../../utils/reportes';

/** Cuántas hay de cada valor de un dato: en barras si son pocos; si son muchos se elige uno y se ven sus cifras. */
export default function ReporteDimension({ filas, dim, unidad }) {
  const { visibles, selector, aviso } = useElegido(agrupar(filas, dim), dim);
  const elegidas = selector && visibles[0]?.[1];
  const t = elegidas && tiemposDe(elegidas);

  return (
    <Tarjeta titulo={`Por ${enFrase(dim.label)}`} controles={selector}>
      {!selector && <Barras items={contar(filas, dim)} unidad={unidad} />}
      {aviso && <div className="rep-aviso">{aviso}</div>}
      {t && (
        <div className="tail-area-kpis">
          {[
            ['Recibidas', t.total],
            ['Del total', textoPct(porcentaje(t.total, filas.length))],
            ['Solucionadas', t.solucionadas],
            ['Tiempo promedio', textoDuracion(t.promedio)]
          ].map(([nombre, valor]) => (
            <div key={nombre} className="tail-area-kpi">
              <span>{nombre}</span>
              <strong>{valor}</strong>
            </div>
          ))}
        </div>
      )}
    </Tarjeta>
  );
}
