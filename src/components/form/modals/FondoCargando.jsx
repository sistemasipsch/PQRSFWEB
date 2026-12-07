import React from 'react';
import useBloquearScroll from '../../../hooks/useBloquearScroll';

/**
 * Fondo oscuro que se pone apenas se entra al formulario, mientras se consulta si hay un modal informativo.
 * Es el mismo fondo del modal y de la autorización de datos: al aparecer estos no hay parpadeo ni salto
 * de la barra de desplazamiento.
 */
export default function FondoCargando() {
  useBloquearScroll();
  return <div className="modal-overlay" aria-hidden="true" />;
}
