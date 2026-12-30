import React, { useEffect } from 'react';
import BotonVistaPrevia from '../../common/BotonVistaPrevia';
import { pdfPqrsf } from '../../../utils/documentos';
import useBloquearScroll from '../../../hooks/useBloquearScroll';

/** Confirmación de radicación con el número oficial y el comprobante en PDF. */
export default function RadicacionExitosaModal({
  radicacion: r,
  onNueva,
  generarPdf = pdfPqrsf,
  texto = 'Su requerimiento ha sido ingresado en el Sistema Oficial de Información y Atención al Usuario (SIAU) de IPS Clinical House.'
}) {
  useBloquearScroll();
  // Cerrar con Escape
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
          ¡Solicitud Radicada Exitosamente!
        </h2>
        <p className="success-text">{texto}</p>

        <div className="consecutive-banner">
          <div className="consecutive-label">Número Oficial de Radicado:</div>
          <div className="consecutive-number">{r.consecutivo}</div>
          <div className="consecutive-hint">Conserve este código para seguimiento institucional</div>
        </div>

        <div className="success-actions">
          <BotonVistaPrevia
            tipo="pdf"
            className="btn-admin-header"
            generar={() => generarPdf(r)}
            title="Su solicitud en el formato institucional"
          >
            Ver PDF
          </BotonVistaPrevia>
          <button type="button" className="btn-submit btn-inline" onClick={onNueva}>
            Radicar Nueva Solicitud
          </button>
        </div>
      </div>
    </div>
  );
}
