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

/** ¿El nombre o apellido es válido? (mismas reglas que el backend). */
export const nombreValido = (valor = '') => /^[\p{L}][\p{L} '.-]{0,44}$/u.test(valor.trim());

/** Bloquea teclas no numéricas en campos de teléfono. */
export const bloquearNoNumericos = (e) => {
  const permitidas = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
  if (permitidas.includes(e.key) || e.ctrlKey || e.metaKey) return;
  if (!/^[0-9]$/.test(e.key)) e.preventDefault();
};
