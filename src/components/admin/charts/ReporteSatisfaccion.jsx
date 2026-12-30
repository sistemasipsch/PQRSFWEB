import React, { useState } from 'react';
import Barras from './Barras';
import Tarjeta, { TablaReporte } from './Tarjeta';
import useElegido from './useElegido';
import { PREGUNTAS_CALIFICACION, PREGUNTA_CORTA, etiquetaOpcion } from '../../../constants/encuesta';
import { COLUMNAS_SATISFACCION, agrupar } from '../../../utils/reportes';

/** Respuestas de cada pregunta y porcentaje de respuestas positivas por sede, servicio, EPS o profesional. */
export default function ReporteSatisfaccion({ filas, dims }) {
  const opciones = dims.filter((d) => d.id !== 'experiencia');
  const [elegida, setElegida] = useState('');
  const dim = opciones.find((d) => d.id === elegida) || opciones[0];
  const { visibles, selector, aviso } = useElegido(agrupar(filas, dim), dim);

  return (
    <>
      <Tarjeta
        titulo="Respuestas positivas"
        texto="Porcentaje de buenas y muy buenas, o que sí la recomendarían, sobre quienes respondieron"
        controles={
          <>
            <select value={dim.id} onChange={(e) => setElegida(e.target.value)} aria-label="Ver la satisfacción por">
              {opciones.map((d) => (
                <option key={d.id} value={d.id}>
                  Por {d.label}
                </option>
              ))}
            </select>
            {selector}
          </>
        }
      >
        <TablaReporte
          columnas={[dim.label, ...COLUMNAS_SATISFACCION.map(([titulo]) => titulo)]}
          aviso={aviso}
          filas={visibles.map(([nombre, l]) => [nombre, ...COLUMNAS_SATISFACCION.map(([, valor]) => valor(l))])}
          pie={['Total', ...COLUMNAS_SATISFACCION.map(([, valor]) => valor(filas))]}
        />
      </Tarjeta>
      <div className="rep-dos">
        {PREGUNTAS_CALIFICACION.map((p) => (
          <Tarjeta key={p.campo} titulo={PREGUNTA_CORTA[p.campo]} texto={p.texto.replace(/^¿\s*/, '¿')}>
            <Barras
              unidad="respuestas"
              items={p.opciones.map((o) => ({ nombre: etiquetaOpcion(o), total: filas.filter((x) => x[p.campo] === o).length }))}
            />
          </Tarjeta>
        ))}
      </div>
    </>
  );
}
