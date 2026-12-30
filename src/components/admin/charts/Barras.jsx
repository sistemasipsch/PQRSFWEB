import React from 'react';
import { porcentaje } from '../../../utils/csv';
import useGlobo from './useGlobo';

const entero = (parte, total) => Math.round(porcentaje(parte, total));

/**
 * Barras horizontales con el nombre a la izquierda y el valor a la derecha.
 * items: [{ nombre, total, aviso?, partes?: [{ label, color, valor }] }]. Con `partes` la barra se divide por colores.
 * `onElegir(nombre)`: hace que cada barra se pueda tocar.
 */
export default function Barras({ items, onElegir, unidad = 'solicitudes' }) {
  const [globo, nodo] = useGlobo();
  const max = Math.max(1, ...items.map((i) => i.total));
  const suma = items.reduce((s, i) => s + i.total, 0);
  const leyenda = items[0]?.partes;
  return (
    <>
      {leyenda && (
        <div className="rep-leyenda">
          {leyenda.map((p) => (
            <span key={p.label}>
              <i style={{ background: p.color }} /> {p.label}
            </span>
          ))}
        </div>
      )}
      <div className={`rep-barras ${leyenda ? 'grandes' : ''}`}>
        {items.map((i) => {
          const Fila = onElegir ? 'button' : 'div';
          const partes = i.partes?.filter((p) => p.valor > 0);
          return (
            <Fila
              key={i.nombre}
              className="rep-fila"
              {...(onElegir ? { type: 'button', onClick: () => onElegir(i.nombre) } : {})}
              {...globo({
                titulo: i.nombre,
                filas: partes
                  ? partes.map((p) => ({ color: p.color, label: `${p.label} (${entero(p.valor, i.total)}%)`, valor: p.valor }))
                  : [{ label: `${unidad} (${entero(i.total, suma)}%)`, valor: i.total }],
                nota: i.aviso
              })}
            >
              <span className="rep-fila-nombre">{i.nombre}</span>
              <span className="rep-barra" style={{ width: `${(i.total / max) * 100}%` }}>
                {partes ? partes.map((p) => <i key={p.label} style={{ flexGrow: p.valor, background: p.color }} />) : i.total > 0 && <i />}
              </span>
              <span className="rep-fila-valor">
                {i.total} {!partes && <small>{entero(i.total, suma)}%</small>}
              </span>
            </Fila>
          );
        })}
      </div>
      {nodo}
    </>
  );
}
