import React, { useState } from 'react';
import Tarjeta, { TablaReporte } from './Tarjeta';
import useElegido from './useElegido';
import { agrupar, columnasTiempos, dimensionesDeTiempo, textoDuracion, textoPct, tiemposDe } from '../../../utils/reportes';

/** Cuánto se tarda en responder: indicadores y una tabla que se puede ver por tipo, sede, área, responsable… */
export default function ReporteTiempos({ filas, idModulo, dims }) {
  const opciones = dimensionesDeTiempo(dims);
  const [elegida, setElegida] = useState('');
  const dim = opciones.find((d) => d.id === elegida) || opciones.find((d) => d.id === 'tipo') || opciones[0];
  const { visibles, selector, aviso } = useElegido(agrupar(filas, dim), dim);
  const columnas = columnasTiempos(idModulo);
  const t = tiemposDe(filas);

  const indicadores = [
    ['Tiempo promedio de respuesta', textoDuracion(t.promedio)],
    ['La mitad se respondió en menos de', textoDuracion(t.mediana)],
    ['Tiempo promedio en revisarla', textoDuracion(t.revision)],
    idModulo === 'reintegros' ? ['Más demorada', textoDuracion(t.maximo)] : ['Respondidas a tiempo', textoPct(t.aTiempo)]
  ];

  return (
    <Tarjeta
      titulo="Tiempos de respuesta"
      texto="Horas corridas desde que empezó a contar el plazo hasta que se solucionó"
      controles={
        <>
          <select value={dim.id} onChange={(e) => setElegida(e.target.value)} aria-label="Ver los tiempos por">
            {opciones.map((d) => (
              <option key={d.id} value={d.id}>
                Por {d.label}
              </option>
            ))}
          </select>
          {selector}
        </>
      }
    >
      <div className="tail-area-kpis">
        {indicadores.map(([nombre, valor]) => (
          <div key={nombre} className="tail-area-kpi">
            <span>{nombre}</span>
            <strong>{valor}</strong>
          </div>
        ))}
      </div>
      <TablaReporte
        columnas={[dim.label, ...columnas.map(([titulo]) => titulo)]}
        aviso={aviso}
        filas={visibles.map(([nombre, l]) => {
          const grupo = tiemposDe(l);
          return [nombre, ...columnas.map(([, valor]) => valor(grupo))];
        })}
        pie={['Total', ...columnas.map(([, valor]) => valor(t))]}
      />
    </Tarjeta>
  );
}
