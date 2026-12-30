import React, { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import { traerTodo } from '../../../utils/paginas';
import SearchBar from '../layout/SearchBar';
import { BarraFiltros, Filtro } from '../common/Filtros';
import { EmptyRow, FilasCargando } from '../common/Field';
import { NuevaBadge, RiesgoBadge, SlaBadge, TipoBadge } from '../common/Badges';
import AvisoPendientes from '../common/AvisoPendientes';
import { api } from '../../../services/api';
import { ESTADOS, NUEVAS, SEMAFOROS, SIN_ASIGNAR, esNueva, normalizarEstado } from '../../../constants/pqrsf';
import useResponsables from '../../../hooks/useResponsables';
import useCatalogos from '../../../hooks/useCatalogos';
import { formatearFecha, nombreOrigen, nombrePaciente, datosFaltantes } from '../../../utils/format';
import useDebounce from '../../../hooks/useDebounce';
import { estadosPermitidos, puede, puedeEn, sedesDelUsuario } from '../../../utils/permisos';
import { areasDeSedes } from '../../../utils/areas';
import ConfirmarModal from '../modals/ConfirmarModal';
import CorreosModal from '../modals/CorreosModal';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { FiltroSede, SelectorSede } from '../common/Sedes';

/**
 * Bandeja de gestión de PQRSF.
 * - Búsqueda en tiempo real (servidor) con el buscador que está junto a los filtros.
 * - Estado editable desde la tabla (lista desplegable).
 * - Semáforo automático calculado por el backend según el nivel de riesgo.
 */
export default function PqrsfView({
  user,
  pendientes,
  nuevas,
  semaforo,
  termino,
  buscador,
  filtroSla,
  onFiltroSlaChange,
  onBuscando,
  onResultados,
  onVerDetalle,
  onResponder,
  onNotificar,
  recargarToken,
  onDatosCambiados
}) {
  const [confirmarSolucion, setConfirmarSolucion] = useState(null); // item a marcar como solucionado
  const [exportando, setExportando] = useState(false); // ventana del consolidado
  const [verCorreos, setVerCorreos] = useState(false); // sala de espera de las que llegan por correo; 'importar': subir un correo de Gmail
  const [enEspera, setEnEspera] = useState(0);
  const esperaPrevia = useRef(null);
  const correosAbiertos = useRef(false);
  correosAbiertos.current = Boolean(verCorreos);
  const puedeEspera = puede(user, 'ESPERA_CORREOS');
  const puedeCorreos = puedeEspera || puede(user, 'CANCELADAS_CORREOS');
  const contarCorreos = useCallback(() => {
    if (!puedeEspera) return;
    api.correosPendientes().then(
      (total) => {
        const llegaron = esperaPrevia.current === null ? 0 : total - esperaPrevia.current;
        esperaPrevia.current = total;
        setEnEspera(total);
        // Con la ventana abierta, el número también sube por lo que hace el propio usuario
        if (llegaron > 0 && !correosAbiertos.current) {
          onNotificar?.('exito', llegaron === 1 ? 'Llegó 1 correo por revisar.' : `Llegaron ${llegaron} correos por revisar.`);
        }
      },
      () => {}
    );
  }, [puedeEspera, onNotificar]);
  useEffect(() => {
    contarCorreos();
    const reloj = setInterval(contarCorreos, 60000);
    return () => clearInterval(reloj);
  }, [contarCorreos, recargarToken]);
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroResponsable, setFiltroResponsable] = useState('todos');
  const [filtroArea, setFiltroArea] = useState('todos');
  const [filtroSede, setFiltroSede] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [guardandoId, setGuardandoId] = useState(null);

  const terminoDebounced = useDebounce(termino, 300);
  const { responsables } = useResponsables();
  const { areas, sedes } = useCatalogos();
  // Filtro de área: las de la sede filtrada, o las de todas las sedes que ve el usuario
  const areasFiltro = areasDeSedes(
    areas,
    ['todos', 'sin-sede'].includes(filtroSede) ? sedesDelUsuario(user, sedes, 'LISTAR_PQRSF') : filtroSede
  );
  const cambiarFiltroSede = (sede) => {
    setFiltroSede(sede);
    const conservar =
      ['todos', 'sin-area'].includes(filtroArea) ||
      ['todos', 'sin-sede'].includes(sede) ||
      areasDeSedes(areas, sede).some((a) => a.nombre === filtroArea);
    if (!conservar) setFiltroArea('todos');
  };

  // Volver a la primera página cuando cambian los filtros
  useEffect(() => setPagina(0), [terminoDebounced, filtroEstado, filtroResponsable, filtroArea, filtroSede, filtroSla]);

  const cargar = useCallback(async () => {
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      const pedir = (page, size) =>
        api.listarPqrsf({
          estado: filtroEstado === NUEVAS ? 'radicado' : filtroEstado,
          responsable: filtroResponsable,
          area: filtroArea,
          sede: filtroSede,
          termino: terminoDebounced.trim(),
          page,
          size
        });
      if (filtroSla !== 'todos' || filtroEstado === NUEVAS) {
        // El semáforo lo calcula el servidor al vuelo y no se puede filtrar allá: se filtra sobre todas las solicitudes
        const todas = (await traerTodo(pedir)).filter(
          (p) => (filtroSla === 'todos' || (p.nivelSemaforo || '').toLowerCase() === filtroSla) && (filtroEstado !== NUEVAS || esNueva(p))
        );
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
  }, [filtroEstado, filtroResponsable, filtroArea, filtroSede, filtroSla, terminoDebounced, pagina, onBuscando, onResultados]);

  useEffect(() => {
    cargar();
  }, [cargar, recargarToken]);

  const filas = datos.content;

  const reemplazarFila = (actualizada) =>
    setDatos((d) => ({ ...d, content: d.content.map((p) => (p.id === actualizada.id ? actualizada : p)) }));

  /** Solucionado es definitivo: se pide confirmación antes de aplicarlo. */
  const solicitarCambioEstado = (item, nuevoEstado) => {
    if (normalizarEstado(item.estado) === nuevoEstado) return;
    if (nuevoEstado === 'solucionado') setConfirmarSolucion(item);
    else cambiarEstado(item, nuevoEstado);
  };

  const cambiarEstado = async (item, nuevoEstado) => {
    if (normalizarEstado(item.estado) === nuevoEstado) return;
    setGuardandoId(item.id);
    try {
      const act = await api.cambiarEstado(item.id, nuevoEstado, 'Cambio de estado desde la bandeja de gestión.');
      reemplazarFila(act);
      onNotificar(
        'exito',
        `${item.consecutivo}: estado actualizado a "${ESTADOS.find((e) => e.value === nuevoEstado)?.label}".${nuevoEstado === 'solucionado' && act.consecutivoRespuesta ? ` Consecutivo de respuesta: ${act.consecutivoRespuesta}.` : ''}`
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
      const act = await api.asignarResponsable(item.id, responsable, 'Asignado desde la bandeja de gestión.');
      reemplazarFila(act);
      onNotificar(
        'exito',
        `${item.consecutivo}: asignada a ${responsable}.${responsable !== 'Sin asignar' && responsable !== item.responsableAsignado && act.estado !== 'solucionado' ? ' Se le avisa por correo.' : ''}`
      );
      onDatosCambiados?.();
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const asignarAreaFila = async (item, area) => {
    setGuardandoId(item.id);
    try {
      const act = await api.asignarArea(item.id, area);
      reemplazarFila(act);
      onNotificar('exito', area ? `${item.consecutivo}: asignada al área ${area}.` : `${item.consecutivo}: se quitó el área.`);
      onDatosCambiados?.();
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const asignarSedeFila = async (item, sede) => {
    setGuardandoId(item.id);
    try {
      const act = await api.asignarSede(item.id, sede);
      reemplazarFila(act);
      const sinArea = item.area && !act.area ? ` El área ${item.area} no pertenece a esa sede: asigne una nueva.` : '';
      onNotificar('exito', sede ? `${item.consecutivo}: asignada a la sede ${sede}.${sinArea}` : `${item.consecutivo}: quedó sin sede.`);
      onDatosCambiados?.();
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const hayFiltros =
    filtroEstado !== 'todos' || filtroResponsable !== 'todos' || filtroArea !== 'todos' || filtroSede !== 'todos' || filtroSla !== 'todos';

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
                placeholder="Buscar radicado, paciente, documento, correo o responsable…"
                ariaLabel="Buscar solicitudes PQRSF"
              />
            )
          }
          acciones={
            <>
              <span>
                <strong>{datos.totalElements}</strong> solicitud
                {datos.totalElements === 1 ? '' : 'es'}
              </span>
              {puedeEspera && puede(user, 'IMPORTAR_CORREOS') && (
                <button
                  type="button"
                  className="tail-btn-secondary"
                  onClick={() => setVerCorreos('importar')}
                  title="Suba o pegue un correo de Gmail y se genera la PQRSF"
                >
                  <Icon name="refresh" size={16} /> Correo a PQRSF
                </button>
              )}
              {puedeCorreos && (
                <button
                  type="button"
                  className={`tail-btn-secondary${enEspera > 0 ? ' tail-btn-atencion tono-amarillo' : ''}`}
                  onClick={() => setVerCorreos(true)}
                  title={
                    enEspera > 0
                      ? `${enEspera} ${enEspera === 1 ? 'correo espera' : 'correos esperan'} su decisión`
                      : 'PQRSF que llegaron por correo y esperan su decisión'
                  }
                >
                  <Icon name="mail" size={16} /> Radicadas por correo
                  {enEspera > 0 && <span className="tail-tab-count">{enEspera}</span>}
                </button>
              )}
              {puede(user, 'EXPORTAR_PQRSF') && (
                <button
                  type="button"
                  className="tail-btn-secondary"
                  onClick={() => setExportando(true)}
                  title="Todas las PQRSF de un rango de fechas, en Excel o PDF"
                >
                  <Icon name="download" size={16} /> Exportar consolidado
                </button>
              )}
              <button type="button" className="tail-icon-action-btn" onClick={cargar} title="Recargar">
                <Icon name="refresh" size={16} />
              </button>
            </>
          }
          hayFiltros={hayFiltros}
          onLimpiar={() => {
            setFiltroEstado('todos');
            setFiltroResponsable('todos');
            setFiltroArea('todos');
            setFiltroSede('todos');
            onFiltroSlaChange('todos');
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

          <Filtro label="Semáforo">
            <select value={filtroSla} onChange={(e) => onFiltroSlaChange(e.target.value)} className="tail-select-control">
              <option value="todos">Todos</option>
              {SEMAFOROS.map((s) => (
                <option key={s.value} value={s.value.toLowerCase()}>
                  {s.label}
                </option>
              ))}
            </select>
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

          <Filtro label="Sede">
            <FiltroSede user={user} permiso="LISTAR_PQRSF" sedes={sedes} value={filtroSede} onChange={cambiarFiltroSede} />
          </Filtro>

          <Filtro label="Área">
            <select value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)} className="tail-select-control">
              <option value="todos">Todas las áreas</option>
              <option value="sin-area">Sin área</option>
              {areasFiltro.map((a) => (
                <option key={a.id} value={a.nombre}>
                  {a.nombre}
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
                <th>Paciente</th>
                <th>Tipo y riesgo</th>
                <th>Sede</th>
                <th>Área</th>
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
              ) : filas.length === 0 ? (
                <EmptyRow colSpan={10}>No se encontraron solicitudes con los criterios seleccionados.</EmptyRow>
              ) : (
                filas.map((item) => {
                  const estado = normalizarEstado(item.estado);
                  const permitidos = estadosPermitidos(user, 'PQRSF', item.sede).filter((e) => e !== estado);
                  const areasSede = areasDeSedes(areas, item.sede);
                  return (
                    <tr key={item.id} className={item.nivelSemaforo === 'ROJO' ? 'row-danger' : ''}>
                      <td>
                        <button
                          type="button"
                          className="tail-radicado-pill"
                          onClick={() => onVerDetalle(item)}
                          disabled={!puedeEn(user, 'DETALLE_PQRSF', item.sede)}
                          title="Ver vista preliminar"
                        >
                          {item.consecutivo}
                        </button>
                        {item.consecutivoRespuesta && (
                          <div className="tail-cell-sub" title="Consecutivo de la respuesta">
                            Resp. {item.consecutivoRespuesta}
                          </div>
                        )}
                        {item.enteControl && (
                          <div
                            className="tail-cell-sub"
                            title={`${item.enteControl} · ${item.origen === 'CORREO' ? `llegó del correo ${item.famEmail}` : `radicada por ${item.radicadoPorNombre}`}`}
                          >
                            {nombreOrigen(item)}
                            {datosFaltantes(item) > 0 && ' · faltan datos'}
                          </div>
                        )}
                        {item.origen === 'MANUAL' && !item.enteControl && (
                          <div className="tail-cell-sub" title={`Radicada por ${item.radicadoPorNombre}`}>
                            Radicación manual
                          </div>
                        )}
                        {item.origen === 'CORREO' && !item.enteControl && (
                          <div className="tail-cell-sub" title={`Llegó del correo ${item.famEmail}`}>
                            Por correo{datosFaltantes(item) > 0 && ' · faltan datos'}
                          </div>
                        )}
                      </td>
                      <td className="tail-cell-muted">{formatearFecha(item.fechaRadicacion)}</td>
                      <td>
                        <div className="tail-cell-strong">{nombrePaciente(item)}</div>
                        <div className="tail-cell-sub">
                          {item.pacTipoDocumento} {item.pacNumeroDocumento}
                        </div>
                      </td>
                      <td>
                        <div className="tail-cell-stack">
                          <TipoBadge tipo={item.tipoSolicitud} />
                          <RiesgoBadge pqrsf={item} />
                        </div>
                      </td>
                      <td>
                        <SelectorSede
                          user={user}
                          permiso="SEDE_PQRSF"
                          sedes={sedes}
                          value={item.sede}
                          onChange={(v) => asignarSedeFila(item, v)}
                          disabled={guardandoId === item.id || !puedeEn(user, 'SEDE_PQRSF', item.sede)}
                          title={!puedeEn(user, 'SEDE_PQRSF', item.sede) ? 'Su rol no tiene permiso para asignar la sede' : undefined}
                          ariaLabel={`Sede de ${item.consecutivo}`}
                        />
                      </td>
                      <td>
                        <select
                          value={item.area || ''}
                          onChange={(e) => asignarAreaFila(item, e.target.value)}
                          className="tail-select-control tail-select-sm"
                          disabled={guardandoId === item.id || !puedeEn(user, 'AREA_PQRSF', item.sede)}
                          title={
                            !puedeEn(user, 'AREA_PQRSF', item.sede) ? 'Su rol no tiene permiso para asignar áreas' : item.area || undefined
                          }
                          aria-label={`Área de ${item.consecutivo}`}
                        >
                          <option value="">Sin área</option>
                          {areasSede.map((a) => (
                            <option key={a.id} value={a.nombre}>
                              {a.nombre}
                            </option>
                          ))}
                          {item.area && !areasSede.some((a) => a.nombre === item.area) && (
                            <option value={item.area} disabled>
                              {item.area} (no disponible)
                            </option>
                          )}
                        </select>
                      </td>
                      <td>
                        <select
                          value={item.responsableAsignado || SIN_ASIGNAR}
                          onChange={(e) => asignar(item, e.target.value)}
                          className="tail-select-control tail-select-sm"
                          disabled={guardandoId === item.id || !puedeEn(user, 'RESPONSABLE_PQRSF', item.sede)}
                          title={
                            !puedeEn(user, 'RESPONSABLE_PQRSF', item.sede)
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
                          {/* Asignaciones antiguas a nombres que ya no son usuarios: se muestran pero no se pueden elegir */}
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
                          <SlaBadge pqrsf={item} />
                        </div>
                      </td>
                      <td>
                        <div className="tail-action-btn-group">
                          <button
                            type="button"
                            onClick={() => onVerDetalle(item)}
                            disabled={!puedeEn(user, 'DETALLE_PQRSF', item.sede)}
                            className="tail-icon-action-btn"
                            title="Vista preliminar de la solicitud"
                          >
                            <Icon name="eye" size={16} />
                          </button>
                          {puedeEn(user, 'RESPONDER_CORREO', item.sede) && (
                            <button
                              type="button"
                              onClick={() => onResponder(item)}
                              className="tail-icon-action-btn primary"
                              title="Responder por correo"
                            >
                              <Icon name="mail" size={16} />
                            </button>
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

        {verCorreos && (
          <CorreosModal
            user={user}
            importar={verCorreos === 'importar'}
            onClose={() => setVerCorreos(false)}
            onNotificar={onNotificar}
            onCambio={() => {
              contarCorreos();
              cargar();
              onDatosCambiados?.();
            }}
          />
        )}

        {exportando && (
          <ExportarConsolidadoModal modulo="pqrsf" user={user} onNotificar={onNotificar} onClose={() => setExportando(false)} />
        )}

        {confirmarSolucion && (
          <ConfirmarModal
            titulo="Marcar como solucionada"
            confirmar="Sí, marcar como solucionada"
            onCancelar={() => setConfirmarSolucion(null)}
            onConfirmar={() => {
              const item = confirmarSolucion;
              setConfirmarSolucion(null);
              cambiarEstado(item, 'solucionado');
            }}
          >
            La solicitud <strong>{confirmarSolucion.consecutivo}</strong> quedará cerrada como <strong>Solucionada</strong>. Esta acción
            queda en la trazabilidad y <strong>no se puede revertir</strong>: el estado ya no podrá cambiarse. Se le asignará el siguiente
            consecutivo de respuesta.
          </ConfirmarModal>
        )}
      </div>
    </>
  );
}
