import React, { useState } from 'react';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import { Alert } from '../common/Field';
import { api } from '../../../services/api';

const n = (v) => v.toLocaleString('es-CO');

/** Sube el Excel de respuestas de Google Forms. Solo entran las que aún no están. */
export default function SubirServiciosModal({ onClose, onCargado }) {
  const [archivo, setArchivo] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');
  const [carga, setCarga] = useState(null);

  const subir = async () => {
    setSubiendo(true);
    setError('');
    try {
      const r = await api.importarServicios(archivo);
      setCarga(r);
      if (r.nuevas) onCargado();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubiendo(false);
    }
  };

  return (
    <Modal
      title="Subir el Excel de respuestas"
      subtitle="Puede subir siempre el archivo completo: solo entran las respuestas nuevas"
      onClose={subiendo ? undefined : onClose}
      width={560}
      footer={
        carga ? (
          <button type="button" className="tail-btn-primary" onClick={onClose}>
            Ver los reportes
          </button>
        ) : (
          <>
            <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={subiendo}>
              Cancelar
            </button>
            <button type="button" className="tail-btn-primary" onClick={subir} disabled={!archivo || subiendo}>
              {subiendo ? 'Cargando…' : 'Subir'}
            </button>
          </>
        )
      }
    >
      <div className="tail-modal-body">
        {error && <Alert tipo="error">{error}</Alert>}
        {carga ? (
          <div className="tail-area-kpis srv-carga">
            {[
              ['Nuevas', carga.nuevas],
              ['Ya estaban', carga.repetidas],
              ['Vacías, no se cargaron', carga.omitidas]
            ].map(([nombre, valor]) => (
              <div key={nombre} className="tail-area-kpi">
                <span>{nombre}</span>
                <strong>{n(valor)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <>
            <ol className="srv-pasos">
              <li>Abra en Google la hoja con las respuestas del formulario.</li>
              <li>
                Elija <strong>Archivo → Descargar → Microsoft Excel (.xlsx)</strong>.
              </li>
              <li>Seleccione aquí ese archivo.</li>
            </ol>
            <label className="srv-archivo">
              <Icon name="file" size={20} />
              <span>{archivo ? archivo.name : 'Seleccionar el Excel…'}</span>
              <input
                type="file"
                accept=".xlsx"
                disabled={subiendo}
                onChange={(e) => {
                  setArchivo(e.target.files[0] || null);
                  setError('');
                }}
              />
            </label>
          </>
        )}
      </div>
    </Modal>
  );
}
