import React, { useState } from 'react';
import { detalleAuditoria, textoValor } from '../../../utils/detalleAuditoria';

/** Líneas que se ven sin desplegar; el resto con «Ver más». */
const VISIBLES = 3;

/**
 * Detalle de una acción de la auditoría: primero los cambios realizados («Campo: antes → después»),
 * luego los datos de la acción.
 */
export default function DetalleAuditoria({ evento }) {
  const [abierto, setAbierto] = useState(false);
  const lineas = detalleAuditoria(evento.detalles, evento.accion).sort((a, b) => Number(b.esCambio) - Number(a.esCambio));

  if (!lineas.length) return <span className="tail-cell-muted">—</span>;

  const mostradas = abierto ? lineas : lineas.slice(0, VISIBLES);
  const ocultas = lineas.length - mostradas.length;

  return (
    <div className="tail-audit-detalle">
      {mostradas.map((l, i) => (
        <div key={i} className={`tail-audit-linea ${l.esCambio ? 'cambio' : ''}`}>
          <span className="tail-audit-campo">{l.etiqueta}:</span>{' '}
          {l.esCambio ? (
            <>
              <span className="tail-audit-antes">{textoValor(l.antes)}</span>
              <span className="tail-audit-flecha" aria-label="cambió a">
                →
              </span>
              <span className="tail-audit-despues">{textoValor(l.despues)}</span>
            </>
          ) : (
            <span className="tail-audit-valor">{textoValor(l.valor)}</span>
          )}
        </div>
      ))}
      {(ocultas > 0 || abierto) && lineas.length > VISIBLES && (
        <button type="button" className="tail-audit-mas" onClick={() => setAbierto((v) => !v)}>
          {abierto ? 'Ver menos' : `Ver más (${ocultas})`}
        </button>
      )}
    </div>
  );
}
