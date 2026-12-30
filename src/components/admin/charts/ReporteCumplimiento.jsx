import React, { useState } from 'react';
import ReporteAreas from './ReporteAreas';
import ReporteResponsables from './ReporteResponsables';
import ReporteSedes from './ReporteSedes';
import { puede } from '../../../utils/permisos';

const VISTAS = [
  { id: 'sede', label: 'Sede', permiso: 'SEDES_REPORTES', ver: (r) => <ReporteSedes sedes={r.reportePorSede} /> },
  { id: 'area', label: 'Área', permiso: 'AREAS_REPORTES', ver: (r) => <ReporteAreas areas={r.reportePorArea} /> },
  {
    id: 'responsable',
    label: 'Responsable',
    permiso: 'RESPONSABLES_REPORTES',
    ver: (r) => <ReporteResponsables responsables={r.reportePorResponsable} />
  }
];

/** Cumplimiento de las PQRSF por sede, área o responsable: se ve uno a la vez, según lo que permita el rol. */
export default function ReporteCumplimiento({ reporte, user }) {
  const vistas = VISTAS.filter((v) => puede(user, v.permiso));
  const [elegida, setElegida] = useState('');
  const vista = vistas.find((v) => v.id === elegida) || vistas[0];
  if (!vista) return null;

  return (
    <section className="rep-seccion">
      <div className="rep-seccion-cabeza">
        <h2>Cumplimiento por {vista.label.toLowerCase()}</h2>
        {vistas.length > 1 && (
          <div className="tail-chart-time-pills" role="tablist" aria-label="Ver el cumplimiento por">
            {vistas.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={v === vista}
                className={`tail-time-pill-btn ${v === vista ? 'active' : ''}`}
                onClick={() => setElegida(v.id)}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
      </div>
      {vista.ver(reporte)}
    </section>
  );
}
