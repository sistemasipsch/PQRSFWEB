import React, { useEffect, useRef, useState } from 'react';
import { APARIENCIA, LOGO } from '../../utils/excelTablas';
import { fechaCSV, horaCSV } from '../../utils/csv';
import { textoPorcentaje } from '../../utils/format';

const MAX_FILAS = 100; // las que se dibujan en la vista; el archivo las trae todas
const PX_ANCHO = 7; // píxeles por unidad de ancho de columna en Excel

const comoTexto = (valor, estilo) => {
  if (valor instanceof Date) return `${fechaCSV(valor)} ${horaCSV(valor)}`;
  if (estilo === 'porcentaje') return textoPorcentaje(valor);
  return valor ?? '';
};

/** Las hojas de un libro de Excel (excelTablas), con los mismos datos, anchos y colores del archivo. */
export default function LibroExcel({ libro }) {
  const [activa, setActiva] = useState(0);
  const marco = useRef(null);
  const { titulo, info, columnas, filas, combinadas = [], barras } = libro[activa];
  useEffect(() => {
    marco.current?.scrollTo(0, 0);
  }, [activa]);

  // Celdas combinadas: la primera ocupa varias filas y las demás no se dibujan
  const combinada = (fila, columna) => combinadas.find((c) => c.columna === columna && fila >= c.desde && fila <= c.hasta);
  const css = (estilo) => {
    const { fondo, letra, negrita } = APARIENCIA[estilo];
    return { background: fondo, color: letra, fontWeight: negrita ? 700 : 400 };
  };

  return (
    <div className="previa-libro">
      <div className="previa-libro-hoja" ref={marco} tabIndex={0} role="region" aria-label={`Hoja ${libro[activa].nombre}`}>
        <div className="previa-libro-titulo">
          <img src={LOGO.url} width={LOGO.ancho} height={LOGO.alto} alt="IPS Clinical House" />
          <div>
            <strong>{titulo}</strong>
            <span>{info}</span>
          </div>
        </div>
        <table style={{ width: columnas.reduce((s, c) => s + c.ancho * PX_ANCHO, 0) }}>
          <colgroup>
            {columnas.map((c) => (
              <col key={c.titulo} style={{ width: c.ancho * PX_ANCHO }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c.titulo} style={css('encabezado')}>
                  {c.titulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.slice(0, MAX_FILAS).map((fila, f) => (
              <tr key={f}>
                {fila.map(({ valor, estilo }, c) => {
                  const union = combinada(f, c);
                  if (union && union.desde !== f) return null;
                  const barra = c === barras && {
                    background: `linear-gradient(90deg, #a9c8f7, #eef4fe) no-repeat left / ${valor * 100}% 78%`
                  };
                  return (
                    <td
                      key={c}
                      rowSpan={union ? Math.min(union.hasta, MAX_FILAS - 1) - f + 1 : undefined}
                      style={{ ...css(estilo), ...barra }}
                    >
                      {comoTexto(valor, estilo)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {filas.length > MAX_FILAS && (
          <p className="previa-libro-nota">
            Se muestran las primeras {MAX_FILAS} filas de {filas.length}. El archivo las trae todas.
          </p>
        )}
      </div>
      <div className="previa-libro-pestanas" role="group" aria-label="Hojas del libro">
        {libro.map((h, i) => (
          <button key={h.nombre} type="button" aria-pressed={i === activa} onClick={() => setActiva(i)}>
            {h.nombre}
          </button>
        ))}
      </div>
    </div>
  );
}
