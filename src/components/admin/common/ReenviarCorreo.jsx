import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import Modal from './Modal';
import { api } from '../../../services/api';

/** Lo que dice el servidor («Correo reenviado a … con 2 archivos. No se pudieron incluir: …»), sin la dirección: esa queda en la trazabilidad. */
const leerResultado = (mensaje = '') => ({
  archivos: Number(mensaje.match(/ con (\d+) archivos?\./)?.[1] || 0),
  faltantes: mensaje.match(/No se pudieron incluir: (.+)\.$/)?.[1] || ''
});

/** Resultado del reenvío, para mostrarlo dentro del detalle. aviso: { consecutivo, archivos, faltantes }. */
export function AvisoReenvio({ aviso, onCerrar }) {
  if (!aviso) return null;
  const { consecutivo, archivos, faltantes } = aviso;
  return (
    <div className={`tail-reenvio-aviso ${faltantes ? 'incompleto' : ''}`} role="status">
      <span className="tail-reenvio-aviso-icono">
        <Icon name={faltantes ? 'alert' : 'check'} size={18} />
      </span>
      <div className="tail-reenvio-aviso-texto">
        <strong>{faltantes ? 'Notificación reenviada, pero faltaron archivos' : 'Notificación reenviada'}</strong>
        <span>
          La radicación {consecutivo} se envió de nuevo
          {archivos > 0 ? ` con ${archivos} ${archivos === 1 ? 'archivo adjunto' : 'archivos adjuntos'}.` : '.'}
        </span>
        {faltantes && <span>No se pudieron incluir: {faltantes}.</span>}
      </div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso">
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

/** Los archivos que van en el correo: los de la solicitud, no los de la respuesta. */
const deLaSolicitud = (a) => !a.enRespuesta && a.tipoDocumento !== 'RESPUESTA';

/** Botón que repite completa la notificación de la radicación, con sus archivos. modulo: 'pqrsf' | 'reintegros'. */
export default function ReenviarCorreo({ modulo, solicitud, recargar, onRecargada, onAviso }) {
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const enCurso = useRef(false);

  // Mientras se envía no se cierra: el funcionario debe ver si salió o no
  const cerrar = () => !enCurso.current && setAbierto(false);

  // En la fase de captura: Escape cierra solo esta ventana, no el detalle que está debajo
  useEffect(() => {
    if (!abierto) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      cerrar();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [abierto]);

  const abrir = () => {
    setError('');
    onAviso(null);
    setAbierto(true);
  };

  const reenviar = async () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError('');
    try {
      const { message } = await api.reenviarAviso(modulo, solicitud.id);
      setAbierto(false);
      onAviso({ consecutivo: solicitud.consecutivo, ...leerResultado(message) });
      // El correo ya salió: si falla la recarga, solo queda sin actualizar la trazabilidad en pantalla
      await recargar(solicitud.id).then(onRecargada, console.error);
    } catch (e) {
      setError(e.message);
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  };

  const archivos = (solicitud.adjuntos || []).filter(deLaSolicitud).length;

  return (
    <>
      <button
        type="button"
        className="tail-btn-secondary"
        onClick={abrir}
        title="Enviar otra vez la notificación de la radicación, con los archivos"
      >
        <Icon name="send" size={16} /> Reenviar notificación
      </button>
      {abierto &&
        createPortal(
          <Modal
            title="Reenviar notificación"
            onClose={cerrar}
            width={460}
            footer={
              <>
                <button type="button" className="tail-btn-secondary" onClick={cerrar} disabled={enviando}>
                  Cancelar
                </button>
                <button type="button" className="tail-btn-primary" onClick={reenviar} disabled={enviando} autoFocus>
                  <Icon name="send" size={16} /> {enviando ? 'Reenviando…' : error ? 'Intentar de nuevo' : 'Reenviar'}
                </button>
              </>
            }
          >
            <div className="tail-modal-body tail-reenvio">
              <span className="tail-reenvio-icono">
                <Icon name="mail" size={26} />
              </span>
              <p className="tail-reenvio-texto">Se reenviará la notificación de la radicación</p>
              <span className="tail-reenvio-radicado">{solicitud.consecutivo}</span>
              <ul className="tail-reenvio-lista">
                <li>
                  <Icon name="file" size={16} /> Toda la información de la solicitud
                </li>
                <li>
                  <Icon name="paperclip" size={16} />
                  {archivos > 0
                    ? `${archivos} ${archivos === 1 ? 'archivo adjunto' : 'archivos adjuntos'}`
                    : 'Los archivos con los que se radicó, si los tiene'}
                </li>
                <li>
                  <Icon name="clock" size={16} /> El reenvío quedará en la trazabilidad
                </li>
              </ul>
              {error && (
                <div className="tail-alert error" role="alert">
                  {error}
                </div>
              )}
            </div>
          </Modal>,
          document.body
        )}
    </>
  );
}
