import React from 'react';
import Icon from './Icon';

/** Selección de uno o varios usuarios. `usuarios`: [{ id, nombre, correo, activo }]; `valor`: ids elegidos. */
export default function SelectorUsuarios({ usuarios = [], valor = [], onChange, placeholder = 'Agregar usuario…' }) {
  const elegidos = usuarios.filter((u) => valor.includes(u.id));
  const disponibles = usuarios.filter((u) => u.activo && !valor.includes(u.id)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <>
      {elegidos.length > 0 && (
        <div className="tail-sedes-selector">
          {elegidos.map((u) => (
            <button
              key={u.id}
              type="button"
              className="tail-sede-opcion activa"
              onClick={() => onChange(valor.filter((id) => id !== u.id))}
              title={`Quitar a ${u.nombre} (${u.correo})`}
            >
              {u.nombre}
              {!u.activo && <small>(inactivo)</small>}
              <Icon name="x" size={14} />
            </button>
          ))}
        </div>
      )}
      <select value="" onChange={(e) => e.target.value && onChange([...valor, Number(e.target.value)])} disabled={!disponibles.length}>
        <option value="">{disponibles.length ? placeholder : 'No hay más usuarios activos'}</option>
        {disponibles.map((u) => (
          <option key={u.id} value={u.id}>
            {u.nombre} · {u.correo}
          </option>
        ))}
      </select>
    </>
  );
}
