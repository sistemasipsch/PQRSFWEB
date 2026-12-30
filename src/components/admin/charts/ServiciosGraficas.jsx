import React, { useMemo, useState } from 'react';
import ReactApexChart from 'react-apexcharts';
import Barras from './Barras';
import Tarjeta from './Tarjeta';
import { baseChart, ejeX, ejeY } from './chartTheme';
import useGlobo from './useGlobo';
import { porcentaje } from '../../../utils/csv';
import { agrupar, enFrase, positivas, textoPct } from '../../../utils/reportes';
import { DIMENSIONES, MEDIDAS, MINIMO, PASOS, PREGUNTAS, PRIMEROS, barrasDe, conteoDe, evolucion } from '../../../utils/servicios';

const dimDe = (id) => DIMENSIONES.find((d) => d.id === id);
const POR_DATO = ['sede', 'aseguradora', 'servicio', 'profesional'].map(dimDe);
/** Orden fijo, comprobado para daltonismo. */
const LINEAS = ['#1062EA', '#C2410C', '#0F9D8A', '#9333EA', '#B7791F'];

function Opciones({ valor, onCambiar, opciones, label }) {
  return (
    <select value={valor} onChange={(e) => onCambiar(e.target.value)} aria-label={label}>
      {opciones.map(([id, texto]) => (
        <option key={id} value={id}>
          {texto}
        </option>
      ))}
    </select>
  );
}

