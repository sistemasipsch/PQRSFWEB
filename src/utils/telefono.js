// ============================================================================
// VALIDACIÓN DE TELÉFONOS (mientras se escribe y al enviar)
//
// REGLA: solo números. En Colombia (+57) todo número tiene 10 dígitos:
//   - celular: empieza por 3  (ej. 3001234567)
//   - fijo:    empieza por 60 (ej. 6041234567)
// Otros países: entre 7 y 15 dígitos.
// ============================================================================

/** Máximo de dígitos que deja escribir cualquier campo de teléfono (para poder avisar si sobran). */
export const MAX_DIGITOS_TELEFONO = 15;

const DIGITOS_COLOMBIA = 10;
const MIN_OTROS = 7;

const plural = (n, uno, varios) => (n === 1 ? uno : varios);

/**
 * Revisa un teléfono.
 * @param numero      solo los dígitos escritos (sin indicativo)
 * @param indicativo  '+57' (Colombia) u otro indicativo del selector de país
 * @param tipo        'celular' | 'fijo' | 'cualquiera'
 * @param completo    true al salir del campo o al enviar: lo incompleto pasa a ser error
 * @returns {{ error: string|null, aviso: string|null }}
 *   error: el número está mal (se marca en rojo debajo del campo)
 *   aviso: guía mientras se escribe (p. ej. cuántos números faltan)
 */
export function revisarTelefono(numero = '', { indicativo = '+57', tipo = 'cualquiera', completo = false } = {}) {
  const n = String(numero || '');
  if (!n) return { error: null, aviso: null };
  if (/\D/.test(n)) return { error: 'Solo se permiten números, sin puntos, guiones, letras ni espacios.', aviso: null };

  if (indicativo !== '+57') {
    if (n.length > MAX_DIGITOS_TELEFONO) {
      return { error: `Tiene ${n.length} números; el máximo es ${MAX_DIGITOS_TELEFONO}. Escriba un número válido.`, aviso: null };
    }
    if (n.length < MIN_OTROS) {
      const faltan = MIN_OTROS - n.length;
      return completo
        ? { error: `El número está incompleto (mínimo ${MIN_OTROS} números). Escriba un número válido.`, aviso: null }
        : { error: null, aviso: `Faltan al menos ${faltan} ${plural(faltan, 'número', 'números')}.` };
    }
    return { error: null, aviso: null };
  }

  // Colombia: el inicio se revisa desde el primer número
  if (tipo === 'celular' && n[0] !== '3') {
    return { error: 'Un celular en Colombia empieza por 3 (ej. 3001234567). Escriba un número válido.', aviso: null };
  }
  if (tipo === 'fijo' && (n[0] !== '6' || (n.length > 1 && n[1] !== '0'))) {
    return { error: 'Un teléfono fijo en Colombia empieza por 60 (ej. 6041234567). Escriba un número válido.', aviso: null };
  }
  if (tipo === 'cualquiera' && !(n[0] === '3' || (n[0] === '6' && (n.length === 1 || n[1] === '0')))) {
    return {
      error: 'En Colombia el número empieza por 3 (celular) o por 60 (fijo). Escriba un número válido.',
      aviso: null
    };
  }
  if (n.length > DIGITOS_COLOMBIA) {
    return {
      error: `Tiene ${n.length} números y en Colombia los números tienen ${DIGITOS_COLOMBIA}. Escriba un número válido.`,
      aviso: null
    };
  }
  if (n.length < DIGITOS_COLOMBIA) {
    const faltan = DIGITOS_COLOMBIA - n.length;
    return completo
      ? { error: `El número está incompleto: tiene ${n.length} de ${DIGITOS_COLOMBIA} números. Escriba un número válido.`, aviso: null }
      : { error: null, aviso: `Faltan ${faltan} ${plural(faltan, 'número', 'números')}.` };
  }
  return { error: null, aviso: null };
}

/** Mensaje de error para la validación al enviar (null si está bien). `etiqueta`: "El teléfono del paciente", etc. */
export function errorTelefonoAlEnviar(numero, etiqueta, opciones = {}) {
  const { error } = revisarTelefono(numero, { ...opciones, completo: true });
  return error ? `${etiqueta}: ${error.charAt(0).toLowerCase()}${error.slice(1)}` : null;
}
