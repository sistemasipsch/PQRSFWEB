import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { EstadoBadge, RiesgoBadge, SlaBadge, TipoBadge } from '../common/Badges';
import BotonVistaPrevia from '../../common/BotonVistaPrevia';
import FilePreviewModal from './FilePreviewModal';
import CompletarDatosModal from './CompletarDatosModal';
import SolucionTab from '../common/SolucionTab';
import ReenviarCorreo, { AvisoReenvio } from '../common/ReenviarCorreo';
import { api } from '../../../services/api';
import { SelectorSede } from '../common/Sedes';
import { MEDIOS_RESPUESTA, estadoLabel, normalizarEstado } from '../../../constants/pqrsf';
import { datosFaltantes, filasAutoria, formatearBytes, formatearFechaHora } from '../../../utils/format';
import { excelPqrsf, pdfPqrsf } from '../../../utils/documentos';
import { puedeEn } from '../../../utils/permisos';
import { areasDeSedes } from '../../../utils/areas';

const PERMISO_TAB = { adjuntos: 'ADJUNTOS_PQRSF', solucion: 'SOLUCION_PQRSF', traza: 'TRAZA_PQRSF' };

const TABS = [
  { id: 'solicitud', label: 'Solicitud' },
  { id: 'adjuntos', label: 'Adjuntos' },
  { id: 'solucion', label: 'Solución' },
  { id: 'traza', label: 'Trazabilidad' }
];

