// Reportes: de las filas de GET /reportes/datos salen los indicadores de la página, su PDF y su Excel, siempre con los mismos filtros.
import {
  ESTADOS,
  MEDIOS_RESPUESTA,
  SEMAFOROS,
  SEMAFOROS_URGENCIA,
  SIN_ASIGNAR,
  TIPOS_SOLICITUD,
  estadoLabel,
  normalizarEstado
} from '../constants/pqrsf';
import { POSITIVAS, PREGUNTAS_CALIFICACION, PREGUNTAS_SERVICIOS, PREGUNTA_CORTA, etiquetaOpcion } from '../constants/encuesta';
import { claseLabel } from '../constants/tutelas';
import { fechaCSV, porcentaje } from './csv';
import { nombreOrigen } from './format';

const tipoPqrsf = (x) => TIPOS_SOLICITUD.find((t) => t.value === (x.tipoSolicitud || '(P) Petición'))?.label || x.tipoSolicitud;
const semaforo = (x) => SEMAFOROS.find((s) => s.value === x.nivelSemaforo)?.label;
const solucionado = (x) => normalizarEstado(x.estado) === 'solucionado';
const color = (x) => (solucionado(x) ? 'Finalizado' : SEMAFOROS_URGENCIA[x.urgencia]);
const etiquetas = (catalogo) => catalogo.map((x) => x.label);
const servicioReintegro = (r) => (r.servicioAdquirido || '').trim().toUpperCase() || 'Sin dato';

/**
 * Dato por el que se puede filtrar y agrupar. `valor` funciona con las filas de los reportes y con las de las bandejas.
 * `orden`: valores en su orden natural (los demás van de mayor a menor). `permiso`: el reporte que hay que tener para verlo.
 */
const dim = (id, label, valor, extra = {}) => ({ id, label, valor: (x) => valor(x) || 'Sin dato', ...extra });
const SEDE = dim('sede', 'Sede', (x) => (x.sede || '').trim() || 'Sin sede', { permiso: 'SEDES_REPORTES' });
const AREA = dim('area', 'Área', (x) => (x.area || '').trim() || 'Sin área', { permiso: 'AREAS_REPORTES' });
const RESPONSABLE = dim('responsable', 'Responsable', (x) => (x.responsableAsignado || '').trim() || SIN_ASIGNAR, {
  permiso: 'RESPONSABLES_REPORTES'
});
const ESTADO = dim('estado', 'Estado', (x) => estadoLabel(x.estado), { orden: etiquetas(ESTADOS) });
const SEMAFORO = dim('semaforo', 'Semáforo', semaforo, { orden: etiquetas(SEMAFOROS) });
const ORIGEN = dim('origen', 'Cómo llegó', nombreOrigen);

/** Dato con las opciones de una pregunta, en su orden. */
const pregunta = (id, { campo, corta, opciones }) =>
  dim(id, corta, (x) => x[campo] && etiquetaOpcion(x[campo]), { orden: opciones.map(etiquetaOpcion) });
const [ATENCION, OPORTUNIDAD, CANALES, EXPERIENCIA, RECOMENDARIA] = PREGUNTAS_SERVICIOS;

/**
 * Módulos de los reportes. Las dimensiones son también sus filtros. `encuesta`: sus preguntas y los datos que son una pregunta.
 * `aparte`: tiene su propia sección en el panel y no sale en la página de Reportes.
 */
