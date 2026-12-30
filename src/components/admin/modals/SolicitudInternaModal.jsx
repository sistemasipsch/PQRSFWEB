import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import Icon from '../common/Icon';
import NumeroSalida from '../common/NumeroSalida';
import { api } from '../../../services/api';
import { ADJUNTOS } from '../../../constants/pqrsf';
import { firmaEfectiva } from '../../../constants/firma';
import useSeriesSalida from '../../../hooks/useSeriesSalida';
import { formatearFecha } from '../../../utils/format';
import useAdjuntos from '../../form/hooks/useAdjuntos';
import AdjuntoLightbox from '../../form/modals/AdjuntoLightbox';
import { ArchivosEnviar, FirmaPrevia, MAX_ENVIO } from './RespuestaCorreoModal';

const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]+$/;
const PENDIENTE = '[Escriba aquí la solicitud]';
const PLANTILLA =
  'Reciba un cordial saludo.\n\n' +
  'Por medio de la presente, IPS Clinical House se permite solicitar lo siguiente:\n\n' +
  `${PENDIENTE}\n\n` +
  'Agradecemos enviar su respuesta a este mismo correo. Quedamos atentos a cualquier inquietud.';

const separar = (texto) => texto.split(/[,;\s]+/).filter(Boolean);

/** Redacta y envía una solicitud a otra entidad. `sedes`: nombres de las sedes desde las que el usuario puede enviarla. */
export default function SolicitudInternaModal({ user, sedes, onClose, onEnviada }) {
  const firma = firmaEfectiva(user);
  const series = useSeriesSalida();
  const [datos, setDatos] = useState({
    sede: sedes.length === 1 ? sedes[0] : '',
    entidad: '',
    dirigidoA: '',
    correoDestino: '',
    copia: '',
    asunto: '',
    mensaje: PLANTILLA,
    serie: ''
  });
  const [vista, setVista] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [viendo, setViendo] = useState(null);
  const adjuntos = useAdjuntos(MAX_ENVIO);

  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }));
  const serie = series.find((s) => s.base === datos.serie) || series[0];

  const revisar = () => {
    if (!datos.sede) return 'Elija la sede que envía la solicitud.';
    if (!datos.entidad.trim()) return 'Escriba la entidad a la que se dirige.';
    const para = separar(datos.correoDestino);
    if (!para.length) return 'Escriba el correo de destino.';
    const malo = [...para, ...separar(datos.copia)].find((c) => !EMAIL.test(c));
    if (malo) return `Este correo no es válido: ${malo}`;
    if (!datos.asunto.trim()) return 'Escriba el asunto.';
    if (datos.mensaje.includes(PENDIENTE)) return `Reemplace el texto «${PENDIENTE}» con lo que va a solicitar.`;
    if (datos.mensaje.trim().length < 10) return 'La descripción es demasiado corta.';
    return '';
  };

  const enviar = async (e) => {
    e.preventDefault();
    const falta = revisar();
    if (falta) {
      setVista(false);
      return setError(falta);
    }
    setEnviando(true);
    setError('');
    try {
      onEnviada(await api.enviarInterna({ ...datos, archivos: adjuntos.archivos }));
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <Modal
      title="Nueva solicitud interna"
      subtitle="Salida de oficio a otra entidad"
      onClose={enviando || viendo ? undefined : onClose}
      width={820}
    >
      <form onSubmit={enviar} noValidate>
        <div className="tail-tabs">
          <button type="button" className={!vista ? 'active' : ''} onClick={() => setVista(false)}>
            Redactar
          </button>
          <button type="button" className={vista ? 'active' : ''} onClick={() => setVista(true)}>
            Vista previa
          </button>
        </div>

        <div className="tail-modal-body tail-form-grid">
          {error && (
            <Alert tipo="error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          {!vista ? (
            <>
              <NumeroSalida serie={serie}>
                {series.length > 1 && (
                  <label>
                    <span>Consecutivo</span>
                    <select className="tail-select-control tail-select-sm" value={datos.serie} onChange={cambiar('serie')}>
                      {series.map((s, i) => (
                        <option key={s.base} value={i ? s.base : ''}>
                          {s.prefijo}
                          {s.principal ? ' (principal)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </NumeroSalida>
              <div className="tail-form-row">
                <Field label="Entidad" required>
                  <input
                    type="text"
                    value={datos.entidad}
                    onChange={cambiar('entidad')}
                    maxLength={200}
                    placeholder="A quién se le solicita"
                  />
                </Field>
                <Field label="Dirigido a">
                  <input
                    type="text"
                    value={datos.dirigidoA}
                    onChange={cambiar('dirigidoA')}
                    maxLength={200}
                    placeholder="Persona, cargo o área (opcional)"
                  />
                </Field>
                <Field label="Para" required hint="Si son varios correos, sepárelos con coma.">
                  <input type="text" inputMode="email" value={datos.correoDestino} onChange={cambiar('correoDestino')} />
                </Field>
                <Field label="Con copia a" hint="Opcional">
                  <input type="text" inputMode="email" value={datos.copia} onChange={cambiar('copia')} />
                </Field>
                <Field label="Asunto" required>
                  <input type="text" value={datos.asunto} onChange={cambiar('asunto')} maxLength={200} />
                </Field>
                <Field label="Sede que la envía" required>
                  <select value={datos.sede} onChange={cambiar('sede')}>
                    <option value="">Seleccione la sede</option>
                    {sedes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Descripción" required>
                <textarea rows={10} value={datos.mensaje} onChange={cambiar('mensaje')} />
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
                  <small>Hasta 3 archivos (PDF, Word o imágenes), 15 MB en total.</small>
                )}
                {adjuntos.error && <small className="tail-text-danger">{adjuntos.error}</small>}
              </div>
            </>
          ) : (
            <div className="tail-email-preview">
              <div className="tail-email-meta">
                <div>
                  <span>Para:</span> {datos.correoDestino}
                </div>
                {datos.copia.trim() && (
                  <div>
                    <span>Copia:</span> {datos.copia}
                  </div>
                )}
                <div>
                  <span>Asunto:</span> {[serie?.siguiente, datos.asunto].filter(Boolean).join(' · ')}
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
                <h2>Solicitud de IPS Clinical House</h2>
                <dl className="tail-email-datos">
                  {[
                    ['Radicado', serie?.siguiente],
                    ['Fecha', formatearFecha(new Date())],
                    ['Señores', datos.entidad],
                    ['Atención', datos.dirigidoA],
                    ['Asunto', datos.asunto]
                  ]
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <React.Fragment key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </React.Fragment>
                    ))}
                </dl>
                <p style={{ whiteSpace: 'pre-wrap' }}>{datos.mensaje}</p>
                <FirmaPrevia firma={firma} />
              </div>
            </div>
          )}
        </div>

        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={enviando}>
            <Icon name="send" size={16} /> {enviando ? 'Enviando…' : 'Enviar solicitud'}
          </button>
        </div>
      </form>
      {viendo && <AdjuntoLightbox item={viendo} onClose={() => setViendo(null)} />}
    </Modal>
  );
}
