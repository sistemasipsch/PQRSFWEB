import React from 'react';
import Field from './Field';
import { firmaEfectiva } from '../../../constants/firma';

/**
 * Campos de la firma de correo con vista previa. Lo que se deja vacío toma el valor predeterminado
 * (nombre y cargo de la cuenta; dirección y teléfono institucionales).
 * `usuario`: { nombre, cargo } para los predeterminados; `valor`: { nombre, cargo, direccion, telefono }.
 */
export default function FirmaCampos({ usuario, valor, onChange }) {
  const pred = firmaEfectiva(usuario, {});
  const f = firmaEfectiva(usuario, valor);
  const set = (campo) => (e) => onChange({ ...valor, [campo]: e.target.value });

  return (
    <div className="tail-form-grid">
      <div className="tail-form-row">
        <Field label="Nombre en la firma">
          <input type="text" maxLength={150} value={valor.nombre} onChange={set('nombre')} placeholder={pred.nombre} />
        </Field>
        <Field label="Cargo en la firma">
          <input type="text" maxLength={200} value={valor.cargo} onChange={set('cargo')} placeholder={pred.cargo} />
        </Field>
      </div>
      <div className="tail-form-row">
        <Field label="Dirección">
          <input type="text" maxLength={200} value={valor.direccion} onChange={set('direccion')} placeholder={pred.direccion} />
        </Field>
        <Field label="Teléfono">
          <input type="text" maxLength={100} value={valor.telefono} onChange={set('telefono')} placeholder={pred.telefono} />
        </Field>
      </div>
      <div
        aria-label="Vista previa de la firma"
        style={{
          fontSize: 13,
          lineHeight: 1.5,
          background: '#F8FAFC',
          padding: '12px 14px',
          borderRadius: 10,
          border: '1px solid var(--tail-stroke-soft)'
        }}
      >
        <div className="tail-cell-sub" style={{ marginBottom: 6 }}>
          Cordialmente,
        </div>
        <strong>{f.nombre}</strong>
        <div className="tail-cell-sub">
          {f.cargo}
          <br />
          {f.direccion}
          <br />
          {f.telefono}
          <br />
          <em>{f.lema}</em>
        </div>
      </div>
    </div>
  );
}
