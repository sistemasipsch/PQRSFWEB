// Encuesta de satisfacción sobre la atención ambulatoria y domiciliaria (/satisfaccion).
import { TIPOS_DOCUMENTO } from './formulario';

// Los textos de las preguntas y opciones son los del formato oficial: no se deben modificar.

export const TITULO_ENCUESTA = 'Encuesta de satisfacción sobre la atención ambulatoria y domiciliaria.';

export const INTRO_ENCUESTA =
  'La IPS CLINICAL HOUSE S.A.S., realiza la presente encuesta con el objetivo de mejorar la calidad de los servicios de ' +
  'salud prestados a los pacientes y a sus familias, lo cual permitirá tomar acciones representadas en beneficio de todos.';

export const AVISO_ENCUESTA = 'Es importante diligenciar en su totalidad.';

// ---------------------------------------------------------------------------
// Listas desplegables.
// PENDIENTE: reemplazar por las listas oficiales de entidades, sedes y servicios.
// ---------------------------------------------------------------------------
/** Opción que pide escribir la entidad (campo «¿Cuál?»). */
export const ENTIDAD_OTRA = 'Otros';
export const ENTIDADES = [
  'EPS COMFAORIENTE',
  'EPS SANITAS',
  'PLAN PREMIUM SANITAS',
  'COLSANITAS',
  'ARL POSITIVA',
  'EPS SURA',
  'ARL SURA',
  'ARL SEGUROS BOLÍVAR',
  'ECOPETROL',
  'MEDPLUS MEDICINA PREPAGADA',
  'COLMÉDICA MEDICINA PREPAGADA',
  'SERVICIO PARTICULAR',
  ENTIDAD_OTRA
];
// Las sedes se gestionan en Configuración → Sedes (se cargan del servidor con useSedes).
export const SERVICIOS = [
  'PEDIATRÍA',
  'MEDICINA INTERNA',
  'MEDICINA FAMILIAR',
  'PSICOLOGÍA',
  'TERAPIA FÍSICA',
  'NUTRICIÓN Y DIETA',
  'TERAPIA RESPIRATORIA',
  'TERAPIA OCUPACIONAL',
  'VALORACIÓN CLÍNICA DE HERIDAS',
  'TERAPIA FONOAUDIOLÓGIA Y LENGUA',
  'TURNOS AUXILIAR DE ENFERMERÍA 6/8/12/24H',
  'ATENCIÓN DOMICILIARIA DE ENFERMERÍA PROFESIONAL',
  'ATENCIÓN DOMICILIARIA MEDICINA GENERAL (PROGRAMADA/PRIORITARIA)',
  'RETIRO DE PUNTO',
  'LAVADO DE OÍDO/OJO',
  'CURACIONES I-II-III-IV',
  'SUTURA EXCEPTO EN LA CARA',
  'INMOVILIZACIONES DE MS/MI',
  'DRENAJE DE ABSCESOS DE PIEL',
  'COLOCACIÓN/CAMBIO/RETIRO DE SONDA VESICAL-NASOGÁSTRICA',
  'TOMA DE PCR-ANTÍGENO COVID-19',
  'EXTRACCIÓN DE CUERPO EXTRAÑO (NARIZ - OJO - PIEL)',
  'COLOCACIÓN/CAMBIO DE COLOSTOMÍA Y OSTOMÍA',
  'ADMINISTRACIÓN DE MEDICAMENTOS - IV-MI-SC',
  'TOMA DE MUESTRAS DE CUELLO UTERINO Y GINECOLÓGICAS',
  'TOMA DE MUESTRAS DE LABORATORIO CLÍNICO',
  'IMÁGENES DIAGNÓSTICAS - NO IONIZANTES',
  'SERVICIO FARMACÉUTICO',
  'MEDICINA FÍSICA Y DEL DEPORTE',
  'SEGURIDAD Y SALUD EN EL TRABAJO',
  'FISIOTERAPIA',
  'UROLOGÍA',
  'OFTALMOLOGÍA',
  'PSIQUIATRÍA',
  'VACUNACIÓN',
  'NEUROLOGÍA',
  'NEUROPEDIATRÍA',
  'ODONTOLOGÍA GENERAL',
  'MEDICINA GENERAL',
  'MEDICINA FÍSICA Y REHABILITACIÓN (FISIATRIA)',
  'ENFERMERÍA',
  'REUMATOLOGÍA',
  'DOLOR Y CUIDADOS PALIATIVOS',
  'GINECOBSTETRICIA',
  'ORTOPEDIA Y/O TRAUMATOLOGÍA',
  'HOSPITALIZACIÓN PACIENTE CRÓNICO SIN VENTILADOR',
  'HOSPITALIZACIÓN PACIENTE CRÓNICO CON VENTILADOR',
  'HOSPITALIZACIÓN ADULTOS',
  'ARTRITIS',
  'PLAN CANGURO',
  'HIDROTERAPIA',
  'PROCEDIMIENTOS MENORES (CLÍNICA DE HERIDAS, CAMBIO DE SONDA, ETC.)'
];

