// Catálogos y textos del formulario público de Solicitud de reintegro (/reintegros)
import { hoyISO } from './formulario';
import { nombreCompleto } from '../utils/format';
import { nombreValido } from '../utils/validacion';

export const TIPOS_DOCUMENTO_REINTEGRO = [
  'Cédula de ciudadanía',
  'NIT',
  'Cédula de extranjería',
  'Pasaporte',
  'Permiso por Protección Temporal (PPT)',
  'Tarjeta de identidad'
];

export const TIPOS_CUENTA = ['Ahorros', 'Corriente'];

/** Tipo de persona de quien pagó, del tercero y del titular de la cuenta (valores que espera el backend). */
export const TIPO_PERSONA = { NATURAL: 'NATURAL', JURIDICA: 'JURIDICA' };
export const OPCIONES_TIPO_PERSONA = [
  { valor: TIPO_PERSONA.NATURAL, etiqueta: 'Persona natural' },
  { valor: TIPO_PERSONA.JURIDICA, etiqueta: 'Persona jurídica' }
];

/** Documentos soporte: `campo` es el nombre del archivo en el envío y `tipo` el código que guarda el backend. */
export const DOCUMENTOS_REINTEGRO = [
  { campo: 'docCedula', tipo: 'CEDULA', label: 'Cédula de ciudadanía', requerido: true },
  { campo: 'docRut', tipo: 'RUT', label: 'Copia del RUT del solicitante o tercero', requerido: false },
  { campo: 'docSoportePago', tipo: 'SOPORTE_PAGO', label: 'Soporte de pago legible', requerido: true },
  { campo: 'docPoder', tipo: 'PODER', label: 'Poder (en caso de apoderado)', requerido: false },
  {
    campo: 'docCertificacionBancaria',
    tipo: 'CERTIFICACION_BANCARIA',
    label: 'Certificación bancaria (no superior a 30 días)',
    requerido: true
  }
];

export const etiquetaDocumento = (tipo) =>
  ({
    CEDULA: 'Cédula de ciudadanía',
    RUT: 'RUT',
    SOPORTE_PAGO: 'Soporte de pago',
    PODER: 'Poder',
    CERTIFICACION_BANCARIA: 'Certificación bancaria',
    RESPUESTA: 'Enviado en la respuesta'
  })[tipo] ||
  tipo ||
  'Documento';

export const DOCUMENTO_REINTEGRO = {
  maxBytes: 10 * 1024 * 1024,
  extensiones: ['.pdf', '.jpg', '.jpeg', '.png']
};

export const REQUISITOS_REINTEGRO = [
  'Cédula de ciudadanía.',
  'Copia del RUT del solicitante o del tercero autorizado.',
  'Soporte de pago legible.',
  'Poder, en caso de que quien firme este documento sea un apoderado.',
  'Certificación bancaria de la persona o entidad mencionada en este documento, con una fecha de expedición no superior a treinta (30) días.'
];

/** Protección de datos personales (se muestra en la ventana de autorización, igual que en el formulario PQRSF). */
export const SECCIONES_DATOS_REINTEGRO = [
  {
    titulo: 'Protección de datos personales',
    texto:
      'IPS Clinical House S.A.S. informa a sus usuarios que los datos personales y documentos suministrados a través de este formulario ' +
      'serán tratados de manera confidencial y segura, de conformidad con la Ley 1581 de 2012 (Ley de Habeas Data) y demás normas ' +
      'aplicables sobre protección de datos personales.'
  },
  {
    titulo: 'Finalidad',
    texto:
      'La información será utilizada exclusivamente para la gestión, validación y trámite de la solicitud de reintegro, así como para ' +
      'las actividades administrativas relacionadas con esta solicitud.'
  },
  {
    titulo: 'Derechos del titular',
    texto:
      'Los titulares de la información podrán ejercer sus derechos de conocer, actualizar y rectificar sus datos personales, de acuerdo ' +
      'con la normativa vigente y la Política de Tratamiento de Datos Personales de IPS Clinical House S.A.S.'
  }
];

