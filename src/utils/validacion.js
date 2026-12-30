// Validaciones reutilizables

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const validarEmail = (email) => Boolean(email) && EMAIL_RE.test(email.trim());

export const soloDigitos = (valor = '') => valor.replace(/\D/g, '');

/** Solo letras (con tildes y ñ), espacios, apóstrofo, punto y guion: para nombres y apellidos. */
export const soloLetras = (valor = '') =>
  valor
    .replace(/[^\p{L} '.-]/gu, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ');

/** Primera letra de cada palabra en mayúscula y las demás en minúscula: «ASHLY nicole» → «Ashly Nicole». */
const capitalizarNombre = (valor = '') =>
  valor.toLocaleLowerCase('es').replace(/(^|[^\p{L}\p{M}])\p{L}/gu, (inicio) => inicio.toLocaleUpperCase('es'));

/**
 * Props de un input de nombre: aplica las mayúsculas mientras se escribe, sin mover el cursor.
 * Durante la composición del teclado (tildes, teclados de celular) espera a salir del campo para no dañar el texto.
 * `limpiar` es un filtro opcional (p. ej. soloLetras).
 */
export const propsNombre = (onValor, limpiar = (v) => v) => {
  const formato = (v) => capitalizarNombre(limpiar(v));
  return {
    autoCapitalize: 'words',
    onChange: (e) => {
      const campo = e.target;
      if (e.nativeEvent?.isComposing) return onValor(limpiar(campo.value));
      const valor = formato(campo.value);
      if (valor !== campo.value) {
        const cursor = formato(campo.value.slice(0, campo.selectionStart)).length;
        campo.value = valor;
        campo.setSelectionRange(cursor, cursor);
      }
      onValor(valor);
    },
    onBlur: (e) => {
      const valor = formato(e.target.value);
      if (valor !== e.target.value) onValor(valor);
    }
  };
};

/** ¿El nombre o apellido es válido? (mismas reglas que el backend). */
export const nombreValido = (valor = '') => /^[\p{L}][\p{L} '.-]{0,44}$/u.test(valor.trim());

/** Bloquea teclas no numéricas en campos de teléfono. */
export const bloquearNoNumericos = (e) => {
  const permitidas = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
  if (permitidas.includes(e.key) || e.ctrlKey || e.metaKey) return;
  if (!/^[0-9]$/.test(e.key)) e.preventDefault();
};
