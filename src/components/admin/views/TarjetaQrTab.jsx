import React, { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import Field, { Alert } from '../common/Field';
import { api } from '../../../services/api';
import { dibujarTarjeta } from '../../../utils/tarjetaQr';
import '../../../styles/servicios.css';

const MAX_IMAGEN = 5 * 1024 * 1024;

/** Configuración → Tarjeta QR: el enlace del formulario y el diseño de la tarjeta, con la vista previa al lado. */
export default function TarjetaQrTab({ onNotificar }) {
  const lienzo = useRef(null);
  const [t, setT] = useState(null);
  const [archivo, setArchivo] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .tarjetaQr()
      .then(setT)
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (t) dibujarTarjeta(lienzo.current, t).catch((e) => setError(e.message));
  }, [t]);

  if (!t) return error ? <Alert tipo="error">{error}</Alert> : <div className="tail-chart-empty">Cargando…</div>;
  const cambiar = (cambios) => setT((antes) => ({ ...antes, ...cambios }));

  const elegirImagen = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > MAX_IMAGEN) return setError('La imagen pesa más de 5 MB. Redúzcala un poco e intente de nuevo.');
    setError('');
    const lector = new FileReader();
    lector.onload = () => {
      setArchivo(f);
      cambiar({ imagen: lector.result });
    };
    lector.readAsDataURL(f);
  };

  /** Tocar o arrastrar sobre la vista previa pone ahí el centro del código. */
  const mover = (e) => {
    if (!t.imagen || !t.ponerQr || (e.type === 'pointermove' && !e.buttons)) return;
    const r = lienzo.current.getBoundingClientRect();
    const pct = (v, total) => Math.round(Math.max(0, Math.min(100, (v / total) * 100)) * 10) / 10;
    cambiar({ qrX: pct(e.clientX - r.left, r.width), qrY: pct(e.clientY - r.top, r.height) });
  };

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const { enlace, titulo, texto, ponerQr, qrX, qrY, qrLado } = t;
      setT(await api.guardarTarjetaQr({ enlace, titulo, texto, ponerQr, qrX, qrY, qrLado, quitarImagen: !t.imagen, archivo }));
      setArchivo(null);
      onNotificar('exito', 'Tarjeta guardada. Se genera desde Satisfacción de servicios.');
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form className="tail-chart-card srv-config" onSubmit={guardar}>
      <div className="srv-config-datos">
        <div>
          <h3>Tarjeta con el código QR</h3>
          <p>La que se le entrega al paciente para que responda la encuesta de satisfacción de servicios.</p>
        </div>
        {error && <Alert tipo="error">{error}</Alert>}
        <Field label="Enlace del formulario" hint="En Google Forms: Enviar → el ícono del enlace → Copiar" required={t.ponerQr}>
          <input
            type="text"
            inputMode="url"
            value={t.enlace || ''}
            placeholder="https://forms.gle/…"
            onChange={(e) => cambiar({ enlace: e.target.value })}
          />
        </Field>

        <div className="srv-diseno">
          <span className="tail-field-label">Diseño</span>
          <div>
            <label className="tail-btn-secondary srv-boton-archivo">
              <Icon name="image" size={16} /> {t.imagen ? 'Cambiar la imagen' : 'Subir su propio diseño'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirImagen} />
            </label>
            {t.imagen && (
              <button
                type="button"
                className="tail-btn-ghost"
                onClick={() => {
                  setArchivo(null);
                  cambiar({ imagen: null, ponerQr: true });
                }}
              >
                Usar el diseño del sistema
              </button>
            )}
          </div>
        </div>

        {t.imagen ? (
          <>
            <label className="srv-casilla">
              <input type="checkbox" checked={!t.ponerQr} onChange={(e) => cambiar({ ponerQr: !e.target.checked })} />
              <span>La imagen ya trae su código QR: usarla tal cual</span>
            </label>
            {t.ponerQr && (
              <Field label="Tamaño del código" hint="Para moverlo, arrástrelo en la vista previa">
                <input type="range" min="10" max="100" value={t.qrLado} onChange={(e) => cambiar({ qrLado: Number(e.target.value) })} />
              </Field>
            )}
          </>
        ) : (
          <>
            <Field label="Título">
              <input type="text" value={t.titulo || ''} maxLength={120} onChange={(e) => cambiar({ titulo: e.target.value })} />
            </Field>
            <Field label="Texto">
              <textarea rows={3} value={t.texto || ''} maxLength={300} onChange={(e) => cambiar({ texto: e.target.value })} />
            </Field>
          </>
        )}
        <div>
          <button type="submit" className="tail-btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
      <canvas
        ref={lienzo}
        className={`srv-tarjeta ${t.imagen && t.ponerQr ? 'movible' : ''}`}
        aria-label="Vista previa de la tarjeta"
        onPointerDown={mover}
        onPointerMove={mover}
      />
    </form>
  );
}
