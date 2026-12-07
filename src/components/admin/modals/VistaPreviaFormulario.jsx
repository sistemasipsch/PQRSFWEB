import React, { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import { formularioModal } from '../../../constants/modales';

/** Pantallas simuladas (tamaño real en píxeles; se dibujan a escala). */
const DISPOSITIVOS = {
  computador: { label: 'Computador', ancho: 1366, alto: 768 },
  celular: { label: 'Celular', ancho: 390, alto: 844 }
};

const MARGEN = 32; // mismo margen que el modal real (16 px por lado)
/** Alto disponible para la vista: lo que deja la ventana sin obligar a desplazarse (entre 240 y 560 px). */
const altoDisponible = () => Math.max(240, Math.min(560, (typeof window === 'undefined' ? 800 : window.innerHeight) - 290));

/**
 * Vista previa real: el formulario público de verdad (en un marco a escala) con la imagen encima,
 * del tamaño elegido. Usa las mismas reglas de tamaño que el modal del formulario (modal-anuncio.css):
 *  - computador: el % elegido del ancho, sin pasarse del alto de la pantalla
 *  - celular: casi todo el ancho, sin importar el % elegido
 */
export default function VistaPreviaFormulario({ formulario, imagen, anchoPorcentaje }) {
  const [dispositivo, setDispositivo] = useState('computador');
  const [proporcion, setProporcion] = useState(1);
  const [cargado, setCargado] = useState(false);
  const [anchoCaja, setAnchoCaja] = useState(600);
  const [altoMaxVista, setAltoMaxVista] = useState(altoDisponible);
  const cajaRef = useRef(null);

  const d = DISPOSITIVOS[dispositivo];
  const ruta = formularioModal(formulario).ruta;

  // Proporción de la imagen (ancho / alto)
  useEffect(() => {
    if (!imagen) return undefined;
    let vigente = true;
    const img = new Image();
    img.onload = () => vigente && setProporcion(img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
    img.src = imagen;
    return () => {
      vigente = false;
    };
  }, [imagen]);

  // Ancho disponible para dibujar la pantalla
  useEffect(() => {
    const el = cajaRef.current;
    if (!el) return undefined;
    const medir = () => {
      setAnchoCaja(el.clientWidth);
      setAltoMaxVista(altoDisponible());
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    window.addEventListener('resize', medir);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, []);

  useEffect(() => setCargado(false), [ruta]);

  const escala = Math.min(anchoCaja / d.ancho, altoMaxVista / d.alto, 1);
  const altoMax = d.alto - MARGEN;
  const anchoModal =
    dispositivo === 'celular'
      ? Math.min(d.ancho - MARGEN, altoMax * proporcion)
      : Math.min((anchoPorcentaje / 100) * d.ancho, d.ancho - MARGEN, altoMax * proporcion);

  return (
    <div className="vista-previa">
      <div className="vista-previa-barra">
        <span>
          Así se verá en <strong>{formularioModal(formulario).label}</strong>
        </span>
        <div className="vista-previa-dispositivos" role="group" aria-label="Tipo de pantalla">
          {Object.entries(DISPOSITIVOS).map(([id, x]) => (
            <button key={id} type="button" className={dispositivo === id ? 'active' : ''} onClick={() => setDispositivo(id)}>
              {x.label}
              <small>
                {x.ancho}×{x.alto}
              </small>
            </button>
          ))}
        </div>
      </div>

      <div ref={cajaRef} className="vista-previa-caja">
        <div
          className={`vista-previa-pantalla ${dispositivo}`}
          style={{ width: d.ancho * escala, height: d.alto * escala }}
        >
          <div className="vista-previa-escala" style={{ width: d.ancho, height: d.alto, transform: `scale(${escala})` }}>
            <iframe
              key={`${ruta}-${dispositivo}`}
              src={`${ruta}?vistaPrevia=1`}
              title="Formulario de fondo"
              width={d.ancho}
              height={d.alto}
              tabIndex={-1}
              onLoad={() => setCargado(true)}
            />
            <div className="vista-previa-fondo">
              {imagen ? (
                <div className="vista-previa-modal" style={{ width: anchoModal }}>
                  <span className="vista-previa-x" aria-hidden="true">
                    <Icon name="x" size={20} strokeWidth={2.4} />
                  </span>
                  <img src={imagen} alt="" />
                </div>
              ) : (
                <div className="vista-previa-sin-imagen">Seleccione una imagen para ver cómo queda</div>
              )}
            </div>
            {!cargado && <div className="vista-previa-cargando">Cargando el formulario…</div>}
          </div>
        </div>
      </div>

      <p className="tail-field-hint">
        {dispositivo === 'celular'
          ? 'En celulares la imagen ocupa casi todo el ancho de la pantalla, sin importar el tamaño elegido.'
          : `La imagen ocupa el ${anchoPorcentaje}% del ancho de la pantalla${
              Math.round(anchoModal) < Math.round((anchoPorcentaje / 100) * d.ancho)
                ? ' (se ajusta para que quepa a lo alto sin recortarse)'
                : ''
            }.`}
      </p>
    </div>
  );
}
