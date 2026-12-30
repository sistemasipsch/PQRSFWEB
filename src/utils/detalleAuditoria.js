/**
 * Convierte el detalle guardado en la auditoría (JSON) en líneas legibles para el panel:
 *  - { etiqueta, antes, despues }  → cambio realizado («Campo: antes → después»)
 *  - { etiqueta, valor }           → dato de la acción
 */

/** Pares «antes / después» que guardan las acciones de PQRSF y reintegros. */
const PARES = [
  ['estadoAnterior', 'nuevoEstado', 'Estado'],
  ['responsableAnterior', 'nuevoResponsable', 'Responsable'],
  ['areaAnterior', 'nuevaArea', 'Área']
];

const ETIQUETAS = {
  consecutivo: 'Radicado',
  nuevas: 'Respuestas nuevas',
  repetidas: 'Ya estaban',
  omitidas: 'Vacías, no cargadas',
  periodo: 'Periodo',
  filtros: 'Filtros',
  consecutivoRespuesta: 'Consecutivo de respuesta',
  entidad: 'Entidad',
  radicadoExterno: 'Proceso u oficio',
  copia: 'Con copia a',
  asunto: 'Asunto',
  archivos: 'Archivos',
  paciente: 'Paciente',
  documento: 'Documento',
  tipo: 'Tipo',
  adjuntos: 'Adjuntos',
  destino: 'Enviado a',
  marcarSolucionado: 'Marcada como solucionada',
  observacion: 'Observación',
  motivo: 'Motivo',
  mensaje: 'Mensaje',
  rol: 'Rol',
  nombre: 'Nombre',
  usuario: 'Usuario',
  nuevoUsuario: 'Usuario creado',
  usuarioEliminado: 'Usuario eliminado',
  solicitudesReasignadas: 'Solicitudes reasignadas',
  nuevoEstadoActivo: 'Cuenta',
  autorizadoPor: 'Autorizado por',
  radicadoPor: 'Radicado por',
  areaAsignadaPor: 'Área asignada por',
  correoIndicado: 'Correo indicado',
  superAdminIndicado: 'Super Admin indicado',
  titulo: 'Nombre',
  formulario: 'Formulario',
  ancho: 'Tamaño en pantalla',
  archivo: 'Archivo',
  tamanoKB: 'Tamaño (KB)',
  activo: 'Activo',
  area: 'Área',
  cargo: 'Cargo',
  permisos: 'Permisos',
  sede: 'Sede',
  servicio: 'Servicio',
  telefono: 'Teléfono',
  camposModificados: 'Campos modificados',
  accion: 'Acción',
  SIMPLE: 'Plazo simple (horas)',
  PRIORIZADO: 'Plazo priorizado (horas)',
  VITAL: 'Plazo vital (horas)',
  umbralAlerta: 'Umbral de alerta (%)'
};

/** Datos técnicos que no aportan al lector. */
const OCULTOS = new Set(['smtp']);

const VALORES = {
  nuevoEstadoActivo: (v) => (v ? 'Activada' : 'Desactivada'),
  rol: (v) => ({ SUPER_ADMIN: 'Super Administrador', JEFE_SIAU: 'Jefe SIAU', FUNCIONARIO_SIAU: 'Funcionario SIAU' })[v] || v
};

const humanizar = (clave) =>
  clave
    .replace(/_/g, ' ')
    .replace(/([a-záéíóú])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

/** Texto de un valor: Sí/No, (vacío), listas separadas por coma. */
export const textoValor = (v) => {
  if (v === null || v === undefined || v === '') return '(vacío)';
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** Registros antiguos de reintegros guardaban el cambio como { de, a }: qué campo cambió depende de la acción. */
const CAMPO_DE_A = { CAMBIO_ESTADO: 'Estado', ASIGNACION_RESPONSABLE: 'Responsable', ASIGNACION_AREA: 'Área' };

/** @returns {Array<{etiqueta: string, antes?: any, despues?: any, valor?: any, esCambio: boolean}>} */
export function detalleAuditoria(detalles, accion) {
  if (!detalles) return [];
  let obj;
  try {
    obj = JSON.parse(detalles);
  } catch {
    return [{ etiqueta: 'Detalle', valor: detalles, esCambio: false }];
  }
  if (!obj || typeof obj !== 'object') return [{ etiqueta: 'Detalle', valor: String(detalles), esCambio: false }];

  const lineas = [];
  const usados = new Set();

  // 1. Cambios registrados como { cambios: { Campo: { antes, despues } } }
  if (obj.cambios && typeof obj.cambios === 'object') {
    Object.entries(obj.cambios).forEach(([campo, c]) =>
      lineas.push({ etiqueta: campo, antes: c?.antes ?? null, despues: c?.despues ?? null, esCambio: true })
    );
    usados.add('cambios');
  }

  // 2. Pares clásicos (estado, responsable, área)
  PARES.forEach(([a, d, etiqueta]) => {
    if (a in obj || d in obj) {
      lineas.push({ etiqueta, antes: obj[a] ?? null, despues: obj[d] ?? null, esCambio: true });
      usados.add(a);
      usados.add(d);
    }
  });

  if ('de' in obj && 'a' in obj) {
    lineas.push({ etiqueta: CAMPO_DE_A[accion] || 'Cambio', antes: obj.de ?? null, despues: obj.a ?? null, esCambio: true });
    usados.add('de');
    usados.add('a');
  }

  // 3. Demás datos de la acción
  Object.entries(obj).forEach(([k, v]) => {
    if (usados.has(k) || OCULTOS.has(k)) return;
    const formato = VALORES[k];
    lineas.push({ etiqueta: ETIQUETAS[k] || humanizar(k), valor: formato ? formato(v) : v, esCambio: false });
  });

  return lineas;
}
