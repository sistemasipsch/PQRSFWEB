// Detalle de PQRSF para Excel: una fila por solicitud con su semáforo.
import { MEDIOS_RESPUESTA, NIVELES_RIESGO, SEMAFOROS, estadoLabel } from '../constants/pqrsf';
import { descargarCSV, fechaCSV, horaCSV } from './csv';
import { nombreOrigen } from './format';

/** `periodo` y `filtros`: textos que quedan en el encabezado del archivo. */
export function exportarDetallePqrsf(lista, { usuario, periodo, filtros, archivo }) {
  const tel = (t) => (t || '').replace(/^\+(\d+)\s*/, '(+$1) ');
  const filas = [
    ['DETALLE DE SOLICITUDES Y SLA · IPS CLINICAL HOUSE'],
    [
      'Generado el',
      fechaCSV(new Date()),
      'Hora',
      horaCSV(new Date()),
      'Por',
      usuario || '',
      'Periodo',
      periodo,
      'Filtros',
      filtros || 'Ninguno',
      'Total',
      lista.length
    ],
    [],
    [
      'Radicado',
      'Fecha radicación',
      'Hora radicación',
      'Tipo',
      'Nivel de riesgo',
      'Plazo (horas)',
      'Tipo de horas',
      'Fecha límite',
      'Hora límite',
      'Estado',
      'Semáforo',
      'Tiempo SLA',
      'Días transcurridos',
      'Responsable',
      'Área',
      'Paciente',
      'Documento paciente',
      'EPS',
      'Régimen',
      'Población',
      'Medio de respuesta',
      'Remitente',
      'Teléfono remitente',
      'Correo remitente',
      'Adjuntos',
      'Última actualización',
      'Hora última actualización',
      'Sede',
      'Origen',
      'Radicado por',
      'Área asignada por',
      'Observaciones'
    ],
    ...lista.map((p) => [
      p.consecutivo,
      fechaCSV(p.fechaRadicacion),
      horaCSV(p.fechaRadicacion),
      (p.tipoSolicitud || '').replace(/^\([A-Z]\)\s*/, ''),
      NIVELES_RIESGO[p.nivelRiesgo]?.label || p.nivelRiesgoEtiqueta || '',
      p.plazoHoras,
      p.horasLaborales ? 'Laborales' : 'Corridas',
      fechaCSV(p.fechaLimite),
      horaCSV(p.fechaLimite),
      estadoLabel(p.estado),
      SEMAFOROS.find((s) => s.value === p.nivelSemaforo)?.label || p.nivelSemaforo || '',
      p.tiempoRespuestaTexto,
      p.diasTranscurridos,
      p.responsableAsignado,
      p.area || '',
      p.pacNombreCompleto,
      `${p.pacTipoDocumento || ''} ${p.pacNumeroDocumento || ''}`.trim(),
      p.pacEntidad,
      p.pacRegimen,
      p.pacPoblacion,
      MEDIOS_RESPUESTA[p.medioRespuesta] || p.medioRespuesta,
      p.famNombreCompleto,
      tel(p.famTelefono),
      p.famEmail,
      p.adjuntos?.length || 0,
      fechaCSV(p.fechaActualizacion),
      horaCSV(p.fechaActualizacion),
      p.sede || '',
      nombreOrigen(p),
      p.radicadoPorNombre || '',
      p.areaAsignadaPorNombre || '',
      p.observaciones || ''
    ])
  ];

  descargarCSV(archivo, filas);
}
