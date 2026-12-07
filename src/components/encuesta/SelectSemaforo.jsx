import React, { useEffect, useId, useRef, useState } from 'react';

/**
 * Lista desplegable con semáforo para las preguntas de calificación.
 * Botón redondeado que toma el color vivo de la respuesta elegida y menú con opciones redondeadas.
 * Se maneja con mouse o teclado (flechas, Enter, Espacio, Escape, Tab).
 *
 * @param opciones  valores en el orden de la escala (de mejor a peor)
 * @param tonoDe    función valor → tono ('excelente' | 'bien' | 'medio' | 'bajo' | 'malo')
 * @param etiqueta  función valor → texto visible
 */
export default function SelectSemaforo({ id, valor, opciones, onCambiar, tonoDe, etiqueta, placeholder = 'Seleccione una respuesta' }) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const contenedor = useRef(null);
  const boton = useRef(null);
  const listaId = useId();

  // Cerrar al hacer clic por fuera
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => !contenedor.current?.contains(e.target) && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [abierto]);

  const abrir = () => {
    setActivo(Math.max(0, opciones.indexOf(valor)));
    setAbierto(true);
  };

  const elegir = (o) => {
    onCambiar(o);
    setAbierto(false);
    boton.current?.focus();
  };

  const onTecla = (e) => {
    if (!abierto) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        abrir();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActivo((i) => Math.min(opciones.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActivo((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (activo >= 0) elegir(opciones[activo]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setAbierto(false);
    } else if (e.key === 'Tab') {
      setAbierto(false);
    }
  };

  const tono = valor ? tonoDe(valor) : 'vacio';

  return (
    <div className={`semaforo ${abierto ? 'abierto' : ''}`} ref={contenedor}>
      <button
        type="button"
        id={id}
        ref={boton}
        className={`semaforo-boton tono-${tono}`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={listaId}
        onClick={() => (abierto ? setAbierto(false) : abrir())}
        onKeyDown={onTecla}
      >
        {valor && <span className="semaforo-punto" aria-hidden="true" />}
        <span className="semaforo-texto">{valor ? etiqueta(valor) : placeholder}</span>
        <span className="semaforo-flecha" aria-hidden="true" />
      </button>

      {abierto && (
        <ul className="semaforo-lista" id={listaId} role="listbox" aria-labelledby={id}>
          {opciones.map((o, i) => (
            <li
              key={o}
              role="option"
              aria-selected={valor === o}
              className={`semaforo-opcion tono-${tonoDe(o)} ${i === activo ? 'resaltada' : ''} ${valor === o ? 'elegida' : ''}`}
              onMouseEnter={() => setActivo(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => elegir(o)}
            >
              <span className="semaforo-punto" aria-hidden="true" />
              <span className="semaforo-texto">{etiqueta(o)}</span>
              {valor === o && (
                <span className="semaforo-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
