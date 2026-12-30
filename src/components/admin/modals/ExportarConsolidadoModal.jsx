import React, { useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import Field, { Alert } from '../common/Field';
import { generarConsolidado, nombresModulos, tituloConsolidado } from '../../../utils/consolidado';
import { textoFiltros, textoFiltrosDeTodos } from '../../../utils/reportes';
import { abrirPdf } from '../../../utils/archivos';
import VistaPrevia from '../../common/VistaPrevia';

/**
 * Consolidado de todo lo recibido en un rango de fechas. El PDF se abre en otra pestaña del navegador y el Excel se
 * muestra en la vista preliminar, desde donde se descarga.
 * modulo: 'pqrsf' | 'tutelas' | 'reintegros' | 'satisfaccion' | 'todos'; `fechas`: rango con el que se abre la ventana.
 * `filtros`: los de la página de Reportes; el archivo sale con ellos.
 */
export default function ExportarConsolidadoModal({ modulo, user, fechas, filtros, onNotificar, onClose }) {
  const [periodo, setPeriodo] = useState({ desde: fechas?.desde || '', hasta: fechas?.hasta || '' });
  const [generando, setGenerando] = useState(null); // 'excel' | 'pdf'
  const [error, setError] = useState('');
  const [excel, setExcel] = useState(null); // documento en vista preliminar

  const conFiltros = filtros && (modulo === 'todos' ? textoFiltrosDeTodos(filtros) : textoFiltros(modulo, filtros));

  const cambiar = (campo) => (e) => setPeriodo((p) => ({ ...p, [campo]: e.target.value }));
  const periodoInvalido = Boolean(periodo.desde && periodo.hasta && periodo.desde > periodo.hasta);

  const exportar = async (formato) => {
    setGenerando(formato);
    setError('');
    try {
      const generar = () => generarConsolidado(modulo, formato, user, periodo, filtros);
      const r = await (formato === 'pdf' ? abrirPdf(generar) : generar());
      if (!r) setError('El navegador bloqueó la pestaña del PDF. Permita las ventanas emergentes de este sitio e intente otra vez.');
      else if (!r.total)
        setError(conFiltros ? 'No hay registros con esas fechas y filtros.' : 'No hay registros en esas fechas. Elija otro rango.');
      else if (formato === 'excel') setExcel(r);
      else {
        onNotificar('exito', `El PDF se abrió en otra pestaña: ${r.total} registro${r.total === 1 ? '' : 's'}.`);
        onClose();
      }
    } catch (e) {
      setError(e.message || 'No se pudo generar el consolidado.');
    } finally {
      setGenerando(null);
    }
  };

  return (
    <Modal
      title={tituloConsolidado(modulo)}
      subtitle={
        modulo === 'todos'
          ? `Un solo archivo con: ${nombresModulos(modulo, user).join(', ')}.`
          : 'Resumen y todos los registros del rango de fechas.'
      }
      onClose={onClose}
      width={560}
      footer={
        <>
          <button type="button" className="tail-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          {[
            ['pdf', 'Abrir PDF', 'external'],
            ['excel', 'Ver Excel', 'eye']
          ].map(([formato, nombre, icono]) => (
            <button
              key={formato}
              type="button"
              className="tail-btn-primary"
              onClick={() => exportar(formato)}
              disabled={Boolean(generando) || periodoInvalido}
            >
              <Icon name={icono} size={16} /> {generando === formato ? 'Generando…' : nombre}
            </button>
          ))}
        </>
      }
    >
      <div className="tail-modal-body">
        <div className="tail-form-grid">
          {error && <Alert tipo="error">{error}</Alert>}
          {conFiltros && <Alert tipo="info">Sale con los filtros de la página: {conFiltros}.</Alert>}
          <div className="tail-form-row">
            <Field label="Desde">
              <input type="date" value={periodo.desde} max={periodo.hasta || undefined} onChange={cambiar('desde')} />
            </Field>
            <Field label="Hasta" error={periodoInvalido ? 'Debe ser posterior a la fecha inicial.' : ''}>
              <input type="date" value={periodo.hasta} min={periodo.desde || undefined} onChange={cambiar('hasta')} />
            </Field>
          </div>
          <span className="tail-field-hint">
            Sin fechas se exporta todo el historial. El Excel trae todos los datos de cada registro; el PDF, los principales.
          </span>
        </div>
      </div>
      {excel && <VistaPrevia generar={() => excel} onClose={() => setExcel(null)} />}
    </Modal>
  );
}