const OPCIONES_ATENCION = ['muy bueno', 'bueno', 'por mejorar'];
const OPCIONES_EXPERIENCIA = ['muy buena', 'buena', 'regular', 'mala', 'muy mala'];
const OPCIONES_RECOMENDARIA = ['definitivamente si', 'probablemente si', 'probablemente no', 'definitivamente no'];

/** Preguntas de selección, en el orden del formato. `campo` es el nombre que recibe el backend. */
export const PREGUNTAS_CALIFICACION = [
  {
    campo: 'atencionAsistencial',
    texto: '¿ Como califica la atención recibida por parte del personal asistencial?',
    opciones: OPCIONES_ATENCION,
    requerido: true
  },
  {
    campo: 'atencionAsistencial2',
    texto: '¿ Como califica la atención recibida por parte del personal asistencial?',
    opciones: OPCIONES_ATENCION,
    requerido: true
  },
  {
    campo: 'canales',
    texto:
      '¿Cómo califica los canales que tiene Clinical House para acceder a los servicios de consulta medica de consulta externa, ' +
      'domiciliaria, prioritaria, telexperticia?',
    opciones: OPCIONES_ATENCION,
    requerido: false
  },
  {
    campo: 'experienciaGlobal',
    texto:
      '¿Cómo califica su experiencia global respecto a los servicios de salud que ha recibido a través de Clinical House, ' +
      'teniendo en cuenta el trato y la calidad del servicio recibido por el personal que lo atendió?',
    opciones: OPCIONES_EXPERIENCIA,
    requerido: true
  },
  {
    campo: 'recomendaria',
    texto: '¿Según su experiencia de atención, recomendaría los servicios de Clinical House a sus familiares y amigos?',
    opciones: OPCIONES_RECOMENDARIA,
    requerido: true
  }
];

export const PREGUNTA_MEJORAR =
  '¿Qué servicio le gustaría que mejoremos? ¿Por qué ? (Qué contribuyan al mejoramiento de los servicios de Clinical House)';

export const PREGUNTA_EXPECTATIVAS =
  '¿Qué espera encontrar y que más le gusta de la IPS CLINICAL HOUSE? (Atención, infraestructura entre otros';

/** Texto para mostrar una opción guardada ("probablemente si" → "Probablemente si"). */
/** Tono de cada opción en la escala (de mejor a peor), para colorear las respuestas. */
export const TONO_OPCION = {
  'muy bueno': 'excelente',
  'muy buena': 'excelente',
  'definitivamente si': 'excelente',
  bueno: 'bien',
  buena: 'bien',
  'probablemente si': 'bien',
  regular: 'medio',
  'por mejorar': 'medio',
  'probablemente no': 'bajo',
  mala: 'bajo',
  'muy mala': 'malo',
  'definitivamente no': 'malo'
};

export const etiquetaOpcion = (v) => (v ? v.charAt(0).toUpperCase() + v.slice(1) : '—');

/** Opciones que cuentan como respuesta positiva, para los indicadores del panel. */
export const POSITIVAS = {
  atencionAsistencial: ['muy bueno', 'bueno'],
  atencionAsistencial2: ['muy bueno', 'bueno'],
  canales: ['muy bueno', 'bueno'],
  experienciaGlobal: ['muy buena', 'buena'],
  recomendaria: ['definitivamente si', 'probablemente si'],
  // Encuesta de satisfacción de servicios
  atencion: ['muy buena', 'buena'],
  oportunidad: ['muy buena', 'buena'],
  canalesServicio: ['muy buena', 'buena']
};

