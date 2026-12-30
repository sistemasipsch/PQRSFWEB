import React, { useCallback, useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { Alert, EmptyRow, FilasCargando } from '../common/Field';
import { EstadoTutela, SlaBadge } from '../common/Badges';
import { api } from '../../../services/api';
import { formatearFechaHora } from '../../../utils/format';
import { numeroProceso } from '../../../constants/tutelas';

/** Sala de espera de tutelas: lo que llegó y necesita que una persona lo revise antes de radicarlo. `detalleAbierto`: no cerrar con Escape. */
export default function EsperaTutelasModal({ onVerDetalle, onAgregar, detalleAbierto, recargarToken, onClose }) {
  const [canceladas, setCanceladas] = useState(false);
  const [listas, setListas] = useState(null); // { espera, canceladas }
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    try {
      const [espera, otras] = await Promise.all([api.esperaTutelas(false), api.esperaTutelas(true)]);
      setListas({ espera, canceladas: otras });
      setError('');
    } catch (e) {
      setListas((antes) => antes || { espera: [], canceladas: [] });
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    cargar();
    const reloj = setInterval(cargar, 60000); // el tiempo restante sigue corriendo
    return () => clearInterval(reloj);
  }, [cargar, recargarToken]);

  const lista = listas && (canceladas ? listas.canceladas : listas.espera);

  return (
    <Modal
      title="Sala de espera de tutelas"
      subtitle="Lo que trae todos los datos se radica solo. Aquí queda lo que hay que revisar: el término corre desde que llegó."
      onClose={detalleAbierto ? undefined : onClose}
      width={1180}
    >
      <div className="tail-tabs">
        <button type="button" className={canceladas ? '' : 'active'} onClick={() => setCanceladas(false)}>
          Sala de espera <span className="tail-tab-count">{listas?.espera.length ?? '…'}</span>
        </button>
        <button type="button" className={canceladas ? 'active' : ''} onClick={() => setCanceladas(true)}>
          Canceladas <span className="tail-tab-count">{listas?.canceladas.length ?? '…'}</span>
        </button>
        {onAgregar && (
          <button type="button" className="tail-btn-secondary tail-correos-agregar" onClick={onAgregar}>
            <Icon name="plus" size={16} /> Agregar tutela
          </button>
        )}
      </div>
      <div className="tail-modal-body">
        {error && <Alert tipo="error">{error}</Alert>}
        <div className="tail-table-wrapper">
          <table className="tail-modern-table tail-bandeja tail-correos-tabla">
            <thead>
              <tr>
                <th>Notificada</th>
                <th>Tipo</th>
                <th>Juzgado o ente</th>
                <th>Accionante</th>
                <th>Asunto</th>
                <th>Datos que faltan</th>
                <th>{canceladas ? 'Estado' : 'Semáforo'}</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {!lista ? (
                <FilasCargando columnas={8} />
              ) : !lista.length ? (
                <EmptyRow colSpan={8}>{canceladas ? 'No hay canceladas.' : 'No hay nada en espera.'}</EmptyRow>
              ) : (
                lista.map((t) => (
                  <tr key={t.id}>
                    <td className="tail-cell-muted">{formatearFechaHora(t.fechaRecepcion)}</td>
                    <td>
                      <span className="tail-tipo-pill">{t.tipo || 'Sin tipo'}</span>
                    </td>
                    <td>
                      <div className="tail-cell-strong">{t.entidad || t.nombreRemitente || t.remitente || '—'}</div>
                      <div className="tail-cell-sub">{numeroProceso(t.radicadoExterno)}</div>
                    </td>
                    <td>{t.accionante || '—'}</td>
                    <td>{t.asunto || '(sin asunto)'}</td>
                    <td>
                      {t.faltantes.length ? (
                        <span className="tail-faltan-pill" title={t.faltantes.join(', ')}>
                          {t.faltantes.length}
                        </span>
                      ) : (
                        <span className="tail-cell-muted">Ninguno</span>
                      )}
                    </td>
                    <td>{canceladas ? <EstadoTutela estado={t.estado} /> : <SlaBadge pqrsf={t} />}</td>
                    <td>
                      <div className="tail-action-btn-group">
                        <button
                          type="button"
                          className="tail-icon-action-btn primary"
                          title="Revisar"
                          aria-label={`Revisar ${t.asunto || t.entidad || 'la solicitud'}`}
                          onClick={() => onVerDetalle(t)}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
