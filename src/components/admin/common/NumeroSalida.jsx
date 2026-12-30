import React from 'react';

/** Último consecutivo entregado y el que se le va a asignar a la salida que se está haciendo. */
export default function NumeroSalida({ serie, etiqueta = 'Se le asignará', children }) {
  if (!serie) return null;
  return (
    <div className="tail-numero-salida">
      <div>
        <span>Último consecutivo</span>
        <strong>{serie.ultimo || 'Ninguno este año'}</strong>
      </div>
      <div className="siguiente">
        <span>{etiqueta}</span>
        <strong>{serie.siguiente}</strong>
      </div>
      {children}
    </div>
  );
}
