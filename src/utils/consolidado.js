// Consolidados del SIAU en Excel o PDF: resumen y todos los registros de un periodo, de un módulo o de todos.
import { api } from '../services/api';
import {
  ESTADOS,
  MEDIOS_RESPUESTA,
  NIVELES_RIESGO,
  SEMAFOROS,
  SEMAFOROS_URGENCIA,
  SIN_ASIGNAR,
  TIPOS_SOLICITUD,
  estadoLabel,
  normalizarEstado
} from '../constants/pqrsf';
import {
  POSITIVAS,
  PREGUNTAS_CALIFICACION,
  PREGUNTA_CORTA,
  PREGUNTA_EXPECTATIVAS,
  PREGUNTA_MEJORAR,
  etiquetaOpcion
} from '../constants/encuesta';
import { fechaCSV, horaCSV } from './csv';
import { excelTablas } from './excelTablas';
import { traerTodo } from './paginas';
import { pdfTablas } from './pdfTablas';
import { claseLabel, numeroProceso } from '../constants/tutelas';
import { puede } from './permisos';
import { aplicarFiltros, textoFiltros, textoFiltrosDeTodos } from './reportes';
import { nombreOrigen as origen, textoPorcentaje } from './format';

const fecha = (v) => (v ? new Date(v) : null);
const documento = (tipo, numero) => [tipo, numero].filter(Boolean).join(' ');
const tipoSolicitud = (p) => TIPOS_SOLICITUD.find((t) => t.value === p.tipoSolicitud)?.label || p.tipoSolicitud || '';
const semaforo = (p) => SEMAFOROS.find((s) => s.value === p.nivelSemaforo)?.label || '';
const semaforoReintegro = (r) => (normalizarEstado(r.estado) === 'solucionado' ? 'Finalizado' : SEMAFOROS_URGENCIA[r.urgencia] || '');
const respuesta = (v) => (v ? etiquetaOpcion(v) : '');

/**
 * Columna: `ancho` en Excel y `pdf` = ancho relativo en el PDF (sin él, la columna solo sale en Excel).
 * `color`: el valor se resalta con el tono suave que le corresponde.
 */
const col = (titulo, valor, ancho, pdf, color = false) => ({ titulo, valor, ancho, pdf, color });

const COLUMNAS_PQRSF = [
  col('Radicado', (p) => p.consecutivo, 17, 11.5),
  col('Consecutivo de respuesta', (p) => p.consecutivoRespuesta, 18, 9),
  col('Fecha de radicación', (p) => fecha(p.fechaRadicacion), 18, 8),
  col('Tipo', tipoSolicitud, 14, 7),
  col('Nivel de riesgo', (p) => NIVELES_RIESGO[p.nivelRiesgo]?.label || p.nivelRiesgoEtiqueta, 18, 8),
  col('Paciente', (p) => p.pacNombreCompleto, 30, 14),
  col('Documento del paciente', (p) => documento(p.pacTipoDocumento, p.pacNumeroDocumento), 24, 11),
  col('Entidad', (p) => p.pacEntidad, 22, 10),
  col('Régimen', (p) => p.pacRegimen, 16),
  col('Población', (p) => p.pacPoblacion, 18),
  col('Remitente', (p) => p.famNombreCompleto, 30),
  col('Documento del remitente', (p) => documento(p.famTipoDocumento, p.famNumeroDocumento), 24),
  col('Teléfono del remitente', (p) => p.famTelefono, 19),
  col('Correo del remitente', (p) => p.famEmail, 30),
  col('Medio de respuesta', (p) => MEDIOS_RESPUESTA[p.medioRespuesta] || p.medioRespuesta, 22),
  col('Descripción', (p) => p.descripcion, 60),
  col('Sede', (p) => p.sede || 'Sin sede', 18, 9),
  col('Área', (p) => p.area || 'Sin área', 22, 10),
  col('Responsable', (p) => p.responsableAsignado || SIN_ASIGNAR, 26, 12),
  col('Estado', (p) => estadoLabel(p.estado), 14, 8, true),
  col('Semáforo', semaforo, 14, 8, true),
  col('Fecha límite', (p) => fecha(p.fechaLimite), 18, 8),
  col('Tiempo de respuesta', (p) => p.tiempoRespuestaTexto, 24),
  col('Días transcurridos', (p) => p.diasTranscurridos, 14),
  col('Adjuntos', (p) => p.adjuntos?.length || 0, 11),
  col('Observaciones', (p) => p.observaciones, 40),
  col('Última actualización', (p) => fecha(p.fechaActualizacion), 18),
  col('Origen', origen, 18),
  col('Radicada por', (p) => p.radicadoPorNombre, 26)
];

