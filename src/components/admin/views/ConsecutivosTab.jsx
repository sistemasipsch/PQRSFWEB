import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import ConfirmarModal from '../modals/ConfirmarModal';
import Field, { Alert, EmptyRow, FilasCargando } from '../common/Field';
import { api } from '../../../services/api';
import { puede } from '../../../utils/permisos';

const cinco = (n) => String(n).padStart(5, '0');
/** Las tutelas llevan el año al final, con dos cifras: TUT-CH-00001-27. */
const armar = (prefijo, anio, numero, anioAlFinal) =>
  anioAlFinal ? `${prefijo}-${numero}-${String(anio).slice(-2)}` : `${prefijo}-${anio}-${numero}`;

/** Configuración → Consecutivos: cómo va la numeración de cada módulo y con qué prefijo sigue. El año y el número los lleva el sistema. */
export default function ConsecutivosTab({ user, onNotificar }) {
  const [series, setSeries] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null); // {} nuevo | serie
  const [borrar, setBorrar] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setSeries((await api.listarConsecutivos()) || []);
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
    setOcupado(true);
    try {
      onNotificar('exito', mensaje(await accion()));
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setOcupado(false);
      cargar();
    }
  };
  const alternar = (s) =>
    hacer(
      () => api.estadoConsecutivo(s.base, !s.activo),
      () => `${s.prefijo} quedó ${s.activo ? 'inactivo' : 'activo'}.`
    );
  const hacerPrincipal = (s) =>
    hacer(
      () => api.consecutivoPrincipal(s.base),
      () => `${s.prefijo} es ahora el principal de ${s.modulo}: lo usan la página web y el correo.`
    );
  const eliminar = () => {
    const s = borrar;
    setBorrar(null);
    hacer(
      () => api.eliminarConsecutivo(s.base),
      () => `Consecutivo ${s.prefijo} eliminado.`
    );
  };

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">Consecutivos</div>
          <div className="tail-card-sub">
            Puede tener varios activos en cada módulo. El principal es el que usan la página web y el correo; en la radicación manual se
            elige entre los activos. El 1 de enero, a las 12:00 a. m., todas pasan solas al año nuevo y arrancan otra vez en 1. Las
            respuestas a las solicitudes y las solicitudes internas comparten el mismo consecutivo.
          </div>
        </div>
        {puede(user, 'CREAR_CONSECUTIVOS') && (
          <button type="button" className="tail-btn-primary" onClick={() => setEditando({})} disabled={!series.length}>
            <Icon name="plus" size={16} /> Nuevo consecutivo
          </button>
        )}
      </div>
      <div className="tail-table-wrapper">
        <table className="tail-modern-table">
          <thead>
            <tr>
              <th>Módulo</th>
              <th>Prefijo</th>
              <th>Año</th>
              <th>Último entregado</th>
              <th>Próximo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={7}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : !series.length ? (
              <FilasCargando columnas={7} filas={3} />
            ) : (
              series.map((s) => (
                <tr key={s.base}>
                  <td className="tail-cell-strong">{s.modulo}</td>
                  <td>{s.prefijo}</td>
                  <td>{s.anio}</td>
                  <td className="tail-cell-muted">{s.ultimo || 'Ninguno todavía'}</td>
                  <td className={s.activo ? 'tail-cell-strong' : 'tail-cell-muted'}>{s.siguiente}</td>
                  <td>
                    <span className={`tail-status-pill ${s.activo ? 'solucionado' : 'inactivo'}`}>{s.activo ? 'Activo' : 'Inactivo'}</span>
                    {s.principal && <div className="tail-cell-sub">Principal</div>}
                  </td>
                  <td>
                    <div className="tail-action-btn-group">
                      {puede(user, 'EDITAR_CONSECUTIVOS') && (
                        <button
                          type="button"
                          className="tail-icon-action-btn"
                          title="Editar"
                          aria-label={`Editar el consecutivo ${s.prefijo}`}
                          onClick={() => setEditando(s)}
                        >
                          <Icon name="edit" size={15} />
                        </button>
                      )}
                      {puede(user, s.activo ? 'DESACTIVAR_CONSECUTIVOS' : 'ACTIVAR_CONSECUTIVOS') && (
                        <button
                          type="button"
                          className="tail-btn-secondary sm"
                          onClick={() => alternar(s)}
                          disabled={ocupado || s.principal}
                          title={s.principal ? 'Es el principal: marque otro como principal antes de desactivarlo' : undefined}
                        >
                          {s.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                      {!s.principal && puede(user, 'PRINCIPAL_CONSECUTIVOS') && (s.activo || puede(user, 'ACTIVAR_CONSECUTIVOS')) && (
                        <button type="button" className="tail-btn-secondary sm" onClick={() => hacerPrincipal(s)} disabled={ocupado}>
                          Hacer principal
                        </button>
                      )}
                      {!s.original && puede(user, 'ELIMINAR_CONSECUTIVOS') && (
                        <button
                          type="button"
                          className="tail-icon-action-btn danger"
                          title={s.principal ? 'Marque otro como principal antes de eliminarlo' : 'Eliminar'}
                          aria-label={`Eliminar el consecutivo ${s.prefijo}`}
                          onClick={() => setBorrar(s)}
                          disabled={ocupado || s.principal}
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
        <ConsecutivoModal
          serie={editando.base ? editando : null}
          modulos={series.filter((s) => s.original)}
          onClose={() => setEditando(null)}
          onGuardado={(s) => {
            setEditando(null);
            onNotificar(
              'exito',
              s.activo ? `El próximo número con ${s.prefijo} será ${s.siguiente}.` : `Consecutivo ${s.prefijo} guardado. Está inactivo.`
            );
            cargar();
          }}
        />
      )}

      {borrar && (
        <ConfirmarModal
          titulo="Eliminar consecutivo"
          confirmar="Eliminar"
          peligro
          onCancelar={() => setBorrar(null)}
          onConfirmar={eliminar}
        >
          ¿Eliminar <strong>{borrar.prefijo}</strong> de {borrar.modulo}? Si ya hay solicitudes con ese prefijo no se podrá eliminar: déjelo
          inactivo.
        </ConfirmarModal>
      )}
    </div>
  );
}

/** Crear (sin `serie`) o editar un consecutivo. `modulos`: el consecutivo original de cada módulo. */
function ConsecutivoModal({ serie, modulos, onClose, onGuardado }) {
  const [prefijo, setPrefijo] = useState(serie?.prefijo || '');
  const [modulo, setModulo] = useState('');
  const [activo, setActivo] = useState(false);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const anio = (serie || modulos[0]).anio;
  const anioAlFinal = (serie || modulos.find((m) => m.base === modulo))?.anioAlFinal;
  const numero = cinco(serie?.numero || 1); // lo lleva el sistema

  const enviar = async (e) => {
    e.preventDefault();
    if (!serie && !modulo) return setError('Seleccione el módulo.');
    if (!prefijo) return setError('Escriba el prefijo.');
    setGuardando(true);
    setError('');
    try {
      onGuardado(await (serie ? api.guardarConsecutivo(serie.base, prefijo) : api.crearConsecutivo({ modulo, prefijo, activo })));
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal title={serie ? `Consecutivo de ${serie.modulo}` : 'Nuevo consecutivo'} onClose={guardando ? undefined : onClose} width={480}>
      <form onSubmit={enviar} noValidate>
        <div className="tail-modal-body tail-form-grid">
          {error && (
            <Alert tipo="error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          {!serie && (
            <Field label="Módulo" required>
              <select
                id="consecutivo-modulo"
                value={modulo}
                onChange={(e) => {
                  setError('');
                  setModulo(e.target.value);
                }}
              >
                <option value="">Seleccione el módulo</option>
                {modulos.map((m) => (
                  <option key={m.base} value={m.base}>
                    {m.modulo}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Prefijo" required hint="Solo letras y guiones, por ejemplo PQRSF-CH. Es lo único que se puede cambiar.">
            <input
              id="consecutivo-prefijo"
              type="text"
              value={prefijo}
              onChange={(e) => {
                setError('');
                setPrefijo(e.target.value.toUpperCase().replace(/[^A-Z-]/g, ''));
              }}
            />
          </Field>
          <Field label="Año" hint="Cambia solo el 1 de enero.">
            <input id="consecutivo-anio" type="text" value={anio} disabled />
          </Field>
          <Field
            label="Próximo número"
            hint={serie ? `Lo lleva el sistema. Último entregado: ${serie.ultimo || 'ninguno todavía'}` : 'Lo lleva el sistema.'}
          >
            <input id="consecutivo-numero" type="text" value={numero} disabled />
          </Field>
          <p className="tail-correo-nota" aria-live="polite">
            {serie?.activo || activo ? 'La próxima saldrá con el número' : 'Cuando esté activo, la próxima saldrá con el número'}{' '}
            <strong>{armar(prefijo || '…', anio, numero, anioAlFinal)}</strong>. Las que ya tienen número no cambian.
          </p>
          {!serie && (
            <label className="tail-area-check">
              <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
              Activarlo de una vez (los demás no cambian)
            </label>
          )}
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
