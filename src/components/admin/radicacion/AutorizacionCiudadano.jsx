import React from 'react';
import Paso from './Paso';

/** Radicación manual: autorización de datos que el ciudadano le dio al funcionario. Al confirmarla se abre el formulario. */
export default function AutorizacionCiudadano({ autorizado, onAbrir }) {
  return (
    <section className={`form-card-block radicar-autorizacion ${autorizado ? 'ok' : ''}`}>
      <div>
        <Paso
          listo={autorizado}
          titulo={autorizado ? 'El ciudadano autorizó el uso de sus datos' : '¿El ciudadano autorizó el uso de sus datos?'}
        />
        {!autorizado && <p>Infórmele la política de tratamiento de datos y confirme su autorización. Después se abre el formulario.</p>}
      </div>
      {autorizado ? (
        <button type="button" className="tail-btn-ghost" onClick={() => onAbrir('ver')}>
          Ver política
        </button>
      ) : (
        <button type="button" className="tail-btn-primary" onClick={() => onAbrir('aceptar')}>
          Leer y confirmar
        </button>
      )}
    </section>
  );
}
