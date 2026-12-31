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
const correoSubido = (archivos, texto, datos) => {
  const fd = new FormData();
  archivos.forEach((f) => fd.append('archivos', f));
  fd.append('texto', texto);
  if (datos && Object.keys(datos).length) fd.append('datos', JSON.stringify(datos));
  return fd;
};

/** Parámetros de una consulta, sin los vacíos. */
const consulta = (datos) => new URLSearchParams(Object.entries(datos).filter(([, v]) => v !== undefined && v !== null && v !== ''));

async function request(
  path,
  { method = 'GET', body, auth = true, archivo = false, headers: extra = {}, fallbackError = 'Error de comunicación con el servidor' } = {}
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

  if (archivo && res.ok) return res.blob();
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

  radicarReintegro: (formData) =>
    request('/reintegros', { method: 'POST', body: formData, auth: false, fallbackError: 'Error al radicar la solicitud de reintegro' }),

  enviarEncuesta: (respuestas) =>
    request('/encuestas', { method: 'POST', body: respuestas, auth: false, fallbackError: 'Error al enviar la encuesta' }),

  /** Modal habilitado de un formulario público (PQRSF, REINTEGROS, SATISFACCION); null si no hay. */
  /** Sin sede, el modal general del formulario; con sede, el de esa sede. */
  modalPublico: (formulario, sede) =>
    request(`/modales/publico/${encodeURIComponent(formulario)}${sede ? `?sede=${encodeURIComponent(sede)}` : ''}`, {
      auth: false,
      fallbackError: 'No se pudo cargar el aviso'
    }),

  // ---------------------------------------------------------------- Modales de los formularios (panel)
  listarModales: () => request('/modales', { fallbackError: 'Error al cargar los modales' }),

  imagenModal: (id) => request(`/modales/${id}/imagen`, { fallbackError: 'No se pudo cargar la imagen del modal' }),

  /** datos: { archivo, titulo, formulario, anchoPorcentaje, activo } */
  crearModal: ({ archivo, titulo, formulario, sede, anchoPorcentaje, activo }) => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('titulo', titulo);
    fd.append('formulario', formulario);
    if (sede) fd.append('sede', sede);
    fd.append('anchoPorcentaje', anchoPorcentaje);
    fd.append('activo', activo ? 'true' : 'false');
    return request('/modales', { method: 'POST', body: fd, fallbackError: 'No se pudo subir el modal' });
  },

  editarModal: (id, { titulo, formulario, sede, anchoPorcentaje }) =>
    request(`/modales/${id}`, {
      method: 'PUT',
      body: { titulo, formulario, sede: sede || null, anchoPorcentaje },
      fallbackError: 'No se pudo guardar el modal'
    }),

  cambiarEstadoModal: (id, activo) =>
    request(`/modales/${id}/estado`, { method: 'PUT', body: { activo }, fallbackError: 'No se pudo cambiar el estado del modal' }),

  eliminarModal: (id) => request(`/modales/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el modal' }),

  // ---------------------------------------------------------------- Encuesta de satisfacción de servicios (la del QR)
  datosServicios: () => request('/encuestas-servicios/datos', { fallbackError: 'Error al cargar los reportes' }),

  estadoServicios: () => request('/encuestas-servicios/estado', { fallbackError: 'Error al consultar las encuestas' }),

  /** filtros: desde, hasta, sede, aseguradora, servicio… (ver `parametros` de utils/servicios.js) */
  respuestasServicios: (filtros) =>
    request(`/encuestas-servicios/respuestas?${consulta(filtros)}`, { fallbackError: 'Error al cargar las respuestas' }),

  actualizarServicios: () =>
    request('/encuestas-servicios/actualizar', { method: 'POST', fallbackError: 'No se pudieron traer las respuestas de Google' }),
  importarServicios: (archivo) => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    return request('/encuestas-servicios/importar', { method: 'POST', body: fd, fallbackError: 'No se pudo cargar el Excel' });
  },

  /** Excel con tablas y gráficas dinámicas (Blob). */
  excelServicios: (filtros) =>
    request(`/encuestas-servicios/excel?${consulta(filtros)}`, { archivo: true, fallbackError: 'No se pudo generar el Excel' }),

  tarjetaQr: () => request('/encuestas-servicios/tarjeta', { fallbackError: 'No se pudo cargar la tarjeta' }),

  /** datos: { enlace, titulo, texto, ponerQr, qrX, qrY, qrLado, quitarImagen, archivo } */
  guardarTarjetaQr: ({ archivo, ...datos }) => {
    const fd = new FormData();
    Object.entries(datos).forEach(([k, v]) => fd.append(k, v ?? ''));
    if (archivo) fd.append('imagen', archivo);
    return request('/encuestas-servicios/tarjeta', { method: 'PUT', body: fd, fallbackError: 'No se pudo guardar la tarjeta' });
  },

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

  /** Para los archivos de Excel: los de las sedes en las que puede exportar. */
  // ---------------------------------------------------------------- Solicitudes internas (consecutivo CH)
  listarInternas: (filtros) =>
    request(`/internas?${new URLSearchParams(filtros)}`, { fallbackError: 'Error al cargar las solicitudes internas' }),
  obtenerInterna: (id) => request(`/internas/${id}`, { fallbackError: 'No se pudo abrir la solicitud' }),
  exportarInternas: ({ desde, hasta, page = 0, size = 200 }) =>
    request(`/internas/exportar?${new URLSearchParams({ ...(desde && { desde }), ...(hasta && { hasta }), page, size })}`, {
      fallbackError: 'Error al exportar las solicitudes internas'
    }),
  enviarInterna: ({ archivos = [], ...datos }) => {
    const fd = new FormData();
    Object.entries(datos).forEach(([clave, valor]) => fd.append(clave, valor));
    archivos.forEach((f) => fd.append('archivos', f));
    return request('/internas', { method: 'POST', body: fd, fallbackError: 'No se pudo enviar la solicitud' });
  },

  exportarReintegros: ({ page = 0, size = 200 } = {}) =>
    request(`/reintegros/exportar?${new URLSearchParams({ page, size })}`, { fallbackError: 'Error al exportar los reintegros' }),

  estadisticasReintegros: () => request('/reintegros/stats', { fallbackError: 'Error al cargar el resumen de reintegros' }),

  /** Deja la descarga (formato: 'PDF' | 'EXCEL') en la trazabilidad. Devuelve la solicitud actualizada. */
  registrarDescargaReintegro: (id, formato) =>
    request(`/reintegros/${id}/descargas`, { method: 'POST', body: { formato }, fallbackError: 'No se pudo registrar la descarga' }),

  /** Repite completa la notificación de la radicación, con los archivos (modulo: 'pqrsf' | 'reintegros'). Devuelve { message }. */
  reenviarAviso: (modulo, id) =>
    request(`/${modulo}/${id}/reenvio-aviso`, { method: 'POST', fallbackError: 'No se pudo reenviar la notificación' }),

  obtenerDetalleReintegro: (id) => request(`/reintegros/${id}`, { fallbackError: 'Error al cargar la solicitud de reintegro' }),

  /** Cómo se solucionó una solicitud (modulo: 'pqrsf' | 'reintegros' | 'tutelas'). */
  obtenerSolucion: (modulo, id) => request(`/${modulo}/${id}/solucion`, { fallbackError: 'Error al cargar la solución' }),

  solucionarReintegro: (id, { mensaje, archivos = [] }) => {
    const fd = new FormData();
    fd.append('mensaje', mensaje);
    archivos.forEach((f) => fd.append('archivos', f));
    return request(`/reintegros/${id}/solucion`, { method: 'POST', body: fd, fallbackError: 'No se pudo solucionar el reintegro' });
  },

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

  // ---------------------------------------------------------------- Tutelas y entes de control
  listarTutelas: ({
    estado = 'todos',
    clase = 'todos',
    tipo = '',
    responsable = 'todos',
    sede = 'todos',
    termino = '',
    plazo = 'todos',
    page = 0,
    size = 15
  } = {}) => {
    const params = new URLSearchParams({ estado, clase, responsable, sede, termino, plazo, page, size });
    if (tipo) params.append('tipo', tipo);
    return request(`/tutelas?${params}`, { fallbackError: 'Error al cargar las tutelas' });
  },
  exportarTutelas: ({ desde, hasta, page = 0, size = 200 }) =>
    request(`/tutelas/exportar?${new URLSearchParams({ ...(desde && { desde }), ...(hasta && { hasta }), page, size })}`, {
      fallbackError: 'Error al exportar las tutelas'
    }),
  estadisticasTutelas: () => request('/tutelas/stats', { fallbackError: 'Error al cargar el resumen de tutelas' }),
  /** Tipos para filtros y formularios; los administra Configuración. */
  tiposTutela: () => request('/tutelas/tipos', { fallbackError: 'Error al cargar los tipos de tutela' }),
  obtenerTutela: (id) => request(`/tutelas/${id}`, { fallbackError: 'Error al cargar la tutela' }),
  /** Cómo quedaría la tutela de un correo o documento (no guarda nada). */
  interpretarTutela: (archivos, texto) =>
    request('/tutelas/interpretar', { method: 'POST', body: correoSubido(archivos, texto), fallbackError: 'No se pudo leer el correo.' }),
  /** `correo`: los archivos y el texto son el correo; si no, son los documentos de una escrita a mano. `esperar`: no radicarla todavía. */
  crearTutela: ({ archivos = [], texto = '', datos, correo = false, esperar = false, serie }) => {
    const fd = correoSubido(archivos, texto, datos);
    fd.append('correo', correo);
    fd.append('esperar', esperar);
    if (serie) fd.append('serie', serie);
    return request('/tutelas', { method: 'POST', body: fd, fallbackError: 'No se pudo guardar la tutela' });
  },
  esperaTutelas: (canceladas) =>
    request(`/tutelas/espera?canceladas=${canceladas}`, { fallbackError: 'Error al cargar la sala de espera' }),
  tutelasPendientes: () => request('/tutelas/espera/pendientes').then((r) => r.pendientes),
  aceptarTutela: (id, serie) =>
    request(`/tutelas/${id}/aceptar`, { method: 'POST', body: { serie: serie || null }, fallbackError: 'No se pudo radicar' }),
  cancelarTutela: (id, motivo) =>
    request(`/tutelas/${id}/cancelar`, { method: 'POST', body: { motivo }, fallbackError: 'No se pudo cancelar' }),
  devolverTutela: (id) => request(`/tutelas/${id}/devolver`, { method: 'POST', fallbackError: 'No se pudo devolver a la sala de espera' }),
  editarTutela: (id, datos) =>
    request(`/tutelas/${id}/datos`, { method: 'PUT', body: datos, fallbackError: 'No se pudieron guardar los datos' }),
  cambiarEstadoTutela: (id, estado, observacion) =>
    request(`/tutelas/${id}/estado`, { method: 'PUT', body: { estado, observacion }, fallbackError: 'Error al actualizar el estado' }),
  asignarResponsableTutela: (id, responsable) =>
    request(`/tutelas/${id}/responsable`, { method: 'PUT', body: { responsable }, fallbackError: 'Error al asignar responsable' }),
  asignarSedeTutela: (id, sede) =>
    request(`/tutelas/${id}/sede`, { method: 'PUT', body: { sede: sede || '' }, fallbackError: 'Error al asignar la sede' }),
  solucionarTutela: (id, { destino, mensaje, archivos = [] }) => {
    const fd = new FormData();
    fd.append('destino', destino);
    fd.append('mensaje', mensaje);
    archivos.forEach((f) => fd.append('archivos', f));
    return request(`/tutelas/${id}/solucion`, { method: 'POST', body: fd, fallbackError: 'No se pudo enviar la respuesta' });
  },
  registrarDescargaTutela: (id, formato) =>
    request(`/tutelas/${id}/descargas`, { method: 'POST', body: { formato }, fallbackError: 'No se pudo registrar la descarga' }),

  // Configuración → Tipos de tutela
  listarTiposTutela: () => request('/config/tipos_tutela', { fallbackError: 'Error al cargar los tipos de tutela' }),
  guardarTipoTutela: ({ id, ...tipo }) =>
    request(id ? `/config/tipos_tutela/${id}` : '/config/tipos_tutela', {
      method: id ? 'PUT' : 'POST',
      body: tipo,
      fallbackError: 'No se pudo guardar el tipo'
    }),
  eliminarTipoTutela: (id) => request(`/config/tipos_tutela/${id}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el tipo' }),

  // ---------------------------------------------------------------- Autenticación
  login: (correo, password) =>
    request('/auth/login', { method: 'POST', body: { correo, password }, auth: false, fallbackError: 'Credenciales incorrectas' }),

  solicitarRecuperacion: (correo) => request('/auth/recuperar/solicitar', { method: 'POST', body: { correo }, auth: false }),

  confirmarRecuperacion: (correo, codigo, nuevoPassword) =>
    request('/auth/recuperar/confirmar', { method: 'POST', body: { correo, codigo, nuevoPassword }, auth: false }),

  actualizarPerfil: (datos) => request('/auth/perfil', { method: 'PUT', body: datos, fallbackError: 'No se pudo actualizar el perfil' }),
  actualizarFirma: (firma) => request('/auth/perfil/firma', { method: 'PUT', body: firma, fallbackError: 'No se pudo guardar la firma' }),

  // ---------------------------------------------------------------- Campanilla
  notificaciones: () => request('/notificaciones', { fallbackError: 'Error al cargar las notificaciones' }),
  marcarNotificacionesVistas: () =>
    request('/notificaciones/vistas', { method: 'POST', fallbackError: 'Error al marcar las notificaciones como leídas' }),

  // ---------------------------------------------------------------- PQRSF (panel)
  /** Radicación manual por un funcionario: los datos del formulario público más `area`. */
  radicarPqrsfManual: (formData) =>
    request('/pqrsf/manual', { method: 'POST', body: formData, fallbackError: 'Error al radicar la solicitud' }),

  /** Radicación manual de un reintegro: los mismos campos y documentos del formulario público. */
  radicarReintegroManual: (formData) =>
    request('/reintegros/manual', { method: 'POST', body: formData, fallbackError: 'Error al radicar la solicitud de reintegro' }),

  /** Registro manual de una encuesta que respondió el paciente. */
  registrarEncuestaManual: (respuestas) =>
    request('/encuestas/manual', { method: 'POST', body: respuestas, fallbackError: 'Error al registrar la encuesta' }),

  listarPqrsf: ({ estado = 'todos', responsable = 'todos', area = 'todos', sede = 'todos', termino = '', page = 0, size = 15 } = {}) => {
    const params = new URLSearchParams({ estado, responsable, area, sede, termino, page, size });
    return request(`/pqrsf?${params}`, { fallbackError: 'Error al cargar la lista de solicitudes' });
  },

  /** Una PQRSF por su consecutivo (botón de los correos de alerta). */
  obtenerPorConsecutivo: (consecutivo) =>
    request(`/pqrsf/consulta/${encodeURIComponent(consecutivo)}`, { fallbackError: `No se pudo abrir la ${consecutivo}` }),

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

  responderPorCorreo: (id, { archivos = [], ...datos }) => {
    const fd = new FormData();
    Object.entries(datos).forEach(([clave, valor]) => fd.append(clave, valor));
    archivos.forEach((f) => fd.append('archivos', f));
    return request(`/pqrsf/${id}/respuesta`, { method: 'POST', body: fd, fallbackError: 'No se pudo enviar la respuesta' });
  },

  /** Filas de cada módulo para los reportes, sin datos personales; null en los que el usuario no puede ver. */
  datosReportes: ({ desde, hasta } = {}) =>
    request(`/reportes/datos?${new URLSearchParams({ ...(desde && { desde }), ...(hasta && { hasta }) })}`, {
      fallbackError: 'Error al cargar los reportes'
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
  /** Deja la descarga (formato: 'PDF' | 'EXCEL') en la trazabilidad. Devuelve la solicitud actualizada. */
  registrarDescarga: (id, formato) =>
    request(`/pqrsf/${id}/descargas`, { method: 'POST', body: { formato }, fallbackError: 'No se pudo registrar la descarga' }),

  // ---------------------------------------------------------------- PQRSF que llegan por correo
  listarCorreos: (rechazadas) => request(`/correos?rechazadas=${rechazadas}`, { fallbackError: 'No se pudieron cargar los correos' }),
  correosPendientes: () => request('/correos/pendientes').then((r) => r.total),
  /** Cómo quedaría la PQRSF de un correo exportado o de un documento (no guarda nada). */
  interpretarCorreo: (archivos, texto) =>
    request('/correos/interpretar', { method: 'POST', body: correoSubido(archivos, texto), fallbackError: 'No se pudo leer el archivo.' }),
  importarCorreo: (archivos, texto, datos) =>
    request('/correos/importar', {
      method: 'POST',
      body: correoSubido(archivos, texto, datos),
      fallbackError: 'No se pudo agregar el correo'
    }),
  releerCorreo: (id) => request(`/correos/${id}/releer`, { method: 'POST', fallbackError: 'No se pudo volver a leer el correo' }),
  corregirCorreo: (id, datos) =>
    request(`/correos/${id}/datos`, { method: 'PUT', body: datos, fallbackError: 'No se pudieron guardar los datos' }),
  aceptarCorreo: (id) => request(`/correos/${id}/aceptar`, { method: 'POST', fallbackError: 'No se pudo radicar el correo' }),
  /** `datos`: { motivo, asunto, mensaje } del correo que se le envía a la persona. */
  rechazarCorreo: (id, datos) =>
    request(`/correos/${id}/rechazar`, { method: 'POST', body: datos, fallbackError: 'No se pudo cancelar la solicitud' }),
  devolverCorreo: (id) => request(`/correos/${id}/devolver`, { method: 'POST', fallbackError: 'No se pudo devolver el correo' }),

  completarDatosPqrsf: (id, datos) =>
    request(`/pqrsf/${id}/datos`, { method: 'PUT', body: datos, fallbackError: 'Error al guardar los datos' }),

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
  /** Alertas del semáforo: estado del servicio y correos de ejemplo. */
  estadoAlertas: () => request('/config/alertas', { fallbackError: 'Error al consultar las alertas' }),
  probarAlertas: (correo) =>
    request('/config/alertas/prueba', { method: 'POST', body: { correo }, fallbackError: 'No se pudieron enviar los correos de prueba' }),
  /** `config`: { plazosHoras, umbralAlertaPorcentaje, laborales, jornada }. Solo aplica a las PQRSF que se radiquen después. */
  guardarConfigSla: (config) =>
    request('/config/sla', {
      method: 'PUT',
      body: config,
      fallbackError: 'No se pudieron guardar los tiempos de respuesta'
    }),

  listarConsecutivos: () => request('/config/consecutivos', { fallbackError: 'Error al cargar los consecutivos' }),
  /** `datos`: { modulo, prefijo, activo }. */
  crearConsecutivo: (datos) =>
    request('/config/consecutivos', { method: 'POST', body: datos, fallbackError: 'No se pudo crear el consecutivo' }),
  /** Los que se pueden elegir en la radicación manual. */
  consecutivosActivos: () => request('/config/consecutivos/activos', { fallbackError: 'Error al cargar los consecutivos' }),
  /** El que usan los formularios web y el correo. */
  consecutivoPrincipal: (base) =>
    request(`/config/consecutivos/${base}/principal`, { method: 'PUT', fallbackError: 'No se pudo cambiar el consecutivo principal' }),
  estadoConsecutivo: (base, activo) =>
    request(`/config/consecutivos/${base}/estado`, { method: 'PUT', body: { activo }, fallbackError: 'No se pudo cambiar el estado' }),
  eliminarConsecutivo: (base) =>
    request(`/config/consecutivos/${base}`, { method: 'DELETE', fallbackError: 'No se pudo eliminar el consecutivo' }),
  guardarConsecutivo: (base, prefijo) =>
    request(`/config/consecutivos/${base}`, {
      method: 'PUT',
      body: { prefijo },
      fallbackError: 'No se pudo guardar el consecutivo'
    }),

  /** Activa o desactiva un ítem de un catálogo: 'sedes' | 'areas' | 'cargos' | 'roles'. */
  estadoCatalogo: (catalogo, id, activo) =>
    request(`/config/${catalogo}/${id}/estado`, { method: 'PUT', body: { activo }, fallbackError: 'No se pudo cambiar el estado' }),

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
