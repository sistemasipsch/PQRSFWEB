import React from 'react';
import ReporteGrupos from './ReporteGrupos';

const TEXTOS_SEDE = {
  titulo: 'Solicitudes por sede',
  singular: 'sede',
  plural: 'sedes',
  todas: 'Todas las sedes',
  detalle: 'Detalle de la sede',
  elGrupo: 'La sede',
  sinValor: 'Sin sede',
  ningunaConSolicitudes: 'Ninguna sede tiene solicitudes en el periodo.',
  sinCatalogo: 'No hay sedes configuradas ni solicitudes en el periodo.'
};

/**
 * Semáforo de cumplimiento por sede (clic en una barra para ver el detalle de la sede).
 * El servidor solo envía las sedes que el usuario ve (un coordinador, las suyas).
 */
export default function ReporteSedes({ sedes = [] }) {
  return <ReporteGrupos items={sedes} campo="sede" t={TEXTOS_SEDE} />;
}
