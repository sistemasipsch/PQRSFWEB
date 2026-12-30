import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import SearchBar from '../layout/SearchBar';
import { BarraFiltros, Filtro } from '../common/Filtros';
import Modal from '../common/Modal';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { EmptyRow, FilasCargando } from '../common/Field';
import { api } from '../../../services/api';
import useCatalogos from '../../../hooks/useCatalogos';
import { puede, puedeEn, sedesDelUsuario } from '../../../utils/permisos';
import useDebounce from '../../../hooks/useDebounce';
import { formatearFecha, formatearFechaHora } from '../../../utils/format';
import { porcentaje } from '../../../utils/csv';
import {
  POSITIVAS,
  PREGUNTAS_CALIFICACION,
  PREGUNTA_EXPECTATIVAS,
  PREGUNTA_MEJORAR,
  SERVICIOS,
  etiquetaOpcion
} from '../../../constants/encuesta';

/** Porcentaje de respuestas positivas de una pregunta (sobre quienes la respondieron). */
const positivas = (conteo = {}, campo) => {
  const respondieron = Object.values(conteo).reduce((a, b) => a + b, 0);
  const si = (POSITIVAS[campo] || []).reduce((a, o) => a + (conteo[o] || 0), 0);
  return { pct: porcentaje(si, respondieron), respondieron };
};

function Kpi({ label, valor, sub }) {
  return (
    <div className="tail-kpi-card">
      <span className="tail-kpi-label">{label}</span>
      <div className="tail-kpi-row">
        <span className="tail-kpi-value">{valor}</span>
        {sub && <span className="tail-trend-pill neutral">{sub}</span>}
      </div>
    </div>
  );
}

