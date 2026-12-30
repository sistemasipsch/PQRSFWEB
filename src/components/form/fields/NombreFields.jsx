import React from 'react';
import { TextField } from './FormFields';
import { propsNombre, soloLetras } from '../../../utils/validacion';

/**
 * Nombre de una persona separado en sus partes, en el mismo orden que el formulario PQRSF.
 * Los campos se llaman `${prefijo}PrimerApellido`, `${prefijo}SegundoApellido`, `${prefijo}PrimerNombre` y `${prefijo}SegundoNombre`.
 * `de` completa las etiquetas (p. ej. "(Titular)"). Con `requerido={false}` ningún campo se marca como obligatorio.
 */
export default function NombreFields({ prefijo, datos, setCampo, de = '', requerido = true }) {
  const props = (campo) => ({
    name: `${prefijo}${campo}`,
    datos,
    ...propsNombre((v) => setCampo(`${prefijo}${campo}`, v), soloLetras),
    maxLength: 45,
    autoComplete: 'off'
  });
  const etiqueta = (texto) => (de ? `${texto} ${de}` : texto);

  return (
    <div className="form-row grid-4">
      <TextField {...props('PrimerApellido')} label={etiqueta('Primer Apellido')} required={requerido} placeholder="Ej. Gómez" />
      <TextField {...props('SegundoApellido')} label={etiqueta('Segundo Apellido')} required={requerido} placeholder="Ej. Rodríguez" />
      <TextField {...props('PrimerNombre')} label={etiqueta('Primer Nombre')} required={requerido} placeholder="Ej. María" />
      <TextField {...props('SegundoNombre')} label={etiqueta('Segundo Nombre')} placeholder="Opcional" />
    </div>
  );
}
