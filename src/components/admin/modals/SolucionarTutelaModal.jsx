import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import Icon from '../common/Icon';
import { api } from '../../../services/api';
import { firmaEfectiva } from '../../../constants/firma';
import { ADJUNTOS } from '../../../constants/pqrsf';
import { MAX_ARCHIVOS_TUTELA, numeroProceso } from '../../../constants/tutelas';
import { validarEmail } from '../../../utils/validacion';
import useSeriesSalida from '../../../hooks/useSeriesSalida';
import useAdjuntos from '../../form/hooks/useAdjuntos';
import AdjuntoLightbox from '../../form/modals/AdjuntoLightbox';
import { ArchivosEnviar, FirmaPrevia, MAX_ENVIO } from './RespuestaCorreoModal';

const PENDIENTE = '[Escriba aquí la respuesta]';

const plantilla = (t) =>
  `Reciban un cordial saludo.\n\n` +
  (t.clase === 'ENTE_CONTROL'
    ? `En atención al requerimiento ${t.radicadoExterno}, IPS Clinical House informa que:`
    : `En atención a la acción de tutela con número de proceso ${numeroProceso(t.radicadoExterno)}${t.accionante ? `, promovida por ${t.accionante}` : ''}, IPS Clinical House informa que:`) +
  `\n\n${PENDIENTE}\n\nQuedamos atentos a cualquier requerimiento adicional.`;

