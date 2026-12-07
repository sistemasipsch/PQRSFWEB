import React from 'react';
import { FormGroup } from './FormFields';
import useSedes from '../../../hooks/useSedes';

/**
 * Sede de la IPS en los formularios públicos. Las sedes salen de Configuración → Sedes.
 * Opcional por defecto: si el ciudadano no la elige, la solicitud queda «Sin sede» y el SIAU la asigna.
 */
export default function CampoSede({ name = 'sede', datos, onChange, required = false, label = 'Sede de la IPS', className, error }) {
  const { sedes, cargando } = useSedes({ publico: true });

  return (
    <FormGroup id={name} label={label} required={required} error={error} className={className}>
      <div className="select-wrapper">
        <select
          id={name}
          name={name}
          value={datos[name] || ''}
          onChange={onChange}
          required={required}
          className={!datos[name] ? 'select-vacio' : undefined}
        >
          <option value="" disabled={required}>
            {cargando ? 'Cargando sedes…' : required ? 'Seleccione la sede' : 'No sé / prefiero no indicarla'}
          </option>
          {sedes.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          {/* Si el valor guardado ya no está activo, se conserva visible */}
          {datos[name] && !cargando && !sedes.includes(datos[name]) && <option value={datos[name]}>{datos[name]}</option>}
        </select>
      </div>
    </FormGroup>
  );
}
