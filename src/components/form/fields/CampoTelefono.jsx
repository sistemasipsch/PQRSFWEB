import React, { useState } from 'react';
import { FormGroup } from './FormFields';
import CountryPhonePicker from './CountryPhonePicker';
import { bloquearNoNumericos, soloDigitos } from '../../../utils/validacion';
import { MAX_DIGITOS_TELEFONO, revisarTelefono } from '../../../utils/telefono';

/**
 * Teléfono con validación mientras se escribe: debajo del campo se marca en rojo si el número está mal
 * (inicio incorrecto, sobran o faltan números) o se indica cuántos números faltan.
 * Con `onPaisChange` muestra el selector de indicativo de país; sin él, el número es de Colombia.
 *
 * `onValor(digitos)` recibe solo los dígitos (también al pegar).
 */
export default function CampoTelefono({
  id,
  label,
  required = false,
  value = '',
  onValor,
  tipo = 'cualquiera',
  paisCodigo,
  onPaisChange,
  placeholder,
  className
}) {
  const [tocado, setTocado] = useState(false);
  const indicativo = onPaisChange ? paisCodigo || '+57' : '+57';
  const { error, aviso } = revisarTelefono(value, { indicativo, tipo, completo: tocado });

  const ejemplo = placeholder || (tipo === 'fijo' ? '6041234567' : '3001234567');
  const cambiar = (e) => onValor(soloDigitos(e.target.value).slice(0, MAX_DIGITOS_TELEFONO));
  const props = {
    id,
    name: id,
    value,
    onChange: cambiar,
    onBlur: () => setTocado(true),
    onKeyDown: bloquearNoNumericos,
    inputMode: 'numeric',
    placeholder: ejemplo,
    maxLength: MAX_DIGITOS_TELEFONO,
    'aria-invalid': Boolean(error),
    'aria-describedby': error || aviso ? `${id}-ayuda` : undefined
  };

  return (
    <FormGroup id={id} label={label} required={required} className={className}>
      {onPaisChange ? (
        <CountryPhonePicker {...props} paisCodigo={paisCodigo} onPaisChange={onPaisChange} required={required} invalido={Boolean(error)} />
      ) : (
        <input type="tel" {...props} required={required} className={error ? 'input-has-error' : undefined} />
      )}
      {error ? (
        <span id={`${id}-ayuda`} className="input-error-hint" role="alert">
          {error}
        </span>
      ) : aviso ? (
        <span id={`${id}-ayuda`} className="input-aviso-hint">
          {aviso}
        </span>
      ) : null}
    </FormGroup>
  );
}
