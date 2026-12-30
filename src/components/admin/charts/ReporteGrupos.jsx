import React, { useMemo, useState } from 'react';
import Barras from './Barras';
import { ESTADOS, SEMAFORO_GRUPOS as SEMAFORO, TIPOS_SOLICITUD } from '../../../constants/pqrsf';

const TODAS = '__todas__';

/**
 * Reporte por grupo (área o sede): con "Todas" muestra el semáforo de cada grupo (clic en una barra para filtrarlo);
 * con uno elegido muestra sus indicadores, tipos de solicitud y estados.
 * `items`: [{ [campo], total, enTermino, porVencer, vencidas, solucionadas, cumplimientoPorcentaje, tipos, estados }].
 * `t`: textos del grupo (ver TEXTOS_AREA / TEXTOS_SEDE en ReporteAreas.jsx y ReporteSedes.jsx).
 */
export default function ReporteGrupos({ items: areas = [], campo, t }) {
  const nombre = (x) => x[campo];
  const [filtro, setFiltro] = useState(TODAS);
  const [soloConSolicitudes, setSoloConSolicitudes] = useState(true);

  const visibles = useMemo(() => (soloConSolicitudes ? areas.filter((a) => a.total > 0) : areas), [areas, soloConSolicitudes]);
  const seleccionada = areas.find((a) => nombre(a) === filtro) || null;

  const barras = visibles.map((a) => ({
    nombre: nombre(a),
    total: a.total,
    partes: SEMAFORO.map((s) => ({ label: s.label, color: s.color, valor: a[s.clave] })),
    aviso: `Cumplimiento: ${a.cumplimientoPorcentaje}%`
  }));
  const tiposGrupo = TIPOS_SOLICITUD.map((x) => ({ nombre: x.label, total: seleccionada?.tipos?.[x.value] || 0 }));
  const estadosGrupo = ESTADOS.map((e) => ({ nombre: e.label, total: seleccionada?.estados?.[e.value] || 0 }));

  const conSolicitudes = areas.filter((a) => a.total > 0).length;

  return (
    <section className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3>{t.titulo}</h3>
          <p>
            {seleccionada
              ? `${t.detalle} ${nombre(seleccionada)}`
              : `Semáforo de cumplimiento por ${t.singular} · haga clic en una barra para ver su detalle`}
          </p>
        </div>
        <div className="tail-area-filtros">
          {!seleccionada && (
            <label className="tail-area-check">
              <input type="checkbox" checked={soloConSolicitudes} onChange={(e) => setSoloConSolicitudes(e.target.checked)} />
              Solo {t.plural} con solicitudes
            </label>
          )}
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label={`Filtrar por ${t.singular}`}>
            <option value={TODAS}>{t.todas}</option>
            {areas.map((a) => (
              <option key={nombre(a)} value={nombre(a)}>
                {nombre(a)} ({a.total})
              </option>
            ))}
          </select>
          {seleccionada && (
            <button type="button" className="tail-btn-ghost sm" onClick={() => setFiltro(TODAS)}>
              Ver todas
            </button>
          )}
        </div>
      </div>

      {!areas.length || (!seleccionada && !visibles.length) ? (
        <div className="tail-chart-empty">{areas.length ? t.ningunaConSolicitudes : t.sinCatalogo}</div>
      ) : !seleccionada ? (
        <>
          <Barras items={barras} onElegir={setFiltro} />
          <div className="tail-area-pie">
            {conSolicitudes} de {areas.length} {t.plural} con solicitudes en el periodo
            {areas.some((a) => nombre(a) === t.sinValor && a.total > 0) &&
              ` · ${areas.find((a) => nombre(a) === t.sinValor).total} solicitudes aún ${t.sinValor.toLowerCase()} asignada`}
          </div>
        </>
      ) : (
        <div className="tail-area-detalle">
          <div className="tail-area-kpis">
            <div className="tail-area-kpi">
              <span>Solicitudes</span>
              <strong>{seleccionada.total}</strong>
            </div>
            <div className="tail-area-kpi">
              <span>Cumplimiento</span>
              <strong>{seleccionada.cumplimientoPorcentaje}%</strong>
            </div>
            {SEMAFORO.map((s) => (
              <div key={s.clave} className="tail-area-kpi">
                <span>
                  <i style={{ background: s.color }} />
                  {s.label}
                </span>
                <strong>{seleccionada[s.clave]}</strong>
              </div>
            ))}
          </div>

          {seleccionada.total ? (
            <div className="tail-area-grid">
              <div>
                <div className="tail-list-head">
                  <span>Por tipo de solicitud</span>
                </div>
                <Barras items={tiposGrupo} />
              </div>
              <div>
                <div className="tail-list-head">
                  <span>Por estado</span>
                </div>
                <Barras items={estadosGrupo} />
                <div className="tail-meter-track" style={{ marginTop: 16 }}>
                  <div className="tail-meter-fill" style={{ width: `${seleccionada.cumplimientoPorcentaje}%` }} />
                </div>
                <div className="tail-meter-caption">{seleccionada.cumplimientoPorcentaje}% dentro del plazo o solucionadas</div>
              </div>
            </div>
          ) : (
            <div className="tail-chart-empty">
              {t.elGrupo} {nombre(seleccionada)} no tiene solicitudes en el periodo.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