const COLUMNAS_REINTEGROS = [
  col('Radicado', (r) => r.consecutivo, 17, 11.5),
  col('Consecutivo de respuesta', (r) => r.consecutivoRespuesta, 18, 9),
  col('Fecha de radicación', (r) => fecha(r.fechaRadicacion), 18, 8),
  col('Quien realizó el pago', (r) => r.pagadorNombre, 30, 14),
  col('Tipo de persona', (r) => ({ NATURAL: 'Natural', JURIDICA: 'Jurídica' })[r.pagadorTipoPersona], 14),
  col('Representante legal', (r) => r.pagadorRepresentanteLegal, 28),
  col('Documento', (r) => documento(r.pagadorTipoDocumento, r.pagadorNumeroDocumento), 24, 11),
  col('Teléfono', (r) => r.pagadorTelefono, 19),
  col('Correo', (r) => r.pagadorCorreo, 30),
  col('Servicio adquirido', (r) => r.servicioAdquirido, 28, 13),
  col('Número de factura', (r) => r.numeroFactura, 18, 9),
  col('Motivo', (r) => r.motivo, 50, 20),
  col('Tercero autorizado', (r) => r.terceroNombre, 28),
  col('Documento del tercero', (r) => documento(r.terceroTipoDocumento, r.terceroNumeroDocumento), 24),
  col('Titular de la cuenta', (r) => r.titularNombre, 28),
  col('Documento del titular', (r) => documento(r.titularTipoDocumento, r.titularNumeroDocumento), 24),
  col('Entidad bancaria', (r) => r.banco, 20),
  col('Tipo de cuenta', (r) => r.tipoCuenta, 15),
  col('Número de cuenta', (r) => r.numeroCuenta, 20),
  col('Sede', (r) => r.sede || 'Sin sede', 18, 9),
  col('Responsable', (r) => r.responsableAsignado || SIN_ASIGNAR, 26, 12),
  col('Estado', (r) => estadoLabel(r.estado), 14, 8, true),
  col('Semáforo', semaforoReintegro, 14, 8, true),
  col('Adjuntos', (r) => r.totalAdjuntos || 0, 11),
  col('Última actualización', (r) => fecha(r.fechaActualizacion), 18),
  col('Origen', origen, 18),
  col('Radicada por', (r) => r.radicadoPorNombre, 26)
];

const COLUMNAS_ENCUESTAS = [
  col('Radicado', (e) => e.consecutivo, 22, 11),
  col('Fecha', (e) => fecha(e.fechaRegistro), 18, 8),
  col('Paciente', (e) => e.pacienteNombre, 30, 14),
  col('Documento', (e) => documento(e.tipoDocumento, e.documento), 24, 11),
  col('Teléfono', (e) => e.telefono, 19),
  col('Entidad', (e) => e.entidad, 22, 10),
  col('Sede', (e) => e.sede, 18, 9),
  col('Servicio', (e) => e.servicio, 28, 13),
  col('Profesional', (e) => e.profesional, 26, 12),
  ...PREGUNTAS_CALIFICACION.map((p) =>
    col(PREGUNTA_CORTA[p.campo], (e) => respuesta(e[p.campo]), 20, p.campo === 'recomendaria' ? 13 : 9.5, true)
  ),
  col(PREGUNTA_MEJORAR, (e) => e.servicioMejorar, 50),
  col(PREGUNTA_EXPECTATIVAS, (e) => e.expectativas, 50),
  col('Origen', origen, 18),
  col('Registrada por', (e) => e.radicadoPorNombre, 26)
];

const COLUMNAS_INTERNAS = [
  col('Consecutivo', (s) => s.consecutivo, 18, 10),
  col('Fecha', (s) => fecha(s.fecha), 18, 8),
  col('Entidad', (s) => s.entidad, 32, 16),
  col('Dirigida a', (s) => s.dirigidoA, 28, 12),
  col('Correo', (s) => s.correoDestino, 32, 16),
  col('Con copia a', (s) => s.copia, 30),
  col('Asunto', (s) => s.asunto, 45, 22),
  col('Sede', (s) => s.sede || 'Sin sede', 18, 9),
  col('Hecha por', (s) => s.usuarioNombre, 28, 12),
  col('Adjuntos', (s) => s.totalAdjuntos || 0, 11),
  col('Correo enviado', (s) => (s.enviado ? 'Sí' : 'No'), 14, 7)
];

