// Catálogos del formulario público PQRSF

export const PAISES = [
  { codigo: '+57', iso: 'co', nombre: 'Colombia' },
  { codigo: '+1', iso: 'us', nombre: 'Estados Unidos' },
  { codigo: '+34', iso: 'es', nombre: 'España' },
  { codigo: '+52', iso: 'mx', nombre: 'México' },
  { codigo: '+58', iso: 've', nombre: 'Venezuela' },
  { codigo: '+593', iso: 'ec', nombre: 'Ecuador' },
  { codigo: '+51', iso: 'pe', nombre: 'Perú' },
  { codigo: '+507', iso: 'pa', nombre: 'Panamá' },
  { codigo: '+56', iso: 'cl', nombre: 'Chile' },
  { codigo: '+54', iso: 'ar', nombre: 'Argentina' }
];

/** Tipos de documento de la encuesta de satisfacción. */
export const TIPOS_DOCUMENTO = ['Cedula Ciudadanía', 'Tarjeta de Identidad', 'Cédula de Extranjería', 'Pasaporte', 'Registro Civil'];

/** Tipos de documento de la PQRSF: los del formato PSIAU-FO-05, en su mismo orden. */
export const TIPOS_DOCUMENTO_PQRSF = [
  'Cedula Ciudadanía',
  'Tarjeta de Identidad',
  'Registro Civil',
  'Cédula de Extranjería',
  'Pasaporte',
  'Número único de identificación personal',
  'Adulto sin identificación',
  'Menor sin identificación',
  'Carnet diplomático',
  'Certificado nacido vivo',
  'Salvoconducto',
  'Permiso especial de permanencia',
  'Permiso por protección personal'
];

/** Con estos tipos la persona no tiene número de documento. */
export const sinNumeroDocumento = (tipo = '') => tipo.includes('sin identificación');

export const REGIMENES = ['Régimen Contributivo', 'Régimen Subsidiado', 'Especial', 'Particular'];

/** Tipos de población del formato PSIAU-FO-05, en su mismo orden. Las PQRSF anteriores conservan el valor que tenían. */
export const POBLACIONES = [
  'Adulto Mayor',
  'Desmovilizado',
  'LGBTIQ+',
  'Usuario con debilidad manifiesta',
  'Afrodescendientes',
  'Indígenas',
  'Mujer gestante',
  'Niños(as)',
  'Veterano de la fuerza pública',
  'Movilidad reducida',
  'Lactantes',
  'Desplazados',
  'Adolescentes',
  'Víctimas',
  'Etnia',
  'Ninguno'
];

/** Opciones A, B, C de medio de respuesta. */
export const CANALES_RESPUESTA = [
  { valor: 'A', titulo: 'Opción A: Domicilio', sub: 'Notificación física en residencia' },
  { valor: 'B', titulo: 'Opción B: Personalmente', sub: 'Teléfono y celular de contacto' },
  { valor: 'C', titulo: 'Opción C: Correo Electrónico', sub: 'Notificación digital directa' }
];

export const hoyISO = () => new Date().toISOString().split('T')[0];

/** Estado inicial del formulario. */
export const crearFormularioInicial = () => ({
  fechaRecepcion: hoyISO(),
  // Familiar / acompañante
  famPrimerApellido: '',
  famSegundoApellido: '',
  famPrimerNombre: '',
  famSegundoNombre: '',
  famTipoDocumento: TIPOS_DOCUMENTO_PQRSF[0],
  famNumeroDocumento: '',
  famPaisTel: '+57',
  famTelefono: '',
  famDireccion: '',
  // Paciente
  pacPrimerApellido: '',
  pacSegundoApellido: '',
  pacPrimerNombre: '',
  pacSegundoNombre: '',
  pacTipoDocumento: TIPOS_DOCUMENTO_PQRSF[0],
  pacNumeroDocumento: '',
  pacPaisTel: '+57',
  pacTelefono: '',
  pacEmail: '',
  pacDireccion: '',
  pacRegimen: REGIMENES[0],
  pacEntidad: '',
  pacPoblacion: '', // sin valor por defecto: hay que elegirla
  // Sede de la IPS (opcional: vacío = «Sin sede», la asigna el SIAU)
  sede: '',
  // Solicitud
  tipoPeticion: '(P) Petición',
  descripcionPeticion: '',
  // Medio de respuesta
  medioRespuesta: 'C',
  respDireccion: '',
  respBarrio: '',
  respMunicipio: '',
  respPaisCel: '+57',
  respCelular: '',
  respTelefono: '',
  respCorreo: '',
  observaciones: '',
  // Firma (imagen PNG) y C.C. de quien firma
  firma: '',
  firmaDocumento: ''
});
