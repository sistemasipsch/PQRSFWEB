import React, { useState } from 'react';
import ReactApexChart from 'react-apexcharts';
import Tarjeta from './Tarjeta';
import { baseChart, ejeX, ejeY } from './chartTheme';
import { COLORES } from '../../../constants/pqrsf';
import { serieDe } from '../../../utils/reportes';

export const RANGOS = [
  { id: '12m', label: '12 meses' },
  { id: '30d', label: '30 días' },
  { id: '7d', label: '7 días' }
];

/** Recibidas y solucionadas en el tiempo. Con fechas en los filtros muestra ese periodo; sin ellas se elige el rango. */
export default function ReporteSerie({ filas, modulo, filtros, rango, onRango }) {
  const [propio, setPropio] = useState('12m');
  const elegido = rango || propio;
  const conFechas = Boolean(filtros.desde || filtros.hasta);
  const serie = serieDe(filas, modulo.fecha, conFechas ? 'periodo' : elegido, filtros);
  const encuestas = modulo.unidad === 'encuestas';

  // Solo se escriben las fechas que caben en el eje; al pasar el mouse se ven todas
  const salto = Math.ceil(serie.etiquetas.length / (window.innerWidth < 640 ? 5 : 12));
  const opciones = {
    ...baseChart('area'),
    colors: [COLORES.azul, COLORES.negro],
    stroke: { curve: 'straight', width: 2.5 },
    fill: { type: 'solid', opacity: [0.12, 0] },
    markers: { size: serie.etiquetas.length <= 12 ? 5 : 0, strokeColors: '#fff', strokeWidth: 2, hover: { size: 6 } },
    xaxis: {
      ...ejeX(serie.etiquetas, {
        rotate: 0,
        hideOverlappingLabels: false,
        formatter: (v) => (serie.etiquetas.indexOf(v) % salto === 0 ? v : '')
      }),
      tooltip: { enabled: false }
    },
    yaxis: ejeY,
    tooltip: {
      theme: 'light',
      shared: true,
      intersect: false,
      x: { formatter: (_v, cfg) => serie.etiquetas[cfg?.dataPointIndex] || '' }
    }
  };

  return (
    <Tarjeta
      titulo={encuestas ? 'Encuestas recibidas' : 'Recibidas vs. solucionadas'}
      texto={encuestas ? 'Cuántas personas respondieron' : 'Cuántas llegaron y cuántas de ellas se solucionaron'}
      controles={
        !conFechas && (
          <div className="tail-chart-time-pills" role="tablist">
            {RANGOS.map((x) => (
              <button
                key={x.id}
                type="button"
                role="tab"
                aria-selected={elegido === x.id}
                className={`tail-time-pill-btn ${elegido === x.id ? 'active' : ''}`}
                onClick={() => (onRango || setPropio)(x.id)}
              >
                {x.label}
              </button>
            ))}
          </div>
        )
      }
    >
      <ReactApexChart
        options={opciones}
        series={[{ name: 'Recibidas', data: serie.radicadas }, ...(encuestas ? [] : [{ name: 'Solucionadas', data: serie.solucionadas }])]}
        type="area"
        height={300}
      />
    </Tarjeta>
  );
}