/** Protección de datos personales (ventana de autorización, igual que en los demás formularios). */
export const SECCIONES_DATOS_ENCUESTA = [
  {
    titulo: 'Protección de datos personales',
    texto:
      'IPS Clinical House S.A.S. informa que los datos personales suministrados a través de esta encuesta serán tratados de manera ' +
      'confidencial y segura, de conformidad con la Ley 1581 de 2012 (Ley de Habeas Data) y demás normas aplicables sobre ' +
      'protección de datos personales.'
  },
  {
    titulo: 'Finalidad',
    texto:
      'La información será utilizada exclusivamente para medir la satisfacción de los usuarios y tomar acciones de mejora en la ' +
      'calidad de los servicios de salud prestados.'
  },
  {
    titulo: 'Derechos del titular',
    texto:
      'Los titulares de la información podrán ejercer sus derechos de conocer, actualizar y rectificar sus datos personales, de acuerdo ' +
      'con la normativa vigente y la Política de Tratamiento de Datos Personales de IPS Clinical House S.A.S.'
  }
];

export const TEXTO_ACEPTACION_DATOS_ENCUESTA =
  'He leído y acepto el tratamiento de mis datos personales para fines de medición de la satisfacción y mejora del servicio, ' +
  'conforme a la Ley 1581 de 2012.';

/** Radicación manual: el funcionario deja constancia de la autorización del paciente. */
export const TEXTO_CONFIRMACION_DATOS_ENCUESTA =
  'Confirmo que informé esta política al paciente y que autorizó el tratamiento de sus datos personales para fines de medición ' +
  'de la satisfacción y mejora del servicio, conforme a la Ley 1581 de 2012.';

export const crearEncuestaInicial = () => ({
  pacientePrimerApellido: '',
  pacienteSegundoApellido: '',
  pacientePrimerNombre: '',
  pacienteSegundoNombre: '',
  tipoDocumento: TIPOS_DOCUMENTO[0],
  documento: '',
  telefono: '',
  paisTel: '+57', // indicativo elegido con la bandera (se envía junto al número)
  entidad: '',
  entidadOtra: '',
  sede: '',
  servicio: '',
  profesional: '',
  atencionAsistencial: '',
  atencionAsistencial2: '',
  canales: '',
  experienciaGlobal: '',
  recomendaria: '',
  servicioMejorar: '',
  expectativas: ''
});

const OPCIONES_SERVICIO = ['muy buena', 'buena', 'por mejorar'];

/** Preguntas de la encuesta de satisfacción de servicios (la del QR de las tarjetas), que es otra encuesta. */
export const PREGUNTAS_SERVICIOS = [
  {
    campo: 'atencion',
    corta: 'Atención',
    texto: '¿Cómo califica la atención recibida por parte del personal asistencial?',
    opciones: OPCIONES_SERVICIO
  },
  {
    campo: 'oportunidad',
    corta: 'Oportunidad',
    texto: '¿Cómo califica la oportunidad en la atención recibida? (tiempos y continuidad del servicio)',
    opciones: OPCIONES_SERVICIO
  },
  {
    campo: 'canalesServicio',
    corta: 'Canales',
    texto: '¿Cómo califica los canales que tiene Clinical House para acceder a los servicios?',
    opciones: OPCIONES_SERVICIO
  },
  {
    campo: 'experienciaGlobal',
    corta: 'Experiencia global',
    texto: '¿Cómo califica su experiencia global respecto a los servicios de salud que ha recibido?',
    opciones: OPCIONES_EXPERIENCIA
  },
  {
    campo: 'recomendaria',
    corta: 'Recomendaría',
    texto: '¿Recomendaría los servicios de Clinical House a sus familiares y amigos?',
    opciones: OPCIONES_RECOMENDARIA
  }
];

/** Nombres cortos de las preguntas (en el orden del formato), para que quepan en el encabezado del PDF y del resumen. */
export const PREGUNTA_CORTA = {
  atencionAsistencial: 'Atención asistencial',
  atencionAsistencial2: 'Atención asistencial (2)',
  canales: 'Canales de acceso',
  experienciaGlobal: 'Experiencia global',
  recomendaria: 'Recomendaría'
};
