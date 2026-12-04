import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { EmptyRow } from '../common/Field';
import { api } from '../../../services/api';
import { ESTADOS, SIN_ASIGNAR, normalizarEstado } from '../../../constants/pqrsf';
import useResponsables from '../../../hooks/useResponsables';
import useDebounce from '../../../hooks/useDebounce';
import { formatearFecha } from '../../../utils/format';
import { puede } from '../../../utils/permisos';
import ConfirmarModal from '../modals/ConfirmarModal';

const TAMANO_PAGINA = 15;

/**
 * Bandeja de solicitudes de reintegro (formulario público /reintegros).
 * Mismo diseño que la bandeja de PQRSF: filtros, estado y responsable editables y detalle.
 */
export default function ReintegrosView({ user, termino, onBuscando, onResultados, onVerDetalle, onNotificar, recargarToken, onDatosCambiados }) {
  const puedeGestionar = puede(user, 'GESTIONAR_REINTEGROS');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroResponsable, setFiltroResponsable] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [guardandoId, setGuardandoId] = useState(null);
  const [confirmarSolucion, setConfirmarSolucion] = useState(null);

  const terminoDebounced = useDebounce(termino, 300);
  const { responsables } = useResponsables();

  useEffect(() => setPagina(0), [terminoDebounced, filtroEstado, filtroResponsable]);

  const cargar = useCallback(async () => {
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      const data = await api.listarReintegros({
        estado: filtroEstado,
        responsable: filtroResponsable,
        termino: terminoDebounced.trim(),
        page: pagina,
        size: TAMANO_PAGINA
      });
      setDatos({ content: data?.content || [], totalPages: data?.totalPages || 1, totalElements: data?.totalElements || 0 });
      onResultados?.(data?.totalElements ?? 0);
    } catch (e) {
      setError(e.message);
      setDatos({ content: [], totalPages: 1, totalElements: 0 });
    } finally {
      setCargando(false);
      onBuscando?.(false);
    }
  }, [filtroEstado, filtroResponsable, terminoDebounced, pagina, onBuscando, onResultados]);

  useEffect(() => { cargar(); }, [cargar, recargarToken]);

  const reemplazarFila = (act) =>
    setDatos((d) => ({ ...d, content: d.content.map((r) => (r.id === act.id ? { ...r, ...act } : r)) }));

  const solicitarCambioEstado = (item, nuevo) => {
    if (normalizarEstado(item.estado) === nuevo) return;
    if (nuevo === 'solucionado') setConfirmarSolucion(item);
    else cambiarEstado(item, nuevo);
  };

  const cambiarEstado = async (item, nuevo) => {
    setGuardandoId(item.id);
    try {
      reemplazarFila(await api.cambiarEstadoReintegro(item.id, nuevo, 'Cambio de estado desde la bandeja de reintegros.'));
      onNotificar('exito', `${item.consecutivo}: estado actualizado a "${ESTADOS.find((e) => e.value === nuevo)?.label}".`);
      onDatosCambiados?.();
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const asignar = async (item, responsable) => {
    setGuardandoId(item.id);
    try {
      reemplazarFila(await api.asignarResponsableReintegro(item.id, responsable));
      onNotificar('exito', `${item.consecutivo}: asignada a ${responsable}.`);
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const hayFiltros = filtroEstado !== 'todos' || filtroResponsable !== 'todos';

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div className="tail-table-filter-group">
          <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="tail-select-control" aria-label="Filtrar por estado">
            <option value="todos">Todos los estados</option>
            {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>

          <select value={filtroResponsable} onChange={(e) => setFiltroResponsable(e.target.value)} className="tail-select-control" style={{ maxWidth: 260 }} aria-label="Filtrar por responsable">
            <option value="todos">Todos los responsables</option>
            <option value={SIN_ASIGNAR}>{SIN_ASIGNAR}</option>
            {responsables.map((r) => <option key={r.id} value={r.nombre}>{r.nombre}</option>)}
          </select>

          {hayFiltros && (
            <button type="button" className="tail-btn-ghost" onClick={() => { setFiltroEstado('todos'); setFiltroResponsable('todos'); }}>
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="tail-toolbar-meta">
          {termino ? <>Resultados para «<strong>{termino}</strong>»: </> : null}
          {datos.totalElements} solicitud{datos.totalElements === 1 ? '' : 'es'}
          <a href="/reintegros" target="_blank" rel="noopener noreferrer" className="tail-icon-action-btn" title="Abrir el formulario público de reintegros">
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
              <th>Solicitante</th>
              <th>Factura / servicio</th>
              <th>Cuenta destino</th>
              <th>Responsable</th>
              <th>Estado</th>
              <th style={{ textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={8}><span className="tail-text-danger">{error}</span></EmptyRow>
            ) : cargando && datos.content.length === 0 ? (
              <EmptyRow colSpan={8}>Cargando solicitudes…</EmptyRow>
            ) : datos.content.length === 0 ? (
              <EmptyRow colSpan={8}>No se encontraron solicitudes de reintegro con los criterios seleccionados.</EmptyRow>
            ) : (
              datos.content.map((item) => {
                const estado = normalizarEstado(item.estado);
                return (
                  <tr key={item.id}>
                    <td>
                      <button type="button" className="tail-radicado-pill" onClick={() => onVerDetalle(item)} title="Ver solicitud">
                        {item.consecutivo}
                      </button>
                    </td>
                    <td className="tail-cell-muted">{formatearFecha(item.fechaRadicacion)}</td>
                    <td>
                      <div className="tail-cell-strong">{item.pagadorNombre}</div>
                      <div className="tail-cell-sub">{item.pagadorTipoDocumento} {item.pagadorNumeroDocumento}</div>
                    </td>
                    <td>
                      <div className="tail-cell-strong">{item.numeroFactura || '—'}</div>
                      <div className="tail-cell-sub">{item.servicioAdquirido || 'Sin servicio indicado'}</div>
                    </td>
                    <td>
                      <div className="tail-cell-strong">{item.banco}</div>
                      <div className="tail-cell-sub">{item.tipoCuenta} · {item.titularNombre}</div>
                    </td>
                    <td>
                      <select
                        value={item.responsableAsignado || SIN_ASIGNAR}
                        onChange={(e) => asignar(item, e.target.value)}
                        className="tail-select-control tail-select-sm"
                        disabled={guardandoId === item.id || !puedeGestionar}
                        title={!puedeGestionar ? 'Su rol no tiene permiso para gestionar reintegros' : undefined}
                        aria-label={`Responsable de ${item.consecutivo}`}
                      >
                        <option value={SIN_ASIGNAR}>{SIN_ASIGNAR}</option>
                        {responsables.map((r) => <option key={r.id} value={r.nombre}>{r.nombre}</option>)}
                        {item.responsableAsignado && item.responsableAsignado !== SIN_ASIGNAR &&
                          !responsables.some((r) => r.nombre === item.responsableAsignado) && (
                          <option value={item.responsableAsignado} disabled>{item.responsableAsignado} (no registrado)</option>
                        )}
                      </select>
                    </td>
                    <td>
                      {estado === 'solucionado' ? (
                        <span className="tail-estado-locked" title="Solucionada: el estado ya no se puede modificar">
                          <Icon name="lock" size={13} /> Solucionado
                        </span>
                      ) : (
                        <select
                          value={estado}
                          onChange={(e) => solicitarCambioEstado(item, e.target.value)}
                          className={`tail-estado-select ${estado.replace(' ', '-')}`}
                          disabled={guardandoId === item.id || !puedeGestionar}
                          title={!puedeGestionar ? 'Su rol no tiene permiso para gestionar reintegros' : undefined}
                          aria-label={`Estado de ${item.consecutivo}`}
                        >
                          {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
                        </select>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="tail-action-btn-group" style={{ justifyContent: 'flex-end' }}>
                        <button type="button" onClick={() => onVerDetalle(item)} className="tail-icon-action-btn" title="Ver solicitud y documentos">
                          <Icon name="eye" size={16} />
                        </button>
                        <a href={`mailto:${item.pagadorCorreo}?subject=${encodeURIComponent(`Solicitud de reintegro ${item.consecutivo}`)}`} className="tail-icon-action-btn primary" title={`Escribir a ${item.pagadorCorreo}`}>
                          <Icon name="mail" size={16} />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {datos.totalPages > 1 && (
        <div className="tail-pagination">
          <span>Página {pagina + 1} de {datos.totalPages}</span>
          <div>
            <button type="button" className="tail-icon-action-btn" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior">
              <Icon name="chevronLeft" size={16} />
            </button>
            <button type="button" className="tail-icon-action-btn" disabled={pagina + 1 >= datos.totalPages} onClick={() => setPagina((p) => p + 1)} aria-label="Página siguiente">
              <Icon name="chevronRight" size={16} />
            </button>
          </div>
        </div>
      )}

      {confirmarSolucion && (
        <ConfirmarModal
          titulo="Marcar como solucionada"
          confirmar="Sí, marcar como solucionada"
          onCancelar={() => setConfirmarSolucion(null)}
          onConfirmar={() => { const item = confirmarSolucion; setConfirmarSolucion(null); cambiarEstado(item, 'solucionado'); }}
        >
          La solicitud de reintegro <strong>{confirmarSolucion.consecutivo}</strong> quedará cerrada como <strong>Solucionada</strong> y
          se avisará al solicitante por correo. Esta acción <strong>no se puede revertir</strong>.
        </ConfirmarModal>
      )}
    </div>
  );
}
