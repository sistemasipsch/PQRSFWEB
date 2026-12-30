import React from 'react';

/** Tarjeta de una gráfica o tabla: título, explicación y, a la derecha, sus controles. */
export default function Tarjeta({ titulo, texto, controles, children }) {
  return (
    <section className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3>{titulo}</h3>
          {texto && <p>{texto}</p>}
        </div>
        {controles && <div className="tail-area-filtros">{controles}</div>}
      </div>
      {children}
    </section>
  );
}

/** Tabla centrada de los reportes. `filas`: listas de textos; `pie`: última fila con los totales; `aviso`: qué hacer si aún no hay filas. */
export function TablaReporte({ columnas, filas, pie, aviso }) {
  return (
    <div className="tail-table-wrapper">
      <table className="tail-modern-table rep-tabla">
        <thead>
          <tr>
            {columnas.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {aviso && (
            <tr>
              <td colSpan={columnas.length}>{aviso}</td>
            </tr>
          )}
          {filas.map((f) => (
            <tr key={f[0]}>
              {f.map((v, i) => (
                <td key={columnas[i]} className={i ? undefined : 'tail-cell-strong'}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {pie && (
          <tfoot>
            <tr>
              {pie.map((v, i) => (
                <td key={columnas[i]}>{v}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