/** Vista preliminar completa de una solicitud, con acceso a responder por correo. */
export default function DetallePqrsfModal({ pqrsf: inicial, user, onClose, onResponder, onActualizada }) {
  const [p, setP] = useState(inicial);
  const [tab, setTab] = useState('solicitud');
  const [adjunto, setAdjunto] = useState(null);
  const [completando, setCompletando] = useState(false);
  const [areas, setAreas] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [guardandoArea, setGuardandoArea] = useState(false);
  const [errorArea, setErrorArea] = useState('');
  const [aviso, setAviso] = useState(null);

  // Refrescar con el detalle completo (registra la consulta en auditoría)
  useEffect(() => {
    let vivo = true;
    api
      .obtenerDetallePqrsf(inicial.id)
      .then((d) => vivo && d && setP(d))
      .catch(() => {});
    api
      .listarAreas()
      .then((l) => vivo && setAreas(l || []))
      .catch(() => {});
    api
      .listarSedes()
      .then((l) => vivo && setSedes(l || []))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [inicial.id]);

  const cambiarSede = async (sede) => {
    setGuardandoArea(true);
    setErrorArea('');
    try {
      const act = await api.asignarSede(p.id, sede);
      if (p.area && !act.area) setErrorArea(`El área ${p.area} no pertenece a esa sede: asigne una nueva.`);
      setP(act);
      onActualizada?.(act);
    } catch (e) {
      setErrorArea(e.message);
    } finally {
      setGuardandoArea(false);
    }
  };

  const cambiarArea = async (area) => {
    setGuardandoArea(true);
    setErrorArea('');
    try {
      const act = await api.asignarArea(p.id, area);
      setP(act);
      onActualizada?.(act);
    } catch (e) {
      setErrorArea(e.message);
    } finally {
      setGuardandoArea(false);
    }
  };

  const registrarDescarga = async (tipo) => setP(await api.registrarDescarga(p.id, tipo.toUpperCase()));

  const areasSede = areasDeSedes(areas, p.sede);
  const faltantes = datosFaltantes(p);

  // Movimiento de la traza con el que se cerró la solicitud
  const cierre =
    normalizarEstado(p.estado) === 'solucionado'
      ? [...(p.trazas || [])]
          .filter((t) => normalizarEstado(t.estadoNuevo) === 'solucionado' && normalizarEstado(t.estadoAnterior) !== 'solucionado')
          .sort((a, b) => new Date(b.fechaRegistro) - new Date(a.fechaRegistro))[0]
      : null;

  const medio = p.medioRespuesta || 'C';
  const destinoRespuesta =
    medio === 'A'
      ? [p.respDireccion, p.respBarrio, p.respMunicipio].filter(Boolean).join(', ')
      : medio === 'B'
        ? [p.respCelular, p.respTelefonoFijo].filter(Boolean).join(' / ')
        : p.respCorreo || p.famEmail || p.pacEmail;

  return (
    <>
      <Modal
        width={880}
        onClose={onClose}
        title={
          <div className="tail-detail-title">
            <span className="tail-radicado-pill static">{p.consecutivo}</span>
            {p.consecutivoRespuesta && (
              <span className="tail-radicado-pill static respuesta" title="Consecutivo de la respuesta">
                Respuesta {p.consecutivoRespuesta}
              </span>
            )}
            <TipoBadge tipo={p.tipoSolicitud} />
            <EstadoBadge estado={p.estado} />
          </div>
        }
        subtitle={`Radicada el ${formatearFechaHora(p.fechaRadicacion)}${p.origen === 'CORREO' && p.inicioPlazo !== p.fechaRadicacion ? ` · El plazo corre desde el correo: ${formatearFechaHora(p.inicioPlazo)}` : ''} · Responsable: ${p.responsableAsignado || 'Sin asignar'}`}
        footer={
          <>
            {puedeEn(user, 'PDF_PQRSF', p.sede) && (
              <BotonVistaPrevia
                tipo="pdf"
                alDescargar={registrarDescarga}
                generar={() => pdfPqrsf(p)}
                title="Abrir el formato PSIAU-FO-05 en el navegador"
              >
                <Icon name="external" size={16} /> PDF
              </BotonVistaPrevia>
            )}
            {puedeEn(user, 'EXCEL_PQRSF', p.sede) && (
              <BotonVistaPrevia
                tipo="excel"
                alDescargar={registrarDescarga}
                generar={() => excelPqrsf(p)}
                title="Vista preliminar del mismo formato, en Excel"
              >
                <Icon name="eye" size={16} /> Excel
              </BotonVistaPrevia>
            )}
            {puedeEn(user, 'DESCARGAR_ADJUNTOS_PQRSF', p.sede) && (
              <ReenviarCorreo modulo="pqrsf" solicitud={p} recargar={api.obtenerDetallePqrsf} onRecargada={setP} onAviso={setAviso} />
            )}
            {puedeEn(user, 'RESPONDER_CORREO', p.sede) && (
              <button type="button" className="tail-btn-primary" onClick={() => onResponder(p)}>
                <Icon name="mail" size={16} /> Responder por correo
              </button>
            )}
          </>
        }
      >
        <AvisoReenvio aviso={aviso} onCerrar={() => setAviso(null)} />
        <div className="tail-detail-sla">
          <RiesgoBadge pqrsf={p} />
          <SlaBadge pqrsf={p} />
          {p.fechaLimite && <span className="tail-cell-muted">Fecha límite: {formatearFechaHora(p.fechaLimite)}</span>}
          <label className="tail-detail-area">
            <span>Sede</span>
            <SelectorSede
              user={user}
              permiso="SEDE_PQRSF"
              sedes={sedes}
              value={p.sede}
              onChange={cambiarSede}
              disabled={guardandoArea || !puedeEn(user, 'SEDE_PQRSF', p.sede)}
              ariaLabel="Sede de la solicitud"
            />
          </label>
          <label className="tail-detail-area">
            <span>Área</span>
            <select
              value={p.area || ''}
              onChange={(e) => cambiarArea(e.target.value)}
              disabled={guardandoArea || !puedeEn(user, 'AREA_PQRSF', p.sede)}
              className="tail-select-control tail-select-sm"
              aria-label="Área involucrada"
            >
              <option value="">Sin área</option>
              {areasSede.map((a) => (
                <option key={a.id} value={a.nombre}>
                  {a.nombre}
                </option>
              ))}
              {p.area && !areasSede.some((a) => a.nombre === p.area) && (
                <option value={p.area} disabled>
                  {p.area}
                </option>
              )}
            </select>
          </label>
        </div>
        {errorArea && <div className="tail-detail-inline-error">{errorArea}</div>}
        {normalizarEstado(p.estado) === 'solucionado' && (
          <div className="tail-closed-banner">
            <Icon name="lock" size={16} />
            <span>
              Solicitud cerrada como <strong>Solucionada</strong>
              {cierre ? (
                <>
                  {' '}
                  el {formatearFechaHora(cierre.fechaRegistro)} por {cierre.usuarioResponsable}
                </>
              ) : null}
              .{' '}
              {p.consecutivoRespuesta && (
                <>
                  Salió con el consecutivo de respuesta <strong>{p.consecutivoRespuesta}</strong>.{' '}
                </>
              )}
              El estado ya no se puede modificar.
            </span>
          </div>
        )}

        {p.origen === 'CORREO' && normalizarEstado(p.estado) !== 'solucionado' && (
          <div className="tail-correo-banner">
            <Icon name="mail" size={16} />
            <span>
              {p.enteControl ? `Ente de control por correo: ${p.enteControl}.` : 'Llegó por correo.'}{' '}
              {faltantes > 0
                ? `Faltan ${faltantes} dato${faltantes === 1 ? '' : 's'} del formulario.`
                : 'Tiene todos los datos del formulario.'}
            </span>
            {puedeEn(user, 'EDITAR_DATOS_PQRSF', p.sede) && (
              <button type="button" className="tail-btn-secondary" onClick={() => setCompletando(true)}>
                {faltantes > 0 ? 'Completar datos' : 'Editar datos'}
              </button>
            )}
          </div>
        )}

        <div className="tail-tabs">
          {TABS.filter((t) => !PERMISO_TAB[t.id] || puedeEn(user, PERMISO_TAB[t.id], p.sede)).map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
              {t.id === 'adjuntos' && <span className="tail-tab-count">{p.adjuntos?.length || 0}</span>}
              {t.id === 'traza' && <span className="tail-tab-count">{p.trazas?.length || 0}</span>}
            </button>
          ))}
        </div>

        <div className="tail-modal-body tail-print-area">
          {tab === 'solicitud' && (
            <>
              <div className="tail-detail-section">
                <h4>Descripción</h4>
                <div className="tail-detail-text">{p.descripcion}</div>
              </div>

              {p.observaciones && (
                <div className="tail-detail-section">
                  <h4>Observaciones</h4>
                  <div className="tail-detail-text">{p.observaciones}</div>
                </div>
              )}

              <div className="tail-detail-section">
                <h4>Radicación y asignación</h4>
                <dl>
                  {filasAutoria(p).map(([etiqueta, valor]) => (
                    <React.Fragment key={etiqueta}>
                      <dt>{etiqueta}</dt>
                      <dd>{valor}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              </div>

              <div className="tail-detail-grid">
                <div className="tail-detail-section">
                  <h4>Paciente</h4>
                  <dl>
                    <dt>Nombre</dt>
                    <dd>{p.pacNombreCompleto || `${p.pacPrimerNombre} ${p.pacPrimerApellido}`}</dd>
                    <dt>Documento</dt>
                    <dd>
                      {p.pacTipoDocumento} {p.pacNumeroDocumento}
                    </dd>
                    <dt>EPS · Régimen</dt>
                    <dd>
                      {p.pacEntidad} · {p.pacRegimen}
                    </dd>
                    <dt>Población</dt>
                    <dd>{p.pacPoblacion}</dd>
                    <dt>Contacto</dt>
                    <dd>
                      {p.pacTelefono}
                      <br />
                      {p.pacEmail}
                    </dd>
                    <dt>Dirección</dt>
                    <dd>{p.pacDireccion}</dd>
                  </dl>
                </div>
                <div className="tail-detail-section">
                  <h4>Remitente / familiar</h4>
                  <dl>
                    <dt>Nombre</dt>
                    <dd>{p.famNombreCompleto || `${p.famPrimerNombre} ${p.famPrimerApellido}`}</dd>
                    <dt>Documento</dt>
                    <dd>
                      {p.famTipoDocumento} {p.famNumeroDocumento}
                    </dd>
                    <dt>Contacto</dt>
                    <dd>
                      {p.famTelefono}
                      {p.famEmail && (
                        <>
                          <br />
                          {p.famEmail}
                        </>
                      )}
                    </dd>
                    <dt>Dirección</dt>
                    <dd>{p.famDireccion}</dd>
                  </dl>
                  <h4 style={{ marginTop: 18 }}>Respuesta solicitada</h4>
                  <dl>
                    <dt>Medio</dt>
                    <dd>{MEDIOS_RESPUESTA[medio]}</dd>
                    <dt>Destino</dt>
                    <dd>{destinoRespuesta || '—'}</dd>
                  </dl>
                  {(p.firma || p.firmaDocumento) && (
                    <>
                      <h4 style={{ marginTop: 18 }}>Firma</h4>
                      {p.firma && <img src={p.firma} alt="Firma del usuario" className="firma-imagen" />}
                      {p.firmaDocumento && <div className="tail-cell-muted">C.C. {p.firmaDocumento}</div>}
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'adjuntos' &&
            (!p.adjuntos?.length ? (
              <div className="tail-chart-empty">Esta solicitud no tiene archivos adjuntos.</div>
            ) : (
              [
                ['Recibidos con la solicitud', p.adjuntos.filter((a) => !a.enRespuesta)],
                ['Enviados en la respuesta', p.adjuntos.filter((a) => a.enRespuesta)]
              ]
                .filter(([, lista]) => lista.length)
                .map(([titulo, lista]) => (
                  <React.Fragment key={titulo}>
                    <h4 className="tail-adjuntos-titulo">{titulo}</h4>
                    <div className="tail-attachments-grid">
                      {lista.map((a) => (
                        <button key={a.id} type="button" className="tail-attachment-card" onClick={() => setAdjunto(a)}>
                          <span className="tail-attachment-icon">
                            <Icon name="paperclip" size={20} />
                          </span>
                          <span className="tail-attachment-name" title={a.nombreOriginal}>
                            {a.nombreOriginal}
                          </span>
                          <span className="tail-cell-sub">{formatearBytes(a.tamanoBytes)} · Ver preliminar</span>
                        </button>
                      ))}
                    </div>
                  </React.Fragment>
                ))
            ))}

          {tab === 'solucion' && <SolucionTab modulo="pqrsf" id={p.id} version={p.estado} onVerArchivo={setAdjunto} />}

          {tab === 'traza' &&
            (!p.trazas?.length ? (
              <div className="tail-chart-empty">Sin movimientos registrados.</div>
            ) : (
              <ol className="tail-timeline">
                {[...p.trazas]
                  .sort((a, b) => new Date(b.fechaRegistro) - new Date(a.fechaRegistro))
                  .map((t) => (
                    <li key={t.id}>
                      <div className="tail-timeline-head">
                        <strong>
                          {t.estadoAnterior && t.estadoAnterior !== t.estadoNuevo
                            ? `${estadoLabel(t.estadoAnterior)} → ${estadoLabel(t.estadoNuevo)}`
                            : estadoLabel(t.estadoNuevo)}
                        </strong>
                        <span>{formatearFechaHora(t.fechaRegistro)}</span>
                      </div>
                      <div className="tail-cell-sub">Por {t.usuarioResponsable}</div>
                      {t.observacion && <div className="tail-timeline-note">{t.observacion}</div>}
                    </li>
                  ))}
              </ol>
            ))}
        </div>
      </Modal>

      {completando && (
        <CompletarDatosModal
          valores={p}
          subtitulo={p.consecutivo}
          onClose={() => setCompletando(false)}
          onGuardar={async (datos) => {
            const act = await api.completarDatosPqrsf(p.id, datos);
            setP(act);
            setCompletando(false);
            onActualizada?.(act);
          }}
        />
      )}
      {adjunto && (
        <FilePreviewModal
          adjunto={adjunto}
          descargable={puedeEn(user, 'DESCARGAR_ADJUNTOS_PQRSF', p.sede)}
          onClose={() => setAdjunto(null)}
        />
      )}
    </>
  );
}
