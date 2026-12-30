import React from 'react';
import Tarjeta, { TablaReporte } from './Tarjeta';
import useElegido from './useElegido';
import { METRICAS, agrupar, cruzar, enFrase, metricasDe } from '../../../utils/reportes';

/** Cruza dos datos cualquiera (tipo por sede, estado por responsable…). `cruce`: { fila, columna, metrica }; sale igual en el PDF. */
export default function ReporteCruce({ filas, idModulo, dims, cruce, onCruce }) {
  const fila = dims.find((d) => d.id === cruce.fila);
  const columna = dims.find((d) => d.id === cruce.columna);
  const tabla = cruzar(filas, fila, columna, cruce.metrica);

  const elegido = useElegido(agrupar(filas, fila), fila);
  const nombres = elegido.visibles.map(([n]) => n);

  const selector = (campo, texto, opciones) => (
    <label className="rep-cruce-campo">
      <span>{texto}</span>
      <select value={cruce[campo]} onChange={(e) => onCruce({ ...cruce, [campo]: e.target.value })}>
        {opciones.map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
  const otras = (campo) => dims.filter((d) => d.id !== cruce[campo]).map((d) => [d.id, d.label]);

  return (
    <Tarjeta
      titulo={`${columna.label} por ${enFrase(fila.label)}`}
      texto="Elija qué datos cruzar; así sale también en el PDF"
      controles={elegido.selector}
    >
      <div className="rep-cruce">
        {selector('fila', 'Filas', otras('columna'))}
        {selector('columna', 'Columnas', otras('fila'))}
        {selector(
          'metrica',
          'Mostrar',
          metricasDe(idModulo).map((m) => [m, METRICAS[m].label])
        )}
      </div>
      <TablaReporte
        columnas={[fila.label, ...tabla.columnas, 'Total']}
        aviso={elegido.aviso}
        filas={tabla.filas.filter((f) => nombres.includes(f.nombre)).map((f) => [f.nombre, ...f.celdas, f.total])}
        pie={['Total', ...tabla.totales, tabla.total]}
      />
    </Tarjeta>
  );
}
