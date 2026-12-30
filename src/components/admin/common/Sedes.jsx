import React from 'react';
import { sedesDelUsuario } from '../../../utils/permisos';

/** Filtro de sede de las bandejas: solo ofrece las sedes que el usuario ve, más «Sin sede». */
export function FiltroSede({ user, permiso, sedes, value, onChange, conSinSede = true }) {
  const opciones = sedesDelUsuario(user, sedes, permiso);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="tail-select-control">
      <option value="todos">{opciones.length > 1 || conSinSede ? 'Todas mis sedes' : 'Mi sede'}</option>
      {conSinSede && <option value="sin-sede">Sin sede (por asignar)</option>}
      {opciones.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
    </select>
  );
}

/**
 * Sede de una solicitud en la tabla o en el detalle. Las que llegan sin sede se pueden asignar;
 * solo se puede mover a una sede que el usuario ve.
 */
export function SelectorSede({
  user,
  permiso,
  sedes,
  value,
  onChange,
  disabled,
  title,
  className = 'tail-select-control tail-select-sm',
  ariaLabel
}) {
  const opciones = sedesDelUsuario(user, sedes, permiso);
  const actual = value || '';
  return (
    <select
      value={actual}
      onChange={(e) => onChange(e.target.value)}
      className={`${className} ${actual ? '' : 'tail-sede-libre'}`}
      disabled={disabled}
      title={title || actual || 'Sin sede: asígnela a una sede'}
      aria-label={ariaLabel}
    >
      <option value="">Sin sede</option>
      {opciones.map((s) => (
        <option key={s} value={s}>
          {s}
        </option>
      ))}
      {actual && !opciones.includes(actual) && (
        <option value={actual} disabled>
          {actual}
        </option>
      )}
    </select>
  );
}