const COLUMNAS_TUTELAS = [
  col('Radicado', (t) => t.consecutivo, 19, 11.5),
  col('Consecutivo de respuesta', (t) => t.consecutivoRespuesta, 18, 9),
  col('Fecha de radicación', (t) => fecha(t.fechaRadicacion), 18, 8),
  col('Clase', (t) => claseLabel(t.clase), 16),
  col('Tipo', (t) => t.tipo, 26, 12),
  col('Juzgado o ente', (t) => t.entidad, 38, 17),
  col('Proceso u oficio', (t) => numeroProceso(t.radicadoExterno), 32, 15),
  col('Correo', (t) => t.correoEntidad, 32),
  col('Accionante', (t) => t.accionante, 30, 14),
  col('Documento del accionante', (t) => t.accionanteDocumento, 22),
  col('Paciente', (t) => t.afectado, 30),
  col('Documento del paciente', (t) => t.afectadoDocumento, 22),
  col('Accionado', (t) => t.accionado, 30),
  col('Asunto', (t) => t.asunto, 45),
  col('Notificada', (t) => fecha(t.fechaRecepcion), 18, 8),
  col('Término', (t) => t.termino, 20),
  col('Fecha límite', (t) => fecha(t.fechaLimite), 18, 8),
  col('Sede', (t) => t.sede || 'Sin sede', 18, 9),
  col('Responsable', (t) => t.responsableAsignado || SIN_ASIGNAR, 26, 12),
  col('Estado', (t) => estadoLabel(t.estado), 14, 8, true),
  col('Semáforo', semaforo, 14, 8, true),
  col('Tiempo de respuesta', (t) => t.tiempoRespuestaTexto, 24),
  col('Documentos', (t) => t.totalAdjuntos || 0, 12),
  col('Origen', origen, 18),
  col('Radicada por', (t) => t.radicadoPorNombre, 26)
];

/** Conteo de un indicador: { titulo, total, filas: [[detalle, cantidad]] }. `orden` = valores que salen aunque estén en cero. */
const bloque = (titulo, lista, valor, orden = []) => {
  const cuantos = new Map(orden.map((o) => [o, 0]));
  lista.forEach((x) => {
    const v = valor(x) || 'Sin dato';
    cuantos.set(v, (cuantos.get(v) || 0) + 1);
  });
  const filas = [...cuantos];
  // Las listas abiertas (sedes, áreas…) van de mayor a menor
  return { titulo, total: lista.length, filas: orden.length ? filas : filas.sort((a, b) => b[1] - a[1]) };
};
const etiquetas = (catalogo) => catalogo.map((x) => x.label);
const cuantas = (b, detalle) => b.filas.find(([d]) => d === detalle)?.[1] || 0;
const estado = (x) => estadoLabel(x.estado);
const sede = (x) => x.sede || 'Sin sede';

const resumenPqrsf = (lista) => {
  const porSemaforo = bloque('Por semáforo', lista, semaforo, etiquetas(SEMAFOROS));
  return {
    tarjetas: [
      ['PQRSF recibidas', lista.length, 'azul'],
      ['En término', cuantas(porSemaforo, 'En término'), 'verde'],
      ['Por vencer', cuantas(porSemaforo, 'Por vencer'), 'ambar'],
      ['Vencidas', cuantas(porSemaforo, 'Vencida'), 'rosa'],
      ['Solucionadas', cuantas(porSemaforo, 'Solucionada'), 'gris']
    ],
    bloques: [
      bloque('Por tipo de solicitud', lista, tipoSolicitud, etiquetas(TIPOS_SOLICITUD)),
      bloque('Por estado', lista, estado, etiquetas(ESTADOS)),
      porSemaforo,
      bloque('Por sede', lista, sede),
      bloque('Por área', lista, (p) => p.area || 'Sin área')
    ]
  };
};

