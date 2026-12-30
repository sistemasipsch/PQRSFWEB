// Utilidades de formato (fechas, tamaños, nombres)

export const formatearFecha = (valor, opciones = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-CO', opciones);
};

export const formatearFechaHora = (valor) => {
  if (!valor) return '—';
  const d = new Date(valor);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** Tiempo transcurrido desde una fecha: "Hace 2d 5h". */
export const tiempoDesde = (valor) => {
  const min = Math.max(0, Math.floor((Date.now() - new Date(valor).getTime()) / 60000));
  if (!Number.isFinite(min)) return '—';
  if (min >= 1440) return `Hace ${Math.floor(min / 1440)}d ${Math.floor((min % 1440) / 60)}h`;
  if (min >= 60) return `Hace ${Math.floor(min / 60)}h ${min % 60}m`;
  return `Hace ${min}m`;
};

export const formatearBytes = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const primerNombre = (nombre = '') => {
  const limpio = nombre.replace(/^(dra?\.|lic\.|ing\.|sr\.|sra\.)\s*/i, '').trim();
  return limpio.split(/\s+/)[0] || nombre;
};

export const iniciales = (nombre = '') =>
  nombre
    .replace(/^(dra?\.|lic\.|ing\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'U';

/** 0.1667 → "16,7%" */
export const textoPorcentaje = (v) => `${String(Math.round(v * 1000) / 10).replace('.', ',')}%`;

/** Nombre completo a partir de las partes de un formulario: nombreCompleto(datos, 'titular'). */
export const nombreCompleto = (datos, prefijo) =>
  ['PrimerNombre', 'SegundoNombre', 'PrimerApellido', 'SegundoApellido']
    .map((p) => (datos?.[`${prefijo}${p}`] || '').trim())
    .filter(Boolean)
    .join(' ');

export const nombrePaciente = (p) => [p?.pacPrimerNombre, p?.pacPrimerApellido].filter(Boolean).join(' ') || '—';

export const saludoSegunHora = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
};

/** Lo que queda en un dato obligatorio que no venía en el correo. */
export const NO_INFORMADO = 'No informado';

export const sinInformar = (v) => typeof v === 'string' && v.toLowerCase() === NO_INFORMADO.toLowerCase();

/** Cuántos datos le faltan a una PQRSF recibida por correo. */
export const datosFaltantes = (p) => (p.origen === 'CORREO' ? Object.values(p).filter(sinInformar).length : 0);

/** De dónde llegó una solicitud. */
export const nombreOrigen = (x) =>
  x.enteControl
    ? `Ente de control${x.origen === 'CORREO' ? ' por correo' : ''}`
    : { MANUAL: 'Radicación manual', CORREO: 'Correo electrónico' }[x.origen] || 'Formulario web';

/** Quién radicó y quién asignó el área de una PQRSF, como pares [etiqueta, valor] (detalle y PDF). */
export const filasAutoria = (p) => {
  const persona = (nombre, correo) => (nombre && nombre !== correo ? `${nombre} (${correo})` : correo);
  const manual = p.origen === 'MANUAL';
  return [
    ['Origen', manual ? 'Radicación manual en el panel' : nombreOrigen(p)],
    p.enteControl && ['Ente de control', p.enteControl],
    [
      'Radicada por',
      manual
        ? persona(p.radicadoPorNombre, p.radicadoPor)
        : p.origen === 'CORREO'
          ? `Automática, del correo de ${p.famEmail}`
          : 'El ciudadano'
    ],
    ['Sede', p.sede || 'Sin sede'],
    ['Área', p.area || 'Sin área'],
    p.area &&
      p.areaAsignadaPor && [
        'Asignada por',
        `${persona(p.areaAsignadaPorNombre, p.areaAsignadaPor)} · ${formatearFechaHora(p.fechaAsignacionArea)}`
      ]
  ].filter(Boolean);
};
