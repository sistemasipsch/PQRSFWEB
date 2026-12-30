import React from 'react';
import { NIVELES_RIESGO, esNueva, estadoLabel, normalizarEstado, textoPlazo } from '../../../constants/pqrsf';
import { tiempoDesde } from '../../../utils/format';

/** Semáforo automático calculado por el backend (nivelSemaforo + tiempoRespuestaTexto). */
export function SlaBadge({ pqrsf }) {
  const nivel = (pqrsf?.urgencia || pqrsf?.nivelSemaforo || 'VERDE').toLowerCase();
  const texto = pqrsf?.tiempoRespuestaTexto || '—';
  return (
    <span
      className={`tail-sla-pill ${nivel}`}
      title={pqrsf?.fechaLimite ? `Fecha límite: ${new Date(pqrsf.fechaLimite).toLocaleString('es-CO')}` : undefined}
    >
      <span className={`tail-sla-dot ${nivel}`} />
      {texto}
    </span>
  );
}

/** Nivel de riesgo y plazo con el que se radicó la solicitud (puede ser distinto del configurado hoy). */
export function RiesgoBadge({ pqrsf }) {
  const nivel = pqrsf?.nivelRiesgo;
  const info = NIVELES_RIESGO[nivel] || NIVELES_RIESGO.SIMPLE;
  const plazo = !pqrsf?.plazoHoras ? info.plazo : pqrsf.horasLaborales ? `${pqrsf.plazoHoras} h laborales` : textoPlazo(pqrsf.plazoHoras);
  return (
    <span className={`tail-riesgo-pill ${(nivel || 'SIMPLE').toLowerCase()}`} title={`${info.label}: respuesta en ${plazo}`}>
      {info.label.replace('Riesgo ', '')} · {plazo}
    </span>
  );
}

export function EstadoBadge({ estado }) {
  const clase = normalizarEstado(estado).replace(' ', '-');
  return <span className={`tail-status-pill ${clase}`}>{estadoLabel(estado)}</span>;
}

/** Estado de una tutela, también mientras está en la sala de espera o si se canceló allí. */
export function EstadoTutela({ estado }) {
  if (estado === 'en espera') return <span className="tail-status-pill radicado">En espera</span>;
  if (estado === 'cancelada') return <span className="tail-status-pill inactivo">Cancelada</span>;
  return <EstadoBadge estado={estado} />;
}

/** «Nueva» mientras nadie la revise y no esté vencida, con el color de su tiempo restante. */
export function NuevaBadge({ solicitud }) {
  if (!esNueva(solicitud)) return null;
  return <span className={`tail-pill-nueva tono-${(solicitud.urgencia || 'VERDE').toLowerCase()}`}>Nueva</span>;
}

/** Tiempo desde la radicación, con el color del semáforo (reintegros: no tienen fecha límite). */
export function TiempoReintegroBadge({ reintegro }) {
  const nivel = (reintegro.urgencia || 'VERDE').toLowerCase();
  if (nivel === 'finalizado') return null;
  return (
    <span className={`tail-sla-pill ${nivel}`} title="Tiempo desde la radicación">
      <span className={`tail-sla-dot ${nivel}`} />
      {tiempoDesde(reintegro.fechaRadicacion)}
    </span>
  );
}

export function TipoBadge({ tipo }) {
  const limpio = (tipo || '').replace(/^\([A-Z]\)\s*/, '');
  return <span className="tail-tipo-pill">{limpio || '—'}</span>;
}