/** Distribución de respuestas de una pregunta: una barra por opción. */
function Distribucion({ pregunta, conteo = {} }) {
  const total = Object.values(conteo).reduce((a, b) => a + b, 0);
  return (
    <div className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3 style={{ fontSize: 14.5, lineHeight: 1.45 }}>{pregunta.texto}</h3>
          <p>
            {total} respuesta{total === 1 ? '' : 's'}
            {pregunta.requerido ? '' : ' · pregunta opcional'}
          </p>
        </div>
      </div>
      {pregunta.opciones.map((o) => {
        const n = conteo[o] || 0;
        const pct = porcentaje(n, total);
        return (
          <div key={o} style={{ marginBottom: 10 }}>
            <div className="tail-list-row" style={{ borderTop: 'none', padding: '4px 0' }}>
              <span>{etiquetaOpcion(o)}</span>
              <strong>
                {n} · {String(pct).replace('.', ',')}%
              </strong>
            </div>
            <div className="tail-meter-track" style={{ margin: 0 }}>
              <div className="tail-meter-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DetalleEncuestaModal({ encuesta: e, onClose }) {
  return (
    <Modal
      width={820}
      onClose={onClose}
      title={`Encuesta de satisfacción${e.consecutivo ? ` · ${e.consecutivo}` : ''}`}
      subtitle={
        e.origen === 'MANUAL'
          ? `Registrada el ${formatearFechaHora(e.fechaRegistro)} por ${e.radicadoPorNombre} (radicación manual)`
          : `Diligenciada el ${formatearFechaHora(e.fechaRegistro)}`
      }
    >
      <div className="tail-modal-body">
        <div className="tail-detail-grid">
          <div className="tail-detail-section">
            <h4>Paciente</h4>
            <dl>
              <dt>Apellidos</dt>
              <dd>{[e.pacientePrimerApellido, e.pacienteSegundoApellido].filter(Boolean).join(' ') || '—'}</dd>
              <dt>Nombres</dt>
              <dd>{[e.pacientePrimerNombre, e.pacienteSegundoNombre].filter(Boolean).join(' ') || e.pacienteNombre}</dd>
              <dt>Documento</dt>
              <dd>{[e.tipoDocumento, e.documento].filter(Boolean).join(' ')}</dd>
              <dt>Teléfono</dt>
              <dd>{e.telefono}</dd>
              <dt>Entidad</dt>
              <dd>{e.entidad}</dd>
            </dl>
          </div>
          <div className="tail-detail-section">
            <h4>Atención</h4>
            <dl>
              <dt>Sede</dt>
              <dd>{e.sede}</dd>
              <dt>Servicio</dt>
              <dd>{e.servicio}</dd>
              <dt>Profesional</dt>
              <dd>{e.profesional}</dd>
            </dl>
          </div>
        </div>

        <div className="tail-detail-section">
          <h4>Calificaciones</h4>
          {PREGUNTAS_CALIFICACION.map((p) => (
            <div key={p.campo} className="tail-list-row">
              <span>{p.texto}</span>
              <strong>{e[p.campo] ? etiquetaOpcion(e[p.campo]) : 'Sin respuesta'}</strong>
            </div>
          ))}
        </div>

        <div className="tail-detail-section">
          <h4>{PREGUNTA_MEJORAR}</h4>
          <div className="tail-detail-text">{e.servicioMejorar}</div>
        </div>
        <div className="tail-detail-section">
          <h4>{PREGUNTA_EXPECTATIVAS}</h4>
          <div className="tail-detail-text">{e.expectativas || 'Sin respuesta'}</div>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Encuestas de satisfacción (formulario público /satisfaccion): resultados por pregunta y bandeja de respuestas.
 */
export default function EncuestasView({
  user,
  termino,
  buscador,
  onBuscando,
  onResultados,
  onNotificar,
  nuevasDesdeId = null,
  recargarToken = 0
}) {
  const [filtros, setFiltros] = useState({ desde: '', hasta: '', sede: 'todos', servicio: 'todos' });
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [detalle, setDetalle] = useState(null);
  const [exportando, setExportando] = useState(false); // ventana del consolidado

  const verResultados = puede(user, 'RESULTADOS_ENCUESTAS');
  const terminoDebounced = useDebounce(termino || '', 300);

  /** Encuesta recibida después de la última vez que el usuario abrió el módulo. */
  const esNueva = (e) => nuevasDesdeId !== null && e.id > nuevasDesdeId;

  useEffect(() => setPagina(0), [terminoDebounced, filtros]);

  const cargar = useCallback(async () => {
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      const [lista, res] = await Promise.all([
        api.listarEncuestas({ ...filtros, termino: terminoDebounced.trim(), page: pagina, size: TAMANO_PAGINA }),
        verResultados ? api.resumenEncuestas(filtros) : null
      ]);
      setDatos({ content: lista?.content || [], totalPages: lista?.totalPages || 1, totalElements: lista?.totalElements || 0 });
      setResumen(res);
      onResultados?.(lista?.totalElements ?? 0);
    } catch (e) {
      setError(e.message);
      setDatos({ content: [], totalPages: 1, totalElements: 0 });
    } finally {
      setCargando(false);
      onBuscando?.(false);
    }
  }, [filtros, terminoDebounced, pagina, onBuscando, onResultados, recargarToken, verResultados]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Opciones de filtro: las listas del formulario más las que aparezcan en las respuestas
  // Solo las sedes que ve el usuario (todas si su permiso es en todas)
  const { sedes: catalogoSedes } = useCatalogos();
  const sedes = useMemo(() => sedesDelUsuario(user, catalogoSedes, 'LISTAR_ENCUESTAS'), [user, catalogoSedes]);
  const servicios = useMemo(() => [...new Set([...SERVICIOS, ...Object.keys(resumen?.porServicio || {})])], [resumen]);

  const cambiarFiltro = (campo, valor) => setFiltros((f) => ({ ...f, [campo]: valor }));
  const hayFiltros = filtros.desde || filtros.hasta || filtros.sede !== 'todos' || filtros.servicio !== 'todos';

  const p = resumen?.preguntas || {};
  const experiencia = positivas(p.experienciaGlobal, 'experienciaGlobal');
  const recomienda = positivas(p.recomendaria, 'recomendaria');
  const asistencial = positivas(p.atencionAsistencial, 'atencionAsistencial');
  const pct = (x) => (x.respondieron ? `${String(x.pct).replace('.', ',')}%` : '—');

  return (
    <>
      <div className="tail-table-card tail-filtros-card">
        <BarraFiltros
          buscador={
            buscador && (
              <SearchBar
                value={buscador.valor}
                onChange={buscador.onCambiar}
                buscando={buscador.buscando}
                resultados={buscador.resultados}
                placeholder="Buscar radicado, paciente, documento, profesional o entidad…"
                ariaLabel="Buscar encuestas de satisfacción"
              />
            )
          }
          acciones={
            puede(user, 'EXPORTAR_ENCUESTAS') && (
              <button
                type="button"
                className="tail-btn-secondary"
                onClick={() => setExportando(true)}
                title="Todas las encuestas de un rango de fechas, en Excel o PDF"
              >
                <Icon name="download" size={16} /> Exportar consolidado
              </button>
            )
          }
          hayFiltros={Boolean(hayFiltros)}
          onLimpiar={() => setFiltros({ desde: '', hasta: '', sede: 'todos', servicio: 'todos' })}
        >
          <Filtro label="Desde">
            <input
              type="date"
              value={filtros.desde}
              max={filtros.hasta || undefined}
              onChange={(e) => cambiarFiltro('desde', e.target.value)}
            />
          </Filtro>
          <Filtro label="Hasta">
            <input
              type="date"
              value={filtros.hasta}
              min={filtros.desde || undefined}
              onChange={(e) => cambiarFiltro('hasta', e.target.value)}
            />
          </Filtro>
          <Filtro label="Sede">
            <select className="tail-select-control" value={filtros.sede} onChange={(e) => cambiarFiltro('sede', e.target.value)}>
              <option value="todos">Todas las sedes</option>
              {sedes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Filtro>
          <Filtro label="Servicio">
            <select className="tail-select-control" value={filtros.servicio} onChange={(e) => cambiarFiltro('servicio', e.target.value)}>
              <option value="todos">Todos los servicios</option>
              {servicios.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Filtro>
        </BarraFiltros>
      </div>

      {verResultados && (
        <div className="tail-kpi-grid">
          <Kpi label="Encuestas recibidas" valor={resumen?.total ?? '—'} />
          <Kpi
            label="Experiencia global buena o muy buena"
            valor={pct(experiencia)}
            sub={experiencia.respondieron ? `${experiencia.respondieron} resp.` : null}
          />
          <Kpi
            label="Recomendaría Clinical House"
            valor={pct(recomienda)}
            sub={recomienda.respondieron ? `${recomienda.respondieron} resp.` : null}
          />
          <Kpi
            label="Atención asistencial buena o muy buena"
            valor={pct(asistencial)}
            sub={asistencial.respondieron ? `${asistencial.respondieron} resp.` : null}
          />
        </div>
      )}

      {resumen?.total ? (
        <div className="encuestas-dist-grid">
          {PREGUNTAS_CALIFICACION.map((q) => (
            <Distribucion key={q.campo} pregunta={q} conteo={p[q.campo]} />
          ))}
        </div>
      ) : null}

      <div className="tail-table-card">
        <div className="tail-table-toolbar">
          <div className="tail-table-filter-group">
            <strong>Respuestas</strong>
            {datos.content.some(esNueva) && <span className="encuesta-pill-nueva">Hay encuestas nuevas desde su última revisión</span>}
          </div>
          <div className="tail-toolbar-meta">
            {termino ? (
              <>
                Resultados para «<strong>{termino}</strong>»:{' '}
              </>
            ) : null}
            {datos.totalElements} encuesta{datos.totalElements === 1 ? '' : 's'}
            <a
              href="/satisfaccion"
              target="_blank"
              rel="noopener noreferrer"
              className="tail-icon-action-btn"
              title="Abrir la encuesta pública"
            >
              <Icon name="external" size={16} />
            </a>
            <button type="button" className="tail-icon-action-btn" onClick={cargar} title="Recargar">
              <Icon name="refresh" size={16} />
            </button>
          </div>
        </div>

        <div className="tail-table-wrapper">
          <table className="tail-modern-table">
            <thead>
              <tr>
                <th>Radicado</th>
                <th>Fecha</th>
                <th>Paciente</th>
                <th>Sede / servicio</th>
                <th>Profesional</th>
                <th>Experiencia global</th>
                <th>Recomendaría</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody className={cargando ? 'tail-loading-fade' : ''}>
              {error ? (
                <EmptyRow colSpan={8}>
                  <span className="tail-text-danger">{error}</span>
                </EmptyRow>
              ) : cargando && datos.content.length === 0 ? (
                <FilasCargando columnas={8} texto="Cargando encuestas…" />
              ) : datos.content.length === 0 ? (
                <EmptyRow colSpan={8}>No se encontraron encuestas con los criterios seleccionados.</EmptyRow>
              ) : (
                datos.content.map((e) => (
                  <tr key={e.id} className={esNueva(e) ? 'encuesta-fila-nueva' : undefined}>
                    <td className="tail-cell-strong">{e.consecutivo || '—'}</td>
                    <td className="tail-cell-muted">
                      {formatearFecha(e.fechaRegistro)}
                      {esNueva(e) && <span className="encuesta-pill-nueva">Nueva</span>}
                      {e.origen === 'MANUAL' && (
                        <div className="tail-cell-sub" title={`Registrada por ${e.radicadoPorNombre}`}>
                          Radicación manual
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="tail-cell-strong">{e.pacienteNombre}</div>
                      <div className="tail-cell-sub">
                        {e.documento} · {e.entidad}
                      </div>
                    </td>
                    <td>
                      <div className="tail-cell-strong">{e.sede}</div>
                      <div className="tail-cell-sub">{e.servicio}</div>
                    </td>
                    <td>{e.profesional}</td>
                    <td>{etiquetaOpcion(e.experienciaGlobal)}</td>
                    <td>{etiquetaOpcion(e.recomendaria)}</td>
                    <td>
                      <button
                        type="button"
                        disabled={!puedeEn(user, 'DETALLE_ENCUESTAS', e.sede)}
                        onClick={() => setDetalle(e)}
                        className="tail-icon-action-btn"
                        title="Ver encuesta completa"
                      >
                        <Icon name="eye" size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Paginacion pagina={pagina} totalPaginas={datos.totalPages} total={datos.totalElements} onPagina={setPagina} />
      </div>

      {exportando && (
        <ExportarConsolidadoModal
          modulo="satisfaccion"
          user={user}
          fechas={filtros}
          onNotificar={onNotificar}
          onClose={() => setExportando(false)}
        />
      )}
      {detalle && <DetalleEncuestaModal encuesta={detalle} onClose={() => setDetalle(null)} />}
    </>
  );
}