export const MODULOS_REPORTE = {
  pqrsf: {
    nombre: 'PQRSF',
    unidad: 'solicitudes',
    fecha: (x) => x.fechaRadicacion,
    dimensiones: [
      SEDE,
      dim('tipo', 'Tipo de PQRSF', tipoPqrsf, { orden: etiquetas(TIPOS_SOLICITUD) }),
      AREA,
      RESPONSABLE,
      ESTADO,
      SEMAFORO,
      dim('entidad', 'EPS o entidad', (x) => (x.pacEntidad || '').trim().toUpperCase()),
      dim('medio', 'Medio de respuesta', (x) => MEDIOS_RESPUESTA[x.medioRespuesta] || x.medioRespuesta, {
        orden: Object.values(MEDIOS_RESPUESTA)
      }),
      ORIGEN
    ],
    cruce: ['sede', 'tipo']
  },
  reintegros: {
    nombre: 'Reintegros',
    unidad: 'reintegros',
    fecha: (x) => x.fechaRadicacion,
    dimensiones: [
      SEDE,
      RESPONSABLE,
      ESTADO,
      dim('semaforo', 'Semáforo', color, { orden: [...Object.values(SEMAFOROS_URGENCIA), 'Finalizado'] }),
      dim('servicio', 'Servicio', servicioReintegro),
      dim('persona', 'Tipo de persona', (x) => ({ NATURAL: 'Natural', JURIDICA: 'Jurídica' })[x.pagadorTipoPersona]),
      ORIGEN
    ],
    cruce: ['sede', 'estado']
  },
  satisfaccion: {
    nombre: 'Satisfacción',
    unidad: 'encuestas',
    fecha: (x) => x.fechaRegistro,
    dimensiones: [
      SEDE,
      dim('servicio', 'Servicio', (x) => x.servicio),
      dim('entidad', 'EPS o entidad', (x) => (x.entidad || '').trim().toUpperCase()),
      dim('profesional', 'Profesional', (x) => (x.profesional || '').trim().toUpperCase()),
      dim('experiencia', 'Experiencia global', (x) => x.experienciaGlobal && etiquetaOpcion(x.experienciaGlobal), {
        orden: ['muy buena', 'buena', 'regular', 'mala', 'muy mala'].map(etiquetaOpcion)
      }),
      ORIGEN
    ],
    encuesta: {
      preguntas: PREGUNTAS_CALIFICACION.map((p) => ({ ...p, corta: PREGUNTA_CORTA[p.campo] })),
      sinTabla: ['experiencia', 'origen']
    },
    cruce: ['sede', 'experiencia']
  },
  servicios: {
    nombre: 'Satisfacción de servicios',
    unidad: 'encuestas',
    aparte: true,
    fecha: (x) => x.fecha,
    dimensiones: [
      dim('sede', 'Sede', (x) => x.sede),
      dim('aseguradora', 'Aseguradora', (x) => x.aseguradora),
      dim('servicio', 'Servicio', (x) => x.servicio),
      dim('profesional', 'Profesional', (x) => x.profesional),
      pregunta('experiencia', EXPERIENCIA),
      pregunta('recomendaria', RECOMENDARIA),
      pregunta('atencion', ATENCION),
      pregunta('oportunidad', OPORTUNIDAD),
      pregunta('canales', CANALES),
      dim('responsable', 'Responsable', (x) => x.responsable)
    ],
    encuesta: {
      preguntas: PREGUNTAS_SERVICIOS,
      sinTabla: ['experiencia', 'recomendaria', 'atencion', 'oportunidad', 'canales']
    },
    cruce: ['sede', 'experiencia']
  },
  tutelas: {
    nombre: 'Tutelas',
    unidad: 'tutelas',
    fecha: (x) => x.fechaRadicacion,
    dimensiones: [
      SEDE,
      dim('tipo', 'Tipo', (x) => x.tipo),
      dim('clase', 'Quién la envía', (x) => claseLabel(x.clase)),
      dim('entidad', 'Juzgado o ente', (x) => (x.entidad || '').trim()),
      RESPONSABLE,
      ESTADO,
      SEMAFORO,
      ORIGEN
    ],
    cruce: ['sede', 'tipo']
  }
};

/** Los que salen en la página de Reportes. */
export const MODULOS_PAGINA = Object.keys(MODULOS_REPORTE).filter((m) => !MODULOS_REPORTE[m].aparte);

export const SIN_FILTROS_REPORTE = { desde: '', hasta: '', sede: '', modulos: {} };

