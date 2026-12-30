import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { Alert } from '../common/Field';
import { EstadoTutela, SlaBadge } from '../common/Badges';
import SolucionTab from '../common/SolucionTab';
import BotonVistaPrevia from '../../common/BotonVistaPrevia';
import { PorRevisar } from '../radicacion/DatosLeidos';
import SerieTutela from '../radicacion/SerieTutela';
import FilePreviewModal from './FilePreviewModal';
import EditarTutelaModal from './EditarTutelaModal';
import CancelarTutelaModal from './CancelarTutelaModal';
import SolucionarTutelaModal from './SolucionarTutelaModal';
import { api } from '../../../services/api';
import { puedeEn } from '../../../utils/permisos';
import { estadoLabel } from '../../../constants/pqrsf';
import { CANCELADA, EN_ESPERA, numeroProceso } from '../../../constants/tutelas';
import { useSeriesTutela } from '../../../hooks/useTutelas';
import { formatearBytes, formatearFechaHora } from '../../../utils/format';
import { excelTutela, pdfTutela } from '../../../utils/documentos';

const etiquetaEstado = (e) => ({ [EN_ESPERA]: 'En espera', [CANCELADA]: 'Cancelada' })[e] || estadoLabel(e);

/**
 * Detalle de una tutela o requerimiento, esté radicado o en la sala de espera; los botones cambian según su estado.
 * `onCambio(tutela)`: se actualizó. `onVer(id)`: abrir otra del mismo proceso.
 */
