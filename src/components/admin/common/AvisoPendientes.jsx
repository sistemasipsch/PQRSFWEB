import React from 'react';
import { tonoPendientes } from '../../../constants/pqrsf';

const TONOS = [
  ['verde', 'a tiempo'],
  ['amarillo', 'acercándose al límite'],
  ['rojo', 'con 10 horas o menos, o vencidas']
];

/**
 * Aviso animado de las solicitudes por atender, encima de la bandeja.
 * Sigue visible dentro del módulo hasta que todas estén solucionadas.
 */
export default function AvisoPendientes({ pendientes, nuevas = 0, semaforo, viendoNuevas, onVerNuevas }) {
  if (!pendientes) return null;
  return (
    <div className={`tail-aviso-pendientes tono-${tonoPendientes(semaforo)}`}>
      <span className="tail-aviso-cantidad">{pendientes}</span>
      <span className="tail-aviso-texto">
        <strong>{pendientes === 1 ? 'solicitud pendiente' : 'solicitudes pendientes'} por solucionar</strong>
        {nuevas > 0 && <span>{nuevas === 1 ? '1 es nueva y nadie la ha revisado' : `${nuevas} son nuevas y nadie las ha revisado`}</span>}
        <span className="tail-aviso-tonos">
          {TONOS.filter(([tono]) => semaforo?.[tono]).map(([tono, texto]) => (
            <span key={tono}>
              <span className={`tail-sla-dot ${tono}`} /> <strong>{semaforo[tono]}</strong> {texto}
            </span>
          ))}
        </span>
      </span>
      {(nuevas > 0 || viendoNuevas) && (
        <button type="button" className="tail-btn-secondary" onClick={() => onVerNuevas(!viendoNuevas)}>
          {viendoNuevas ? 'Ver todas' : 'Ver las nuevas'}
        </button>
      )}
    </div>
  );
}
