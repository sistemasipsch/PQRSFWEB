import React, { useEffect, useState } from 'react';
import Field, { Alert } from '../common/Field';
import { api } from '../../../services/api';
import { puede } from '../../../utils/permisos';
import { formatearFechaHora } from '../../../utils/format';

/** Alertas del semáforo por correo: cómo funcionan, qué falta configurar y correos de prueba. */
export default function AlertasTab({ user, onNotificar }) {
  const [estado, setEstado] = useState(null);
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api
      .estadoAlertas()
      .then((e) => {
        if (!vivo) return;
        setEstado(e);
        setCorreo(e.correoJefeSiau || '');
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, []);

  const probar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError('');
    try {
      onNotificar('exito', (await api.probarAlertas(correo)).message);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3>Alertas del semáforo por correo</h3>
          <p>
            Al asignar una PQRSF se le avisa al encargado. Si sigue sin solución recibe hasta tres avisos más: cuando faltan{' '}
            {estado?.horasEncargado ?? 10} horas, al encargado; cuando faltan {estado?.horasJefe ?? 7} horas, al encargado y al jefe del
            área; y cuando se vence, a los dos.
          </p>
        </div>
      </div>

      {error && (
        <Alert tipo="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {estado && (
        <ul className="tail-alertas-estado">
          <li className={estado.activas ? 'ok' : 'mal'}>
            {estado.activas
              ? 'El servicio está activo.'
              : 'El servicio está apagado: el correo del sistema o las alertas están desactivados.'}{' '}
            {estado.ultimaRevision
              ? `Última revisión: ${formatearFechaHora(estado.ultimaRevision)}`
              : 'La primera revisión se hace en unos minutos.'}
          </li>
          <li className={estado.areasSinJefe.length ? 'mal' : 'ok'}>
            {estado.areasSinJefe.length
              ? `Áreas sin jefe (sus avisos llegan a ${estado.correoJefeSiau}): ${estado.areasSinJefe.join(', ')}.`
              : 'Todas las áreas tienen jefe.'}
          </li>
          <li className={estado.sinEncargado.length ? 'mal' : 'ok'}>
            {estado.sinEncargado.length
              ? `PQRSF abiertas sin encargado (sus avisos llegan a ${estado.correoJefeSiau}): ${estado.sinEncargado.slice(0, 12).join(', ')}${
                  estado.sinEncargado.length > 12 ? ` y ${estado.sinEncargado.length - 12} más` : ''
                }.`
              : 'Todas las PQRSF abiertas tienen encargado.'}
          </li>
        </ul>
      )}

      {puede(user, 'PROBAR_ALERTAS') && (
        <form className="tail-alertas-prueba" onSubmit={probar}>
          <Field
            label="Enviar correos de prueba a"
            hint="Llegan 4 correos de una petición de ejemplo: los dos del encargado, el del jefe y el de vencida. No se toca ninguna PQRSF."
          >
            <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required disabled={enviando} />
          </Field>
          <button type="submit" className="tail-btn-primary" disabled={enviando || !correo.trim()}>
            {enviando ? 'Enviando… un momento' : 'Enviar prueba'}
          </button>
        </form>
      )}
    </section>
  );
}
