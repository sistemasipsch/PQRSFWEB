import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { api } from '../../../services/api';
import { formatearBytes, formatearFechaHora } from '../../../utils/format';
import { puedeEn } from '../../../utils/permisos';
import FilePreviewModal from './FilePreviewModal';

/** Una solicitud interna ya enviada. */
export default function DetalleInternaModal({ user, solicitud, onClose }) {
  const [s, setS] = useState(solicitud);
  const [error, setError] = useState('');
  const [adjunto, setAdjunto] = useState(null);

  useEffect(() => {
    let vivo = true;
    api
      .obtenerInterna(solicitud.id)
      .then((r) => vivo && setS(r))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [solicitud.id]);

  const datos = [
    ['Entidad', s.entidad],
    ['Dirigido a', s.dirigidoA],
    ['Para', s.correoDestino],
    ['Con copia a', s.copia],
    ['Asunto', s.asunto],
    ['Sede', s.sede]
  ].filter(([, v]) => v);

  return (
    <>
      <Modal
        width={760}
        onClose={adjunto ? undefined : onClose}
        title={
          <div className="tail-detail-title">
            <span className="tail-radicado-pill static">{s.consecutivo}</span>
            <span className="tail-tipo-pill">Solicitud interna</span>
          </div>
        }
        subtitle={`${s.enviado === false ? 'Registrada' : 'Enviada'} el ${formatearFechaHora(s.fecha)} por ${s.usuarioNombre}`}
      >
        {error && <div className="tail-detail-inline-error">{error}</div>}
        {s.enviado === false && (
          <div className="tail-correo-banner cancelada">
            <Icon name="alert" size={16} />
            <span>El correo no salió: el correo del sistema estaba apagado cuando se registró.</span>
          </div>
        )}
        <div className="tail-modal-body">
          <div className="tail-detail-section">
            <dl>
              {datos.map(([k, v]) => (
                <React.Fragment key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
          <div className="tail-detail-section">
            <h4>Descripción</h4>
            <div className="tail-detail-text">{s.mensaje ?? (error ? '—' : 'Cargando…')}</div>
          </div>
          {puedeEn(user, 'ADJUNTOS_INTERNAS', s.sede) && s.adjuntos?.length > 0 && (
            <div className="tail-detail-section">
              <h4>Archivos enviados</h4>
              <div className="tail-attachments-grid">
                {s.adjuntos.map((a) => (
                  <button key={a.id} type="button" className="tail-attachment-card" onClick={() => setAdjunto(a)}>
                    <span className="tail-attachment-icon">
                      <Icon name="paperclip" size={20} />
                    </span>
                    <span className="tail-attachment-name" title={a.nombreOriginal}>
                      {a.nombreOriginal}
                    </span>
                    <span className="tail-cell-sub">{formatearBytes(a.tamanoBytes)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>
      {adjunto && (
        <FilePreviewModal
          adjunto={adjunto}
          descargable={puedeEn(user, 'DESCARGAR_ADJUNTOS_INTERNAS', s.sede)}
          onClose={() => setAdjunto(null)}
        />
      )}
    </>
  );
}
