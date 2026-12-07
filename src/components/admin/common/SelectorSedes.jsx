import React from 'react';
import Icon from './Icon';

/**
 * Selección de una o varias sedes (p. ej. un coordinador con varias sedes).
 * `sedes`: catálogo [{ id, nombre, activo }]; `valor`: nombres elegidos.
 */
export default function SelectorSedes({ sedes = [], valor = [], onChange }) {
  const elegidas = new Set(valor.map((v) => v.toLowerCase()));
  // Las inactivas solo se muestran si el usuario ya las tenía (para poder quitarlas)
  const opciones = sedes.filter((s) => s.activo || elegidas.has(s.nombre.toLowerCase()));

  const alternar = (nombre) => {
    const k = nombre.toLowerCase();
    onChange(elegidas.has(k) ? valor.filter((v) => v.toLowerCase() !== k) : [...valor, nombre]);
  };

  if (!opciones.length) {
    return <div className="tail-cell-muted">No hay sedes. Créelas en Configuración → Sedes.</div>;
  }

  return (
    <div className="tail-sedes-selector" role="group">
      {opciones.map((s) => {
        const activa = elegidas.has(s.nombre.toLowerCase());
        return (
          <button
            key={s.id}
            type="button"
            className={`tail-sede-opcion ${activa ? 'activa' : ''}`}
            aria-pressed={activa}
            onClick={() => alternar(s.nombre)}
          >
            <Icon name={activa ? 'check' : 'mapPin'} size={14} />
            {s.nombre}
            {!s.activo && <small>(inactiva)</small>}
          </button>
        );
      })}
    </div>
  );
}