export const TEXTO_ACEPTACION_DATOS_REINTEGRO =
  'He leído y acepto el tratamiento de mis datos personales y documentos para la gestión de la solicitud de reintegro, ' +
  'conforme a la Ley 1581 de 2012.';

/** Radicación manual: el funcionario deja constancia de la autorización del usuario. */
export const TEXTO_CONFIRMACION_DATOS_REINTEGRO =
  'Confirmo que informé esta política al usuario y que autorizó el tratamiento de sus datos personales y documentos para la ' +
  'gestión de la solicitud de reintegro, conforme a la Ley 1581 de 2012.';

export const DECLARACION_TERMINOS =
  'El diligenciamiento y radicación del presente documento no implica para la IPS CLINICAL HOUSE S.A.S. la confirmación de que el pago ha sido realizado. ' +
  'Asimismo, autorizo a la IPS CLINICAL HOUSE S.A.S., para efectuar todas las verificaciones que considere necesarias sobre las cuentas corrientes y/o de ahorro ' +
  'indicadas en este documento, así como aquellas que estime pertinentes y que estén directamente o indirectamente relacionadas con el pago a realizar. ' +
  'Declaro que la IPS CLINICAL HOUSE S.A.S., no será responsable por los retrasos en los pagos a su cargo cuando estos sean causados por inhabilitación, ' +
  'acreditación o disponibilidad de las cuentas corrientes y/o de ahorro aquí mencionadas, o por problemas o circunstancias imputables a los titulares de ' +
  'dichas cuentas o a terceros ajenos a IPS CLINICAL HOUSE S.A.S. Declaro, además, que acepto que IPS CLINICAL HOUSE S.A.S., no se hace responsable por los ' +
  'riesgos tecnológicos asociados con las transacciones electrónicas. En caso de fallas o errores en la recepción, validación, procesamiento, distribución, ' +
  'compensación y/o liquidación de las operaciones que impidan o retrasen los pagos a su cargo, su responsabilidad se limitará a tomar las acciones correctivas ' +
  'necesarias para garantizar el pago de las sumas debidas. Así mismo, manifiesto que conozco y acepto que el valor neto de la devolución corresponderá al monto ' +
  'pagado, menos los descuentos por concepto de comisión bancaria (3%) y GMF (4 × 1.000) cuando estos sean aplicables, de conformidad con las políticas de ' +
  'devolución de la IPS CLINICAL HOUSE S.A.S. y los costos generados por la operación financiera.';

export const crearReintegroInicial = () => ({
  fechaRecepcion: hoyISO(),
  // 1. Quien realizó el pago
  pagadorTipoPersona: TIPO_PERSONA.NATURAL,
  pagadorPrimerApellido: '',
  pagadorSegundoApellido: '',
  pagadorPrimerNombre: '',
  pagadorSegundoNombre: '',
  pagadorRazonSocial: '',
  pagadorRepPrimerApellido: '',
  pagadorRepSegundoApellido: '',
  pagadorRepPrimerNombre: '',
  pagadorRepSegundoNombre: '',
  pagadorTipoDocumento: TIPOS_DOCUMENTO_REINTEGRO[0],
  pagadorNumeroDocumento: '',
  pagadorCorreo: '',
  pagadorTelefono: '',
  pagadorPaisTel: '+57', // indicativo elegido con la bandera (se envía junto al número)
  // 2. Transacción
  sede: '', // opcional: vacío = «Sin sede», la asigna el SIAU
  servicioAdquirido: '',
  numeroFactura: '',
  motivo: '',
  // 3. Tercero
  terceroTipoPersona: TIPO_PERSONA.NATURAL,
  terceroPrimerApellido: '',
  terceroSegundoApellido: '',
  terceroPrimerNombre: '',
  terceroSegundoNombre: '',
  terceroRazonSocial: '',
  terceroRepPrimerApellido: '',
  terceroRepSegundoApellido: '',
  terceroRepPrimerNombre: '',
  terceroRepSegundoNombre: '',
  terceroTipoDocumento: TIPOS_DOCUMENTO_REINTEGRO[0],
  terceroNumeroDocumento: '',
  // 4. Forma de pago
  titularTipoPersona: TIPO_PERSONA.NATURAL,
  titularPrimerApellido: '',
  titularSegundoApellido: '',
  titularPrimerNombre: '',
  titularSegundoNombre: '',
  titularRazonSocial: '',
  titularTipoDocumento: TIPOS_DOCUMENTO_REINTEGRO[0],
  titularNumeroDocumento: '',
  banco: '',
  tipoCuenta: '',
  numeroCuenta: '',
  // Aceptación
  aceptaTerminos: false
});

