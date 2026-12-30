import React from 'react';
import { SelectField, TextField } from '../fields/FormFields';
import CampoTelefono from '../fields/CampoTelefono';
import { TIPOS_DOCUMENTO_PQRSF, sinNumeroDocumento } from '../../../constants/formulario';
import { bloquearNoNumericos, propsNombre } from '../../../utils/validacion';

/**
 * Datos personales comunes a familiar y paciente.
 * `prefijo` es "fam" o "pac" (coincide con los nombres de campo del backend).
 */
export default function PersonaFields({ prefijo, etiquetaTelefono, form }) {
  const { datos, onChange, onTelefono, setCampo } = form;
  const n = (campo) => `${prefijo}${campo}`;
  const props = { datos, onChange };
  const sinNumero = sinNumeroDocumento(datos[n('TipoDocumento')]);
  const nombre = (campo) => ({ name: n(campo), datos, ...propsNombre((v) => setCampo(n(campo), v)) });

  return (
    <>
      <div className="form-row grid-4">
        <TextField {...nombre('PrimerApellido')} label="Primer Apellido" required placeholder="Ej. Gómez" />
        <TextField {...nombre('SegundoApellido')} label="Segundo Apellido" placeholder="Opcional" />
        <TextField {...nombre('PrimerNombre')} label="Primer Nombre" required placeholder="Ej. María" />
        <TextField {...nombre('SegundoNombre')} label="Segundo Nombre" placeholder="Opcional" />
      </div>

      <div className="form-row grid-2">
        <SelectField name={n('TipoDocumento')} label="Tipo de documento T.D" required opciones={TIPOS_DOCUMENTO_PQRSF} {...props} />
        <TextField
          name={n('NumeroDocumento')}
          label="N° T.D"
          required={!sinNumero}
          disabled={sinNumero}
          datos={datos}
          onChange={onTelefono(n('NumeroDocumento'))}
          onKeyDown={bloquearNoNumericos}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={15}
          placeholder={sinNumero ? 'No aplica' : 'Solo números, sin puntos'}
          title="Solo se permiten números, sin puntos, letras ni espacios"
        />
      </div>

      <div className="form-row grid-2">
        <TextField name={n('Direccion')} label="Dirección Domicilio" required placeholder="Ej. Calle 10 # 5-20, Barrio Centro" {...props} />
        <CampoTelefono
          id={n('Telefono')}
          label={etiquetaTelefono}
          required
          paisCodigo={datos[n('PaisTel')]}
          onPaisChange={(codigo) => setCampo(n('PaisTel'), codigo)}
          value={datos[n('Telefono')]}
          onValor={(v) => setCampo(n('Telefono'), v)}
        />
      </div>
    </>
  );
}