/** Filtros que aplican a un módulo: { sede, tipo… }. La sede es común a todos. */
export const filtrosDe = (modulo, filtros) => ({ ...(filtros?.sede && { sede: filtros.sede }), ...filtros?.modulos?.[modulo] });

/** Deja solo las filas que cumplen los filtros (las fechas las aplica quien trae los datos). */
export const aplicarFiltros = (modulo, filas = [], filtros) => {
  const activos = Object.entries(filtrosDe(modulo, filtros)).filter(([, v]) => v);
  if (!activos.length) return filas;
  // Un módulo sin reporte propio (solicitudes internas) solo se filtra por la sede
  const dims = MODULOS_REPORTE[modulo]?.dimensiones || [SEDE];
  const pruebas = activos.map(([id, v]) => [dims.find((d) => d.id === id), v]).filter(([d]) => d);
  return filas.filter((x) => pruebas.every(([d, v]) => d.valor(x) === v));
};

const dia = (d) => fechaCSV(`${d}T12:00`);
export const textoPeriodo = ({ desde, hasta }) =>
  desde || hasta ? `${desde ? dia(desde) : 'Desde el inicio'} – ${hasta ? dia(hasta) : 'hoy'}` : 'Todo el historial';

/** "Sede: Norte · Tipo de PQRSF: Queja", o '' si no hay filtros. */
export const textoFiltros = (modulo, filtros) =>
  Object.entries(filtrosDe(modulo, filtros))
    .filter(([, v]) => v)
    .map(([id, v]) => `${(MODULOS_REPORTE[modulo]?.dimensiones || [SEDE]).find((d) => d.id === id)?.label || id}: ${v}`)
    .join(' · ');

/** Filtros de varios módulos en una línea, cada uno con su nombre; la sede va una sola vez. */
export const textoFiltrosDeTodos = (filtros) =>
  [
    filtros?.sede && `Sede: ${filtros.sede}`,
    ...MODULOS_PAGINA.map((m) => {
      const texto = textoFiltros(m, { modulos: filtros?.modulos });
      return texto && `${MODULOS_REPORTE[m].nombre} (${texto})`;
    })
  ]
    .filter(Boolean)
    .join(' · ');

/** Con más valores que estos, la página pide elegir uno en vez de mostrar la lista completa. */
export const MUCHOS = 8;

/** Agrupa las filas: [[nombre, filas]]. En el orden del catálogo si lo tiene; si no, de mayor a menor. */
export const agrupar = (filas, d) => {
  const grupos = new Map();
  filas.forEach((x) => {
    const v = d.valor(x);
    if (!grupos.has(v)) grupos.set(v, []);
    grupos.get(v).push(x);
  });
  const puesto = (v) => (d.orden?.includes(v) ? d.orden.indexOf(v) : 999);
  return [...grupos].sort((a, b) =>
    d.orden ? puesto(a[0]) - puesto(b[0]) : b[1].length - a[1].length || String(a[0]).localeCompare(String(b[0]), 'es')
  );
};

/** Conteo para las barras y los bloques del PDF; los valores del catálogo salen aunque estén en cero. */
export const contar = (filas, d) => {
  const cuantos = new Map((d.orden || []).map((v) => [v, 0]));
  agrupar(filas, d).forEach(([v, l]) => cuantos.set(v, l.length));
  return [...cuantos].map(([nombre, total]) => ({ nombre, total }));
};

// ---------- Tiempos ----------

