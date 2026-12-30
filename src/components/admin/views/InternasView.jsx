import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import NumeroSalida from '../common/NumeroSalida';
import SearchBar from '../layout/SearchBar';
import { BarraFiltros, Filtro } from '../common/Filtros';
import { EmptyRow, FilasCargando } from '../common/Field';
import { FiltroSede } from '../common/Sedes';
import SolicitudInternaModal from '../modals/SolicitudInternaModal';
import DetalleInternaModal from '../modals/DetalleInternaModal';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import { api } from '../../../services/api';
import useDebounce from '../../../hooks/useDebounce';
import useSedes from '../../../hooks/useSedes';
import useSeriesSalida from '../../../hooks/useSeriesSalida';
import { formatearFechaHora } from '../../../utils/format';
import { puede, puedeEn, sedesDelUsuario } from '../../../utils/permisos';

const TIPOS = {
  INTERNA: 'Solicitud interna',
  PQRSF: 'Respuesta de PQRSF',
  REINTEGRO: 'Respuesta de reintegro',
  TUTELA: 'Respuesta de tutela'
};

/**
 * Solicitudes internas: lo que la IPS les solicita por correo a otras entidades. Comparten consecutivo (CH-AAAA-0001) con las
 * respuestas de PQRSF, tutelas y reintegros; con el permiso del registro se ven todos los números entregados, en orden.
 */
