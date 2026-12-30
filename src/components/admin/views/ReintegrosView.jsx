import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import { traerTodo } from '../../../utils/paginas';
import SearchBar from '../layout/SearchBar';
import { BarraFiltros, Filtro } from '../common/Filtros';
import { EmptyRow, FilasCargando } from '../common/Field';
import { NuevaBadge, TiempoReintegroBadge } from '../common/Badges';
import AvisoPendientes from '../common/AvisoPendientes';
import { api } from '../../../services/api';
import { ESTADOS, NUEVAS, SIN_ASIGNAR, esNueva, normalizarEstado } from '../../../constants/pqrsf';
import useResponsables from '../../../hooks/useResponsables';
import useDebounce from '../../../hooks/useDebounce';
import { formatearFecha } from '../../../utils/format';
import { estadosPermitidos, puede, puedeEn } from '../../../utils/permisos';
import SolucionarReintegroModal from '../modals/SolucionarReintegroModal';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { FiltroSede, SelectorSede } from '../common/Sedes';
import useCatalogos from '../../../hooks/useCatalogos';

/**
 * Bandeja de solicitudes de reintegro (formulario público /reintegros).
 * Mismo diseño que la bandeja de PQRSF: filtros, estado y responsable editables y detalle.
 */
export default function ReintegrosView({
  user,
  pendientes,
  nuevas,
  semaforo,
  termino,
  buscador,
  onBuscando,
  onResultados,
  onVerDetalle,
  onNotificar,
  recargarToken,
  onDatosCambiados
}) {
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroResponsable, setFiltroResponsable] = useState('todos');
  const [filtroSede, setFiltroSede] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [guardandoId, setGuardandoId] = useState(null);
  const [solucionando, setSolucionando] = useState(null);

  const terminoDebounced = useDebounce(termino, 300);
  const { responsables } = useResponsables();
  const { sedes } = useCatalogos();

  useEffect(() => setPagina(0), [terminoDebounced, filtroEstado, filtroResponsable, filtroSede]);

  const pedir = useCallback(
    (page, size) =>
      api.listarReintegros({
        estado: filtroEstado === NUEVAS ? 'radicado' : filtroEstado,
        responsable: filtroResponsable,
        sede: filtroSede,
        termino: terminoDebounced.trim(),
        page,
        size
      }),
    [filtroEstado, filtroResponsable, filtroSede, terminoDebounced]
  );

  const cargar = useCallback(async () => {
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      if (filtroEstado === NUEVAS) {
        const todas = (await traerTodo(pedir)).filter(esNueva);
        setDatos({
          content: todas.slice(pagina * TAMANO_PAGINA, (pagina + 1) * TAMANO_PAGINA),
          totalPages: Math.max(1, Math.ceil(todas.length / TAMANO_PAGINA)),
          totalElements: todas.length
        });
        onResultados?.(todas.length);
        return;
      }
      const data = await pedir(pagina, TAMANO_PAGINA);
      setDatos({ content: data?.content || [], totalPages: data?.totalPages || 1, totalElements: data?.totalElements || 0 });
      onResultados?.(data?.totalElements ?? 0);
    } catch (e) {
      setError(e.message);
      setDatos({ content: [], totalPages: 1, totalElements: 0 });
    } finally {
      setCargando(false);
      onBuscando?.(false);
    }
  }, [pedir, filtroEstado, pagina, onBuscando, onResultados]);

  const [exportando, setExportando] = useState(false); // ventana del consolidado

  useEffect(() => {
    cargar();
  }, [cargar, recargarToken]);

  const reemplazarFila = (act) => setDatos((d) => ({ ...d, content: d.content.map((r) => (r.id === act.id ? { ...r, ...act } : r)) }));

  const solicitarCambioEstado = (item, nuevo) => {
    if (normalizarEstado(item.estado) === nuevo) return;
    if (nuevo === 'solucionado') setSolucionando(item);
    else cambiarEstado(item, nuevo);
  };

  const cambiarEstado = async (item, nuevo) => {
    setGuardandoId(item.id);
    try {
      const act = await api.cambiarEstadoReintegro(item.id, nuevo, 'Cambio de estado desde la bandeja de reintegros.');
      reemplazarFila(act);
      onNotificar(
        'exito',
        `${item.consecutivo}: estado actualizado a "${ESTADOS.find((e) => e.value === nuevo)?.label}".${nuevo === 'solucionado' && act.consecutivoRespuesta ? ` Consecutivo de respuesta: ${act.consecutivoRespuesta}.` : ''}`
      );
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

  const asignarSedeFila = async (item, sede) => {
    setGuardandoId(item.id);
    try {
      reemplazarFila(await api.asignarSedeReintegro(item.id, sede));
      onNotificar('exito', sede ? `${item.consecutivo}: asignada a la sede ${sede}.` : `${item.consecutivo}: quedó sin sede.`);
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const hayFiltros = filtroEstado !== 'todos' || filtroResponsable !== 'todos' || filtroSede !== 'todos';

  return (
    <>
      <AvisoPendientes
        pendientes={pendientes}
        nuevas={nuevas}
        semaforo={semaforo}
        viendoNuevas={filtroEstado === NUEVAS}
        onVerNuevas={(ver) => setFiltroEstado(ver ? NUEVAS : 'todos')}
      />
      <div className="tail-table-card tail-filtros-card">
        <BarraFiltros
          buscador={
            buscador && (
              <SearchBar
                value={buscador.valor}
                onChange={buscador.onCambiar}
                buscando={buscador.buscando}
                resultados={buscador.resultados}
                placeholder="Buscar radicado, nombre, documento, correo o factura…"
                ariaLabel="Buscar solicitudes de reintegro"
              />
            )
          }
          acciones={
            <>
              <span>
                <strong>{datos.totalElements}</strong> solicitud{datos.totalElements === 1 ? '' : 'es'}
              </span>
              {puede(user, 'EXPORTAR_REINTEGROS') && (
                <button
                  type="button"
                  className="tail-btn-secondary"
                  onClick={() => setExportando(true)}
                  title="Todos los reintegros de un rango de fechas, en Excel o PDF"
                >
                  <Icon name="download" size={16} /> Exportar consolidado
                </button>
              )}
              <a
                href="/reintegros"
                target="_blank"
                rel="noopener noreferrer"
                className="tail-icon-action-btn"
                title="Abrir el formulario público de reintegros"
              >
                <Icon name="external" size={16} />
              </a>
              <button type="button" className="tail-icon-action-btn" onClick={cargar} title="Recargar">
                <Icon name="refresh" size={16} />
              </button>
            </>
          }
          hayFiltros={hayFiltros}
          onLimpiar={() => {
            setFiltroEstado('todos');
            setFiltroResponsable('todos');
            setFiltroSede('todos');
          }}
        >
          <Filtro label="Estado">
            <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="tail-select-control">
              <option value="todos">Todos los estados</option>
              <option value={NUEVAS}>Nuevas</option>
              {ESTADOS.map((e) => (
                <option key={e.value} value={e.value}>
                  {e.label}
                </option>
              ))}
            </select>
          </Filtro>

          <Filtro label="Sede">
            <FiltroSede user={user} permiso="LISTAR_REINTEGROS" sedes={sedes} value={filtroSede} onChange={setFiltroSede} />
          </Filtro>

          <Filtro label="Responsable">
            <select value={filtroResponsable} onChange={(e) => setFiltroResponsable(e.target.value)} className="tail-select-control">
              <option value="todos">Todos los responsables</option>
              <option value={SIN_ASIGNAR}>{SIN_ASIGNAR}</option>
              {responsables.map((r) => (
                <option key={r.id} value={r.nombre}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </Filtro>
        </BarraFiltros>
      </div>

      <div className="tail-table-card">
        <div className="tail-table-wrapper">
          <table className="tail-modern-table tail-bandeja">
            <thead>
              <tr>
                <th>Radicado</th>
                <th>Fecha</th>
                <th>Solicitante</th>
                <th>Factura / servicio</th>
                <th>Cuenta destino</th>
                <th>Sede</th>
                <th>Responsable</th>
                <th>Estado</th>
                <th>Semáforo</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody className={cargando ? 'tail-loading-fade' : ''}>
              {error ? (
                <EmptyRow colSpan={10}>
                  <span className="tail-text-danger">{error}</span>
                </EmptyRow>
              ) : cargando && datos.content.length === 0 ? (
                <FilasCargando columnas={10} texto="Cargando solicitudes…" />
              ) : datos.content.length === 0 ? (
                <EmptyRow colSpan={10}>No se encontraron solicitudes de reintegro con los criterios seleccionados.</EmptyRow>
              ) : (
                datos.content.map((item) => {
                  const estado = normalizarEstado(item.estado);
                  const permitidos = estadosPermitidos(user, 'REINTEGROS', item.sede).filter((e) => e !== estado);
                  return (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          className="tail-radicado-pill"
                          disabled={!puedeEn(user, 'DETALLE_REINTEGROS', item.sede)}
                          onClick={() => onVerDetalle(item)}
                          title="Ver solicitud"
                        >
                          {item.consecutivo}
                        </button>
                        {item.consecutivoRespuesta && (
                          <div className="tail-cell-sub" title="Consecutivo de la respuesta">
                            Resp. {item.consecutivoRespuesta}
                          </div>
                        )}
                        {item.origen === 'MANUAL' && (
                          <div className="tail-cell-sub" title={`Radicada por ${item.radicadoPorNombre}`}>
                            Radicación manual
                          </div>
                        )}
                      </td>
                      <td className="tail-cell-muted">{formatearFecha(item.fechaRadicacion)}</td>
                      <td>
                        <div className="tail-cell-strong">{item.pagadorNombre}</div>
                        <div className="tail-cell-sub">
                          {item.pagadorTipoDocumento} {item.pagadorNumeroDocumento}
                        </div>
                      </td>
                      <td>
                        <div className="tail-cell-strong">{item.numeroFactura || '—'}</div>
                        <div className="tail-cell-sub">{item.servicioAdquirido || 'Sin servicio indicado'}</div>
                      </td>
                      <td>
                        <div className="tail-cell-strong">{item.banco}</div>
                        <div className="tail-cell-sub">
                          {item.tipoCuenta} · {item.titularNombre}
                        </div>
                      </td>
                      <td>
                        <SelectorSede
                          user={user}
                          permiso="SEDE_REINTEGROS"
                          sedes={sedes}
                          value={item.sede}
                          onChange={(v) => asignarSedeFila(item, v)}
                          disabled={guardandoId === item.id || !puedeEn(user, 'SEDE_REINTEGROS', item.sede)}
                          title={!puedeEn(user, 'SEDE_REINTEGROS', item.sede) ? 'Su rol no tiene permiso para asignar la sede' : undefined}
                          ariaLabel={`Sede de ${item.consecutivo}`}
                        />
                      </td>
                      <td>
                        <select
                          value={item.responsableAsignado || SIN_ASIGNAR}
                          onChange={(e) => asignar(item, e.target.value)}
                          className="tail-select-control tail-select-sm"
                          disabled={guardandoId === item.id || !puedeEn(user, 'RESPONSABLE_REINTEGROS', item.sede)}
                          title={
                            !puedeEn(user, 'RESPONSABLE_REINTEGROS', item.sede)
                              ? 'Su rol no tiene permiso para asignar responsables'
                              : item.responsableAsignado || undefined
                          }
                          aria-label={`Responsable de ${item.consecutivo}`}
                        >
                          <option value={SIN_ASIGNAR}>{SIN_ASIGNAR}</option>
                          {responsables.map((r) => (
                            <option key={r.id} value={r.nombre}>
                              {r.nombre}
                            </option>
                          ))}
                          {item.responsableAsignado &&
                            item.responsableAsignado !== SIN_ASIGNAR &&
                            !responsables.some((r) => r.nombre === item.responsableAsignado) && (
                              <option value={item.responsableAsignado} disabled>
                                {item.responsableAsignado} (no registrado)
                              </option>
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
                            disabled={guardandoId === item.id || !permitidos.length}
                            title={!permitidos.length ? 'Su rol no tiene permiso para cambiar estados' : undefined}
                            aria-label={`Estado de ${item.consecutivo}`}
                          >
                            {ESTADOS.filter((e) => e.value === estado || permitidos.includes(e.value)).map((e) => (
                              <option key={e.value} value={e.value}>
                                {e.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td>
                        <div className="tail-celda-estado">
                          <NuevaBadge solicitud={item} />
                          <TiempoReintegroBadge reintegro={item} />
                        </div>
                      </td>
                      <td>
                        <div className="tail-action-btn-group">
                          <button
                            type="button"
                            onClick={() => onVerDetalle(item)}
                            disabled={!puedeEn(user, 'DETALLE_REINTEGROS', item.sede)}
                            className="tail-icon-action-btn"
                            title="Ver solicitud y documentos"
                          >
                            <Icon name="eye" size={16} />
                          </button>
                          {puedeEn(user, 'ESCRIBIR_REINTEGROS', item.sede) && (
                            <a
                              href={`mailto:${item.pagadorCorreo}?subject=${encodeURIComponent(`Solicitud de reintegro ${item.consecutivo}`)}`}
                              className="tail-icon-action-btn primary"
                              title={`Escribir a ${item.pagadorCorreo}`}
                            >
                              <Icon name="mail" size={16} />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Paginacion pagina={pagina} totalPaginas={datos.totalPages} total={datos.totalElements} onPagina={setPagina} />

        {exportando && (
          <ExportarConsolidadoModal modulo="reintegros" user={user} onNotificar={onNotificar} onClose={() => setExportando(false)} />
        )}

        {solucionando && (
          <SolucionarReintegroModal
            reintegro={solucionando}
            user={user}
            onClose={() => setSolucionando(null)}
            onSolucionado={(act) => {
              setSolucionando(null);
              reemplazarFila(act);
              onNotificar('exito', `${act.consecutivo}: solucionado. Consecutivo de respuesta: ${act.consecutivoRespuesta}.`);
              onDatosCambiados?.();
            }}
          />
        )}
      </div>
    </>
  );
}
