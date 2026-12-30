// Tutelas y entes de control: textos y formato de los datos (los valores coinciden con TipoTutela.java y Tutela.java)

export const CLASES = [
  { value: 'TUTELA', label: 'Tutela' },
  { value: 'ENTE_CONTROL', label: 'Ente de control' }
];
export const claseLabel = (v) => CLASES.find((c) => c.value === v)?.label || '—';

export const UNIDADES = [
  { value: 'HORAS', label: 'Horas corridas' },
  { value: 'DIAS_HABILES', label: 'Días hábiles' }
];

/** Filtro de la bandeja: cuándo vencen las que faltan por responder. */
export const PLAZOS = [
  { value: 'vencidas', label: 'Vencidas' },
  { value: 'hoy', label: 'Vencen hoy' },
  { value: 'despues', label: 'Vencen después' }
];

export const EN_ESPERA = 'en espera';
export const CANCELADA = 'cancelada';

/** Módulo de su numeración (TUT-CH-00001-27). */
export const SERIE_TUTELAS = 'TUT-CH';

/** Archivos que se pueden guardar con una tutela. */
export const FORMATOS_TUTELA = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'];
export const MAX_ARCHIVOS_TUTELA = 10;
export const MAX_BYTES_TUTELA = 45 * 1024 * 1024;

/** El número del proceso judicial (23 dígitos) separado como lo escribe la Rama Judicial; los demás quedan igual. */
export const numeroProceso = (n) =>
  /^\d{23}$/.test(n || '') ? n.replace(/^(\d{5})(\d{2})(\d{2})(\d{3})(\d{4})(\d{5})(\d{2})$/, '$1-$2-$3-$4-$5-$6-$7') : n || '';

/** "3 días hábiles", "1 hora". */
export const textoTermino = (plazo, unidad) =>
  !plazo
    ? '—'
    : unidad === 'HORAS'
      ? `${plazo} hora${Number(plazo) === 1 ? '' : 's'}`
      : `${plazo} día${Number(plazo) === 1 ? '' : 's'} hábil${Number(plazo) === 1 ? '' : 'es'}`;

/** Fecha y hora de este momento para un campo datetime-local. */
export const ahoraLocal = () => new Date().toLocaleString('sv-SE').slice(0, 16).replace(' ', 'T');

const TEXTOS = [
  'radicadoExterno',
  'entidad',
  'correoEntidad',
  'accionante',
  'accionanteDocumento',
  'afectado',
  'afectadoDocumento',
  'accionado',
  'asunto',
  'descripcion',
  'observaciones',
  'sede'
];

/** Datos del servidor (o vacíos) → campos del formulario. */
export const aFormulario = (t = {}) => ({
  ...Object.fromEntries(TEXTOS.map((c) => [c, t[c] || ''])),
  tipoId: t.tipoId ? String(t.tipoId) : '',
  responsable: t.responsableAsignado || t.responsable || '',
  fechaRecepcion: t.fechaRecepcion ? t.fechaRecepcion.slice(0, 16) : ahoraLocal(),
  plazo: t.plazo ? String(t.plazo) : '',
  unidad: t.unidad || 'DIAS_HABILES',
  exacta: Boolean(t.limiteExacto),
  fechaLimite: t.limiteExacto && t.fechaLimite ? t.fechaLimite.slice(0, 16) : ''
});

/** Campos del formulario → lo que recibe el servidor. Vacío = sin dato. */
export const aDatos = (f) => ({
  ...Object.fromEntries(TEXTOS.map((c) => [c, f[c].trim() || null])),
  tipoId: f.tipoId ? Number(f.tipoId) : null,
  responsable: f.responsable || null,
  fechaRecepcion: f.fechaRecepcion || null,
  plazo: f.plazo ? Number(f.plazo) : null,
  unidad: f.unidad,
  fechaLimite: f.exacta ? f.fechaLimite || null : null
});

/** Lo que hace falta para radicarla, como [campo, nombre] (igual que Tutela.faltantes). */
export const faltantesTutela = (f, clase) => {
  const ente = clase === 'ENTE_CONTROL';
  return [
    ['tipoId', 'Tipo'],
    ['entidad', ente ? 'Ente de control' : 'Juzgado'],
    ['radicadoExterno', ente ? 'Número del oficio' : 'Número del proceso'],
    ...(ente ? [] : [['accionante', 'Accionante']])
  ].filter(([campo]) => !String(f[campo] || '').trim());
};

/** Error que impide guardar, aunque sea en la sala de espera; vacío si no hay. */
export const errorTutela = (f) => {
  if (f.exacta && !f.fechaLimite) return 'Escriba la fecha y hora límite, o desmarque esa opción.';
  if (f.exacta && f.fechaRecepcion && f.fechaLimite <= f.fechaRecepcion) return 'La fecha límite debe ser posterior a la notificación.';
  if (f.correoEntidad.trim() && !/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]{2,}$/.test(f.correoEntidad.trim()))
    return 'El correo para responder no es válido.';
  const corto = [f.accionanteDocumento, f.afectadoDocumento].some((d) => d && !/^[0-9]{3,15}$/.test(d));
  return corto ? 'Los documentos de identidad llevan solo números, entre 3 y 15.' : '';
};