/** 95 → "1h 35m"; 3000 → "2d 2h". */
export const textoDuracion = (minutos) => {
  if (minutos === null || minutos === undefined) return '—';
  const m = Math.round(minutos);
  if (m >= 1440) return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`;
  return `${m}m`;
};

const esNumero = (v) => v !== null && v !== undefined;
const promedio = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

/** Tiempos de un grupo de solicitudes, en minutos corridos. `aTiempo` = porcentaje, sobre las respondidas que tienen plazo. */
export const tiemposDe = (filas) => {
  const solucion = filas
    .map((x) => x.tiempos?.minutosSolucion)
    .filter(esNumero)
    .sort((a, b) => a - b);
  const conPlazo = filas.filter((x) => esNumero(x.tiempos?.aTiempo));
  const mitad = Math.floor(solucion.length / 2);
  return {
    total: filas.length,
    solucionadas: solucion.length,
    promedio: promedio(solucion),
    mediana: !solucion.length ? null : solucion.length % 2 ? solucion[mitad] : (solucion[mitad - 1] + solucion[mitad]) / 2,
    minimo: solucion[0] ?? null,
    maximo: solucion[solucion.length - 1] ?? null,
    revision: promedio(filas.map((x) => x.tiempos?.minutosRevision).filter(esNumero)),
    aTiempo: conPlazo.length ? porcentaje(conPlazo.filter((x) => x.tiempos.aTiempo).length, conPlazo.length) : null
  };
};

export const textoPct = (v) => (esNumero(v) ? `${String(v).replace('.', ',')}%` : '—');

// ---------- Satisfacción ----------

/** Porcentaje de respuestas positivas de una pregunta, sobre quienes la respondieron; null si nadie la respondió. */
export const positivas = (filas, campo) => {
  const respondieron = filas.filter((x) => x[campo]);
  return respondieron.length
    ? porcentaje(respondieron.filter((x) => POSITIVAS[campo].includes(x[campo])).length, respondieron.length)
    : null;
};

// ---------- Cruce de dos datos ----------

/** Lo que se puede mostrar en cada casilla del cruce. */
export const METRICAS = {
  cantidad: { label: 'Cantidad', valor: (l) => l.length, texto: (v) => String(v) },
  promedio: { label: 'Tiempo promedio de respuesta', valor: (l) => tiemposDe(l).promedio, texto: textoDuracion },
  aTiempo: { label: 'Respondidas a tiempo', valor: (l) => tiemposDe(l).aTiempo, texto: textoPct },
  experiencia: { label: 'Experiencia positiva', valor: (l) => positivas(l, 'experienciaGlobal'), texto: textoPct },
  recomendaria: { label: 'Recomendaría', valor: (l) => positivas(l, 'recomendaria'), texto: textoPct },
  atencion: { label: 'Atención positiva', valor: (l) => positivas(l, 'atencion'), texto: textoPct },
  oportunidad: { label: 'Oportunidad positiva', valor: (l) => positivas(l, 'oportunidad'), texto: textoPct },
  canalesServicio: { label: 'Canales positivos', valor: (l) => positivas(l, 'canalesServicio'), texto: textoPct }
};
export const metricasDe = (modulo) =>
  ({
    satisfaccion: ['cantidad', 'experiencia', 'recomendaria'],
    servicios: ['cantidad', 'experiencia', 'recomendaria', 'atencion', 'oportunidad', 'canalesServicio'],
    reintegros: ['cantidad', 'promedio']
  })[modulo] || ['cantidad', 'promedio', 'aTiempo'];

const MAX_COLUMNAS = 10; // las demás se juntan en «Otros»: así cabe en la hoja
const OTROS = 'Otros';

/** Tabla de `fila` por `columna`: { columnas, filas: [{ nombre, celdas, total }], totales, total }; las celdas son textos. */
export const cruzar = (filas, fila, columna, metrica) => {
  const m = METRICAS[metrica];
  let columnas = agrupar(filas, columna).map(([v]) => v);
  if (columnas.length > MAX_COLUMNAS) columnas = [...columnas.slice(0, MAX_COLUMNAS - 1), OTROS];
  const columnaDe = (x) => (columnas.includes(columna.valor(x)) ? columna.valor(x) : OTROS);
  const celda = (l) => (l.length ? m.texto(m.valor(l)) : '—');
  const linea = (l) => columnas.map((c) => celda(l.filter((x) => columnaDe(x) === c)));
  return {
    columnas,
    filas: agrupar(filas, fila).map(([nombre, l]) => ({ nombre, celdas: linea(l), total: celda(l) })),
    totales: linea(filas),
    total: celda(filas)
  };
};

// ---------- Serie ----------

const mesDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const diaDe = (d) => `${mesDe(d)}-${String(d.getDate()).padStart(2, '0')}`;
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/**
 * Recibidas y solucionadas por mes o por día. `rango`: '12m' | '30d' | '7d', o 'periodo' para las fechas del filtro
 * (por día si son hasta 62 días).
 */
export const serieDe = (filas, fecha, rango, { desde, hasta } = {}) => {
  const hoy = new Date();
  let fin = hoy;
  let inicio;
  if (rango === 'periodo') {
    const fechas = filas.map(fecha).filter(Boolean).sort();
    inicio = new Date(`${desde || String(fechas[0] || diaDe(hoy)).slice(0, 10)}T12:00`);
    if (hasta) fin = new Date(`${hasta}T12:00`);
  } else if (rango === '12m') inicio = new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1, 12);
  else inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - (rango === '7d' ? 6 : 29), 12);

  const porMes = rango === '12m' || (rango === 'periodo' && fin - inicio > 62 * 86400000);
  const clave = porMes ? mesDe : diaDe;
  const puntos = new Map();
  const variosAnios = inicio.getFullYear() !== fin.getFullYear();
  for (
    let d = new Date(inicio.getFullYear(), inicio.getMonth(), porMes ? 1 : inicio.getDate(), 12);
    clave(d) <= clave(fin);
    porMes ? d.setMonth(d.getMonth() + 1) : d.setDate(d.getDate() + 1)
  ) {
    const etiqueta = porMes
      ? `${MESES[d.getMonth()]}${variosAnios && rango === 'periodo' ? ` ${String(d.getFullYear()).slice(-2)}` : ''}`
      : `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    puntos.set(clave(d), [etiqueta, 0, 0]);
  }
  const sumar = (valor, i) => {
    const p = valor && puntos.get(String(valor).slice(0, porMes ? 7 : 10));
    if (p) p[i] += 1;
  };
  filas.forEach((x) => {
    sumar(fecha(x), 1);
    sumar(x.tiempos?.solucionada, 2);
  });
  const lista = [...puntos.values()];
  return { etiquetas: lista.map((p) => p[0]), radicadas: lista.map((p) => p[1]), solucionadas: lista.map((p) => p[2]) };
};

