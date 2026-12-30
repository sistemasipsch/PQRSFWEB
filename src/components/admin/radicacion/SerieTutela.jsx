import React from 'react';
import Field from '../common/Field';

/** Consecutivo con el que se radica; solo se pregunta si hay varios activos. */
export default function SerieTutela({ series, value, onChange }) {
  if (series.length < 2) return null;
  return (
    <Field label="Consecutivo">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {series.map((s) => (
          <option key={s.base} value={s.principal ? '' : s.base}>
            {s.prefijo}
            {s.principal ? ' (principal)' : ''}
          </option>
        ))}
      </select>
    </Field>
  );
}