const resumenTutelas = (lista) => {
  const porSemaforo = bloque('Por semáforo', lista, semaforo, etiquetas(SEMAFOROS));
  return {
    tarjetas: [
      ['Tutelas y requerimientos', lista.length, 'azul'],
      ['En término', cuantas(porSemaforo, 'En término'), 'verde'],
      ['Por vencer', cuantas(porSemaforo, 'Por vencer'), 'ambar'],
      ['Vencidas', cuantas(porSemaforo, 'Vencida'), 'rosa'],
      ['Solucionadas', cuantas(porSemaforo, 'Solucionada'), 'gris']
    ],
    bloques: [
      bloque('Por tipo', lista, (t) => t.tipo),
      bloque('Por estado', lista, estado, etiquetas(ESTADOS)),
      porSemaforo,
      bloque('Por juzgado o ente', lista, (t) => t.entidad),
      bloque('Por sede', lista, sede)
    ]
  };
};

const resumenReintegros = (lista) => {
  const porEstado = bloque('Por estado', lista, estado, etiquetas(ESTADOS));
  return {
    tarjetas: [
      ['Reintegros recibidos', lista.length, 'azul'],
      ['Radicados', cuantas(porEstado, 'Radicado'), 'gris'],
      ['Revisados', cuantas(porEstado, 'Revisado'), 'lila'],
      ['En proceso', cuantas(porEstado, 'En proceso'), 'ambar'],
      ['Solucionados', cuantas(porEstado, 'Solucionado'), 'verde']
    ],
    bloques: [porEstado, bloque('Por sede', lista, sede), bloque('Por responsable', lista, (r) => r.responsableAsignado || SIN_ASIGNAR)]
  };
};

const resumenEncuestas = (lista) => {
  // Los porcentajes son sobre quienes respondieron la pregunta, igual que en el módulo de encuestas
  const respondieron = (campo) => lista.filter((e) => e[campo]);
  const positivas = (campo) => {
    const todas = respondieron(campo);
    return todas.length ? textoPorcentaje(todas.filter((e) => POSITIVAS[campo].includes(e[campo])).length / todas.length) : '—';
  };
  return {
    tarjetas: [
      ['Encuestas recibidas', lista.length, 'azul'],
      ['Experiencia buena o muy buena', positivas('experienciaGlobal'), 'verde'],
      ['Recomendaría Clinical House', positivas('recomendaria'), 'verde'],
      ['Atención buena o muy buena', positivas('atencionAsistencial'), 'verde']
    ],
    bloques: [
      ...PREGUNTAS_CALIFICACION.map((p) =>
        bloque(PREGUNTA_CORTA[p.campo], respondieron(p.campo), (e) => respuesta(e[p.campo]), p.opciones.map(etiquetaOpcion))
      ),
      bloque('Por sede', lista, sede),
      bloque('Por servicio', lista, (e) => e.servicio)
    ]
  };
};

const resumenInternas = (lista) => ({
  tarjetas: [
    ['Solicitudes internas', lista.length, 'azul'],
    ['Entidades', new Set(lista.map((s) => s.entidad)).size, 'gris']
  ],
  bloques: [
    bloque('Por entidad', lista, (s) => s.entidad),
    bloque('Por sede', lista, sede),
    bloque('Por funcionario', lista, (s) => s.usuarioNombre)
  ]
});

/** Módulos exportables. `traer({ desde, hasta })` entrega todos los registros del periodo. */
const MODULOS = {
  pqrsf: {
    nombre: 'PQRSF',
    titulo: 'Consolidado de PQRSF',
    columnas: COLUMNAS_PQRSF,
    fecha: (p) => p.fechaRadicacion,
    resumen: resumenPqrsf,
    traer: ({ desde, hasta }) => api.exportarPqrsf(desde, hasta)
  },
  tutelas: {
    nombre: 'Tutelas',
    titulo: 'Consolidado de tutelas',
    permiso: 'EXPORTAR_TUTELAS',
    columnas: COLUMNAS_TUTELAS,
    fecha: (t) => t.fechaRadicacion,
    resumen: resumenTutelas,
    traer: (periodo) => traerTodo((page, size) => api.exportarTutelas({ ...periodo, page, size }))
  },
  reintegros: {
    nombre: 'Reintegros',
    titulo: 'Consolidado de reintegros',
    permiso: 'LISTAR_REINTEGROS',
    columnas: COLUMNAS_REINTEGROS,
    fecha: (r) => r.fechaRadicacion,
    resumen: resumenReintegros,
    traer: async ({ desde, hasta }) => {
      const todos = await traerTodo((page, size) => api.exportarReintegros({ page, size }));
      const dia = (r) => String(r.fechaRadicacion).slice(0, 10);
      return todos.filter((r) => (!desde || dia(r) >= desde) && (!hasta || dia(r) <= hasta));
    }
  },
  satisfaccion: {
    nombre: 'Satisfacción',
    titulo: 'Consolidado de satisfacción',
    permiso: 'LISTAR_ENCUESTAS',
    columnas: COLUMNAS_ENCUESTAS,
    fecha: (e) => e.fechaRegistro,
    resumen: resumenEncuestas,
    traer: ({ desde, hasta }) => api.exportarEncuestas({ desde, hasta })
  },
  internas: {
    nombre: 'Solicitudes internas',
    titulo: 'Consolidado de solicitudes internas',
    permiso: 'LISTAR_INTERNAS',
    columnas: COLUMNAS_INTERNAS,
    fecha: (s) => s.fecha,
    resumen: resumenInternas,
    traer: (periodo) => traerTodo((page, size) => api.exportarInternas({ ...periodo, page, size }))
  }
};