export default function InternasView({ user, termino, buscador, onBuscando, onResultados, onNotificar }) {
  const [tipo, setTipo] = useState('INTERNA');
  const [sede, setSede] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [vuelta, setVuelta] = useState(0); // al enviar una, el número siguiente cambia

  const terminoDebounced = useDebounce(termino || '', 300);
  const { sedes } = useSedes();
  const series = useSeriesSalida(vuelta);
  const verRegistro = puede(user, 'REGISTRO_INTERNAS');
  const sedesEnvio = sedesDelUsuario(user, sedes, 'CREAR_INTERNAS');

  useEffect(() => setPagina(0), [terminoDebounced, tipo, sede]);

  const cargar = useCallback(async () => {
    setCargando(true);
    onBuscando?.(true);
    setError('');
    try {
      const r = await api.listarInternas({ tipo, sede, termino: terminoDebounced.trim(), page: pagina, size: TAMANO_PAGINA });
      setDatos({ content: r?.content || [], totalPages: r?.totalPages || 1, totalElements: r?.totalElements || 0 });
      onResultados?.(r?.totalElements ?? 0);
    } catch (e) {
      setError(e.message);
      setDatos({ content: [], totalPages: 1, totalElements: 0 });
    } finally {
      setCargando(false);
      onBuscando?.(false);
    }
  }, [tipo, sede, terminoDebounced, pagina, onBuscando, onResultados]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const enviada = (s) => {
    setCreando(false);
    onNotificar(
      'exito',
      s.enviado
        ? `Solicitud ${s.consecutivo} enviada a ${s.correoDestino}.`
        : `Solicitud ${s.consecutivo} registrada, pero el correo no salió: el correo del sistema está apagado.`
    );
    setVuelta((n) => n + 1);
    if (pagina) setPagina(0);
    else cargar();
  };

  return (
    <>
      <div className="tail-table-card tail-internas-cabecera">
        <NumeroSalida serie={series[0]} etiqueta="Próximo consecutivo" />
        <p>Las solicitudes internas y las respuestas de PQRSF y reintegros usan la misma numeración, en el orden en que salen.</p>
        {puede(user, 'CREAR_INTERNAS') && (
          <button
            type="button"
            className="tail-btn-primary"
            onClick={() => setCreando(true)}
            disabled={!sedesEnvio.length}
            title={sedesEnvio.length ? undefined : 'Su usuario no tiene una sede asignada'}
          >
            <Icon name="plus" size={16} /> Nueva solicitud interna
          </button>
        )}
      </div>

      <div className="tail-table-card tail-filtros-card">
        <BarraFiltros
          buscador={
            buscador && (
              <SearchBar
                value={buscador.valor}
                onChange={buscador.onCambiar}
                buscando={buscador.buscando}
                resultados={buscador.resultados}
                placeholder="Buscar consecutivo, entidad, correo o asunto…"
                ariaLabel="Buscar solicitudes internas"
              />
            )
          }
          acciones={
            <>
              <span>
                <strong>{datos.totalElements}</strong> registro{datos.totalElements === 1 ? '' : 's'}
              </span>
              {puede(user, 'EXPORTAR_INTERNAS') && (
                <button type="button" className="tail-btn-secondary" onClick={() => setExportando(true)}>
                  <Icon name="download" size={16} /> Exportar consolidado
                </button>
              )}
              <button type="button" className="tail-icon-action-btn" onClick={cargar} title="Recargar">
                <Icon name="refresh" size={16} />
              </button>
            </>
          }
          hayFiltros={tipo !== 'INTERNA' || sede !== 'todos'}
          onLimpiar={() => {
            setTipo('INTERNA');
            setSede('todos');
          }}
        >
          {verRegistro && (
            <Filtro label="Mostrar">
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="tail-select-control">
                <option value="INTERNA">Solicitudes internas</option>
                <option value="PQRSF">Respuestas de PQRSF</option>
                <option value="REINTEGRO">Respuestas de reintegros</option>
                {puede(user, 'LISTAR_TUTELAS') && <option value="TUTELA">Respuestas de tutelas</option>}
                <option value="TODAS">Todos los consecutivos</option>
              </select>
            </Filtro>
          )}
          <Filtro label="Sede">
            <FiltroSede
              user={user}
              permiso={tipo === 'INTERNA' ? 'LISTAR_INTERNAS' : 'REGISTRO_INTERNAS'}
              sedes={sedes}
              value={sede}
              onChange={setSede}
              conSinSede={false}
            />
          </Filtro>
        </BarraFiltros>
      </div>

      <div className="tail-table-card">
        <div className="tail-table-wrapper">
          <table className="tail-modern-table">
            <thead>
              <tr>
                <th>Consecutivo</th>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Dirigida a</th>
                <th>Asunto</th>
                <th>Sede</th>
                <th>Hecha por</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody className={cargando ? 'tail-loading-fade' : ''}>
              {error ? (
                <EmptyRow colSpan={8}>
                  <span className="tail-text-danger">{error}</span>
                </EmptyRow>
              ) : cargando && !datos.content.length ? (
                <FilasCargando columnas={8} texto="Cargando solicitudes…" />
              ) : !datos.content.length ? (
                <EmptyRow colSpan={8}>No hay solicitudes con los criterios seleccionados.</EmptyRow>
              ) : (
                datos.content.map((s) => (
                  <tr key={s.id}>
                    <td className="tail-cell-strong" style={{ whiteSpace: 'nowrap' }}>
                      {s.consecutivo}
                    </td>
                    <td className="tail-cell-muted">{formatearFechaHora(s.fecha)}</td>
                    <td>
                      {TIPOS[s.tipo]}
                      {s.radicado && <div className="tail-cell-sub">{s.radicado}</div>}
                    </td>
                    <td>
                      <div className="tail-cell-strong">{s.entidad || '—'}</div>
                      <div className="tail-cell-sub">{s.correoDestino}</div>
                    </td>
                    <td>
                      {s.asunto}
                      {s.enviado === false && <div className="tail-cell-sub tail-text-danger">El correo no salió</div>}
                    </td>
                    <td>{s.sede || 'Sin sede'}</td>
                    <td>{s.usuarioNombre}</td>
                    <td>
                      {s.tipo === 'INTERNA' && (
                        <button
                          type="button"
                          className="tail-icon-action-btn"
                          onClick={() => setDetalle(s)}
                          disabled={!puedeEn(user, 'DETALLE_INTERNAS', s.sede)}
                          title="Ver la solicitud"
                          aria-label={`Ver la solicitud ${s.consecutivo}`}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Paginacion pagina={pagina} totalPaginas={datos.totalPages} total={datos.totalElements} onPagina={setPagina} />
      </div>

      {creando && <SolicitudInternaModal user={user} sedes={sedesEnvio} onClose={() => setCreando(false)} onEnviada={enviada} />}
      {detalle && <DetalleInternaModal user={user} solicitud={detalle} onClose={() => setDetalle(null)} />}
      {exportando && (
        <ExportarConsolidadoModal modulo="internas" user={user} onNotificar={onNotificar} onClose={() => setExportando(false)} />
      )}
    </>
  );
}
