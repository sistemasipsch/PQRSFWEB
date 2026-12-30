import React, { useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import Field, { Alert } from '../common/Field';
import { firmaEfectiva } from '../../../constants/firma';
import { formatearFechaHora } from '../../../utils/format';

const redactar = (c, motivo) =>
  `Apreciado(a) ${c.nombreRemitente || 'usuario(a)'}:\n\n` +
  `Recibimos su correo${c.asunto ? ` «${c.asunto}»` : ''}. Después de revisarlo, le informamos que su solicitud no fue radicada como PQRSF ` +
  `porque no cumple con los requisitos para tramitarla.\n\n` +
  (motivo.trim() ? `Motivo: ${motivo.trim()}\n\n` : '') +
  `Si desea presentar una petición, queja, reclamo, sugerencia o felicitación, envíenos un correo nuevo con su nombre, su documento, ` +
  `los datos del paciente y lo que ocurrió. Con gusto lo atenderemos.`;

/** Confirma que se cancela una solicitud de la sala de espera y deja ver y modificar el correo que se le envía a la persona. */
export default function CancelarSolicitudModal({ correo: c, user, onClose, onConfirmar }) {
  const firma = firmaEfectiva(user);
  const [paso, setPaso] = useState('confirmar'); // confirmar | ver | modificar
  const [motivo, setMotivo] = useState('');
  const [asunto, setAsunto] = useState(`Re: ${(c.asunto || 'Su solicitud').replace(/^(re\s*:\s*)+/i, '')}`.slice(0, 200));
  const [propio, setPropio] = useState(null); // mensaje escrito a mano; null = el sugerido
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const mensaje = propio ?? redactar(c, motivo);
  const conCorreo = Boolean(c.remitente);

  const confirmar = async () => {
    if (conCorreo && !asunto.trim()) return setError('Escriba el asunto del correo.');
    if (conCorreo && mensaje.trim().length < 10) return setError('El mensaje es demasiado corto.');
    setEnviando(true);
    setError('');
    try {
      await onConfirmar({ motivo, asunto: asunto.trim(), mensaje: mensaje.trim() });
    } catch (e) {
      setError(e.message);
      setEnviando(false);
    }
  };

  return (
    <Modal
      title={paso === 'confirmar' ? '¿Cancelar esta solicitud de PQRSF?' : 'Correo que se le enviará'}
      subtitle={`${c.asunto || '(sin asunto)'} · ${c.nombreRemitente || c.remitente || 'Sin remitente'} · ${formatearFechaHora(c.recibidoEl)}`}
      onClose={enviando ? undefined : onClose}
      width={paso === 'confirmar' ? 560 : 760}
      footer={
        <>
          <button
            type="button"
            className="tail-btn-secondary"
            onClick={paso === 'confirmar' ? onClose : () => setPaso('confirmar')}
            disabled={enviando}
          >
            Volver
          </button>
          {conCorreo && paso === 'confirmar' && (
            <button type="button" className="tail-btn-secondary" onClick={() => setPaso('ver')} disabled={enviando}>
              <Icon name="eye" size={16} /> Ver correo
            </button>
          )}
          <button type="button" className="tail-btn-danger" onClick={confirmar} disabled={enviando}>
            {enviando ? 'Enviando…' : conCorreo ? 'Cancelar solicitud y enviar' : 'Cancelar solicitud'}
          </button>
        </>
      }
    >
      {paso !== 'confirmar' && (
        <div className="tail-tabs">
          <button type="button" className={paso === 'ver' ? 'active' : ''} onClick={() => setPaso('ver')}>
            Vista preliminar
          </button>
          <button type="button" className={paso === 'modificar' ? 'active' : ''} onClick={() => setPaso('modificar')}>
            Modificar
          </button>
        </div>
      )}
      <div className="tail-modal-body tail-form-grid">
        {error && (
          <Alert tipo="error" onClose={() => setError('')}>
            {error}
          </Alert>
        )}
        {paso === 'confirmar' && (
          <>
            <div className="tail-confirm-box">
              <Icon name="alert" size={20} />
              <div>
                No se radica ni toma número, y queda como <strong>Cancelada</strong> en la sala de espera.{' '}
                {conCorreo ? (
                  <>
                    A <strong>{c.remitente}</strong> se le envía un correo que explica que no cumple con los requisitos.
                  </>
                ) : (
                  'No se sabe quién la envió, así que no sale ningún correo.'
                )}
              </div>
            </div>
            <Field
              label="Motivo (opcional)"
              hint={
                !conCorreo
                  ? undefined
                  : propio === null
                    ? 'Se incluye en el correo.'
                    : 'Usted ya modificó el correo: este motivo no se le agrega.'
              }
            >
              <textarea id="motivo-cancelacion" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </Field>
          </>
        )}
        {paso === 'modificar' && (
          <>
            <Field label="Asunto" required>
              <input id="asunto-cancelacion" type="text" value={asunto} maxLength={200} onChange={(e) => setAsunto(e.target.value)} />
            </Field>
            <Field label="Mensaje" required>
              <textarea id="mensaje-cancelacion" rows={13} value={mensaje} maxLength={5000} onChange={(e) => setPropio(e.target.value)} />
            </Field>
            {propio !== null && (
              <button type="button" className="tail-btn-secondary" onClick={() => setPropio(null)}>
                Volver al mensaje sugerido
              </button>
            )}
          </>
        )}
        {paso === 'ver' && (
          <div className="tail-email-preview">
            <div className="tail-email-meta">
              <div>
                <span>Para:</span> {c.remitente}
              </div>
              <div>
                <span>Asunto:</span> {asunto}
              </div>
            </div>
            <div className="tail-email-body">
              <img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" className="tail-email-logo" />
              <div className="tail-email-bar" />
              <h2>Respuesta a su correo</h2>
              <p className="tail-email-texto">{mensaje}</p>
              <p>Cordialmente,</p>
              <p>
                <strong>{firma.nombre}</strong>
                <br />
                <span className="tail-cell-sub">
                  {firma.cargo}
                  <br />
                  {firma.direccion}
                  <br />
                  {firma.telefono}
                  <br />
                  <em>{firma.lema}</em>
                </span>
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