const esJuridica = (d, prefijo) => d[`${prefijo}TipoPersona`] === TIPO_PERSONA.JURIDICA;
const PARTES = ['PrimerApellido', 'SegundoApellido', 'PrimerNombre', 'SegundoNombre'];

/** Nombre completo (persona natural) o razón social (persona jurídica) de 'pagador', 'tercero' o 'titular'. */
export const nombrePersonaReintegro = (d, prefijo) =>
  esJuridica(d, prefijo) ? (d[`${prefijo}RazonSocial`] || '').trim() : nombreCompleto(d, prefijo);

/** Representante legal (solo personas jurídicas). */
export const representanteReintegro = (d, prefijo) => (esJuridica(d, prefijo) ? nombreCompleto(d, `${prefijo}Rep`) : '');

/** Copia de los datos sin los campos que no aplican al tipo de persona elegido (lo que se envía al backend). */
export const datosSegunTipoPersona = (d) => {
  const limpio = { ...d };
  ['pagador', 'tercero', 'titular'].forEach((p) => {
    const sobran = esJuridica(d, p) ? PARTES : ['RazonSocial', ...PARTES.map((x) => `Rep${x}`)];
    sobran.forEach((c) => {
      if (`${p}${c}` in limpio) limpio[`${p}${c}`] = '';
    });
  });
  return limpio;
};

/** ¿Se diligenció algún dato del tercero? (la sección 3 es opcional). */
export const hayTerceroReintegro = (d) => {
  const t = datosSegunTipoPersona(d);
  return ['RazonSocial', 'NumeroDocumento', ...PARTES, ...PARTES.map((p) => `Rep${p}`)].some((c) => (t[`tercero${c}`] || '').trim());
};

/** Valida el nombre por partes: devuelve el mensaje del primer problema, o null. */
const validarNombre = (d, prefijo, de) => {
  const etiquetas = { PrimerApellido: 'el primer apellido', SegundoApellido: 'el segundo apellido', PrimerNombre: 'el primer nombre' };
  for (const [parte, texto] of Object.entries(etiquetas)) {
    if (!(d[`${prefijo}${parte}`] || '').trim()) return `Ingrese ${texto} ${de}.`;
  }
  const invalida = PARTES.find((p) => (d[`${prefijo}${p}`] || '').trim() && !nombreValido(d[`${prefijo}${p}`]));
  return invalida ? `Revise el nombre ${de}: solo se permiten letras.` : null;
};

/** Valida una persona del reintegro según su tipo; `conRepresentante` si lleva representante legal (opcional). */
export const validarPersonaReintegro = (d, prefijo, de, conRepresentante) => {
  if (!esJuridica(d, prefijo)) return validarNombre(d, prefijo, de);
  if (!(d[`${prefijo}RazonSocial`] || '').trim()) return `Ingrese la razón social ${de}.`;
  const hayRep = PARTES.some((p) => (d[`${prefijo}Rep${p}`] || '').trim());
  return conRepresentante && hayRep ? validarNombre(d, `${prefijo}Rep`, `del representante legal ${de}`) : null;
};
