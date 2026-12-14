// Permisos de funcionalidades (deben coincidir con Permiso.java).
// El SUPER_ADMIN siempre puede todo; el resto depende de los permisos de su rol (Configuración → Permisos).
// Los roles se crean en Configuración → Roles; estos son solo los nombres de los roles base mientras carga el catálogo.

export const ROLES = {
  SUPER_ADMIN: 'Super administrador',
  JEFE_SIAU: 'Jefe SIAU',
  FUNCIONARIO_SIAU: 'Funcionario SIAU'
};

/** Nombre visible de un rol. `roles` = catálogo [{ codigo, nombre, activo }]. */
export const rolLabel = (rol, roles = []) => roles.find((r) => r.codigo === rol)?.nombre || ROLES[rol] || rol || '—';

export const esSuperAdmin = (user) => user?.rol === 'SUPER_ADMIN';

/**
 * ¿El usuario tiene la funcionalidad? Sesiones iniciadas antes de existir los permisos
 * (sin lista `permisos`) se tratan como antes: con acceso completo, hasta que el panel
 * refresca la sesión con /auth/sesion.
 */
export const puede = (user, permiso) => {
  if (!user) return false;
  if (esSuperAdmin(user)) return true;
  if (!Array.isArray(user.permisos)) return true;
  return user.permisos.includes(permiso);
};

/** ¿Ve las solicitudes de todas las sedes? (Super Admin o cargo con «Ver todas las sedes»). */
export const veTodasLasSedes = (user) => puede(user, 'VER_TODAS_SEDES');

/**
 * Sedes entre las que el usuario puede filtrar o asignar: todas las activas si ve todas,
 * o solo las suyas. `sedes` = catálogo [{ nombre, activo }].
 */
export const sedesDelUsuario = (user, sedes = []) => {
  const activas = sedes.filter((s) => s.activo).map((s) => s.nombre);
  if (veTodasLasSedes(user)) return activas;
  const propias = new Set((user?.sedes || []).map((s) => s.toLowerCase()));
  return activas.filter((s) => propias.has(s.toLowerCase()));
};

/**
 * ¿Entra al módulo de Usuarios? Super Admin (todos) o coordinador de sede: cargo con
 * «Crear y administrar los usuarios de sus sedes» y al menos una sede asignada.
 */
export const gestionaUsuarios = (user) =>
  esSuperAdmin(user) || (Array.isArray(user?.permisos) && user.permisos.includes('GESTIONAR_USUARIOS_SEDE') && user?.sedes?.length > 0);

/** Sedes que puede asignar a otros usuarios: todas las activas (Super Admin) o solo las suyas (coordinador). */
export const sedesAsignables = (user, sedes = []) => {
  if (esSuperAdmin(user)) return sedes;
  const propias = new Set((user?.sedes || []).map((s) => s.toLowerCase()));
  return sedes.filter((s) => propias.has(s.nombre.toLowerCase()));
};

/**
 * Roles que puede asignar, como [codigo, nombre]: los activos del catálogo (más `actual`, el que ya tiene
 * el usuario, aunque esté inactivo). El coordinador de sede no asigna Super Administrador.
 */
export const rolesAsignables = (user, roles = [], actual = null) => {
  const lista = roles.length
    ? roles.filter((r) => r.activo || r.codigo === actual).map((r) => [r.codigo, r.nombre])
    : Object.entries(ROLES);
  if (actual && !lista.some(([codigo]) => codigo === actual)) lista.push([actual, rolLabel(actual, roles)]);
  return lista.filter(([codigo]) => esSuperAdmin(user) || codigo !== 'SUPER_ADMIN' || codigo === actual);
};
