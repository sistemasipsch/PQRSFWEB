import React, { useCallback, useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { EmptyRow } from '../common/Field';
import NuevoUsuarioModal from '../modals/NuevoUsuarioModal';
import CambiarPasswordModal from '../modals/CambiarPasswordModal';
import EliminarUsuarioModal from '../modals/EliminarUsuarioModal';
import EditarUsuarioModal from '../modals/EditarUsuarioModal';
import { esSuperAdmin, rolLabel } from '../../../utils/permisos';
import { api } from '../../../services/api';
import useCatalogos from '../../../hooks/useCatalogos';
import { formatearFechaHora, iniciales } from '../../../utils/format';

/**
 * Módulo de Usuarios. El Super Administrador administra todas las cuentas; el coordinador de sede
 * (permiso «Crear y administrar los usuarios de sus sedes») solo las de sus sedes y no puede eliminarlas.
 * El servidor lo verifica con la sesión.
 */
export default function UsuariosView({ user, onNotificar }) {
  const [usuarios, setUsuarios] = useState([]);
  const { roles } = useCatalogos();
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const [cambioPassword, setCambioPassword] = useState(null); // usuario seleccionado
  const [usuarioAEliminar, setUsuarioAEliminar] = useState(null); // usuario seleccionado para eliminar
  const [usuarioAEditar, setUsuarioAEditar] = useState(null);
  const admin = esSuperAdmin(user);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setUsuarios((await api.listarUsuarios()) || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const toggle = async (u) => {
    try {
      await api.cambiarEstadoUsuario(u.id, !u.activo);
      onNotificar('exito', `${u.nombre} fue ${u.activo ? 'desactivado(a)' : 'activado(a)'}.`);
      cargar();
    } catch (e) {
      onNotificar('error', e.message);
    }
  };

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">{admin ? 'Cuentas del panel SIAU' : 'Usuarios de mis sedes'}</div>
          {!admin && <div className="tail-cell-sub">{(user?.sedes || []).join(', ')}</div>}
        </div>
        <div className="tail-header-actions-group">
          <button type="button" onClick={() => setModal(true)} className="tail-btn-primary">
            <Icon name="plus" size={16} /> Nuevo usuario
          </button>
        </div>
      </div>

      <div className="tail-table-wrapper">
        <table className="tail-modern-table">
          <thead>
            <tr>
              <th>Funcionario</th>
              <th>Rol</th>
              <th>Cargo</th>
              <th>Sedes</th>
              <th>Último acceso</th>
              <th>Estado</th>
              <th style={{ textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={7}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : cargando && !usuarios.length ? (
              <EmptyRow colSpan={7}>Cargando usuarios…</EmptyRow>
            ) : !usuarios.length ? (
              <EmptyRow colSpan={7}>
                {admin ? 'No hay usuarios.' : 'Aún no hay usuarios en sus sedes. Cree el primero con «Nuevo usuario».'}
              </EmptyRow>
            ) : (
              usuarios.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="tail-user-cell">
                      <span className="tail-user-avatar sm">{iniciales(u.nombre)}</span>
                      <div>
                        <div className="tail-cell-strong">
                          {u.nombre}
                          {u.correo === user?.correo && <span className="tail-cell-sub"> (usted)</span>}
                        </div>
                        <div className="tail-cell-sub">{u.correo}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`tail-role-pill ${u.rol === 'SUPER_ADMIN' ? 'admin' : ''}`}>{rolLabel(u.rol, roles)}</span>
                  </td>
                  <td>
                    <div>{u.cargo || '—'}</div>
                    {u.area && <div className="tail-cell-sub">{u.area}</div>}
                  </td>
                  <td>
                    {u.sedes?.length ? (
                      <div className="tail-sedes-chips">
                        {u.sedes.map((s) => (
                          <span key={s} className="tail-sede-chip">
                            {s}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="tail-cell-muted">{u.rol === 'SUPER_ADMIN' ? 'Todas' : 'Sin sede'}</span>
                    )}
                  </td>
                  <td className="tail-cell-muted">{formatearFechaHora(u.ultimoAcceso)}</td>
                  <td>
                    <span className={`tail-status-pill ${u.activo ? 'solucionado' : 'inactivo'}`}>{u.activo ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div className="tail-action-btn-group" style={{ justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="tail-btn-secondary sm"
                        onClick={() => setUsuarioAEditar(u)}
                        title={`Editar información de ${u.nombre}`}
                      >
                        <Icon name="edit" size={14} /> Editar
                      </button>
                      <button
                        type="button"
                        className="tail-btn-secondary sm"
                        onClick={() => setCambioPassword(u)}
                        title={`Cambiar la contraseña de ${u.nombre}`}
                      >
                        <Icon name="lock" size={14} /> Contraseña
                      </button>
                      <button
                        type="button"
                        onClick={() => toggle(u)}
                        className="tail-btn-secondary sm"
                        disabled={u.correo === user?.correo}
                        title={u.correo === user?.correo ? 'No puede desactivar su propia cuenta' : undefined}
                      >
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
                      {admin && (
                        <button
                          type="button"
                          onClick={() => setUsuarioAEliminar(u)}
                          className="tail-btn-danger sm"
                          disabled={
                            u.correo === user?.correo || u.correo === 'admin@clinicalhouse.co' || u.correo === 'siau@clinicalhouse.co'
                          }
                          title={
                            u.correo === 'admin@clinicalhouse.co' || u.correo === 'siau@clinicalhouse.co'
                              ? 'Cuenta principal protegida del sistema'
                              : u.correo === user?.correo
                                ? 'No puede eliminar su propia cuenta'
                                : `Eliminar la cuenta de ${u.nombre}`
                          }
                        >
                          <Icon name="trash" size={14} /> Eliminar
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

      {cambioPassword && (
        <CambiarPasswordModal
          usuario={cambioPassword}
          onClose={() => setCambioPassword(null)}
          onCambiada={(u) => {
            setCambioPassword(null);
            onNotificar('exito', `Contraseña de ${u.nombre} actualizada.`);
          }}
        />
      )}

      {usuarioAEditar && (
        <EditarUsuarioModal
          usuario={usuarioAEditar}
          user={user}
          onClose={() => setUsuarioAEditar(null)}
          onGuardado={(u) => {
            setUsuarioAEditar(null);
            onNotificar('exito', `${u.nombre} actualizado(a).`);
            cargar();
          }}
        />
      )}

      {modal && (
        <NuevoUsuarioModal
          user={user}
          onClose={() => setModal(false)}
          onCreado={(nuevo) => {
            setModal(false);
            onNotificar('exito', `Usuario ${nuevo.nombre} creado correctamente.`);
            cargar();
          }}
        />
      )}

      {usuarioAEliminar && (
        <EliminarUsuarioModal
          usuario={usuarioAEliminar}
          onClose={() => setUsuarioAEliminar(null)}
          onEliminado={(eliminado) => {
            setUsuarioAEliminar(null);
            onNotificar('exito', `Usuario ${eliminado.nombre} eliminado exitosamente.`);
            cargar();
          }}
        />
      )}
    </div>
  );
}
