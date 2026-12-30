import React, { useCallback, useEffect, useState } from 'react';

const ANCHO = 260;

/**
 * Globo con el detalle de una marca (barra, celda, columna) al pasar el mouse o llegar con el teclado.
 * Uso: const [globo, nodo] = useGlobo();  <button {...globo({ titulo, filas: [{ color, label, valor }], nota })} />  {nodo}
 */
export default function useGlobo() {
  const [activo, setActivo] = useState(null);

  const globo = useCallback((contenido) => {
    const mostrar = (x, y) => setActivo({ x, y, contenido });
    const ocultar = () => setActivo(null);
    return {
      onPointerMove: (e) => e.pointerType === 'mouse' && mostrar(e.clientX, e.clientY),
      onPointerLeave: ocultar,
      onPointerDown: ocultar, // al tocar, la gráfica cambia y la marca puede ya no estar ahí
      onFocus: (e) => {
        if (!e.target.matches(':focus-visible')) return;
        const r = e.currentTarget.getBoundingClientRect();
        mostrar(r.left + Math.min(r.width / 2, 200), r.bottom);
      },
      onBlur: ocultar
    };
  }, []);

  const visible = activo !== null;
  useEffect(() => {
    if (!visible) return undefined;
    const ocultar = () => setActivo(null);
    window.addEventListener('scroll', ocultar, { passive: true });
    return () => window.removeEventListener('scroll', ocultar);
  }, [visible]);

  let nodo = null;
  if (activo) {
    const { titulo, filas = [], nota } = activo.contenido;
    const izquierda = Math.max(8, Math.min(activo.x + 14, window.innerWidth - ANCHO - 8));
    const abajo = activo.y > window.innerHeight * 0.6;
    nodo = (
      <div
        className="rep-globo"
        role="status"
        style={{ left: izquierda, maxWidth: ANCHO, ...(abajo ? { bottom: window.innerHeight - activo.y + 14 } : { top: activo.y + 16 }) }}
      >
        <strong>{titulo}</strong>
        {filas.map((f) => (
          <span key={f.label} className="rep-globo-fila">
            <i style={{ background: f.color || 'transparent' }} />
            <b>{f.valor}</b> {f.label}
          </span>
        ))}
        {nota && <small>{nota}</small>}
      </div>
    );
  }
  return [globo, nodo];
}
