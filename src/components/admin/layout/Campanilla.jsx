import React, { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import { formatearFechaHora } from '../../../utils/format';

const ESTILOS = {
  NUEVA_PQRSF: { icon: 'file', clase: 'info' },
  ASIGNADA: { icon: 'user', clase: 'info' },
  POR_VENCER: { icon: 'clock', clase: 'warning' },
  VENCIDA: { icon: 'alert', clase: 'danger' },
  NUEVO_REINTEGRO: { icon: 'cash', clase: 'success' },
  NUEVA_ENCUESTA: { icon: 'star', clase: 'success' },
  NUEVA_TUTELA: { icon: 'scale', clase: 'info' },
  TUTELA_EN_ESPERA: { icon: 'scale', clase: 'warning' },
  TUTELA_ASIGNADA: { icon: 'user', clase: 'info' },
  TUTELA_POR_VENCER: { icon: 'clock', clase: 'warning' },
  TUTELA_VENCIDA: { icon: 'alert', clase: 'danger' }
};

const haceCuanto = (fecha) => {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (minutos < 1) return 'Ahora';
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'Ayer' : `Hace ${dias} días`;
};

/**
 * Campanilla del panel: muestra las notificaciones en una lista desplegable.
 * Al abrirla se marcan como leídas (`onVistas`); las que eran nuevas siguen resaltadas hasta cerrarla.
 */
export default function Campanilla({ notificaciones = [], onVistas, onAbrir }) {
  const [abierta, setAbierta] = useState(false);
  const [resaltadas, setResaltadas] = useState(new Set());
  const ref = useRef(null);

  const clave = (n) => `${n.tipo}-${n.id}-${n.fecha}`;
  const nuevas = notificaciones.filter((n) => n.nueva);

  useEffect(() => {
    if (!abierta) return undefined;
    const fuera = (e) => !ref.current?.contains(e.target) && setAbierta(false);
    const escape = (e) => e.key === 'Escape' && setAbierta(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierta]);

  const alternar = () => {
    if (!abierta) {
      setResaltadas(new Set(nuevas.map(clave)));
      if (nuevas.length) onVistas();
    }
    setAbierta(!abierta);
  };

  return (
    <div className="tail-campanilla" ref={ref}>
      <button
        type="button"
        className="tail-icon-btn"
        onClick={alternar}
        title="Notificaciones"
        aria-label={nuevas.length ? `Notificaciones: ${nuevas.length} sin leer` : 'Notificaciones'}
        aria-expanded={abierta}
      >
        {nuevas.length > 0 && <span className="tail-notify-count">{nuevas.length}</span>}
        <Icon name="bell" size={20} />
      </button>

      {abierta && (
        <div className="tail-notif-panel" role="region" aria-label="Notificaciones">
          <div className="tail-notif-head">
            <strong>Notificaciones</strong>
            <span>Últimos 7 días</span>
          </div>
          {notificaciones.length ? (
            <ul className="tail-notif-lista">
              {notificaciones.map((n) => {
                const estilo = ESTILOS[n.tipo] || ESTILOS.NUEVA_PQRSF;
                const nueva = n.nueva || resaltadas.has(clave(n));
                return (
                  <li key={clave(n)}>
                    <button
                      type="button"
                      className={`tail-notif-item ${nueva ? 'nueva' : ''}`}
                      onClick={() => {
                        setAbierta(false);
                        onAbrir(n);
                      }}
                    >
                      <span className={`tail-notif-icono ${estilo.clase}`}>
                        <Icon name={estilo.icon} size={18} />
                      </span>
                      <span className="tail-notif-texto">
                        <strong>{n.titulo}</strong>
                        <span>{n.detalle}</span>
                        <small title={formatearFechaHora(n.fecha)}>{haceCuanto(n.fecha)}</small>
                      </span>
                      {nueva && <span className="tail-notif-punto" title="Sin leer" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="tail-notif-vacio">No hay notificaciones recientes.</div>
          )}
        </div>
      )}
    </div>
  );
}
