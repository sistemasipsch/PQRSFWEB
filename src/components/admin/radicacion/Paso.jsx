import React from 'react';
import Icon from '../common/Icon';

/** Título de un paso de la radicación manual: el círculo se marca cuando el paso está completo. */
export default function Paso({ listo, titulo, id }) {
  return (
    <h2 className={`radicar-paso ${listo ? 'listo' : ''}`} id={id}>
      <span className="radicar-paso-marca" aria-hidden="true">
        {listo && <Icon name="check" size={13} />}
      </span>
      {titulo}
    </h2>
  );
}
