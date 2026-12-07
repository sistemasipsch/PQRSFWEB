import React from 'react';
import ReporteGrupos from './ReporteGrupos';

const TEXTOS_AREA = {
  titulo: 'Solicitudes por área',
  singular: 'área',
  plural: 'áreas',
  todas: 'Todas las áreas',
  detalle: 'Detalle del área',
  elGrupo: 'El área',
  sinValor: 'Sin área',
  ningunaConSolicitudes: 'Ninguna área tiene solicitudes en el periodo.',
  sinCatalogo: 'No hay áreas configuradas ni solicitudes en el periodo.'
};

/** Semáforo de cumplimiento por área (clic en una barra para ver el detalle del área). */
export default function ReporteAreas({ areas = [] }) {
  return <ReporteGrupos items={areas} campo="area" t={TEXTOS_AREA} />;
}
