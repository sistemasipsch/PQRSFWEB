// PDF de la página de Reportes: un módulo, con los filtros que tenga puestos la página.
import { etiquetaOpcion } from '../constants/encuesta';
import { fechaCSV, horaCSV } from './csv';
import { pdfTablas } from './pdfTablas';
import {
  METRICAS,
  MODULOS_REPORTE,
  agrupar,
  columnasEncuesta,
  columnasTiempos,
  contar,
  cruzar,
  dimensionesDeTiempo,
  enFrase,
  positivas,
  textoDuracion,
  textoFiltros,
  textoPct,
  textoPeriodo,
  tiemposDe
} from './reportes';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const bloque = (titulo, filas) => ({ titulo, total: filas.reduce((s, f) => s + f.total, 0), filas: filas.map((f) => [f.nombre, f.total]) });

/** Cuántas llegaron cada mes, en orden. */
const porMes = (filas, fecha) => {
  const meses = new Map();
  filas.forEach((x) => {
    const m = String(fecha(x)).slice(0, 7);
    meses.set(m, (meses.get(m) || 0) + 1);
  });
  return [...meses].sort().map(([m, total]) => ({ nombre: `${MESES[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, total }));
};

/** Tabla para pdfTablas a partir de títulos y filas de textos. La primera columna es más ancha. */
const tabla = (titulo, columnas, filas) => ({
  titulo,
  columnas: columnas.map((c, i) => ({ titulo: c, valor: (f) => f[i], pdf: i ? 1 : 2 })),
  filas
});

const tarjetasDe = (idModulo, filas) => {
  if (idModulo === 'servicios')
    return [
      ['Encuestas', filas.length, 'azul'],
      ...MODULOS_REPORTE.servicios.encuesta.preguntas.map((p) => [`${p.corta}: positivas`, textoPct(positivas(filas, p.campo)), 'verde'])
    ];
  if (idModulo === 'satisfaccion')
    return [
      ['Encuestas', filas.length, 'azul'],
      ['Experiencia buena o muy buena', textoPct(positivas(filas, 'experienciaGlobal')), 'verde'],
      ['Recomendaría Clinical House', textoPct(positivas(filas, 'recomendaria')), 'verde'],
      ['Atención buena o muy buena', textoPct(positivas(filas, 'atencionAsistencial')), 'verde']
    ];
  const t = tiemposDe(filas);
  const tiempo = ['Tiempo promedio', textoDuracion(t.promedio), 'lila'];
  if (idModulo === 'reintegros')
    return [
      ['Reintegros', filas.length, 'azul'],
      ['Sin solucionar', filas.length - t.solucionadas, 'ambar'],
      ['Solucionados', t.solucionadas, 'verde'],
      tiempo
    ];
  const color = (c) => filas.filter((x) => x.nivelSemaforo === c).length;
  return [
    ['Total', filas.length, 'azul'],
    ['En término', color('VERDE'), 'verde'],
    ['Por vencer', color('AMARILLO'), 'ambar'],
    ['Vencidas', color('ROJO'), 'rosa'],
    ['Solucionadas', color('FINALIZADO'), 'gris'],
    tiempo,
    ['Respondidas a tiempo', textoPct(t.aTiempo), 'verde']
  ];
};

const PRIMERAS = 10;
/** Los datos principales de PQRSF; los demás se consultan con los filtros o la tabla para comparar. */
const PRINCIPALES_PQRSF = ['sede', 'tipo', 'area', 'responsable', 'estado', 'semaforo'];

/**
 * Contenido del reporte de un módulo: { titulo, tarjetas, bloques, filas, tablas }. Lo usan el PDF y el resumen en Excel.
 * `filas`: las que se ven en la página, ya filtradas. `dims`: las que el usuario puede ver. `cruce`: el elegido en la página.
 * Sin `completo` las listas largas (servicios, EPS…) se acortan a las de más registros.
 */
export function seccionReporte({ idModulo, filas, dims: todas, cruce, completo }) {
  const modulo = MODULOS_REPORTE[idModulo];
  const dims = idModulo === 'pqrsf' ? todas.filter((d) => PRINCIPALES_PQRSF.includes(d.id)) : todas;
  const larga = (l) => !completo && l.length > PRIMERAS;
  const primeras = (l) => (larga(l) ? [...l].sort((a, b) => b[1].length - a[1].length).slice(0, PRIMERAS) : l);
  const titulada = (titulo, l) => (larga(l) ? `${titulo} (las ${PRIMERAS} con más registros, de ${l.length})` : titulo);
  /** Conteo de un dato; en la lista corta, las demás van juntas en «Otros». */
  const conteo = (d) => {
    const l = contar(filas, d);
    if (!larga(l)) return l;
    const orden = [...l].sort((a, b) => b.total - a.total);
    const otros = orden.slice(PRIMERAS - 1);
    return [...orden.slice(0, PRIMERAS - 1), { nombre: `Otros (${otros.length})`, total: otros.reduce((s, x) => s + x.total, 0) }];
  };
  const dim = (id) => todas.find((d) => d.id === id);

  const cruzada = cruzar(filas, dim(cruce.fila), dim(cruce.columna), cruce.metrica);
  const filasCruce = agrupar(filas, dim(cruce.fila));
  const nombres = primeras(filasCruce).map(([n]) => n);
  const tablas = [
    tabla(
      titulada(`${dim(cruce.columna).label} por ${enFrase(dim(cruce.fila).label)} · ${METRICAS[cruce.metrica].label}`, filasCruce),
      [dim(cruce.fila).label, ...cruzada.columnas, 'Total'],
      [
        ...cruzada.filas.filter((f) => nombres.includes(f.nombre)).map((f) => [f.nombre, ...f.celdas, f.total]),
        ['Total', ...cruzada.totales, cruzada.total]
      ]
    )
  ];
  const { encuesta } = modulo;
  if (encuesta) {
    const columnas = columnasEncuesta(idModulo);
    dims
      .filter((d) => !encuesta.sinTabla.includes(d.id))
      .forEach((d) =>
        tablas.push(
          tabla(
            titulada(`Respuestas positivas por ${enFrase(d.label)}`, agrupar(filas, d)),
            [d.label, ...columnas.map(([c]) => c)],
            primeras(agrupar(filas, d)).map(([nombre, l]) => [nombre, ...columnas.map(([, valor]) => valor(l))])
          )
        )
      );
  } else {
    const columnas = columnasTiempos(idModulo);
    dimensionesDeTiempo(dims)
      .filter((d) => d.id !== 'origen')
      .forEach((d) =>
        tablas.push(
          tabla(
            titulada(`Tiempos de respuesta por ${enFrase(d.label)}`, agrupar(filas, d)),
            [d.label, ...columnas.map(([c]) => c)],
            primeras(agrupar(filas, d)).map(([nombre, l]) => {
              const t = tiemposDe(l);
              return [nombre, ...columnas.map(([, valor]) => valor(t))];
            })
          )
        )
      );
  }

  return {
    titulo: `Reporte de ${idModulo === 'pqrsf' ? 'PQRSF' : modulo.nombre.toLowerCase()}`,
    tarjetas: tarjetasDe(idModulo, filas),
    bloques: [
      ...(encuesta
        ? encuesta.preguntas.map((p) =>
            bloque(
              p.corta,
              p.opciones.map((o) => ({ nombre: etiquetaOpcion(o), total: filas.filter((x) => x[p.campo] === o).length }))
            )
          )
        : []),
      ...dims
        .filter((d) => d.id !== 'experiencia' && !(idModulo === 'servicios' && encuesta.sinTabla.includes(d.id)))
        .map((d) => bloque(`Por ${enFrase(d.label)}`, conteo(d))),
      bloque('Por mes', porMes(filas, modulo.fecha))
    ],
    filas,
    tablas
  };
}

/** PDF de lo que se ve en la página. Devuelve { blob, total }; sin filas no hay archivo. */
export async function generarReportePdf({ idModulo, filas, dims, filtros, cruce, user }) {
  if (!filas.length) return { total: 0 };
  const ahora = new Date();
  const seccion = seccionReporte({ idModulo, filas, dims, cruce });
  const puestos = textoFiltros(idModulo, filtros);
  const info = [
    `Periodo: ${textoPeriodo(filtros)}  ·  Generado el ${fechaCSV(ahora)} a las ${horaCSV(ahora)}${user?.nombre ? ` por ${user.nombre}` : ''}`,
    `Filtros: ${puestos || 'ninguno'}`
  ];
  return { total: filas.length, blob: await pdfTablas(seccion.titulo, [seccion], info) };
}
