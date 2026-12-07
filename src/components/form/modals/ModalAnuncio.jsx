import React, { useEffect, useRef } from 'react';
import useBloquearScroll from '../../../hooks/useBloquearScroll';
import '../../../styles/modal-anuncio.css';

/**
 * Modal informativo (imagen) que se muestra al entrar a un formulario público.
 * Se cierra con la X, con Escape o con clic fuera; luego se muestra la autorización de datos.
 * `anchoPorcentaje`: ancho en pantalla configurado en el panel (en celulares ocupa casi todo el ancho).
 */
export default function ModalAnuncio({ modal, onCerrar }) {
  useBloquearScroll();
  const cerrarRef = useRef(null);

  useEffect(() => {
    cerrarRef.current?.focus();
    // En captura: Escape cierra solo este modal, no la ventana que esté debajo (vista previa del panel)
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onCerrar();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onCerrar]);

  const ancho = Math.max(30, Math.min(100, Number(modal.anchoPorcentaje) || 60));

  return (
    <div className="anuncio-overlay" onMouseDown={onCerrar}>
      <div
        className="anuncio-card"
        style={{ '--anuncio-ancho': `${ancho}vw`, '--anuncio-proporcion': modal.proporcion || 1 }}
        role="dialog"
        aria-modal="true"
        aria-label={modal.titulo || 'Aviso informativo'}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button ref={cerrarRef} type="button" className="anuncio-cerrar" onClick={onCerrar} aria-label="Cerrar aviso">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <img src={modal.imagen} alt={modal.titulo || 'Aviso informativo'} className="anuncio-imagen" draggable={false} />
      </div>
    </div>
  );
}
