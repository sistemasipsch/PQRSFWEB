// ============================================================================
// CLIENTE API - PQRSF SIAU CLINICAL HOUSE
// ============================================================================

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const SESSION_EXPIRED_EVENT = 'siau:session-expired';

function authHeader() {
  const token = localStorage.getItem('siau_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Petición genérica. Lanza Error con el mensaje del backend ({ message }).
 * Si la sesión venció (401) emite el evento SESSION_EXPIRED_EVENT.
 */
async function request(
  path,
  { method = 'GET', body, auth = true, headers: extra = {}, fallbackError = 'Error de comunicación con el servidor' } = {}
) {
  const headers = { ...(auth ? authHeader() : {}), ...extra };
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body)
    });
  } catch {
    throw new Error('No hay conexión con el servidor. Verifique que el backend esté en ejecución.');
  }

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && auth) {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    const error = new Error(data?.message || fallbackError);
    error.status = res.status;
    error.motivo = data?.motivo; // p. ej. NO_SUPER_ADMIN, CREDENCIALES_INVALIDAS, ACCESO_REQUERIDO
    throw error;
  }
  return data;
}

export const api = {
  // ---------------------------------------------------------------- Público
  radicarPqrsf: (formData) =>
    request('/pqrsf', { method: 'POST', body: formData, auth: false, fallbackError: 'Error al radicar la solicitud' }),

  consultarPorConsecutivo: (consecutivo) =>
    request(`/pqrsf/consulta/${encodeURIComponent(consecutivo)}`, { auth: false, fallbackError: 'No se encontró el radicado ingresado' }),

  radicarReintegro: (formData) =>
    request('/reintegros', { method: 'POST', body: formData, auth: false, fallbackError: 'Error al radicar la solicitud de reintegro' }),

  enviarEncuesta: (respuestas) =>
    request('/encuestas', { method: 'POST', body: respuestas, auth: false, fallbackError: 'Error al enviar la encuesta' }),

  /** Modal habilitado de un formulario público (PQRSF, REINTEGROS, SATISFACCION); null si no hay. */
  modalPublico: (formulario) =>
    request(`/modales/publico/${encodeURIComponent(formulario)}`, { auth: false, fallbackError: 'No se pudo cargar el aviso' }),

  // ---------------------------------------------------------------- Modales de los formularios (panel)
  listarModales: () => request('/modales', { fallbackError: 'Error al cargar los modales' }),

  imagenModal: (id) => request(`/modales/${id}/imagen`, { fallbackError: 'No se pudo cargar la imagen del modal' }),

  /** datos: { archivo, titulo, formulario, anchoPorcentaje, activo } */
  crearModal: ({ archivo, titulo, formulario, anchoPorcentaje, activo }) => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('titulo', titulo);
    fd.append('formulario', formulario);
    fd.append('anchoPorcentaje', anchoPorcentaje);
    fd.append('activo', activo ? 'true' : 'false');
    return request('/modales', { method: 'POST', body: fd, fallbackError: 'No se pudo subir el modal' });
  },

  editarModal: (id, { titulo, formulario, anchoPorcentaje }) =>
    request(`/modales/${id}`, {
      method: 'PUT',
      body: { titulo, formulario, anchoPorcentaje },
      fallbackError: 'No se pudo guardar el modal'
    }),

  cambiarEstadoModal: (id, activo) =>
    request(`/modales/${id}/estado`, { method: 'PUT', body: { activo }, fallbackError: 'No se pudo cambiar el estado del modal' }),

  eliminarModal: (id) => request(`/modales/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el modal' }),

  // ---------------------------------------------------------------- Encuestas de satisfacción (panel)
  /** { nuevas, vistaHastaId }: encuestas recibidas desde la última vez que el usuario abrió el módulo. */
  notificacionesEncuestas: () => request('/encuestas/notificaciones', { fallbackError: 'Error al consultar encuestas nuevas' }),

  marcarEncuestasVistas: () =>
    request('/encuestas/notificaciones/vistas', { method: 'POST', fallbackError: 'Error al marcar las encuestas como vistas' }),

  listarEncuestas: ({ desde = '', hasta = '', sede = 'todos', servicio = 'todos', termino = '', page = 0, size = 15 } = {}) => {
    const params = new URLSearchParams({ sede, servicio, termino, page, size });
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    return request(`/encuestas?${params}`, { fallbackError: 'Error al cargar las encuestas' });
  },

  resumenEncuestas: ({ desde = '', hasta = '', sede = 'todos', servicio = 'todos' } = {}) => {
    const params = new URLSearchParams({ sede, servicio });
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    return request(`/encuestas/resumen?${params}`, { fallbackError: 'Error al cargar los resultados de la encuesta' });
  },

  exportarEncuestas: ({ desde = '', hasta = '', sede = 'todos', servicio = 'todos' } = {}) => {
    const params = new URLSearchParams({ sede, servicio });
    if (desde) params.append('desde', desde);
    if (hasta) params.append('hasta', hasta);
    return request(`/encuestas/exportar?${params}`, { fallbackError: 'Error al exportar las encuestas' });
  },

  // ---------------------------------------------------------------- Reintegros (panel)
  listarReintegros: ({ estado = 'todos', responsable = 'todos', sede = 'todos', termino = '', page = 0, size = 15 } = {}) => {
    const params = new URLSearchParams({ estado, responsable, sede, termino, page, size });
    return request(`/reintegros?${params}`, { fallbackError: 'Error al cargar las solicitudes de reintegro' });
  },

  estadisticasReintegros: () => request('/reintegros/stats', { fallbackError: 'Error al cargar el resumen de reintegros' }),

  obtenerDetalleReintegro: (id) => request(`/reintegros/${id}`, { fallbackError: 'Error al cargar la solicitud de reintegro' }),

  cambiarEstadoReintegro: (id, nuevoEstado, observacion) =>
    request(`/reintegros/${id}/estado`, {
      method: 'PUT',
      body: { nuevoEstado, observacion },
      fallbackError: 'Error al actualizar el estado'
    }),

  asignarSedeReintegro: (id, sede) =>
    request(`/reintegros/${id}/sede`, { method: 'PUT', body: { sede: sede || '' }, fallbackError: 'Error al asignar la sede' }),

  asignarResponsableReintegro: (id, responsable) =>
    request(`/reintegros/${id}/responsable`, { method: 'PUT', body: { responsable }, fallbackError: 'Error al asignar responsable' }),

  // ---------------------------------------------------------------- Autenticación
  login: (correo, password) =>
    request('/auth/login', { method: 'POST', body: { correo, password }, auth: false, fallbackError: 'Credenciales incorrectas' }),

  solicitarRecuperacion: (correo) => request('/auth/recuperar/solicitar', { method: 'POST', body: { correo }, auth: false }),

  confirmarRecuperacion: (correo, codigo, nuevoPassword) =>
    request('/auth/recuperar/confirmar', { method: 'POST', body: { correo, codigo, nuevoPassword }, auth: false }),

  actualizarPerfil: (datos) => request('/auth/perfil', { method: 'PUT', body: datos, fallbackError: 'No se pudo actualizar el perfil' }),
  actualizarFirma: (firma) => request('/auth/perfil/firma', { method: 'PUT', body: firma, fallbackError: 'No se pudo guardar la firma' }),

  // ---------------------------------------------------------------- PQRSF (panel)
  listarPqrsf: ({ estado = 'todos', responsable = 'todos', area = 'todos', sede = 'todos', termino = '', page = 0, size = 15 } = {}) => {
    const params = new URLSearchParams({ estado, responsable, area, sede, termino, page, size });
    return request(`/pqrsf?${params}`, { fallbackError: 'Error al cargar la lista de solicitudes' });
  },

  obtenerEstadisticas: () => request('/pqrsf/stats', { fallbackError: 'Error al cargar estadísticas' }),

  obtenerDetallePqrsf: (id) => request(`/pqrsf/${id}`, { fallbackError: 'Error al cargar el detalle' }),

  cambiarEstado: (id, nuevoEstado, observacion) =>
    request(`/pqrsf/${id}/estado`, { method: 'PUT', body: { nuevoEstado, observacion }, fallbackError: 'Error al actualizar el estado' }),

  asignarResponsable: (id, responsable, observacion) =>
    request(`/pqrsf/${id}/responsable`, {
      method: 'PUT',
      body: { responsable, observacion },
      fallbackError: 'Error al asignar responsable'
    }),

  responderPorCorreo: (id, { correoDestino, asunto, mensaje, marcarSolucionado }) =>
    request(`/pqrsf/${id}/respuesta`, {
      method: 'POST',
      body: { correoDestino, asunto, mensaje, marcarSolucionado },
      fallbackError: 'No se pudo enviar la respuesta'
    }),

  obtenerReportes: (fechaDesde = '', fechaHasta = '') => {
    const params = new URLSearchParams();
    if (fechaDesde) params.append('fechaDesde', fechaDesde);
    if (fechaHasta) params.append('fechaHasta', fechaHasta);
    const qs = params.toString() ? `?${params}` : '';
    return request(`/pqrsf/reportes${qs}`, { fallbackError: 'Error al generar el reporte' });
  },

  /** Funcionarios activos que pueden ser responsables de una PQRSF. */
  listarResponsables: () => request('/auth/responsables', { fallbackError: 'Error al cargar los responsables' }),

  // ---------------------------------------------------------------- Adjuntos
  /** Descarga un adjunto con la sesión del funcionario (los adjuntos no son públicos). */
  cargarAdjunto: async (adjunto) => {
    let res;
    try {
      res = await fetch(`${BASE_URL}/files/${encodeURIComponent(adjunto.nombreAlmacenado)}`, { headers: authHeader() });
    } catch {
      throw new Error('No hay conexión con el servidor.');
    }
    if (!res.ok) {
      if (res.status === 401) window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
      const data = await res.json().catch(() => null);
      throw new Error(data?.message || 'No se pudo cargar el archivo.');
    }
    return res.blob();
  },
  asignarSede: (id, sede) =>
    request(`/pqrsf/${id}/sede`, { method: 'PUT', body: { sede: sede || '' }, fallbackError: 'Error al asignar la sede' }),

  asignarArea: (id, area) =>
    request(`/pqrsf/${id}/area`, { method: 'PUT', body: { area: area || '' }, fallbackError: 'Error al asignar el área' }),

  /** Todas las solicitudes del periodo, con su SLA, para exportar el detalle. */
  exportarPqrsf: (fechaDesde = '', fechaHasta = '') => {
    const params = new URLSearchParams();
    if (fechaDesde) params.append('fechaDesde', fechaDesde);
    if (fechaHasta) params.append('fechaHasta', fechaHasta);
    const qs = params.toString() ? `?${params}` : '';
    return request(`/pqrsf/exportar${qs}`, { fallbackError: 'Error al exportar las solicitudes' });
  },

  /** Datos y permisos vigentes de la sesión. */
  sesionActual: () => request('/auth/sesion', { fallbackError: 'No se pudo validar la sesión' }),

  // ---------------------------------------------------------------- Auditoría
  /** Eventos de un día (AAAA-MM-DD; por defecto hoy). Devuelve la página de Spring. */
  obtenerAuditoria: (fecha = '', page = 0, size = 100) => {
    const params = new URLSearchParams({ page, size });
    if (fecha) params.append('fecha', fecha);
    return request(`/auditoria?${params}`, { fallbackError: 'Error al cargar la auditoría' });
  },

  // ---------------------------------------------------------------- Configuración
  obtenerConfigSla: () => request('/config/sla', { fallbackError: 'Error al cargar los tiempos de respuesta' }),
  guardarConfigSla: (plazosHoras, umbralAlertaPorcentaje) =>
    request('/config/sla', {
      method: 'PUT',
      body: { plazosHoras, umbralAlertaPorcentaje },
      fallbackError: 'No se pudieron guardar los tiempos de respuesta'
    }),

  /** Pública: nombres de las sedes activas (lista de los formularios). */
  sedesActivas: () => request('/config/sedes/activas', { auth: false, fallbackError: 'No se pudieron cargar las sedes' }),
  listarSedes: () => request('/config/sedes', { fallbackError: 'Error al cargar las sedes' }),
  guardarSede: (sede) =>
    request(sede.id ? `/config/sedes/${sede.id}` : '/config/sedes', {
      method: sede.id ? 'PUT' : 'POST',
      body: sede,
      fallbackError: 'No se pudo guardar la sede'
    }),
  eliminarSede: (id) => request(`/config/sedes/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar la sede' }),

  listarAreas: () => request('/config/areas', { fallbackError: 'Error al cargar las áreas' }),
  guardarArea: (area) =>
    request(area.id ? `/config/areas/${area.id}` : '/config/areas', {
      method: area.id ? 'PUT' : 'POST',
      body: area,
      fallbackError: 'No se pudo guardar el área'
    }),
  eliminarArea: (id) => request(`/config/areas/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el área' }),

  listarCargos: () => request('/config/cargos', { fallbackError: 'Error al cargar los cargos' }),
  guardarCargo: (cargo) =>
    request(cargo.id ? `/config/cargos/${cargo.id}` : '/config/cargos', {
      method: cargo.id ? 'PUT' : 'POST',
      body: cargo,
      fallbackError: 'No se pudo guardar el cargo'
    }),
  eliminarCargo: (id) => request(`/config/cargos/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el cargo' }),

  listarRoles: () => request('/config/roles', { fallbackError: 'Error al cargar los roles' }),
  guardarRol: (rol) =>
    request(rol.id ? `/config/roles/${rol.id}` : '/config/roles', {
      method: rol.id ? 'PUT' : 'POST',
      body: rol,
      fallbackError: 'No se pudo guardar el rol'
    }),
  eliminarRol: (id) => request(`/config/roles/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el rol' }),

  obtenerPermisos: () => request('/config/permisos', { fallbackError: 'Error al cargar los permisos' }),
  guardarPermisos: (rol, permisos) =>
    request('/config/permisos', { method: 'PUT', body: { rol, permisos }, fallbackError: 'No se pudieron guardar los permisos' }),

  // ---------------------------------------------------------------- Módulo de Usuarios
  // Super Administrador (todos) y coordinadores de sede (los de sus sedes); el servidor lo verifica con la sesión.
  listarUsuarios: () => request('/auth/usuarios', { fallbackError: 'Error al cargar la lista de usuarios' }),

  crearUsuario: (datos) =>
    request('/auth/usuarios', {
      method: 'POST',
      body: datos,

      fallbackError: 'Error al crear usuario'
    }),

  editarUsuario: (id, datos) =>
    request(`/auth/usuarios/${id}`, {
      method: 'PUT',
      body: datos,

      fallbackError: 'No se pudo actualizar el usuario'
    }),

  cambiarPasswordUsuario: (id, nuevoPassword) =>
    request(`/auth/usuarios/${id}/password`, {
      method: 'PUT',
      body: { nuevoPassword },

      fallbackError: 'No se pudo cambiar la contraseña'
    }),

  cambiarEstadoUsuario: (id, activo) =>
    request(`/auth/usuarios/${id}/estado`, {
      method: 'PUT',
      body: { activo },

      fallbackError: 'Error al actualizar el usuario'
    }),

  eliminarUsuario: (id) =>
    request(`/auth/usuarios/${id}`, {
      method: 'DELETE',

      fallbackError: 'No se pudo eliminar el usuario'
    })
};
