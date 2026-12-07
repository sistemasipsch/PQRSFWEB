import React from 'react';
import { FormGroup, TextField } from '../form/fields/FormFields';
import NombreFields from '../form/fields/NombreFields';
import { OPCIONES_TIPO_PERSONA, TIPO_PERSONA } from '../../constants/reintegro';

/**
 * Persona de la solicitud de reintegro ('pagador', 'tercero' o 'titular'):
 * persona natural → nombre por partes; persona jurídica → razón social y, si aplica, representante legal por partes.
 */
export default function PersonaReintegroFields({ prefijo, datos, setCampo, de = '', requerido = true, conRepresentante = false }) {
  const tipo = datos[`${prefijo}TipoPersona`];
  const juridica = tipo === TIPO_PERSONA.JURIDICA;

  return (
    <>
      <div className="form-row single-field-row">
        <FormGroup id={`${prefijo}TipoPersona`} label={`Tipo de persona ${de}`.trim()} required={requerido} className="persona-tipo">
          <div className="tipo-cuenta-row" role="radiogroup" aria-label={`Tipo de persona ${de}`.trim()}>
            {OPCIONES_TIPO_PERSONA.map((o) => (
              <label key={o.valor} className={`channel-option-card tipo-cuenta-card ${tipo === o.valor ? 'active' : ''}`}>
                <input
                  type="radio"
                  name={`${prefijo}TipoPersona`}
                  value={o.valor}
                  checked={tipo === o.valor}
                  onChange={(e) => setCampo(e.target.name, e.target.value)}
                />
                <span className="channel-card-title">{o.etiqueta}</span>
              </label>
            ))}
          </div>
        </FormGroup>
      </div>

      {juridica ? (
        <>
          <div className="form-row single-field-row">
            <TextField
              name={`${prefijo}RazonSocial`}
              label={`Razón social ${de}`.trim()}
              required={requerido}
              datos={datos}
              onChange={(e) => setCampo(e.target.name, e.target.value)}
              maxLength={200}
              className="full-width"
              placeholder="Ej. Inversiones Ejemplo S.A.S."
            />
          </div>
          {conRepresentante && (
            <>
              <p className="field-hint persona-rep-titulo">Representante legal {de}</p>
              <NombreFields prefijo={`${prefijo}Rep`} datos={datos} setCampo={setCampo} requerido={false} />
            </>
          )}
        </>
      ) : (
        <NombreFields prefijo={prefijo} datos={datos} setCampo={setCampo} de={de} requerido={requerido} />
      )}
    </>
  );
}