// ---------- Resumen de PQRSF (gráficas por sede, área y responsable, y Excel) ----------

const conteoPor = (filas, valor) => filas.reduce((c, x) => ({ ...c, [valor(x)]: (c[valor(x)] || 0) + 1 }), {});

const semaforos = (filas) => {
  const c = conteoPor(filas, (x) => x.nivelSemaforo);
  const vencidas = c.ROJO || 0;
  return {
    total: filas.length,
    enTermino: c.VERDE || 0,
    porVencer: c.AMARILLO || 0,
    vencidas,
    solucionadas: c.FINALIZADO || 0,
    // Cumplimiento: todo lo que no está vencido
    cumplimientoPorcentaje: filas.length ? porcentaje(filas.length - vencidas, filas.length) : 100
  };
};

const gruposDe = (filas, campo, d, catalogo) => {
  const grupos = new Map(agrupar(filas, d));
  catalogo.forEach((n) => grupos.has(n) || grupos.set(n, []));
  const sinValor = d.valor({});
  return [...grupos]
    .map(([nombre, l]) => ({
      [campo]: nombre,
      ...semaforos(l),
      tipos: conteoPor(l, (x) => x.tipoSolicitud || '(P) Petición'),
      estados: conteoPor(l, (x) => normalizarEstado(x.estado))
    }))
    .sort((a, b) => (a[campo] === sinValor) - (b[campo] === sinValor) || b.total - a.total || a[campo].localeCompare(b[campo], 'es'));
};

