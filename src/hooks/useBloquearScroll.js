import { useEffect } from 'react';

/**
 * REGLA DEL PROYECTO: mientras haya un modal abierto, la página de fondo no puede hacer scroll.
 * Todo modal debe llamar a este hook (no bloquear el scroll con código propio).
 *
 * - Cuenta los modales abiertos: cerrar uno encima de otro no desbloquea el de abajo.
 * - Bloquea <html> y <body> (en celulares no basta con body).
 * - Reserva el ancho de la barra de desplazamiento para que la página no "salte" al abrir.
 */
let abiertos = 0;
let estiloPrevio = null;

function bloquear() {
  if (abiertos++ > 0) return;
  const html = document.documentElement;
  const body = document.body;
  const barra = window.innerWidth - html.clientWidth;
  estiloPrevio = { html: html.style.overflow, body: body.style.overflow, padding: body.style.paddingRight };
  html.style.overflow = 'hidden';
  body.style.overflow = 'hidden';
  if (barra > 0) body.style.paddingRight = `${barra}px`;
}

function desbloquear() {
  if (abiertos === 0 || --abiertos > 0) return;
  const html = document.documentElement;
  const body = document.body;
  html.style.overflow = estiloPrevio?.html || '';
  body.style.overflow = estiloPrevio?.body || '';
  body.style.paddingRight = estiloPrevio?.padding || '';
  estiloPrevio = null;
}

/** @param activo bloquear mientras sea true (por defecto, mientras el componente esté montado). */
export default function useBloquearScroll(activo = true) {
  useEffect(() => {
    if (!activo) return undefined;
    bloquear();
    return desbloquear;
  }, [activo]);
}