/** Cantidad o porcentaje en el tiempo, en total o una línea por sede, aseguradora, servicio o profesional. */
export function EvolucionServicios({ filas }) {
  const [paso, setPaso] = useState('mes');
  const [medida, setMedida] = useState('cantidad');
  const [por, setPor] = useState('');
  const { etiquetas, series } = useMemo(() => evolucion(filas, paso, medida, dimDe(por)), [filas, paso, medida, por]);
  const cantidad = medida === 'cantidad';

  // Solo se escriben las fechas que caben; al pasar el mouse se ven todas
  const salto = Math.ceil(etiquetas.length / (window.innerWidth < 640 ? 5 : 14));
  const opciones = {
    ...baseChart('line'),
    colors: LINEAS,
    stroke: { curve: 'straight', width: 2.5 },
    markers: { size: etiquetas.length <= 14 ? 5 : 0, strokeColors: '#fff', strokeWidth: 2, hover: { size: 6 } },
    legend: { ...baseChart('line').legend, show: series.length > 1 },
    xaxis: {
      ...ejeX(etiquetas, {
        rotate: 0,
        hideOverlappingLabels: false,
        formatter: (v) => (etiquetas.indexOf(v) % salto === 0 ? v : '')
      }),
      tooltip: { enabled: false }
    },
    yaxis: cantidad ? ejeY : { labels: { ...ejeY.labels, formatter: (v) => `${Math.round(v)}%` }, max: 100, forceNiceScale: true },
    tooltip: {
      theme: 'light',
      shared: true,
      intersect: false,
      x: { formatter: (_v, cfg) => etiquetas[cfg?.dataPointIndex] || '' },
      y: { formatter: (v) => (v === null || v === undefined ? 'Sin encuestas' : cantidad ? v.toLocaleString('es-CO') : textoPct(v)) }
    }
  };

  return (
    <Tarjeta
      titulo="Evolución"
      texto={por ? `Las 5 opciones de ${enFrase(dimDe(por).label)} con más encuestas` : 'Cómo va cambiando en el tiempo'}
      controles={
        <>
          <Opciones label="Qué mostrar" valor={medida} onCambiar={setMedida} opciones={MEDIDAS} />
          <Opciones
            label="Separar por"
            valor={por}
            onCambiar={setPor}
            opciones={[['', 'En total'], ...POR_DATO.map((d) => [d.id, `Por ${enFrase(d.label)}`])]}
          />
          <div className="tail-chart-time-pills" role="tablist">
            {Object.entries(PASOS).map(([id, p]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={paso === id}
                className={`tail-time-pill-btn ${paso === id ? 'active' : ''}`}
                onClick={() => setPaso(id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </>
      }
    >
      <ReactApexChart options={opciones} series={series} type="line" height={320} />
    </Tarjeta>
  );
}

/** De la mejor a la peor respuesta. */
const COLOR_OPCION = {
  'muy buena': '#0B52C7',
  'definitivamente si': '#0B52C7',
  buena: '#9DC0F8',
  'probablemente si': '#9DC0F8',
  regular: '#D1D5DB',
  'por mejorar': '#EAA300',
  'probablemente no': '#EAA300',
  mala: '#EAA300',
  'muy mala': '#C81E1E',
  'definitivamente no': '#C81E1E'
};

/** Una barra al 100% por pregunta. Tocar una respuesta filtra todo el tablero por ella. */
export function PreguntasServicios({ filas, puestos, onFiltrar }) {
  const [globo, nodo] = useGlobo();
  return (
    <Tarjeta titulo="Respuestas a cada pregunta" texto="Toque un color para ver solo a quienes respondieron eso">
      <div className="srv-preguntas">
        {PREGUNTAS.map((p) => {
          const partes = conteoDe(filas, p);
          const total = partes.reduce((s, x) => s + x.valor, 0);
          const dim = DIMENSIONES.find((d) => d.label === p.corta);
          return (
            <div key={p.campo} className="srv-pregunta">
              <div className="srv-pregunta-titulo">
                <strong>{p.corta}</strong>
                <span>
                  <b>{textoPct(positivas(filas, p.campo))}</b> positivas
                </span>
              </div>
              <div className="srv-barra">
                {partes
                  .filter((x) => x.valor > 0)
                  .map((x) => (
                    <button
                      key={x.opcion}
                      type="button"
                      style={{ flexGrow: x.valor, background: COLOR_OPCION[x.opcion] }}
                      aria-label={`${p.corta}: ${x.label}, ${x.valor} de ${total}`}
                      aria-pressed={puestos[dim.id] === x.label}
                      onClick={() => onFiltrar(dim.id, puestos[dim.id] === x.label ? '' : x.label)}
                      {...globo({
                        titulo: p.corta,
                        filas: [
                          {
                            color: COLOR_OPCION[x.opcion],
                            label: `${x.label} (${textoPct(porcentaje(x.valor, total))})`,
                            valor: x.valor.toLocaleString('es-CO')
                          }
                        ]
                      })}
                    />
                  ))}
              </div>
              <div className="rep-leyenda srv-leyenda">
                {partes.map((x) => (
                  <span key={x.opcion}>
                    <i style={{ background: COLOR_OPCION[x.opcion] }} /> {x.label} <b>{x.valor.toLocaleString('es-CO')}</b>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {nodo}
    </Tarjeta>
  );
}

/** Las 10 primeras de cada dato, en cantidad o en porcentaje de una pregunta. Tocar una barra filtra todo el tablero. */
export function DatosServicios({ filas, puestos, onFiltrar }) {
  const [medida, setMedida] = useState('cantidad');
  const tarjetas = useMemo(
    () => POR_DATO.filter((d) => !puestos[d.id]).map((d) => [d, barrasDe(filas, d, medida)]),
    [filas, puestos, medida]
  );
  if (!tarjetas.length) return null;
  const cantidad = medida === 'cantidad';

  return (
    <section className="rep-seccion">
      <div className="srv-encabezado">
        <h2>Por sede, aseguradora, servicio y profesional</h2>
        <Opciones label="Qué medir" valor={medida} onCambiar={setMedida} opciones={MEDIDAS} />
      </div>
      <p className="srv-ayuda">
        {cantidad
          ? 'Toque una barra para ver todo el tablero solo de ella.'
          : `De menor a mayor porcentaje: primero lo que más hay que mejorar. Solo cuentan los que tienen ${MINIMO} encuestas o más.`}
      </p>
      <div className="rep-dos">
        {tarjetas.map(([d, { items, de }]) => (
          <Tarjeta
            key={d.id}
            titulo={`Por ${enFrase(d.label)}`}
            texto={de > PRIMEROS ? `${cantidad ? `Los ${PRIMEROS} con más encuestas` : `Los ${PRIMEROS} más bajos`}, de ${de}` : undefined}
          >
            {!items.length ? (
              <div className="rep-aviso">No hay suficientes encuestas para comparar.</div>
            ) : cantidad ? (
              <Barras items={items} unidad="encuestas" onElegir={(v) => onFiltrar(d.id, v)} />
            ) : (
              <div className="rep-barras">
                {items.map((i) => (
                  <button key={i.nombre} type="button" className="rep-fila" onClick={() => onFiltrar(d.id, i.nombre)}>
                    <span className="rep-fila-nombre">{i.nombre}</span>
                    <span className="srv-pista">
                      <span className="rep-barra" style={{ width: `${i.total}%` }}>
                        <i />
                      </span>
                    </span>
                    <span className="rep-fila-valor srv-valor">
                      {textoPct(i.total)} <small>{i.encuestas.toLocaleString('es-CO')} enc.</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Tarjeta>
        ))}
      </div>
    </section>
  );
}

/** 100% sin color; mientras más bajo, más intenso: lo que resalta es lo que hay que mejorar. */
const intensidad = (v) =>
  v === null ? undefined : { background: `rgba(234, 163, 0, ${Math.min(0.55, Math.max(0, (100 - v) / 45)).toFixed(3)})` };

/** Todas las preguntas a la vez por sede, aseguradora, servicio o profesional. */
export function MapaServicios({ filas, onFiltrar }) {
  const [por, setPor] = useState('sede');
  const [todos, setTodos] = useState(false);
  const dim = dimDe(por);
  const grupos = useMemo(
    () => agrupar(filas, dim).map(([nombre, l]) => ({ nombre, total: l.length, valores: PREGUNTAS.map((p) => positivas(l, p.campo)) })),
    [filas, dim]
  );
  const visibles = todos ? grupos.slice(0, 100) : grupos.slice(0, PRIMEROS);

  return (
    <Tarjeta
      titulo="Respuestas positivas de todas las preguntas"
      texto="Mientras más fuerte el color, más bajo el porcentaje"
      controles={
        <Opciones
          label="Ver por"
          valor={por}
          onCambiar={(v) => {
            setPor(v);
            setTodos(false);
          }}
          opciones={POR_DATO.map((d) => [d.id, `Por ${enFrase(d.label)}`])}
        />
      }
    >
      <div className="tail-table-wrapper">
        <table className="tail-modern-table rep-tabla srv-mapa">
          <thead>
            <tr>
              <th>{dim.label}</th>
              <th>Encuestas</th>
              {PREGUNTAS.map((p) => (
                <th key={p.campo}>{p.corta}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibles.map((g) => (
              <tr key={g.nombre}>
                <td className="tail-cell-strong">
                  <button
                    type="button"
                    className="srv-enlace"
                    onClick={() => onFiltrar(por, g.nombre)}
                    title="Ver todo el tablero solo de este"
                  >
                    {g.nombre}
                  </button>
                </td>
                <td>{g.total.toLocaleString('es-CO')}</td>
                {g.valores.map((v, i) => (
                  <td key={PREGUNTAS[i].campo} style={intensidad(v)}>
                    {textoPct(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{filas.length.toLocaleString('es-CO')}</td>
              {PREGUNTAS.map((p) => (
                <td key={p.campo}>{textoPct(positivas(filas, p.campo))}</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {grupos.length > PRIMEROS && (
        <div className="srv-mas">
          <button type="button" className="tail-btn-ghost" onClick={() => setTodos((v) => !v)}>
            {todos ? 'Ver menos' : grupos.length > 100 ? 'Ver los 100 con más encuestas' : `Ver los ${grupos.length}`}
          </button>
        </div>
      )}
    </Tarjeta>
  );
}
