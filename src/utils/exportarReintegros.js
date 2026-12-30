// Detalle de reintegros para Excel: misma estructura que el detalle de PQRSF (una fila por solicitud).
import { SEMAFOROS_URGENCIA, estadoLabel, normalizarEstado } from '../constants/pqrsf';
import { descargarCSV, fechaCSV, horaCSV, numeroTexto } from './csv';

const PERSONA = { NATURAL: 'Natural', JURIDICA: 'Jurídica' };
const telefono = (t) => (t || '').replace(/^\+(\d+)\s*/, '(+$1) ');
const diasDesde = (f) => Math.max(0, Math.floor((Date.now() - new Date(f).getTime()) / 86400000));

const COLUMNAS = [
  ['Radicado', (r) => r.consecutivo],
  ['Fecha radicación', (r) => fechaCSV(r.fechaRadicacion)],
  ['Hora radicación', (r) => horaCSV(r.fechaRadicacion)],
  ['Fecha recepción', (r) => (r.fechaRecepcion ? fechaCSV(`${r.fechaRecepcion}T12:00`) : '')],
  ['Estado', (r) => estadoLabel(r.estado)],
  ['Semáforo', (r) => (normalizarEstado(r.estado) === 'solucionado' ? 'Finalizado' : SEMAFOROS_URGENCIA[r.urgencia] || '')],
  ['Días transcurridos', (r) => (normalizarEstado(r.estado) === 'solucionado' ? '' : diasDesde(r.fechaRadicacion))],
  ['Responsable', (r) => r.responsableAsignado],
  ['Sede', (r) => r.sede],
  ['Tipo de persona', (r) => PERSONA[r.pagadorTipoPersona]],
  ['Quien realizó el pago', (r) => r.pagadorNombre],
  ['Representante legal', (r) => r.pagadorRepresentanteLegal],
  ['Tipo documento', (r) => r.pagadorTipoDocumento],
  ['Número documento', (r) => numeroTexto(r.pagadorNumeroDocumento)],
  ['Correo', (r) => r.pagadorCorreo],
  ['Teléfono', (r) => telefono(r.pagadorTelefono)],
  ['Servicio adquirido', (r) => r.servicioAdquirido],
  ['Número de factura', (r) => numeroTexto(r.numeroFactura)],
  ['Motivo', (r) => r.motivo],
  ['Tercero autorizado', (r) => r.terceroNombre],
  ['Representante legal del tercero', (r) => r.terceroRepresentanteLegal],
  ['Tipo documento tercero', (r) => r.terceroTipoDocumento],
  ['Número documento tercero', (r) => numeroTexto(r.terceroNumeroDocumento)],
  ['Titular de la cuenta', (r) => r.titularNombre],
  ['Tipo documento titular', (r) => r.titularTipoDocumento],
  ['Número documento titular', (r) => numeroTexto(r.titularNumeroDocumento)],
  ['Entidad bancaria', (r) => r.banco],
  ['Tipo de cuenta', (r) => r.tipoCuenta],
  ['Número de cuenta', (r) => numeroTexto(r.numeroCuenta)],
  ['Adjuntos', (r) => r.totalAdjuntos || 0],
  ['Última actualización', (r) => fechaCSV(r.fechaActualizacion)],
  ['Hora última actualización', (r) => horaCSV(r.fechaActualizacion)],
  ['Origen', (r) => (r.origen === 'MANUAL' ? 'Manual' : 'Formulario web')],
  ['Radicado por', (r) => r.radicadoPorNombre]
];

export function exportarReintegros(lista, { usuario, periodo, filtros }) {
  const ahora = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const sufijo = `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}_${p(ahora.getHours())}${p(ahora.getMinutes())}`;
  descargarCSV(`Reporte_SIAU_detalle_reintegros_${sufijo}.csv`, [
    ['DETALLE DE SOLICITUDES DE REINTEGRO · IPS CLINICAL HOUSE'],
    [
      'Generado el',
      fechaCSV(ahora),
      'Hora',
      horaCSV(ahora),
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
    COLUMNAS.map(([titulo]) => titulo),
    ...lista.map((r) => COLUMNAS.map(([, valor]) => valor(r)))
  ]);
}
