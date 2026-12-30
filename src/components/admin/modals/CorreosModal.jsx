import React, { useCallback, useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { Alert, EmptyRow, FilasCargando } from '../common/Field';
import FilePreviewModal from './FilePreviewModal';
import CompletarDatosModal from './CompletarDatosModal';
import ImportarCorreoModal from './ImportarCorreoModal';
import CancelarSolicitudModal from './CancelarSolicitudModal';
import DatosLeidos, { PorRevisar } from '../radicacion/DatosLeidos';
import { api } from '../../../services/api';
import { puede } from '../../../utils/permisos';
import { RiesgoBadge, SlaBadge, TipoBadge } from '../common/Badges';
import { formatearBytes, formatearFechaHora, nombrePaciente, sinInformar } from '../../../utils/format';

const paciente = (c) => (sinInformar(c.datos.pacPrimerNombre) ? 'No informado' : nombrePaciente(c.datos));
const documento = (c) =>
  sinInformar(c.datos.pacNumeroDocumento) || !c.datos.pacNumeroDocumento ? 'Sin documento' : c.datos.pacNumeroDocumento;

function EstadoCorreo({ correo: c }) {
  return c.estado === 'RECHAZADA' ? (
    <span className="tail-status-pill inactivo" title={`Por ${c.resueltaPor}`}>
      Cancelada
    </span>
  ) : (
    <span className="tail-status-pill radicado">En espera</span>
  );
}

/** Sala de espera de las PQRSF que llegan por correo sin todos los datos (las completas se radican solas): se aceptan (se radican) o se cancelan. `importar`: abre de una vez la ventana para subir un correo. */
export default function CorreosModal({ user, onClose, onNotificar, onCambio, importar = false }) {
  const verEspera = puede(user, 'ESPERA_CORREOS');
  const verCanceladas = puede(user, 'CANCELADAS_CORREOS');
  const [soloCanceladas, setSoloCanceladas] = useState(!verEspera);
  const [correos, setCorreos] = useState(null); // { espera, canceladas }
  const [abierto, setAbierto] = useState(null);
  const [tab, setTab] = useState('solicitud');
  const [adjunto, setAdjunto] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [importando, setImportando] = useState(importar);
  const [editando, setEditando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [espera, canceladas] = await Promise.all([
        verEspera ? api.listarCorreos(false) : [],
        verCanceladas ? api.listarCorreos(true) : []
      ]);
      setCorreos({ espera, canceladas });
    } catch (e) {
      setCorreos((antes) => antes || { espera: [], canceladas: [] });
      setError(e.message);
    }
  }, [verEspera, verCanceladas]);

  useEffect(() => {
    cargar();
    const reloj = setInterval(cargar, 60000); // el tiempo restante sigue corriendo
    return () => clearInterval(reloj);
  }, [cargar]);

  const lista = correos && (soloCanceladas ? correos.canceladas : correos.espera);

  const abrir = (c) => {
    setAbierto(c);
    setTab('solicitud');
    setError('');
  };

  const volver = () => {
    setAbierto(null);
    setCancelando(false);
    setError('');
  };

  const resolver = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      const r = await accion();
      onNotificar?.('exito', mensaje(r));
      onCambio?.();
      volver();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
      cargar();
    }
  };
  const releer = async () => {
    setOcupado(true);
    setError('');
    try {
      setAbierto(await api.releerCorreo(abierto.id));
      onNotificar?.('exito', 'Se volvieron a leer el mensaje y los adjuntos.');
      cargar();
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };
  const aceptar = () =>
    resolver(
      () => api.aceptarCorreo(abierto.id),
      (p) => `Radicada con el número ${p.consecutivo}.${abierto.remitente ? ` Se le responde a ${abierto.remitente}.` : ''}`
    );
  const cancelar = async (datos) => {
    const r = await api.rechazarCorreo(abierto.id, datos);
    onNotificar?.(
      'exito',
      r.correoCancelacion
        ? `La solicitud quedó cancelada y se le escribió a ${r.remitente}.`
        : `La solicitud quedó cancelada.${r.remitente ? ' No salió el correo: el correo del sistema está apagado.' : ''}`
    );
    onCambio?.();
    volver();
    cargar();
  };
  const devolver = () =>
    resolver(
      () => api.devolverCorreo(abierto.id),
      () => 'El correo volvió a la sala de espera.'
    );

  const pie = !abierto ? null : (
    <>
      <button type="button" className="tail-btn-secondary tail-pie-izquierda" onClick={volver} disabled={ocupado}>
        <Icon name="chevronLeft" size={16} /> Volver a la lista
      </button>
      {abierto.estado === 'RECHAZADA' ? (
        puede(user, 'DEVOLVER_CORREOS') && (
          <button type="button" className="tail-btn-primary" onClick={devolver} disabled={ocupado}>
            Devolver a la sala de espera
          </button>
        )
      ) : (
        <>
          {puede(user, 'CANCELAR_CORREOS') && (
            <button type="button" className="tail-btn-danger" onClick={() => setCancelando(true)} disabled={ocupado}>
              Cancelar solicitud
            </button>
          )}
          {puede(user, 'ACEPTAR_CORREOS') && (
            <button type="button" className="tail-btn-primary" onClick={aceptar} disabled={ocupado}>
              <Icon name="check" size={16} /> {ocupado ? 'Espere…' : 'Aceptar y radicar'}
            </button>
          )}
        </>
      )}
    </>
  );

  return (
    <>
      <Modal
        title={
          abierto ? (
            <div className="tail-detail-title">
              <h3>{abierto.asunto || '(sin asunto)'}</h3>
              <TipoBadge tipo={abierto.datos.tipoPeticion} />
              <EstadoCorreo correo={abierto} />
              {abierto.tiempo && <SlaBadge pqrsf={abierto.tiempo} />}
            </div>
          ) : (
            'Radicadas por correo'
          )
        }
        subtitle={
          abierto
            ? `Recibido el ${formatearFechaHora(abierto.recibidoEl)} · Escribe: ${[abierto.nombreRemitente, abierto.remitente].filter(Boolean).join(' · ') || 'sin remitente'}`
            : 'Los correos con todos los datos se radican solos. Aquí quedan los que necesitan revisión: toman número cuando usted los acepta, pero el plazo corre desde que llegó el correo.'
        }
        onClose={ocupado || adjunto || importando || editando || cancelando ? undefined : onClose}
        width={abierto ? 880 : 1180}
        footer={pie}
      >
        {!abierto && (
          <div className="tail-tabs">
            {verEspera && (
              <button type="button" className={soloCanceladas ? '' : 'active'} onClick={() => setSoloCanceladas(false)}>
                Sala de espera <span className="tail-tab-count">{correos?.espera.length ?? '…'}</span>
              </button>
            )}
            {verCanceladas && (
              <button type="button" className={soloCanceladas ? 'active' : ''} onClick={() => setSoloCanceladas(true)}>
                Canceladas <span className="tail-tab-count">{correos?.canceladas.length ?? '…'}</span>
              </button>
            )}
            {verEspera && puede(user, 'IMPORTAR_CORREOS') && (
              <button type="button" className="tail-btn-secondary tail-correos-agregar" onClick={() => setImportando(true)}>
                <Icon name="plus" size={16} /> Agregar correo de Gmail
              </button>
            )}
          </div>
        )}
        {abierto?.estado === 'RECHAZADA' && (
          <div className="tail-correo-banner cancelada">
            <Icon name="x" size={16} />
            <span>
              Cancelada el {formatearFechaHora(abierto.resueltaEl)} por {abierto.resueltaPor}
              {abierto.motivoRechazo ? `. Motivo: ${abierto.motivoRechazo}` : '.'}
            </span>
          </div>
        )}
        {abierto?.estado === 'PENDIENTE' && (
          <div className="tail-correo-banner">
            <Icon name="mail" size={16} />
            <span>
              {abierto.enteControl && `La envía un ente de control: ${abierto.enteControl}. `}
              {abierto.faltantes.length
                ? `Falta${abierto.faltantes.length === 1 ? '' : 'n'} ${abierto.faltantes.length} dato${abierto.faltantes.length === 1 ? '' : 's'}. Puede completarlos ahora o después de aceptarla.`
                : 'Tiene todos los datos del formulario.'}
            </span>
            {puede(user, 'COMPLETAR_CORREOS') && (
              <button type="button" className="tail-btn-secondary" onClick={() => setEditando(true)} disabled={ocupado}>
                {abierto.faltantes.length ? 'Completar datos' : 'Editar datos'}
              </button>
            )}
          </div>
        )}
        {abierto && (
          <div className="tail-tabs">
            <button type="button" className={tab === 'solicitud' ? 'active' : ''} onClick={() => setTab('solicitud')}>
              Solicitud
            </button>
            <button type="button" className={tab === 'correo' ? 'active' : ''} onClick={() => setTab('correo')}>
              Correo recibido
            </button>
            <button type="button" className={tab === 'adjuntos' ? 'active' : ''} onClick={() => setTab('adjuntos')}>
              Adjuntos <span className="tail-tab-count">{abierto.adjuntos.length}</span>
            </button>
            {abierto.correoCancelacion && (
              <button type="button" className={tab === 'enviado' ? 'active' : ''} onClick={() => setTab('enviado')}>
                Correo enviado
              </button>
            )}
          </div>
        )}
        <div className="tail-modal-body">
          {error && <Alert>{error}</Alert>}
          {!abierto ? (
            <div className="tail-table-wrapper">
              <table className="tail-modern-table tail-bandeja tail-correos-tabla">
                <thead>
                  <tr>
                    <th>Recibido</th>
                    <th>Quién escribe</th>
                    <th>Asunto</th>
                    <th>Tipo</th>
                    <th>Paciente</th>
                    <th>Datos que faltan</th>
                    <th>{soloCanceladas ? 'Estado' : 'Tiempo de respuesta'}</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {!lista ? (
                    <FilasCargando columnas={8} />
                  ) : !lista.length ? (
                    <EmptyRow colSpan={8}>{soloCanceladas ? 'No hay solicitudes canceladas.' : 'No hay correos en espera.'}</EmptyRow>
                  ) : (
                    lista.map((c) => (
                      <tr key={c.id} className={c.tiempo?.nivelSemaforo === 'ROJO' ? 'row-danger' : ''}>
                        <td className="tail-cell-muted">{formatearFechaHora(c.recibidoEl)}</td>
                        <td>
                          <div className="tail-cell-strong">{c.nombreRemitente || c.remitente || 'Sin remitente'}</div>
                          {c.nombreRemitente && c.remitente && <div className="tail-cell-sub">{c.remitente}</div>}
                          {c.enteControl && (
                            <div className="tail-cell-sub" title={c.enteControl}>
                              Ente de control por correo
                            </div>
                          )}
                        </td>
                        <td>{c.asunto || '(sin asunto)'}</td>
                        <td>
                          <TipoBadge tipo={c.datos.tipoPeticion} />
                          {c.tiempo && (
                            <div className="tail-cell-sub">
                              <RiesgoBadge pqrsf={c.tiempo} />
                            </div>
                          )}
                        </td>
                        <td>
                          <div className="tail-cell-strong">{paciente(c)}</div>
                          <div className="tail-cell-sub">{documento(c)}</div>
                        </td>
                        <td>
                          {c.faltantes.length ? (
                            <span className="tail-faltan-pill" title={c.faltantes.join(', ')}>
                              {c.faltantes.length}
                            </span>
                          ) : (
                            <span className="tail-cell-muted">Ninguno</span>
                          )}
                        </td>
                        <td>{c.tiempo ? <SlaBadge pqrsf={c.tiempo} /> : <EstadoCorreo correo={c} />}</td>
                        <td>
                          <div className="tail-action-btn-group">
                            <button
                              type="button"
                              className="tail-icon-action-btn primary"
                              title="Revisar el correo"
                              aria-label={`Revisar ${c.asunto || 'el correo'}`}
                              onClick={() => abrir(c)}
                            >
                              <Icon name="eye" size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : tab === 'solicitud' ? (
            <>
              <PorRevisar notas={abierto.notas} />
              <DatosLeidos datos={abierto.datos} />
            </>
          ) : tab === 'correo' ? (
            <>
              <div className="tail-detail-section">
                <h4>Mensaje</h4>
                <div className="tail-detail-text">{abierto.mensaje || '(sin texto)'}</div>
              </div>
              <div className="tail-detail-section">
                <h4>Por qué parece una PQRSF</h4>
                <div className="tail-detail-text">{abierto.motivo}</div>
              </div>
              {abierto.estado === 'PENDIENTE' && puede(user, 'RELEER_CORREOS') && (
                <button
                  type="button"
                  className="tail-btn-secondary"
                  onClick={releer}
                  disabled={ocupado}
                  title="Vuelve a sacar los datos del mensaje y los adjuntos. Lo que usted corrigió no cambia."
                >
                  <Icon name="refresh" size={16} /> {ocupado ? 'Leyendo…' : 'Volver a leer los datos'}
                </button>
              )}
            </>
          ) : tab === 'enviado' ? (
            <div className="tail-detail-section">
              <h4>Lo que se le escribió a {abierto.remitente}</h4>
              <div className="tail-detail-text">{abierto.correoCancelacion}</div>
            </div>
          ) : !abierto.adjuntos.length ? (
            <div className="tail-chart-empty">Este correo no tiene archivos adjuntos.</div>
          ) : (
            <div className="tail-attachments-grid">
              {abierto.adjuntos.map((a) => (
                <button key={a.nombreAlmacenado} type="button" className="tail-attachment-card" onClick={() => setAdjunto(a)}>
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
          )}
        </div>
      </Modal>
      {cancelando && <CancelarSolicitudModal correo={abierto} user={user} onClose={() => setCancelando(false)} onConfirmar={cancelar} />}
      {adjunto && <FilePreviewModal adjunto={adjunto} onClose={() => setAdjunto(null)} />}
      {editando && (
        <CompletarDatosModal
          sinRadicar
          valores={{ ...abierto.datos, enteControl: abierto.enteControl }}
          subtitulo={abierto.asunto || 'Correo sin asunto'}
          onClose={() => setEditando(false)}
          onGuardar={async (datos) => {
            setAbierto(await api.corregirCorreo(abierto.id, datos));
            setEditando(false);
            onNotificar?.('exito', 'Los datos quedaron guardados.');
            cargar();
          }}
        />
      )}
      {importando && (
        <ImportarCorreoModal
          onClose={() => (importar && !abierto ? onClose() : setImportando(false))}
          onImportado={(c) => {
            setImportando(false);
            if (c.estado === 'ACEPTADA') {
              onNotificar?.(
                'exito',
                `Tenía todos los datos: quedó radicada con el número ${c.consecutivo}.${c.remitente ? ` Se le responde a ${c.remitente}.` : ''}`
              );
              onCambio?.();
              if (importar) onClose();
              else cargar();
              return;
            }
            abrir(c);
            onNotificar?.('exito', 'La PQRSF quedó en la sala de espera. Revísela y presione «Aceptar y radicar».');
            onCambio?.();
            setSoloCanceladas(false);
            cargar();
          }}
        />
      )}
    </>
  );
}
