import React, { useEffect, useRef } from 'react';

const ANCHO = 640;
const ALTO = 170;

/** Recuadro para firmar con el dedo o el mouse. `valor` es la imagen PNG (data URL) o '' si no hay firma. */
export default function CampoFirma({ id, label, valor, onValor }) {
  const lienzo = useRef(null);
  const trazo = useRef(null); // último punto del trazo en curso

  // Al limpiar el formulario se borra el dibujo
  useEffect(() => {
    if (!valor) lienzo.current?.getContext('2d').clearRect(0, 0, ANCHO, ALTO);
  }, [valor]);

  const punto = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * ANCHO) / r.width, y: ((e.clientY - r.top) * ALTO) / r.height };
  };

  const empezar = (e) => {
    if (e.button > 0 || e.currentTarget.matches(':disabled') || e.currentTarget.closest('fieldset:disabled')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    trazo.current = punto(e);
  };

  const mover = (e) => {
    if (!trazo.current) return;
    const p = punto(e);
    const ctx = e.currentTarget.getContext('2d');
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b2545';
    ctx.beginPath();
    ctx.moveTo(trazo.current.x, trazo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    trazo.current = { ...p, dibujado: true };
  };

  const terminar = () => {
    if (trazo.current?.dibujado) onValor(lienzo.current.toDataURL('image/png'));
    trazo.current = null;
  };

  return (
    <div className="form-group campo-firma">
      <div className="campo-firma-cabecera">
        <label htmlFor={id}>{label}</label>
        {valor && (
          <button type="button" className="datos-link" onClick={() => onValor('')}>
            Borrar firma
          </button>
        )}
      </div>
      <div className="campo-firma-lienzo">
        <canvas
          id={id}
          ref={lienzo}
          width={ANCHO}
          height={ALTO}
          role="img"
          aria-label={valor ? 'Firma registrada' : 'Recuadro para firmar'}
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={terminar}
          onPointerCancel={terminar}
        />
        {!valor && <span className="campo-firma-guia">Firme aquí con el dedo o el mouse</span>}
      </div>
    </div>
  );
}
