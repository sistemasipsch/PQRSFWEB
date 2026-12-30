import React, { useEffect } from 'react';
import BotonVistaPrevia from '../common/BotonVistaPrevia';
import { pdfComprobanteReintegro } from '../../utils/documentos';
import useBloquearScroll from '../../hooks/useBloquearScroll';

/** Confirmación de radicación del reintegro (mismo diseño que la confirmación de PQRSF). */
export default function ReintegroExitosoModal({ radicacion: r, onNueva, texto }) {
  useBloquearScroll();
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onNueva();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNueva]);

  return (
    <div className="modal-overlay">
      <div className="modal-content-card success-card" role="dialog" aria-modal="true" aria-labelledby="exito-titulo">
        <button type="button" className="modal-close-x" onClick={onNueva} aria-label="Cerrar" title="Cerrar">
          &times;
        </button>

        <div className="success-badge-icon">&#10003;</div>

        <h2 id="exito-titulo" className="success-title">
          ¡Solicitud de reintegro radicada!
        </h2>
        <p className="success-text">
          {texto || (
            <>
              Recibimos su solicitud y sus documentos. Una vez validados, se procederá con el trámite correspondiente. Enviamos la
              confirmación a <strong>{r.pagadorCorreo}</strong>.
            </>
          )}
        </p>

        <div className="consecutive-banner">
          <div className="consecutive-label">Número de Radicado:</div>
          <div className="consecutive-number">{r.consecutivo}</div>
          <div className="consecutive-hint">Conserve este código para hacer seguimiento a su solicitud</div>
        </div>

        <div className="success-actions">
          <BotonVistaPrevia
            tipo="pdf"
            className="btn-admin-header"
            generar={() => pdfComprobanteReintegro(r)}
            title="Comprobante de su solicitud"
          >
            Ver PDF
          </BotonVistaPrevia>
          <button type="button" className="btn-submit btn-inline" onClick={onNueva}>
            Radicar nueva solicitud
          </button>
        </div>
      </div>
    </div>
  );
}