/** Responde al juzgado o al ente y la soluciona: por correo desde aquí, o dejando constancia de que ya se respondió por otro medio. */
export default function SolucionarTutelaModal({ tutela: t, user, onClose, onSolucionada }) {
  const [tab, setTab] = useState('redactar'); // redactar | vista | otro
  const [destino, setDestino] = useState(t.correoEntidad || '');
  const [mensaje, setMensaje] = useState(() => plantilla(t));
  const [constancia, setConstancia] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [viendo, setViendo] = useState(null);
  const adjuntos = useAdjuntos(MAX_ENVIO, MAX_ARCHIVOS_TUTELA);
  const serie = useSeriesSalida()[0];
  const otro = tab === 'otro';
  const ente = t.clase === 'ENTE_CONTROL';

  const enviar = async (e) => {
    e.preventDefault();
    if (otro) {
      if (constancia.trim().length < 10) return setError('Explique cómo se respondió (al menos 10 caracteres).');
    } else {
      if (!validarEmail(destino)) return setError('Escriba el correo al que se responde.');
      if (mensaje.includes(PENDIENTE)) return setError(`Reemplace el texto «${PENDIENTE}» con la respuesta.`);
      if (mensaje.trim().length < 10) return setError('El mensaje es demasiado corto.');
    }
    setEnviando(true);
    setError('');
    try {
      onSolucionada(
        otro
          ? await api.cambiarEstadoTutela(t.id, 'solucionado', constancia.trim())
          : await api.solucionarTutela(t.id, { destino: destino.trim(), mensaje: mensaje.trim(), archivos: adjuntos.archivos })
      );
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <>
      <Modal
        title={ente ? 'Responder el requerimiento' : 'Responder la tutela'}
        subtitle={`${t.consecutivo} · ${t.entidad}`}
        onClose={enviando || viendo ? undefined : onClose}
        width={760}
        className="tail-modal-fit"
      >
        <form onSubmit={enviar} noValidate className="tail-modal-fit-form">
          <div className="tail-tabs">
            {[
              ['redactar', 'Responder por correo'],
              ['vista', 'Vista previa'],
              ['otro', 'Ya se respondió por otro medio']
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={tab === id ? 'active' : ''}
                onClick={() => {
                  setTab(id);
                  setError('');
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tail-modal-body tail-form-grid tail-modal-fit-body">
            {error && (
              <Alert tipo="error" onClose={() => setError('')}>
                {error}
              </Alert>
            )}
            {tab === 'redactar' && (
              <>
                <Field label={ente ? 'Correo del ente de control' : 'Correo del juzgado'} required>
                  <input type="email" value={destino} maxLength={150} onChange={(e) => setDestino(e.target.value)} />
                </Field>
                <Field label="Respuesta" required hint={serie ? `Sale con el consecutivo ${serie.siguiente}.` : undefined}>
                  <textarea className="tail-textarea-fill" value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
                </Field>
                <div className="tail-respuesta-archivos">
                  <label className="tail-btn-secondary">
                    <Icon name="paperclip" size={16} /> Adjuntar archivos
                    <input
                      type="file"
                      multiple
                      hidden
                      accept={ADJUNTOS.extensiones.join(',')}
                      onChange={(e) => {
                        adjuntos.agregar(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {adjuntos.items.length ? (
                    <ArchivosEnviar items={adjuntos.items} onVer={setViendo} onQuitar={adjuntos.quitar} />
                  ) : (
                    <small>La contestación firmada y sus pruebas. Hasta {MAX_ARCHIVOS_TUTELA} archivos, 15 MB en total.</small>
                  )}
                  {adjuntos.error && <small className="tail-text-danger">{adjuntos.error}</small>}
                </div>
              </>
            )}
            {tab === 'vista' && (
              <div className="tail-email-preview">
                <div className="tail-email-meta">
                  <div>
                    <span>Para:</span> {destino || '—'}
                  </div>
                  <div>
                    <span>Asunto:</span> Respuesta {ente ? 'al requerimiento' : 'a la tutela, proceso'} {t.radicadoExterno}
                    {t.accionante ? ` · ${t.accionante}` : ''} · {t.consecutivo} - IPS Clinical House
                  </div>
                  {adjuntos.items.length > 0 && (
                    <div>
                      <span>Archivos:</span> {adjuntos.items.map((a) => a.name).join(', ')}
                    </div>
                  )}
                </div>
                <div className="tail-email-body">
                  <img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" className="tail-email-logo" />
                  <div className="tail-email-bar" />
                  <h2>{ente ? 'Respuesta al requerimiento' : 'Respuesta a la acción de tutela'}</h2>
                  <p>
                    Señores
                    <br />
                    <strong>{t.entidad}</strong>
                  </p>
                  <p>
                    {ente ? 'Radicado u oficio' : 'Proceso'}: {t.radicadoExterno}
                    {t.accionante && (
                      <>
                        <br />
                        Accionante: {t.accionante}
                      </>
                    )}
                    <br />
                    Radicado interno: {t.consecutivo}
                    {serie && (
                      <>
                        <br />
                        Consecutivo de esta respuesta: <strong>{serie.siguiente}</strong>
                      </>
                    )}
                  </p>
                  <blockquote>{mensaje}</blockquote>
                  <FirmaPrevia firma={firmaEfectiva(user)} />
                </div>
              </div>
            )}
            {otro && (
              <Field
                label="Cómo se respondió"
                required
                hint="No se envía ningún correo: queda como constancia en la solución y la trazabilidad."
              >
                <textarea
                  rows={5}
                  maxLength={5000}
                  value={constancia}
                  onChange={(e) => setConstancia(e.target.value)}
                  placeholder="Por ejemplo: se radicó por la plataforma del juzgado el 05/01 a las 3:00 p. m., con el soporte 12345."
                />
              </Field>
            )}
            <small>
              Al terminar queda <strong>Solucionada</strong> y no se puede volver a abrir.
            </small>
          </div>

          <div className="tail-modal-footer">
            <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={enviando}>
              Cancelar
            </button>
            <button type="submit" className="tail-btn-primary" disabled={enviando}>
              <Icon name={otro ? 'check' : 'send'} size={16} />{' '}
              {enviando ? (otro ? 'Guardando…' : 'Enviando…') : otro ? 'Marcar solucionada' : 'Enviar y solucionar'}
            </button>
          </div>
        </form>
      </Modal>
      {viendo && <AdjuntoLightbox item={viendo} onClose={() => setViendo(null)} />}
    </>
  );
}
