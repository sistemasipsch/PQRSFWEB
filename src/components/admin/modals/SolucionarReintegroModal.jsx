import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import Icon from '../common/Icon';
import { api } from '../../../services/api';
import { firmaEfectiva } from '../../../constants/firma';
import { ADJUNTOS } from '../../../constants/pqrsf';
import useSeriesSalida from '../../../hooks/useSeriesSalida';
import useAdjuntos from '../../form/hooks/useAdjuntos';
import AdjuntoLightbox from '../../form/modals/AdjuntoLightbox';
import { ArchivosEnviar, FirmaPrevia, MAX_ENVIO } from './RespuestaCorreoModal';

const PENDIENTE = '[Escriba aquí la respuesta]';

const plantilla = (r) =>
  `Reciba un cordial saludo.\n\nEn atención a su solicitud de reintegro ${r.consecutivo}, le informamos que:\n\n${PENDIENTE}\n\n` +
  `Agradecemos su confianza en IPS Clinical House.`;

/** Soluciona un reintegro: la respuesta y los archivos le llegan al solicitante y quedan en la pestaña «Solución». */
export default function SolucionarReintegroModal({ reintegro: r, user, onClose, onSolucionado }) {
  const [mensaje, setMensaje] = useState(() => plantilla(r));
  const [vista, setVista] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [viendo, setViendo] = useState(null);
  const adjuntos = useAdjuntos(MAX_ENVIO);
  const serie = useSeriesSalida()[0];

  const enviar = async (e) => {
    e.preventDefault();
    if (mensaje.includes(PENDIENTE)) return setError(`Reemplace el texto «${PENDIENTE}» con la respuesta al solicitante.`);
    if (mensaje.trim().length < 10) return setError('El mensaje es demasiado corto.');
    setEnviando(true);
    setError('');
    try {
      onSolucionado(await api.solucionarReintegro(r.id, { mensaje: mensaje.trim(), archivos: adjuntos.archivos }));
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <>
      <Modal
        title="Solucionar reintegro"
        subtitle={`${r.consecutivo} · ${r.pagadorNombre}`}
        onClose={onClose}
        width={760}
        className="tail-modal-fit"
      >
        <form onSubmit={enviar} noValidate className="tail-modal-fit-form">
          <div className="tail-tabs">
            <button type="button" className={!vista ? 'active' : ''} onClick={() => setVista(false)}>
              Redactar
            </button>
            <button type="button" className={vista ? 'active' : ''} onClick={() => setVista(true)}>
              Vista previa
            </button>
          </div>

          <div className="tail-modal-body tail-form-grid tail-modal-fit-body">
            {error && (
              <Alert tipo="error" onClose={() => setError('')}>
                {error}
              </Alert>
            )}
            {!vista ? (
              <>
                <p className="tail-numero-respuesta">
                  Se enviará a <strong>{r.pagadorCorreo}</strong>
                  {serie && (
                    <>
                      {' '}
                      con el consecutivo <strong>{serie.siguiente}</strong>
                    </>
                  )}
                </p>
                <Field label="Respuesta para el solicitante" required>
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
                    <small>Por ejemplo, el comprobante del pago. Hasta 3 archivos, 15 MB en total.</small>
                  )}
                  {adjuntos.error && <small className="tail-text-danger">{adjuntos.error}</small>}
                </div>
                <small>
                  Al enviar, la solicitud queda <strong>Solucionada</strong> y no se puede volver a abrir.
                </small>
              </>
            ) : (
              <div className="tail-email-preview">
                <div className="tail-email-meta">
                  <div>
                    <span>Para:</span> {r.pagadorCorreo}
                  </div>
                  <div>
                    <span>Asunto:</span> Respuesta a su solicitud de reintegro {r.consecutivo} - IPS Clinical House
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
                  <h2>Respuesta a su solicitud de reintegro</h2>
                  <p>
                    Apreciado(a) <strong>{r.pagadorNombre}</strong>,
                  </p>
                  <p>
                    Su solicitud de reintegro <strong>{r.consecutivo}</strong> fue solucionada. Esta es la respuesta:
                  </p>
                  <blockquote>{mensaje}</blockquote>
                  {serie && (
                    <p>
                      Consecutivo de esta respuesta: <strong>{serie.siguiente}</strong>
                    </p>
                  )}
                  <FirmaPrevia firma={firmaEfectiva(user)} />
                </div>
              </div>
            )}
          </div>

          <div className="tail-modal-footer">
            <button type="button" className="tail-btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="tail-btn-primary" disabled={enviando}>
              <Icon name="send" size={16} /> {enviando ? 'Enviando…' : 'Enviar y solucionar'}
            </button>
          </div>
        </form>
      </Modal>
      {viendo && <AdjuntoLightbox item={viendo} onClose={() => setViendo(null)} />}
    </>
  );
}
