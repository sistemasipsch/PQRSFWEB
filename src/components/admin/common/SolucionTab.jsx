import React, { useEffect, useState } from 'react';
import Icon from './Icon';
import { api } from '../../../services/api';
import { formatearBytes, formatearFechaHora } from '../../../utils/format';

/** "2 días y 3 h", "7 h", "25 min". */
const duracion = (desde, hasta) => {
  const min = Math.max(0, Math.round((new Date(hasta) - new Date(desde)) / 60000));
  if (min < 60) return `${min} min`;
  const horas = Math.floor(min / 60);
  if (horas < 48) return `${horas} h`;
  return `${Math.floor(horas / 24)} días${horas % 24 ? ` y ${horas % 24} h` : ''}`;
};

/**
 * Pestaña «Solución» del detalle: consecutivo, quién la cerró, qué se respondió y los archivos enviados.
 * `modulo`: 'pqrsf' | 'reintegros' | 'tutelas'. `version`: cambia cuando la solicitud se actualiza.
 */
export default function SolucionTab({ modulo, id, version, onVerArchivo }) {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    setError('');
    api
      .obtenerSolucion(modulo, id)
      .then((d) => vivo && setS(d))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [modulo, id, version]);

  if (error) return <div className="tail-detail-inline-error">{error}</div>;
  if (!s) return <div className="tail-chart-empty">Cargando la solución…</div>;
  if (!s.fecha && !s.respuestas.length) {
    return <div className="tail-chart-empty">Esta solicitud aún no tiene solución. Aquí se verán la respuesta y sus archivos.</div>;
  }

  const tarde = s.fecha && s.limite && new Date(s.fecha) > new Date(s.limite);

  return (
    <>
      {s.fecha ? (
        <dl className="tail-solucion-resumen">
          <div>
            <dt>Consecutivo de respuesta</dt>
            <dd>{s.consecutivoRespuesta || 'Sin consecutivo'}</dd>
          </div>
          <div>
            <dt>Solucionada el</dt>
            <dd>{formatearFechaHora(s.fecha)}</dd>
          </div>
          <div>
            <dt>Solucionada por</dt>
            <dd>{s.solucionadaPor}</dd>
          </div>
          <div>
            <dt>Tiempo que tomó</dt>
            <dd>
              {duracion(s.desde, s.fecha)}
              {s.limite && <small className={tarde ? 'tarde' : 'a-tiempo'}>{tarde ? 'Fuera del plazo' : 'Dentro del plazo'}</small>}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="tail-solucion-abierta">Ya se envió una respuesta, pero la solicitud sigue abierta.</p>
      )}

      {s.respuestas.map((r) => (
        <section key={r.id} className="tail-solucion-respuesta">
          <header>
            <strong>
              {!r.mensaje ? 'Cierre sin respuesta por correo' : r.cierre ? 'Respuesta que la solucionó' : 'Respuesta enviada'}
            </strong>
            <span>
              {formatearFechaHora(r.fecha)} · {r.funcionario}
            </span>
          </header>
          {r.mensaje && (
            <dl>
              <dt>Para</dt>
              <dd>{r.correoDestino}</dd>
              <dt>Asunto</dt>
              <dd>{r.asunto}</dd>
            </dl>
          )}
          {(r.mensaje || r.nota) && <div className="tail-solucion-mensaje">{r.mensaje || r.nota}</div>}
          {r.archivos.length > 0 && (
            <>
              <h4 className="tail-adjuntos-titulo">Archivos enviados</h4>
              <div className="tail-attachments-grid">
                {r.archivos.map((a) => (
                  <button key={a.id} type="button" className="tail-attachment-card" onClick={() => onVerArchivo(a)}>
                    <span className="tail-attachment-icon">
                      <Icon name="paperclip" size={20} />
                    </span>
                    <span className="tail-attachment-name" title={a.nombreOriginal}>
                      {a.nombreOriginal}
                    </span>
                    <span className="tail-cell-sub">{formatearBytes(a.tamanoBytes)} · Ver preliminar</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      ))}
    </>
  );
}
