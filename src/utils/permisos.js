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
  // Tutelas y Satisfacción de servicios se encienden en el servidor: apagados, no los tiene ni el Super Administrador
  if (/_(TUTELAS?|SERVICIOS)(:TODAS)?$/.test(permiso)) return Boolean(user.permisos?.includes(permiso));
  if (esSuperAdmin(user)) return true;
  if (!Array.isArray(user.permisos)) return true;
  return user.permisos.includes(permiso);
};

/** ¿Tiene el permiso en todas las sedes, y no solo en las suyas? (código con «:TODAS», ver Permiso.java) */
export const enTodas = (user, permiso) => puede(user, permiso) && puede(user, `${permiso}:TODAS`);

export const REPORTES = ['GENERAL_REPORTES', 'SEDES_REPORTES', 'AREAS_REPORTES', 'RESPONSABLES_REPORTES'];

const ACCION_ESTADO = { radicado: 'RADICADO', revisado: 'REVISADO', 'en proceso': 'PROCESO', solucionado: 'SOLUCIONADO' };

/** Estados a los que puede pasar una solicitud de esa sede: cada uno tiene su permiso. `modulo`: PQRSF, REINTEGROS o TUTELAS. */
export const estadosPermitidos = (user, modulo, sede) =>
  Object.keys(ACCION_ESTADO).filter((e) => puedeEn(user, `${ACCION_ESTADO[e]}_${modulo}`, sede));

const esSuya = (user, sede) => (user?.sedes || []).some((s) => s.toLowerCase() === String(sede).toLowerCase());

/** ¿Puede hacerlo en una solicitud de esa sede? Las que llegan sin sede son de todos. */
export const puedeEn = (user, permiso, sede) => puede(user, permiso) && (!sede || enTodas(user, permiso) || esSuya(user, sede));

/** Para lo que vale en varias sedes (un área) o en todas (un modal general: lista vacía): el permiso debe alcanzar a todas ellas. */
export const puedeEnTodasEstas = (user, permiso, sedes = []) =>
  puede(user, permiso) && (enTodas(user, permiso) || (sedes.length > 0 && sedes.every((s) => esSuya(user, s))));

/**
 * Sedes entre las que el usuario puede filtrar o asignar con ese permiso: todas las activas si lo tiene en todas,
 * o solo las suyas. `sedes` = catálogo [{ nombre, activo }].
 */
export const sedesDelUsuario = (user, sedes = [], permiso) => {
  const activas = sedes.filter((s) => s.activo).map((s) => s.nombre);
  if (enTodas(user, permiso)) return activas;
  const propias = new Set((user?.sedes || []).map((s) => s.toLowerCase()));
  return activas.filter((s) => propias.has(s.toLowerCase()));
};

/**
 * ¿Puede hacer esta acción del módulo de Usuarios (VER_USUARIOS, CREAR_USUARIOS…)? Super Admin (todos los usuarios) o
 * rol con ese permiso, en todas las sedes o en las suyas (al menos una). `sedes`: las del otro usuario, si ya se sabe a quién.
 */
export const puedeUsuarios = (user, permiso, sedes = user?.sedes || []) =>
  esSuperAdmin(user) || (Array.isArray(user?.permisos) && puedeEnTodasEstas(user, permiso, sedes));

/** Sedes que puede asignar a otros usuarios: todas o solo las suyas, según el alcance de ese permiso. */
export const sedesAsignables = (user, sedes = [], permiso) => {
  if (enTodas(user, permiso)) return sedes;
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