/** Resumen de las PQRSF filtradas. `sedes` y `areas`: nombres del catálogo que deben salir aunque estén en cero. */
export const resumirPqrsf = (filas, { sedes = [], areas = [] } = {}) => {
  const s = semaforos(filas);
  const dias = filas.map((x) => Math.floor((Date.now() - new Date(x.tiempos.inicio).getTime()) / 86400000));
  return {
    totalRequerimientos: s.total,
    enTerminoVerde: s.enTermino,
    alertaAmarillo: s.porVencer,
    vencidasRojo: s.vencidas,
    solucionados: s.solucionadas,
    cumplimientoPorcentaje: s.cumplimientoPorcentaje,
    tiempoPromedioDias: Math.round((promedio(dias) || 0) * 10) / 10,
    distribucionEstados: conteoPor(filas, (x) => normalizarEstado(x.estado)),
    distribucionTipos: conteoPor(filas, (x) => x.tipoSolicitud || '(P) Petición'),
    distribucionCanales: conteoPor(filas, (x) => x.medioRespuesta || 'C'),
    distribucionRiesgo: conteoPor(filas, (x) => x.nivelRiesgo),
    reportePorSede: gruposDe(filas, 'sede', SEDE, sedes),
    reportePorArea: gruposDe(filas, 'area', AREA, areas),
    reportePorResponsable: agrupar(filas, RESPONSABLE).map(([responsable, l]) => {
      const e = conteoPor(l, (x) => normalizarEstado(x.estado));
      const solucionadas = e.solucionado || 0;
      return {
        responsable,
        totalAsignadas: l.length,
        solucionadas,
        enProceso: e['en proceso'] || 0,
        pendientes: (e.radicado || 0) + (e.revisado || 0),
        vencidas: l.filter((x) => x.nivelSemaforo === 'ROJO').length,
        efectividadPorcentaje: porcentaje(solucionadas, l.length)
      };
    })
  };
};

// ---------- Tablas (las mismas en la página y en el PDF) ----------

/** Columnas de los tiempos: [título, valor(tiempos)]. Los reintegros no tienen plazo: van sin «A tiempo». */
export const columnasTiempos = (modulo) => [
  ['Recibidas', (t) => t.total],
  ['Respondidas', (t) => t.solucionadas],
  ['Tiempo promedio', (t) => textoDuracion(t.promedio)],
  ['La mitad en menos de', (t) => textoDuracion(t.mediana)],
  ['Más rápida', (t) => textoDuracion(t.minimo)],
  ['Más demorada', (t) => textoDuracion(t.maximo)],
  ['En revisarla', (t) => textoDuracion(t.revision)],
  ...(modulo === 'reintegros' ? [] : [['A tiempo', (t) => textoPct(t.aTiempo)]])
];

/** Columnas de satisfacción por grupo: porcentaje de respuestas positivas de cada pregunta. */
export const COLUMNAS_SATISFACCION = [
  ['Encuestas', (l) => l.length],
  ['Experiencia global', (l) => textoPct(positivas(l, 'experienciaGlobal'))],
  ['Recomendaría', (l) => textoPct(positivas(l, 'recomendaria'))],
  ['Atención asistencial', (l) => textoPct(positivas(l, 'atencionAsistencial'))],
  ['Atención asistencial (2)', (l) => textoPct(positivas(l, 'atencionAsistencial2'))],
  ['Canales de acceso', (l) => textoPct(positivas(l, 'canales'))]
];

export const columnasEncuesta = (modulo) =>
  modulo === 'satisfaccion'
    ? COLUMNAS_SATISFACCION
    : [
        ['Encuestas', (l) => l.length],
        ...MODULOS_REPORTE[modulo].encuesta.preguntas.map((p) => [p.corta, (l) => textoPct(positivas(l, p.campo))])
      ];

/** Por qué se pueden comparar los tiempos: el estado y el semáforo no, porque solo tienen tiempo las solucionadas. */
export const dimensionesDeTiempo = (dims) => dims.filter((d) => !['estado', 'semaforo'].includes(d.id));

/** Nombre de una dimensión dentro de una frase: "Tipo de PQRSF" → "tipo de PQRSF"; las siglas del comienzo no cambian. */
export const enFrase = (label) => (/^[A-Z]{2}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1));