export default function DetalleTutelaModal({ user, tutela: inicial, onClose, onCambio, onVer, onNotificar }) {
  const [t, setT] = useState(inicial);
  const [cargado, setCargado] = useState(false);
  const [tab, setTab] = useState('datos');
  const [adjunto, setAdjunto] = useState(null);
  const [ventana, setVentana] = useState(null); // editar | cancelar | solucionar
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [serie, setSerie] = useState('');
  const series = useSeriesTutela();

  useEffect(() => {
    let vivo = true;
    api
      .obtenerTutela(inicial.id)
      .then((d) => {
        if (!vivo || !d) return;
        setT(d);
        setCargado(true);
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [inicial.id]);

  const espera = t.estado === EN_ESPERA;
  const cancelada = t.estado === CANCELADA;
  const radicada = !espera && !cancelada;
  const solucionada = t.estado === 'solucionado';
  const ente = t.clase === 'ENTE_CONTROL';
  const puede = (permiso) => puedeEn(user, `${permiso}_TUTELAS`, t.sede);

  const actualizada = (nueva, mensaje) => {
    setT(nueva);
    setVentana(null);
    setError('');
    if (mensaje) onNotificar?.('exito', mensaje);
    onCambio?.(nueva);
  };

  const hacer = async (accion, mensaje) => {
    setOcupado(true);
    setError('');
    try {
      const nueva = await accion();
      actualizada(nueva, mensaje(nueva));
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const TABS = [
    ['datos', 'Datos', true],
    ['correo', 'Correo recibido', t.origen === 'CORREO' && cargado && t.mensaje],
    ['adjuntos', 'Documentos', !radicada || puede('ADJUNTOS'), cargado ? t.adjuntos.length : t.totalAdjuntos],
    ['solucion', 'Solución', radicada && puede('SOLUCION')],
    ['traza', 'Trazabilidad', !radicada || puede('TRAZA'), t.trazas?.length || 0]
  ].filter(([, , ver]) => ver);
  const recibidos = (t.adjuntos || []).filter((a) => a.tipoDocumento !== 'RESPUESTA');
  const enviados = (t.adjuntos || []).filter((a) => a.tipoDocumento === 'RESPUESTA');

  const pares = (lista) =>
    lista.map(([nombre, valor]) => (
      <React.Fragment key={nombre}>
        <dt>{nombre}</dt>
        <dd>{valor || '—'}</dd>
      </React.Fragment>
    ));
  const tarjetas = (lista) => (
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
  );

  const registrarDescarga = async (tipo) => setT(await api.registrarDescargaTutela(t.id, tipo.toUpperCase()));

  const pie = !cargado ? null : (
    <>
      {radicada && puede('PDF') && (
        <BotonVistaPrevia tipo="pdf" alDescargar={registrarDescarga} generar={() => pdfTutela(t)} title="Abrir el formato en el navegador">
          <Icon name="external" size={16} /> PDF
        </BotonVistaPrevia>
      )}
      {radicada && puede('EXCEL') && (
        <BotonVistaPrevia
          tipo="excel"
          alDescargar={registrarDescarga}
          generar={() => excelTutela(t)}
          title="Vista preliminar del mismo formato, en Excel"
        >
          <Icon name="eye" size={16} /> Excel
        </BotonVistaPrevia>
      )}
      {cancelada && puede('CANCELAR') && (
        <button
          type="button"
          className="tail-btn-primary"
          disabled={ocupado}
          onClick={() =>
            hacer(
              () => api.devolverTutela(t.id),
              () => 'Volvió a la sala de espera.'
            )
          }
        >
          Devolver a la sala de espera
        </button>
      )}
      {espera && puede('CANCELAR') && (
        <button type="button" className="tail-btn-danger" disabled={ocupado} onClick={() => setVentana('cancelar')}>
          Cancelar solicitud
        </button>
      )}
      {((radicada && !solucionada && puede('EDITAR_DATOS')) || (espera && (puede('ACEPTAR') || puede('EDITAR_DATOS')))) && (
        <button type="button" className="tail-btn-secondary" disabled={ocupado} onClick={() => setVentana('editar')}>
          <Icon name="edit" size={16} /> {espera && t.faltantes.length ? 'Completar datos' : 'Corregir datos'}
        </button>
      )}
      {espera && puede('ACEPTAR') && (
        <button
          type="button"
          className="tail-btn-primary"
          disabled={ocupado || t.faltantes.length > 0}
          title={t.faltantes.length ? `Falta: ${t.faltantes.join(', ')}` : undefined}
          onClick={() =>
            hacer(
              () => api.aceptarTutela(t.id, serie),
              (n) => `Radicada con el número ${n.consecutivo}.`
            )
          }
        >
          <Icon name="check" size={16} /> {ocupado ? 'Espere…' : 'Aceptar y radicar'}
        </button>
      )}
      {radicada && !solucionada && puede('SOLUCIONADO') && (
        <button type="button" className="tail-btn-primary" onClick={() => setVentana('solucionar')}>
          <Icon name="send" size={16} /> Responder
        </button>
      )}
    </>
  );

  return (
    <>
      <Modal
        width={900}
        onClose={ocupado || ventana || adjunto ? undefined : onClose}
        title={
          <div className="tail-detail-title">
            {t.consecutivo ? <span className="tail-radicado-pill static">{t.consecutivo}</span> : <h3>{t.asunto || 'Sin asunto'}</h3>}
            {t.consecutivoRespuesta && (
              <span className="tail-radicado-pill static respuesta" title="Consecutivo de la respuesta">
                Respuesta {t.consecutivoRespuesta}
              </span>
            )}
            <span className="tail-tipo-pill">{t.tipo || 'Sin tipo'}</span>
            <EstadoTutela estado={t.estado} />
            {!cancelada && !solucionada && <SlaBadge pqrsf={t} />}
          </div>
        }
        subtitle={`Notificada el ${formatearFechaHora(t.fechaRecepcion)} · Sede: ${t.sede || 'Sin sede'} · Responsable: ${t.responsableAsignado || 'Sin asignar'}`}
        footer={pie}
      >
        {solucionada && (
          <div className="tail-closed-banner">
            <Icon name="lock" size={16} />
            <span>
              Cerrada como <strong>Solucionada</strong> con el consecutivo de respuesta <strong>{t.consecutivoRespuesta}</strong>. El estado
              ya no se puede modificar.
            </span>
          </div>
        )}
        {cancelada && (
          <div className="tail-correo-banner cancelada">
            <Icon name="x" size={16} />
            <span>Cancelada. Motivo: {t.motivoCancelacion}</span>
          </div>
        )}
        {espera && (
          <div className="tail-correo-banner">
            <Icon name="clock" size={16} />
            <span>
              {t.faltantes.length
                ? `Para radicarla falta: ${t.faltantes.join(', ')}. El término ya está corriendo.`
                : 'Tiene los datos necesarios. Revísela y radíquela: el término ya está corriendo.'}
            </span>
          </div>
        )}

        <div className="tail-tabs">
          {TABS.map(([id, label, , cuenta]) => (
            <button key={id} type="button" className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
              {label}
              {cuenta !== undefined && <span className="tail-tab-count">{cuenta}</span>}
            </button>
          ))}
        </div>

        <div className="tail-modal-body">
          {error && <Alert tipo="error">{error}</Alert>}

          {tab === 'datos' && (
            <>
              <PorRevisar notas={espera ? t.notas || [] : []} />
              <div className="tail-detail-grid">
                <div className="tail-detail-section">
                  <h4>{ente ? 'Ente de control' : 'Juzgado y proceso'}</h4>
                  <dl>
                    {pares([
                      [ente ? 'Entidad' : 'Juzgado', t.entidad],
                      [ente ? 'Oficio' : 'Proceso', numeroProceso(t.radicadoExterno)],
                      ['Correo', t.correoEntidad]
                    ])}
                  </dl>
                </div>
                <div className="tail-detail-section">
                  <h4>Término</h4>
                  <dl>
                    {pares([
                      ['Notificada', formatearFechaHora(t.fechaRecepcion)],
                      ['Término', t.termino],
                      ['Vence', <strong key="vence">{formatearFechaHora(t.fechaLimite)}</strong>]
                    ])}
                  </dl>
                </div>
                <div className="tail-detail-section">
                  <h4>Personas</h4>
                  <dl>
                    {pares([
                      [ente ? 'Peticionario' : 'Accionante', t.accionante],
                      ['Documento', t.accionanteDocumento],
                      ...(t.afectado || t.afectadoDocumento
                        ? [
                            ['Paciente', t.afectado],
                            ['Doc. paciente', t.afectadoDocumento]
                          ]
                        : []),
                      ...(ente ? [] : [['Accionado', t.accionado]])
                    ])}
                  </dl>
                </div>
                <div className="tail-detail-section">
                  <h4>Cómo entró</h4>
                  <dl>
                    {pares([
                      ['Origen', t.origen === 'CORREO' ? 'Correo electrónico' : 'Registro manual'],
                      ...(t.origen === 'CORREO' ? [['De', [t.nombreRemitente, t.remitente].filter(Boolean).join(' · ')]] : []),
                      ...(radicada
                        ? [
                            ['Radicada', formatearFechaHora(t.fechaRadicacion)],
                            ['Por', t.radicadoPorNombre]
                          ]
                        : [])
                    ])}
                  </dl>
                </div>
              </div>
              {[
                ['Asunto', t.asunto],
                [ente ? 'Qué solicita' : 'Qué pide o qué ordena', t.descripcion],
                ['Observaciones internas', t.observaciones]
              ]
                .filter(([, v]) => v)
                .map(([titulo, v]) => (
                  <div key={titulo} className="tail-detail-section">
                    <h4>{titulo}</h4>
                    <div className="tail-detail-text">{v}</div>
                  </div>
                ))}
              {t.relacionadas?.length > 0 && (
                <div className="tail-detail-section">
                  <h4>Del mismo proceso</h4>
                  <div className="tail-tutela-relacionadas">
                    {t.relacionadas.map((r) => (
                      <button key={r.id} type="button" className="tail-btn-secondary sm" onClick={() => onVer?.(r.id)} disabled={ocupado}>
                        {r.consecutivo || 'En espera'} · {r.tipo || 'Sin tipo'} · {etiquetaEstado(r.estado)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'correo' && (
            <>
              <div className="tail-detail-section">
                <h4>Mensaje</h4>
                <div className="tail-detail-text">{t.mensaje}</div>
              </div>
              {t.motivo && (
                <div className="tail-detail-section">
                  <h4>Por qué se clasificó así</h4>
                  <div className="tail-detail-text">{t.motivo}</div>
                </div>
              )}
            </>
          )}

          {tab === 'adjuntos' &&
            (!t.adjuntos?.length ? (
              <div className="tail-chart-empty">{cargado ? 'No tiene documentos.' : 'Cargando documentos…'}</div>
            ) : (
              <>
                {tarjetas(recibidos)}
                {enviados.length > 0 && (
                  <>
                    <h4 className="tail-adjuntos-titulo">Enviados en la respuesta</h4>
                    {tarjetas(enviados)}
                  </>
                )}
              </>
            ))}

          {tab === 'solucion' && <SolucionTab modulo="tutelas" id={t.id} version={t.estado} onVerArchivo={setAdjunto} />}

          {tab === 'traza' &&
            (!t.trazas?.length ? (
              <div className="tail-chart-empty">Sin movimientos registrados.</div>
            ) : (
              <ol className="tail-timeline">
                {[...t.trazas].reverse().map((m) => (
                  <li key={m.id}>
                    <div className="tail-timeline-head">
                      <strong>
                        {m.estadoAnterior && m.estadoAnterior !== m.estadoNuevo
                          ? `${etiquetaEstado(m.estadoAnterior)} → ${etiquetaEstado(m.estadoNuevo)}`
                          : etiquetaEstado(m.estadoNuevo)}
                      </strong>
                      <span>{formatearFechaHora(m.fechaRegistro)}</span>
                    </div>
                    <div className="tail-cell-sub">Por {m.usuarioResponsable}</div>
                    {m.observacion && <div className="tail-timeline-note">{m.observacion}</div>}
                  </li>
                ))}
              </ol>
            ))}

          {tab === 'datos' && espera && puede('ACEPTAR') && <SerieTutela series={series} value={serie} onChange={setSerie} />}
        </div>
      </Modal>

      {adjunto && (
        <FilePreviewModal adjunto={adjunto} descargable={!radicada || puede('DESCARGAR_ADJUNTOS')} onClose={() => setAdjunto(null)} />
      )}
      {ventana === 'editar' && (
        <EditarTutelaModal
          tutela={t}
          user={user}
          onClose={() => setVentana(null)}
          onGuardada={(n) => actualizada(n, 'Los datos quedaron guardados.')}
        />
      )}
      {ventana === 'cancelar' && (
        <CancelarTutelaModal
          tutela={t}
          onClose={() => setVentana(null)}
          onCancelada={(n) => actualizada(n, 'La solicitud quedó cancelada.')}
        />
      )}
      {ventana === 'solucionar' && (
        <SolucionarTutelaModal
          tutela={t}
          user={user}
          onClose={() => setVentana(null)}
          onSolucionada={(n) => actualizada(n, `${n.consecutivo}: solucionada. Consecutivo de respuesta: ${n.consecutivoRespuesta}.`)}
        />
      )}
    </>
  );
}
