import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import SearchBar from '../layout/SearchBar';
import AvisoPendientes from '../common/AvisoPendientes';
import { BarraFiltros, Filtro } from '../common/Filtros';
import { EmptyRow, FilasCargando } from '../common/Field';
import { NuevaBadge, SlaBadge } from '../common/Badges';
import { FiltroSede, SelectorSede } from '../common/Sedes';
import ComoFuncionaTutelasModal from '../modals/ComoFuncionaTutelasModal';
import AgregarTutelaModal from '../modals/AgregarTutelaModal';
import EsperaTutelasModal from '../modals/EsperaTutelasModal';
import SolucionarTutelaModal from '../modals/SolucionarTutelaModal';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { api } from '../../../services/api';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import { ESTADOS, NUEVAS, SIN_ASIGNAR, esNueva, estadoLabel } from '../../../constants/pqrsf';
import { CLASES, PLAZOS, numeroProceso } from '../../../constants/tutelas';
import { useTiposTutela } from '../../../hooks/useTutelas';
import useCatalogos from '../../../hooks/useCatalogos';
import useDebounce from '../../../hooks/useDebounce';
import useResponsables from '../../../hooks/useResponsables';
import { formatearFechaHora } from '../../../utils/format';
import { traerTodo } from '../../../utils/paginas';
import { estadosPermitidos, puede, puedeEn } from '../../../utils/permisos';

const SIN_FILTROS = { estado: 'todos', clase: 'todos', tipo: '', plazo: 'todos', sede: 'todos', responsable: 'todos' };

