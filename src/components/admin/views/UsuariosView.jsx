import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import usePaginado from '../../../hooks/usePaginado';
import { EmptyRow, FilasCargando } from '../common/Field';
import { BarraFiltros, Filtro } from '../common/Filtros';
import SearchBar from '../layout/SearchBar';
import NuevoUsuarioModal from '../modals/NuevoUsuarioModal';
import CambiarPasswordModal from '../modals/CambiarPasswordModal';
import EliminarUsuarioModal from '../modals/EliminarUsuarioModal';
import EditarUsuarioModal from '../modals/EditarUsuarioModal';
import { enTodas, puedeUsuarios, rolLabel } from '../../../utils/permisos';
import { api } from '../../../services/api';
import useCatalogos from '../../../hooks/useCatalogos';
import { formatearFechaHora, iniciales } from '../../../utils/format';

const TODOS = 'todos';
const SIN_SEDE = 'sin-sede';

/** Minúsculas y sin tildes: «jose» encuentra «José». */
const normalizar = (texto) =>
  String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Valores distintos y ordenados. */
const unicos = (valores) => [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

/**
 * Módulo de Usuarios. Cada quien administra las cuentas de sus sedes o las de todas, según su rol.
 * Cada acción (crear, editar, contraseña, activar, eliminar) tiene su permiso.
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
  const [texto, setTexto] = useState('');
  const [filtroRol, setFiltroRol] = useState(TODOS);
  const [filtroSede, setFiltroSede] = useState(TODOS);
  const [filtroEstado, setFiltroEstado] = useState(TODOS);
  const admin = enTodas(user, 'VER_USUARIOS');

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

  // Solo se ofrecen los roles y sedes que tienen los usuarios de la lista (más el elegido)
  const opcionesRol = useMemo(() => unicos([...usuarios.map((u) => u.rol), filtroRol !== TODOS && filtroRol]), [usuarios, filtroRol]);
  const opcionesSede = useMemo(
    () => unicos([...usuarios.flatMap((u) => u.sedes || []), ![TODOS, SIN_SEDE].includes(filtroSede) && filtroSede]),
    [usuarios, filtroSede]
  );

  const filas = useMemo(() => {
    const palabras = normalizar(texto).split(/\s+/).filter(Boolean);
    return usuarios.filter((u) => {
      if (filtroRol !== TODOS && u.rol !== filtroRol) return false;
      if (filtroEstado !== TODOS && Boolean(u.activo) !== (filtroEstado === 'activos')) return false;
      // El Super Administrador sin sedes asignadas ve todas: no cuenta como «Sin sede»
      if (filtroSede === SIN_SEDE && (u.sedes?.length || u.rol === 'SUPER_ADMIN')) return false;
      if (![TODOS, SIN_SEDE].includes(filtroSede) && !u.sedes?.includes(filtroSede)) return false;
      const contenido = normalizar([u.nombre, u.correo, u.cargo, u.area, rolLabel(u.rol, roles), ...(u.sedes || [])].join(' '));
      return palabras.every((p) => contenido.includes(p));
    });
  }, [usuarios, roles, texto, filtroRol, filtroSede, filtroEstado]);

  const paginado = usePaginado(filas, `${texto}|${filtroRol}|${filtroSede}|${filtroEstado}`);
  const hayFiltros = [filtroRol, filtroSede, filtroEstado].some((f) => f !== TODOS);

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">{admin ? 'Cuentas del panel SIAU' : 'Usuarios de mis sedes'}</div>
          {!admin && <div className="tail-cell-sub">{(user?.sedes || []).join(', ')}</div>}
        </div>
        <div className="tail-header-actions-group">
          {puedeUsuarios(user, 'CREAR_USUARIOS') && (
            <button type="button" onClick={() => setModal(true)} className="tail-btn-primary">
              <Icon name="plus" size={16} /> Nuevo usuario
            </button>
          )}
        </div>
      </div>

      <BarraFiltros
        buscador={
          <SearchBar
            value={texto}
            onChange={setTexto}
            resultados={filas.length}
            placeholder="Buscar por nombre, correo, cargo, área, rol o sede…"
            ariaLabel="Buscar usuarios"
          />
        }
        acciones={
          <span>
            <strong>{filas.length}</strong> de {usuarios.length} usuario{usuarios.length === 1 ? '' : 's'}
          </span>
        }
        hayFiltros={hayFiltros}
        onLimpiar={() => {
          setFiltroRol(TODOS);
          setFiltroSede(TODOS);
          setFiltroEstado(TODOS);
        }}
      >
        <Filtro label="Rol">
          <select className="tail-select-control" value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
            <option value={TODOS}>Todos los roles</option>
            {opcionesRol.map((r) => (
              <option key={r} value={r}>
                {rolLabel(r, roles)}
              </option>
            ))}
          </select>
        </Filtro>
        <Filtro label="Sede">
          <select className="tail-select-control" value={filtroSede} onChange={(e) => setFiltroSede(e.target.value)}>
            <option value={TODOS}>Todas las sedes</option>
            {admin && <option value={SIN_SEDE}>Sin sede</option>}
            {opcionesSede.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Filtro>
        <Filtro label="Estado">
          <select className="tail-select-control" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value={TODOS}>Todos los estados</option>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </Filtro>
      </BarraFiltros>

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
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={7}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : cargando && !usuarios.length ? (
              <FilasCargando columnas={7} texto="Cargando usuarios…" />
            ) : !usuarios.length ? (
              <EmptyRow colSpan={7}>{admin ? 'No hay usuarios.' : 'Aún no hay usuarios en sus sedes.'}</EmptyRow>
            ) : !filas.length ? (
              <EmptyRow colSpan={7}>No hay usuarios que coincidan con la búsqueda o los filtros.</EmptyRow>
            ) : (
              paginado.visibles.map((u) => (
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
                  <td>
                    <div className="tail-action-btn-group">
                      {puedeUsuarios(user, 'EDITAR_USUARIOS', u.sedes) && (
                        <button
                          type="button"
                          className="tail-btn-secondary sm"
                          onClick={() => setUsuarioAEditar(u)}
                          title={`Editar información de ${u.nombre}`}
                        >
                          <Icon name="edit" size={14} /> Editar
                        </button>
                      )}
                      {puedeUsuarios(user, 'CLAVE_USUARIOS', u.sedes) && (
                        <button
                          type="button"
                          className="tail-btn-secondary sm"
                          onClick={() => setCambioPassword(u)}
                          title={`Cambiar la contraseña de ${u.nombre}`}
                        >
                          <Icon name="lock" size={14} /> Contraseña
                        </button>
                      )}
                      {puedeUsuarios(user, u.activo ? 'DESACTIVAR_USUARIOS' : 'ACTIVAR_USUARIOS', u.sedes) && (
                        <button
                          type="button"
                          onClick={() => toggle(u)}
                          className="tail-btn-secondary sm"
                          disabled={u.correo === user?.correo}
                          title={u.correo === user?.correo ? 'No puede desactivar su propia cuenta' : undefined}
                        >
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      )}
                      {puedeUsuarios(user, 'ELIMINAR_USUARIOS', u.sedes) && (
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

      <Paginacion {...paginado.props} />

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
