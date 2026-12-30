import React, { useState } from 'react';
import Barras from './Barras';

/** Reporte de una persona: se elige en la lista y se muestra cuántas solicitudes tiene y cómo van. */
export default function ReporteResponsables({ responsables = [] }) {
  const [elegido, setElegido] = useState('');
  const persona = responsables.find((x) => x.responsable === elegido);
  const nombres = responsables.map((x) => x.responsable).sort((a, b) => a.localeCompare(b, 'es'));
  // Si cambian las fechas y la persona ya no tiene solicitudes, sigue elegida y se avisa
  if (elegido && !persona) nombres.unshift(elegido);

  const indicadores = persona && [
    { label: 'Asignadas', valor: persona.totalAsignadas },
    { label: 'Solucionadas', valor: persona.solucionadas },
    { label: 'Vencidas', valor: persona.vencidas },
    { label: 'Efectividad', valor: `${persona.efectividadPorcentaje}%` }
  ];

  return (
    <section className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3>Carga por responsable</h3>
          <p>{persona ? `Solicitudes asignadas a ${persona.responsable}` : 'Seleccione una persona para ver sus solicitudes'}</p>
        </div>
        {nombres.length > 0 && (
          <div className="tail-area-filtros">
            <select value={elegido} onChange={(e) => setElegido(e.target.value)} aria-label="Seleccionar responsable">
              <option value="">Seleccione una persona</option>
              {nombres.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {persona ? (
        <div className="tail-area-detalle">
          <div className="tail-area-kpis">
            {indicadores.map((i) => (
              <div key={i.label} className="tail-area-kpi">
                <span>{i.label}</span>
                <strong>{i.valor}</strong>
              </div>
            ))}
          </div>
          <div>
            <div className="tail-list-head">
              <span>Cómo van</span>
            </div>
            <Barras
              items={[
                { nombre: 'Solucionadas', total: persona.solucionadas },
                { nombre: 'En proceso', total: persona.enProceso },
                { nombre: 'Pendientes', total: persona.pendientes }
              ]}
            />
          </div>
        </div>
      ) : (
        <div className="tail-chart-empty">
          {elegido
            ? `${elegido} no tiene solicitudes en el periodo.`
            : nombres.length
              ? 'Seleccione una persona en la lista para ver su reporte.'
              : 'Aún no hay solicitudes asignadas en el periodo.'}
        </div>
      )}
    </section>
  );
}