/** Tutelas: bandeja de lo radicado, sala de espera de lo que llega por correo y registro de nuevas. */
export default function TutelasView({
  user,
  stats,
  enEspera,
  termino,
  buscador,
  onBuscando,
  onResultados,
  onVerDetalle,
  detalleAbierto,
  onNotificar,
  recargarToken,
  onDatosCambiados
}) {
  const [filtros, setFiltros] = useState(SIN_FILTROS);
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [guardandoId, setGuardandoId] = useState(null);
  const [ventana, setVentana] = useState(null); // agregar | exportar | ayuda
  const [verEspera, setVerEspera] = useState(false);
  const [solucionando, setSolucionando] = useState(null);

  const terminoDebounced = useDebounce(termino, 300);
  const { tipos } = useTiposTutela();
  const { responsables } = useResponsables();
  const { sedes } = useCatalogos();
  const conBandeja = puede(user, 'LISTAR_TUTELAS');
  const conEspera = puede(user, 'ESPERA_TUTELAS');
  const puedeAgregar = puede(user, 'RADICAR_TUTELAS');

  const filtrar = (cambios) => setFiltros((f) => ({ ...f, ...cambios }));
  useEffect(() => setPagina(0), [terminoDebounced, filtros]);

  const pedir = useCallback(
    (page, size) =>
      api.listarTutelas({
        ...filtros,
        estado: filtros.estado === NUEVAS ? 'radicado' : filtros.estado,
        termino: terminoDebounced.trim(),
        page,
        size
      }),
    [filtros, terminoDebounced]
  );

  const cargar = useCallback(async () => {
    if (!conBandeja) return;
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      if (filtros.estado === NUEVAS) {
        const todas = (await traerTodo(pedir)).filter(esNueva);
        setDatos({
          content: todas.slice(pagina * TAMANO_PAGINA, (pagina + 1) * TAMANO_PAGINA),
          totalPages: Math.max(1, Math.ceil(todas.length / TAMANO_PAGINA)),
          totalElements: todas.length
        });
        onResultados?.(todas.length);
        return;
      }
      const d = await pedir(pagina, TAMANO_PAGINA);
      setDatos({ content: d?.content || [], totalPages: d?.totalPages || 1, totalElements: d?.totalElements || 0 });
      onResultados?.(d?.totalElements ?? 0);
    } catch (e) {
      setError(e.message);
      setDatos({ content: [], totalPages: 1, totalElements: 0 });
    } finally {
      setCargando(false);
      onBuscando?.(false);
    }
  }, [conBandeja, pedir, filtros.estado, pagina, onBuscando, onResultados]);

  useEffect(() => {
    cargar();
  }, [cargar, recargarToken]);

  const cambiar = async (item, accion, mensaje) => {
    setGuardandoId(item.id);
    try {
      const act = await accion();
      setDatos((d) => ({ ...d, content: d.content.map((t) => (t.id === act.id ? { ...t, ...act } : t)) }));
      onNotificar('exito', `${item.consecutivo}: ${mensaje}`);
      onDatosCambiados?.();
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardandoId(null);
    }
  };

  const cambiarEstado = (item, nuevo) =>
    nuevo === 'solucionado'
      ? setSolucionando(item)
      : cambiar(item, () => api.cambiarEstadoTutela(item.id, nuevo), `estado actualizado a "${estadoLabel(nuevo)}".`);

  const agregada = (t) => {
    setVentana(null);
    onDatosCambiados?.();
    if (t.consecutivo) onNotificar('exito', `Radicada con el número ${t.consecutivo}. Vence el ${formatearFechaHora(t.fechaLimite)}`);
    else {
      onNotificar('exito', 'Quedó en la sala de espera. El término ya está corriendo.');
      if (conEspera) setVerEspera(true);
    }
    cargar();
  };

  const hayFiltros = Object.keys(SIN_FILTROS).some((k) => filtros[k] !== SIN_FILTROS[k]);

  const botones = (
    <>
      {puedeAgregar && (
        <button
          type="button"
          className="tail-btn-secondary"
          onClick={() => setVentana('agregar')}
          title="Pegue o suba el correo, o regístrela a mano"
        >
          <Icon name="plus" size={16} /> Agregar tutela
        </button>
      )}
      {conEspera && (
        <button
          type="button"
          className={`tail-btn-secondary${enEspera > 0 ? ' tail-btn-atencion tono-amarillo' : ''}`}
          onClick={() => setVerEspera(true)}
          title={enEspera > 0 ? `${enEspera} por revisar` : 'Lo que llegó por correo y espera su decisión'}
        >
          <Icon name="mail" size={16} /> Sala de espera
          {enEspera > 0 && <span className="tail-tab-count">{enEspera}</span>}
        </button>
      )}
      <button
        type="button"
        className="tail-btn-secondary"
        onClick={() => setVentana('ayuda')}
        title="El paso a paso y los términos para responder"
      >
        <Icon name="file" size={16} /> Cómo funciona
      </button>
    </>
  );

  return (
    <>
      {conBandeja ? (
        <>
          <AvisoPendientes
            pendientes={stats?.pendientes}
            nuevas={stats?.nuevos}
            semaforo={stats}
            viendoNuevas={filtros.estado === NUEVAS}
            onVerNuevas={(ver) => filtrar({ estado: ver ? NUEVAS : 'todos' })}
          />
          <div className="tail-table-card tail-filtros-card">
            <BarraFiltros
              buscador={
                <SearchBar
                  value={buscador.valor}
                  onChange={buscador.onCambiar}
                  buscando={buscador.buscando}
                  resultados={buscador.resultados}
                  placeholder="Buscar radicado, proceso, juzgado, accionante o paciente…"
                  ariaLabel="Buscar tutelas"
                />
              }
              acciones={
                <>
                  <span>
                    <strong>{datos.totalElements}</strong> solicitud{datos.totalElements === 1 ? '' : 'es'}
                  </span>
                  {botones}
                  {puede(user, 'EXPORTAR_TUTELAS') && (
                    <button
                      type="button"
                      className="tail-btn-secondary"
                      onClick={() => setVentana('exportar')}
                      title="Todas las de un rango de fechas, en Excel o PDF"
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
              onLimpiar={() => setFiltros(SIN_FILTROS)}
            >
              <Filtro label="Estado">
                <select value={filtros.estado} onChange={(e) => filtrar({ estado: e.target.value })} className="tail-select-control">
                  <option value="todos">Todos los estados</option>
                  <option value={NUEVAS}>Nuevas</option>
                  {ESTADOS.map((e) => (
                    <option key={e.value} value={e.value}>
                      {e.label}
                    </option>
                  ))}
                </select>
              </Filtro>
              <Filtro label="Plazo">
                <select value={filtros.plazo} onChange={(e) => filtrar({ plazo: e.target.value })} className="tail-select-control">
                  <option value="todos">Todos los plazos</option>
                  {PLAZOS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Filtro>
              <Filtro label="Tipo">
                <select value={filtros.tipo} onChange={(e) => filtrar({ tipo: e.target.value })} className="tail-select-control">
                  <option value="">Todos los tipos</option>
                  {CLASES.map((c) => (
                    <optgroup key={c.value} label={c.label}>
                      {tipos
                        .filter((t) => t.clase === c.value)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nombre}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </Filtro>
              <Filtro label="Sede">
                <FiltroSede
                  user={user}
                  permiso="LISTAR_TUTELAS"
                  sedes={sedes}
                  value={filtros.sede}
                  onChange={(sede) => filtrar({ sede })}
                />
              </Filtro>
              <Filtro label="Responsable">
                <select
                  value={filtros.responsable}
                  onChange={(e) => filtrar({ responsable: e.target.value })}
                  className="tail-select-control"
                >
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
                    <th>Tipo y juzgado</th>
                    <th>Accionante</th>
                    <th>Sede</th>
                    <th>Responsable</th>
                    <th>Estado</th>
                    <th>Vence</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody className={cargando ? 'tail-loading-fade' : ''}>
                  {error ? (
                    <EmptyRow colSpan={8}>
                      <span className="tail-text-danger">{error}</span>
                    </EmptyRow>
                  ) : cargando && !datos.content.length ? (
                    <FilasCargando columnas={8} texto="Cargando tutelas…" />
                  ) : !datos.content.length ? (
                    <EmptyRow colSpan={8}>
                      {hayFiltros || terminoDebounced ? 'No hay resultados con esa búsqueda o filtro.' : 'Aún no hay tutelas radicadas.'}
                    </EmptyRow>
                  ) : (
                    datos.content.map((t) => {
                      const permitidos = estadosPermitidos(user, 'TUTELAS', t.sede).filter((e) => e !== t.estado);
                      const abre = puedeEn(user, 'DETALLE_TUTELAS', t.sede);
                      const guardando = guardandoId === t.id;
                      return (
                        <tr key={t.id} className={t.nivelSemaforo === 'ROJO' ? 'row-danger' : ''}>
                          <td>
                            <button
                              type="button"
                              className="tail-radicado-pill"
                              disabled={!abre}
                              onClick={() => onVerDetalle(t)}
                              title="Ver los datos"
                            >
                              {t.consecutivo}
                            </button>
                            {t.consecutivoRespuesta && (
                              <div className="tail-cell-sub" title="Consecutivo de la respuesta">
                                Resp. {t.consecutivoRespuesta}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="tail-tipo-pill">{t.tipo}</span>
                            <div className="tail-cell-strong">{t.entidad}</div>
                            <div className="tail-cell-sub">{numeroProceso(t.radicadoExterno)}</div>
                          </td>
                          <td>
                            <div className="tail-cell-strong">{t.accionante || '—'}</div>
                            {t.afectado && <div className="tail-cell-sub">Paciente: {t.afectado}</div>}
                          </td>
                          <td>
                            <SelectorSede
                              user={user}
                              permiso="SEDE_TUTELAS"
                              sedes={sedes}
                              value={t.sede}
                              onChange={(v) =>
                                cambiar(t, () => api.asignarSedeTutela(t.id, v), v ? `asignada a la sede ${v}.` : 'quedó sin sede.')
                              }
                              disabled={guardando || !puedeEn(user, 'SEDE_TUTELAS', t.sede)}
                              title={!puedeEn(user, 'SEDE_TUTELAS', t.sede) ? 'Su rol no tiene permiso para asignar la sede' : undefined}
                              ariaLabel={`Sede de ${t.consecutivo}`}
                            />
                          </td>
                          <td>
                            <select
                              value={t.responsableAsignado || SIN_ASIGNAR}
                              onChange={(e) =>
                                cambiar(t, () => api.asignarResponsableTutela(t.id, e.target.value), `asignada a ${e.target.value}.`)
                              }
                              className="tail-select-control tail-select-sm"
                              disabled={guardando || !puedeEn(user, 'RESPONSABLE_TUTELAS', t.sede)}
                              title={t.responsableAsignado || undefined}
                              aria-label={`Responsable de ${t.consecutivo}`}
                            >
                              <option value={SIN_ASIGNAR}>{SIN_ASIGNAR}</option>
                              {responsables.map((r) => (
                                <option key={r.id} value={r.nombre}>
                                  {r.nombre}
                                </option>
                              ))}
                              {t.responsableAsignado &&
                                t.responsableAsignado !== SIN_ASIGNAR &&
                                !responsables.some((r) => r.nombre === t.responsableAsignado) && (
                                  <option value={t.responsableAsignado} disabled>
                                    {t.responsableAsignado} (no registrado)
                                  </option>
                                )}
                            </select>
                          </td>
                          <td>
                            {t.estado === 'solucionado' ? (
                              <span className="tail-estado-locked" title="Solucionada: el estado ya no se puede modificar">
                                <Icon name="lock" size={13} /> Solucionado
                              </span>
                            ) : (
                              <select
                                value={t.estado}
                                onChange={(e) => cambiarEstado(t, e.target.value)}
                                className={`tail-estado-select ${t.estado.replace(' ', '-')}`}
                                disabled={guardando || !permitidos.length}
                                title={!permitidos.length ? 'Su rol no tiene permiso para cambiar estados' : undefined}
                                aria-label={`Estado de ${t.consecutivo}`}
                              >
                                {ESTADOS.filter((e) => e.value === t.estado || permitidos.includes(e.value)).map((e) => (
                                  <option key={e.value} value={e.value}>
                                    {e.label}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td>
                            <div className="tail-celda-estado">
                              <NuevaBadge solicitud={t} />
                              <SlaBadge pqrsf={t} />
                              {t.estado !== 'solucionado' && (
                                <span className="tail-cell-sub" title={`Notificada el ${formatearFechaHora(t.fechaRecepcion)}`}>
                                  {formatearFechaHora(t.fechaLimite)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="tail-action-btn-group">
                              <button
                                type="button"
                                onClick={() => onVerDetalle(t)}
                                disabled={!abre}
                                className="tail-icon-action-btn"
                                title="Ver los datos y documentos"
                              >
                                <Icon name="eye" size={16} />
                              </button>
                              {t.estado !== 'solucionado' && puedeEn(user, 'SOLUCIONADO_TUTELAS', t.sede) && (
                                <button
                                  type="button"
                                  onClick={() => setSolucionando(t)}
                                  className="tail-icon-action-btn primary"
                                  title="Responder"
                                >
                                  <Icon name="send" size={16} />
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
          </div>
        </>
      ) : (
        <div className="tail-table-card tail-chart-empty">
          <p>Su rol no ve la bandeja de tutelas.</p>
          <div className="tail-action-btn-group">{botones}</div>
        </div>
      )}

      {verEspera && (
        <EsperaTutelasModal
          onVerDetalle={onVerDetalle}
          onAgregar={puedeAgregar ? () => setVentana('agregar') : null}
          detalleAbierto={detalleAbierto || ventana === 'agregar'}
          recargarToken={recargarToken}
          onClose={() => setVerEspera(false)}
        />
      )}
      {ventana === 'agregar' && <AgregarTutelaModal user={user} onClose={() => setVentana(null)} onAgregada={agregada} />}
      {ventana === 'ayuda' && <ComoFuncionaTutelasModal onClose={() => setVentana(null)} />}
      {ventana === 'exportar' && (
        <ExportarConsolidadoModal modulo="tutelas" user={user} onNotificar={onNotificar} onClose={() => setVentana(null)} />
      )}
      {solucionando && (
        <SolucionarTutelaModal
          tutela={solucionando}
          user={user}
          onClose={() => setSolucionando(null)}
          onSolucionada={(act) => {
            setSolucionando(null);
            onNotificar('exito', `${act.consecutivo}: solucionada. Consecutivo de respuesta: ${act.consecutivoRespuesta}.`);
            onDatosCambiados?.();
            cargar();
          }}
        />
      )}
    </>
  );
}