/** Nombres de los módulos que incluye el consolidado: el pedido o, con 'todos', los que el usuario puede ver. */
const modulosDe = (modulo, user) =>
  Object.entries(MODULOS)
    .filter(([id, m]) => (modulo === 'todos' ? !m.permiso || puede(user, m.permiso) : id === modulo))
    .map(([id, m]) => ({ id, ...m }));
export const nombresModulos = (modulo, user) => modulosDe(modulo, user).map((m) => m.nombre);
export const tituloConsolidado = (modulo) => MODULOS[modulo]?.titulo || 'Consolidado general';

/**
 * Genera el consolidado de un módulo ('pqrsf' | 'tutelas' | 'reintegros' | 'satisfaccion' | 'internas') o de 'todos', en 'excel' o 'pdf'.
 * Devuelve { tipo, nombre, blob, total } (y `libro`, las hojas para la vista preliminar del Excel);
 * sin registros en el periodo, total = 0 y no hay archivo. `filtros`: los de la página de Reportes (ver reportes.js).
 */
export async function generarConsolidado(modulo, formato, user, periodo, filtros) {
  const secciones = await Promise.all(
    modulosDe(modulo, user).map(async (m) => {
      const filas = [...aplicarFiltros(m.id, (await m.traer(periodo)) || [], filtros)].sort((a, b) =>
        String(m.fecha(b)).localeCompare(String(m.fecha(a)))
      );
      return { nombre: m.nombre, titulo: m.titulo, columnas: m.columnas, filas, ...m.resumen(filas) };
    })
  );
  const total = secciones.reduce((s, x) => s + x.filas.length, 0);
  if (!total) return { total };

  const dia = (d) => fechaCSV(`${d}T12:00`);
  const ahora = new Date();
  const info = [
    periodo.desde || periodo.hasta
      ? `Periodo: ${periodo.desde ? dia(periodo.desde) : 'desde el inicio'} a ${dia(periodo.hasta || ahora.toLocaleDateString('sv-SE'))}`
      : 'Periodo: todo el historial',
    `Generado el ${fechaCSV(ahora)} a las ${horaCSV(ahora)}${user?.nombre ? ` por ${user.nombre}` : ''}`
  ].join('  ·  ');
  const conFiltros = filtros && (modulo === 'todos' ? textoFiltrosDeTodos(filtros) : textoFiltros(modulo, filtros));
  const encabezado = [info, conFiltros && `Filtros: ${conFiltros}`].filter(Boolean);
  const titulo = tituloConsolidado(modulo);
  const rango = [periodo.desde && `desde_${periodo.desde}`, periodo.hasta && `hasta_${periodo.hasta}`].filter(Boolean).join('_');
  const archivo = [modulo === 'todos' ? 'Consolidado_general' : `Consolidado_${modulo}`, rango || ahora.toLocaleDateString('sv-SE')].join(
    '_'
  );
  if (formato === 'pdf') return { tipo: 'pdf', nombre: `${archivo}.pdf`, total, blob: await pdfTablas(titulo, secciones, encabezado) };
  return { tipo: 'excel', nombre: `${archivo}.xlsx`, total, ...(await excelTablas(titulo, secciones, encabezado.join('  ·  '))) };
}
