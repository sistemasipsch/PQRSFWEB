import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import Field, { Alert, EmptyRow, FilasCargando } from '../common/Field';
import ConfirmarModal from '../modals/ConfirmarModal';
import { api } from '../../../services/api';
import { CLASES, UNIDADES, claseLabel, textoTermino } from '../../../constants/tutelas';
import { puede } from '../../../utils/permisos';
import { soloDigitos } from '../../../utils/validacion';

/** Configuración → Tipos de tutela: qué puede llegar, cómo se reconoce en el correo y cuánto hay para responder. */
export default function TiposTutelaTab({ user, onNotificar }) {
  const [tipos, setTipos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('');
  const [editando, setEditando] = useState(null); // {} nuevo | tipo
  const [borrar, setBorrar] = useState(null);
  const permiso = (accion) => puede(user, `${accion}_TIPOS_TUTELA`);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setTipos((await api.listarTiposTutela()) || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const hacer = async (accion, mensaje) => {
    try {
      await accion();
      onNotificar('exito', mensaje);
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      cargar();
    }
  };

  const q = filtro.trim().toLowerCase();
  const visibles = tipos.filter((t) => `${t.nombre} ${t.palabras} ${claseLabel(t.clase)}`.toLowerCase().includes(q));

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">
            Tipos de tutela y entes de control
            {!cargando && !error && <span className="tail-config-conteo">{tipos.length}</span>}
          </div>
          <div className="tail-card-sub">
            El sistema compara cada correo oficial con las palabras clave, en este orden, y usa el primer tipo que coincida. El término es
            el que se aplica cuando el documento no dice otro. Lo que envía un ente de control se radica como PQRSF.
          </div>
        </div>
        <div className="tail-header-actions-group">
          <div className="tail-inline-search">
            <Icon name="search" size={16} />
            <input type="text" placeholder="Buscar tipo…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          </div>
          {permiso('CREAR') && (
            <button type="button" className="tail-btn-primary" onClick={() => setEditando({})}>
              <Icon name="plus" size={16} /> Nuevo tipo
            </button>
          )}
        </div>
      </div>
      <div className="tail-table-wrapper">
        <table className="tail-modern-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Nombre</th>
              <th>Clase</th>
              <th>Palabras clave</th>
              <th>Término</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={7}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : cargando && !tipos.length ? (
              <FilasCargando columnas={7} />
            ) : !visibles.length ? (
              <EmptyRow colSpan={7}>No hay resultados con esa búsqueda.</EmptyRow>
            ) : (
              visibles.map((t) => (
                <tr key={t.id}>
                  <td className="tail-cell-muted">{t.orden}</td>
                  <td>
                    <div className="tail-cell-strong">{t.nombre}</div>
                    {t.descripcion && <div className="tail-cell-sub">{t.descripcion}</div>}
                  </td>
                  <td>{claseLabel(t.clase)}</td>
                  <td className="tail-cell-muted tail-tutela-palabras">{t.palabras || 'Ninguna: solo se elige a mano'}</td>
                  <td>{textoTermino(t.plazo, t.unidad)}</td>
                  <td>
                    <span className={`tail-status-pill ${t.activo ? 'solucionado' : 'inactivo'}`}>{t.activo ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  <td>
                    <div className="tail-action-btn-group">
                      {permiso('EDITAR') && (
                        <button
                          type="button"
                          className="tail-icon-action-btn"
                          title="Editar"
                          aria-label={`Editar ${t.nombre}`}
                          onClick={() => setEditando(t)}
                        >
                          <Icon name="edit" size={15} />
                        </button>
                      )}
                      {permiso(t.activo ? 'DESACTIVAR' : 'ACTIVAR') && (
                        <button
                          type="button"
                          className="tail-btn-secondary sm"
                          onClick={() =>
                            hacer(
                              () => api.estadoCatalogo('tipos_tutela', t.id, !t.activo),
                              `${t.nombre}: ${t.activo ? 'inactivo' : 'activo'}.`
                            )
                          }
                        >
                          {t.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                      {permiso('ELIMINAR') && (
                        <button
                          type="button"
                          className="tail-icon-action-btn danger"
                          title="Eliminar"
                          aria-label={`Eliminar ${t.nombre}`}
                          onClick={() => setBorrar(t)}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editando && (
        <TipoModal
          tipo={editando}
          onClose={() => setEditando(null)}
          onGuardado={(t) => {
            setEditando(null);
            onNotificar('exito', `${t.nombre}: guardado. Se usa desde el próximo correo.`);
            cargar();
          }}
        />
      )}
      {borrar && (
        <ConfirmarModal
          titulo="Eliminar tipo"
          confirmar="Eliminar"
          peligro
          onCancelar={() => setBorrar(null)}
          onConfirmar={() => {
            const t = borrar;
            setBorrar(null);
            hacer(() => api.eliminarTipoTutela(t.id), `${t.nombre}: eliminado.`);
          }}
        >
          ¿Eliminar <strong>{borrar.nombre}</strong>? Si ya hay solicitudes de ese tipo no se podrá eliminar: desactívelo.
        </ConfirmarModal>
      )}
    </div>
  );
}

function TipoModal({ tipo, onClose, onGuardado }) {
  const [d, setD] = useState({
    nombre: tipo.nombre || '',
    clase: tipo.clase || 'TUTELA',
    descripcion: tipo.descripcion || '',
    palabras: tipo.palabras || '',
    plazo: tipo.plazo ? String(tipo.plazo) : '',
    unidad: tipo.unidad || 'DIAS_HABILES',
    orden: tipo.orden ? String(tipo.orden) : ''
  });
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const poner =
    (campo, limpiar = (v) => v) =>
    (e) => {
      const valor = limpiar(e.target.value);
      setError('');
      setD((antes) => ({ ...antes, [campo]: valor }));
    };

  const enviar = async (e) => {
    e.preventDefault();
    if (d.nombre.trim().length < 2) return setError('El nombre debe tener al menos 2 caracteres.');
    if (!Number(d.plazo)) return setError('Escriba el término para responder.');
    setGuardando(true);
    setError('');
    try {
      onGuardado(await api.guardarTipoTutela({ ...d, id: tipo.id }));
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal title={tipo.id ? 'Editar tipo' : 'Nuevo tipo'} onClose={guardando ? undefined : onClose} width={600}>
      <form onSubmit={enviar} noValidate>
        <div className="tail-modal-body tail-form-grid">
          {error && <Alert tipo="error">{error}</Alert>}
          <div className="tail-form-row">
            <Field label="Nombre" required>
              <input type="text" maxLength={100} value={d.nombre} onChange={poner('nombre')} autoFocus />
            </Field>
            <Field label="Clase" required>
              <select value={d.clase} onChange={poner('clase')}>
                {CLASES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Descripción">
            <input type="text" maxLength={255} value={d.descripcion} onChange={poner('descripcion')} />
          </Field>
          <Field
            label="Palabras clave"
            hint="Separadas por comas. Una sola palabra se busca en el asunto y en el nombre de los archivos; una frase, también en el contenido."
          >
            <textarea rows={3} maxLength={2000} value={d.palabras} onChange={poner('palabras')} />
          </Field>
          <div className="tail-form-row">
            <Field label="Término para responder" required>
              <span className="tail-tutela-termino">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={d.plazo}
                  onChange={poner('plazo', soloDigitos)}
                  aria-label="Cantidad"
                />
                <select value={d.unidad} onChange={poner('unidad')} aria-label="Unidad del término">
                  {UNIDADES.map((u) => (
                    <option key={u.value} value={u.value}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </span>
            </Field>
            <Field label="Orden" hint="Si coincide con varios, gana el menor. Vacío: lo pone el sistema.">
              <input type="text" inputMode="numeric" maxLength={3} value={d.orden} onChange={poner('orden', soloDigitos)} />
            </Field>
          </div>
        </div>
        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
