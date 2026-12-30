// Encuesta de satisfacción de servicios (la del QR de las tarjetas): de la respuesta de GET /encuestas-servicios/datos salen sus gráficas.
import { etiquetaOpcion } from '../constants/encuesta';
import { MODULOS_REPORTE, agrupar, aplicarFiltros, filtrosDe, positivas } from './reportes';

export const MODULO = 'servicios';
export const PREGUNTAS = MODULOS_REPORTE[MODULO].encuesta.preguntas;
export const DIMENSIONES = MODULOS_REPORTE[MODULO].dimensiones;

/** Datos del servidor → campo de la fila. Los nombres de las preguntas son los que ya usan los reportes. */
const CAMPOS = { canales: 'canalesServicio', experiencia: 'experienciaGlobal' };

/** Llegan por columnas (textos distintos y posiciones), para que decenas de miles pesen poco. Aquí se arma una fila por respuesta. */
export function armarFilas({ total, columnas }) {
  const lista = Object.entries(columnas).map(([id, c]) => [CAMPOS[id] || id, c.valores, c.filas]);
  return Array.from({ length: total }, (_, i) => {
    const x = {};
    lista.forEach(([campo, valores, posiciones]) => {
      x[campo] = valores[posiciones[i]] ?? null;
    });
    return x;
  });
}

/** Filas del periodo y los filtros puestos. */
export const filtrar = (filas, filtros) =>
  aplicarFiltros(
    MODULO,
    filas.filter((x) => (!filtros.desde || x.fecha >= filtros.desde) && (!filtros.hasta || x.fecha <= filtros.hasta)),
    filtros
  );

const RESPUESTAS = ['atencion', 'oportunidad', 'canales', 'experiencia', 'recomendaria'];

/** Los mismos filtros como los recibe el servidor (respuestas y Excel): lo contestado va en minúsculas. */
export const parametros = (filtros) => {
  const p = { desde: filtros.desde, hasta: filtros.hasta };
  Object.entries(filtrosDe(MODULO, filtros)).forEach(([id, v]) => {
    if (v) p[id] = RESPUESTAS.includes(id) && v !== 'Sin dato' ? v.toLowerCase() : v;
  });
  return p;
};

const DIA = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

/** Las mismas fechas justo antes del periodo elegido, para comparar; null si no se eligieron las dos. */
export const periodoAnterior = ({ desde, hasta }) => {
  if (!desde || !hasta || desde > hasta) return null;
  const inicio = Date.parse(desde);
  const dias = Math.round((Date.parse(hasta) - inicio) / DIA) + 1;
  return { desde: iso(inicio - dias * DIA), hasta: iso(inicio - DIA) };
};

// ---------- Medidas: lo que muestran las gráficas ----------

/** 'cantidad' o el campo de una pregunta (porcentaje de respuestas positivas). */
export const MEDIDAS = [['cantidad', 'Cantidad de encuestas'], ...PREGUNTAS.map((p) => [p.campo, `${p.corta}: % positivas`])];
export const medir = (filas, medida) => (medida === 'cantidad' ? filas.length : positivas(filas, medida));

/** Con menos respuestas que estas un porcentaje no dice mucho: no se compara. */
export const MINIMO = 20;
export const PRIMEROS = 10;

/** Barras de un dato: los de más encuestas, o los de menor porcentaje (lo que hay que mejorar). */
export const barrasDe = (filas, dim, medida) => {
  const grupos = agrupar(filas, dim);
  if (medida === 'cantidad')
    return { items: grupos.slice(0, PRIMEROS).map(([nombre, l]) => ({ nombre, total: l.length })), de: grupos.length };
  const conDatos = grupos
    .filter(([, l]) => l.length >= MINIMO)
    .map(([nombre, l]) => ({ nombre, total: medir(l, medida), encuestas: l.length }));
  return { items: conDatos.sort((a, b) => a.total - b.total || b.encuestas - a.encuestas).slice(0, PRIMEROS), de: conDatos.length };
};

// ---------- Evolución ----------

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const dosCifras = (n) => String(n).padStart(2, '0');

/** Cómo se agrupa el tiempo: { clave, siguiente } en días UTC, para que el huso horario no corra las fechas. */
const LUNES = (f) => {
  const d = new Date(`${f}T00:00Z`);
  return iso(d.getTime() - ((d.getUTCDay() + 6) % 7) * DIA);
};
export const PASOS = {
  mes: { label: 'Mes', clave: (f) => `${f.slice(0, 7)}-01` },
  semana: { label: 'Semana', clave: LUNES },
  dia: { label: 'Día', clave: (f) => f }
};
const siguiente = (paso, f) => {
  if (paso !== 'mes') return iso(Date.parse(f) + (paso === 'semana' ? 7 : 1) * DIA);
  const [a, m] = f.split('-').map(Number);
  return m === 12 ? `${a + 1}-01-01` : `${a}-${dosCifras(m + 1)}-01`;
};

/**
 * Una línea por grupo: { etiquetas, series: [{ name, data }] }. `dim` null = una sola con el total. Un punto sin encuestas suficientes
 * queda vacío en los porcentajes.
 */
export const evolucion = (filas, paso, medida, dim) => {
  if (!filas.length) return { etiquetas: [], series: [] };
  const { clave } = PASOS[paso];
  const fechas = [];
  const fin = clave(filas[filas.length - 1].fecha);
  for (let f = clave(filas[0].fecha); f <= fin; f = siguiente(paso, f)) fechas.push(f);
  const variosAnios = fechas[0].slice(0, 4) !== fin.slice(0, 4);
  const grupos = dim ? agrupar(filas, dim).slice(0, 5) : [['Total', filas]];
  return {
    etiquetas: fechas.map((f) =>
      paso === 'mes'
        ? `${MESES[Number(f.slice(5, 7)) - 1]}${variosAnios ? ` ${f.slice(2, 4)}` : ''}`
        : `${f.slice(8)}/${f.slice(5, 7)}${variosAnios ? `/${f.slice(2, 4)}` : ''}`
    ),
    series: grupos.map(([name, l]) => {
      const puntos = new Map(fechas.map((f) => [f, []]));
      l.forEach((x) => puntos.get(clave(x.fecha)).push(x));
      return { name, data: [...puntos.values()].map((p) => (medida === 'cantidad' ? p.length : p.length ? medir(p, medida) : null)) };
    })
  };
};

/** Cuántas personas eligieron cada opción de una pregunta. */
export const conteoDe = (filas, { campo, opciones }) => {
  const n = new Map(opciones.map((o) => [o, 0]));
  filas.forEach((x) => x[campo] && n.set(x[campo], (n.get(x[campo]) || 0) + 1));
  return [...n].map(([opcion, valor]) => ({ label: etiquetaOpcion(opcion), opcion, valor }));
};
