import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useBloquearScroll from '../../hooks/useBloquearScroll';
import { descargarArchivo } from '../../utils/archivos';
import LibroExcel from './LibroExcel';
import '../../styles/vista-previa.css';

const TITULOS = { pdf: 'Vista preliminar del PDF', excel: 'Vista preliminar del Excel' };

/** Las hojas del PDF, con los mismos márgenes del archivo. */
function HojasPdf({ hojas, margen }) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    const nuevas = hojas.map((h) => URL.createObjectURL(h));
    setUrls(nuevas);
    return () => nuevas.forEach((u) => URL.revokeObjectURL(u));
  }, [hojas]);
  return urls.map((u, i) => (
    <div key={u} className="previa-hoja" style={{ padding: `${(margen.arriba / 210) * 100}% ${(margen.lados / 210) * 100}% 0` }}>
      <img src={u} alt={`Hoja ${i + 1} de ${urls.length}`} />
    </div>
  ));
}

/** La hoja de Excel, dibujada con las mismas celdas, bordes y textos del archivo. */
function HojaExcel({ maqueta, margen }) {
  const { anchoColumna, filas, regiones, bordes, imagenes } = maqueta;
  const y = filas.reduce((l, alto) => [...l, l[l.length - 1] + alto], [0]);
  const x = (c) => c * anchoColumna;
  const mm = 96 / 25.4;
  const linea = (clave, x1, y1, x2, y2, grosor) =>
    grosor ? <line key={clave} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1f2937" strokeWidth={grosor > 1.2 ? 1.5 : 0.8} /> : null;
  return (
    <svg
      className="previa-hoja"
      viewBox={`${-margen.lados * mm} ${-margen.arriba * mm} ${210 * mm} ${297 * mm}`}
      role="img"
      aria-label="Vista de la hoja de Excel"
    >
      {imagenes.map((i) => (
        <image key={i.y} href={i.src} x={i.x} y={i.y} width={i.ancho} height={i.alto} />
      ))}
      {regiones
        .filter((r) => r.texto)
        .map((r) => (
          <foreignObject key={`${r.f0},${r.c0}`} x={x(r.c0)} y={y[r.f0]} width={x(r.c1 - r.c0)} height={y[r.f1] - y[r.f0]}>
            <div
              className="previa-celda"
              style={{
                justifyContent: r.centrado ? 'center' : 'flex-start',
                textAlign: r.centrado ? 'center' : 'left',
                paddingLeft: r.sangria ? 9 : 2,
                whiteSpace: r.varias ? 'pre-wrap' : 'nowrap',
                fontSize: r.tamano * (r.varias ? 0.94 : 1),
                fontWeight: r.negrita ? 700 : 400,
                fontStyle: r.cursiva ? 'italic' : 'normal'
              }}
            >
              {r.texto}
            </div>
          </foreignObject>
        ))}
      {[...bordes].map(([clave, b]) => {
        const [f, c] = clave.split(',').map(Number);
        return [
          linea(`${clave}a`, x(c), y[f], x(c + 1), y[f], b.arriba),
          linea(`${clave}b`, x(c), y[f + 1], x(c + 1), y[f + 1], b.abajo),
          linea(`${clave}i`, x(c), y[f], x(c), y[f + 1], b.izquierda),
          linea(`${clave}d`, x(c + 1), y[f], x(c + 1), y[f + 1], b.derecha)
        ];
      })}
    </svg>
  );
}

/** Ventana con el documento tal como va a quedar; desde aquí se descarga. */
export default function VistaPrevia({ generar, alDescargar, onClose }) {
  const [documento, setDocumento] = useState(null);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [descarga, setDescarga] = useState('lista'); // lista | en curso | hecha | error
  const crear = useRef(generar);
  const cerrar = useRef(null);
  useBloquearScroll();

  useEffect(() => {
    let vivo = true;
    setError(false);
    Promise.resolve()
      .then(() => crear.current())
      .then((d) => vivo && setDocumento(d))
      .catch((e) => {
        console.error(e);
        if (vivo) setError(true);
      });
    return () => {
      vivo = false;
    };
  }, [intento]);

  useEffect(() => {
    const antes = document.activeElement;
    cerrar.current?.focus();
    return () => antes?.focus?.();
  }, []);

  // En la fase de captura: Escape cierra solo esta ventana, no la que está debajo
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const descargar = async () => {
    setDescarga('en curso');
    try {
      await alDescargar?.(documento.tipo);
      descargarArchivo(documento.blob, documento.nombre);
      setDescarga('hecha');
    } catch (e) {
      console.error(e);
      setDescarga('error');
    }
  };

  return createPortal(
    <div
      className="previa-fondo"
      onMouseDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className={`previa${documento?.libro ? ' previa-ancha' : ''}`} role="dialog" aria-modal="true" aria-labelledby="previa-titulo">
        <header>
          <div>
            <h3 id="previa-titulo">{TITULOS[documento?.tipo] || 'Vista preliminar'}</h3>
            <p>{documento ? documento.nombre : error ? '' : 'Preparando el documento…'}</p>
          </div>
          <button ref={cerrar} type="button" className="previa-cerrar" onClick={onClose} aria-label="Cerrar" title="Cerrar">
            &times;
          </button>
        </header>

        <div className="previa-cuerpo">
          {error ? (
            <div className="previa-mensaje" role="alert">
              <p>No se pudo preparar el documento.</p>
              <button type="button" className="previa-boton claro" onClick={() => setIntento((n) => n + 1)}>
                Intentar otra vez
              </button>
            </div>
          ) : !documento ? (
            <div className="previa-mensaje">
              <span className="previa-cargando" aria-hidden="true" />
              <p>Preparando la vista preliminar…</p>
            </div>
          ) : documento.libro ? (
            <LibroExcel libro={documento.libro} />
          ) : documento.tipo === 'pdf' ? (
            <HojasPdf hojas={documento.hojas} margen={documento.margen} />
          ) : (
            <HojaExcel maqueta={documento.maqueta} margen={documento.margen} />
          )}
        </div>

        <footer>
          {descarga === 'error' ? (
            <p className="error" role="alert">
              No se descargó: la descarga no se pudo registrar en la trazabilidad. Intente otra vez.
            </p>
          ) : descarga === 'hecha' ? (
            <p className="hecha" role="status">
              Descargado.
            </p>
          ) : null}
          {descarga === 'lista' && documento?.recortado && (
            <p>El texto es más largo que los renglones del formato: termina en «…». El texto completo queda guardado en el sistema.</p>
          )}
          <button type="button" className="previa-boton claro" onClick={onClose}>
            Cerrar
          </button>
          <button type="button" className="previa-boton" disabled={!documento || descarga === 'en curso'} onClick={descargar}>
            {descarga === 'en curso' ? 'Descargando…' : documento?.tipo === 'excel' ? 'Descargar Excel' : 'Descargar PDF'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}
