// ============================================================================
// PDF de la PQRSF: el formato institucional PSIAU-FO-05, diligenciado con los datos de la solicitud.
// Se muestran todas las opciones del formato y se marca con una X la que corresponde.
// ============================================================================

import { sinNumeroDocumento } from '../constants/formulario';

// Opciones en el orden del formato impreso: valor guardado → texto impreso (si es distinto)
const DOCUMENTOS = [
  ['Cedula Ciudadanía', 'Cédula Ciudadanía'],
  ['Tarjeta de Identidad', 'Tarjeta identidad'],
  ['Registro Civil'],
  ['Cédula de Extranjería', 'Cédula Extranjería'],
  ['Pasaporte'],
  ['Número único de identificación personal', 'N° único de Id personal'],
  ['Adulto sin identificación'],
  ['Menor sin identificación'],
  ['Carnet diplomático', 'Carnet Diplomático'],
  ['Certificado nacido vivo'],
  ['Salvoconducto'],
  ['Permiso especial de permanencia', 'Per. especial de permanencia'],
  ['Permiso por protección personal']
];
const POBLACION = [
  ['Adulto Mayor'],
  ['Desmovilizado'],
  ['LGBTIQ+'],
  ['Usuario con debilidad manifiesta', 'Usuario con Debilidad manifiesta'],
  ['Afrodescendientes'],
  ['Indígenas'],
  ['Mujer gestante', 'Mujer Gestante'],
  ['Niños(as)'],
  ['Veterano de la fuerza pública'],
  ['Movilidad reducida', 'Movilidad Reducida'],
  ['Lactantes'],
  ['Desplazados'],
  ['Adolescentes'],
  ['Víctimas'],
  ['Etnia'],
  ['Ninguno']
];
const TIPOS = [['(P) Petición'], ['(Q) Queja'], ['(R) Reclamo'], ['(S) Sugerencia'], ['(F) Felicitación']];

export const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const igual = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

/** El indicativo de Colombia no se imprime; el de otros países sí. */
export const telefono = (t) => (t || '').replace(/^\+57\s*/, '');

/** '2026-12-23' o '2026-12-23T10:00:00' → '23/12/2026'. */
export const fecha = (f) => (f ? String(f).slice(0, 10).split('-').reverse().join('/') : '');

export const casilla = (texto, marcada, clase = '') =>
  `<div class="casilla ${clase}"><span>${esc(texto)}</span><i>${marcada ? 'X' : ''}</i></div>`;

/**
 * Casillas de una lista. Un valor que no está en el formato (población de solicitudes antiguas, tutelas) se agrega al final
 * ya marcado, para que el documento nunca salga sin esa información.
 */
export const casillas = (opciones, valor, clase) => {
  const lista = !valor || opciones.some(([v]) => igual(v, valor)) ? opciones : [...opciones, [valor]];
  return lista.map(([v, texto = v]) => casilla(texto, igual(v, valor), clase)).join('');
};

export const campo = (etiqueta, valor, clase = '') => `<div class="campo ${clase}"><span>${etiqueta}</span><b>${esc(valor)}</b></div>`;

export const MARQUE = '<p class="marque">(Marque con una X una única opción)</p>';

const persona = (p, q) => `
  <div class="fila nombres">
    ${campo('Primer Apellido', p[`${q}PrimerApellido`], 'arriba')}
    ${campo('Segundo Apellido', p[`${q}SegundoApellido`], 'arriba')}
    ${campo('Primer Nombre', p[`${q}PrimerNombre`], 'arriba')}
    ${campo('Segundo Nombre', p[`${q}SegundoNombre`], 'arriba')}
  </div>
  ${MARQUE}
  <div class="fila opciones">
    <strong>Tipo de documento T.D</strong>
    ${casillas(DOCUMENTOS, p[`${q}TipoDocumento`])}
    ${campo('N° T.D', sinNumeroDocumento(p[`${q}TipoDocumento`] || '') ? 'No aplica' : p[`${q}NumeroDocumento`], 'fuerte')}
  </div>
  <div class="fila contacto">
    ${campo('Dirección Domicilio', p[`${q}Direccion`])}
    ${campo('Teléfono', telefono(p[`${q}Telefono`]))}
  </div>`;

/** Cuerpo del documento con los datos de la PQRSF (`p`: la respuesta del servidor). */
export function cuerpoFormatoPqrsf(p) {
  const medio = p.medioRespuesta;
  return `
<div class="formato">
  <div class="encabezado">
    <div class="logo"><img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" /></div>
    <div class="titulo"><h1>FORMATO PETICIÓN, QUEJA, RECLAMO, SUGERENCIA O FELICITACIÓN</h1><p>PROCESO: SIAU</p></div>
    <div class="codigo"><p>Código: PSIAU-FO-05</p><p>Fecha de Aprobación:<br/>06/09/2023</p><p>Versión: 05</p></div>
  </div>

  <div class="intro">
    <p>Apreciado usuario: Para Ips Clinical House es muy importante su opinión acerca de nuestros servicios.</p>
    <p>Si tienes una petición (P), queja (Q), reclamo (R), sugerencia (S) o felicitación (F), te invitamos a diligenciar la siguiente información, que permitirá la mejora continua de los procesos y la prestación de los servicios con alta calidad.</p>
    <p>Para hacer seguimiento a su mensaje y responderlo oportunamente, le solicitamos llenar todos los campos del formato con la mayor claridad.</p>
  </div>

  <div class="fila recepcion">
    ${campo('Fecha de Recepción', fecha(p.fechaRecepcion || p.fechaRadicacion))}
    ${campo('N° de radicado', p.consecutivo, 'fuerte')}
  </div>

  <h2>1. DATOS BÁSICOS</h2>
  <h3>DATOS PERSONALES DEL FAMILIAR, CUIDADOR Y/O ACOMPAÑANTE:</h3>
  ${persona(p, 'fam')}

  <h3 class="arriba-linea">DATOS DEL PACIENTE:</h3>
  ${persona(p, 'pac')}
  <div class="fila correo">${campo('E-Mail', p.pacEmail)}</div>

  <div class="fila dos linea">
    ${campo('Régimen de afiliación al SGSSS', p.pacRegimen, 'fuerte')}
    ${campo('ENTIDAD:', p.pacEntidad, 'fuerte')}
  </div>

  <div class="linea bloque">
    ${MARQUE}
    <div class="fila opciones"><strong>Tipo de población:</strong>${casillas(POBLACION, p.pacPoblacion)}</div>
  </div>

  <div class="linea bloque">
    ${MARQUE}
    <div class="fila tipos"><strong>Seleccione:</strong>${casillas(TIPOS, p.tipoSolicitud, 'fuerte')}</div>
  </div>

  <h2>2. DESCRIPCIÓN DE LA PETICIÓN, QUEJA, RECLAMO, SUGERENCIA O FELICITACIÓN</h2>
  <div class="renglones descripcion">${esc((p.descripcion || '').trim())}</div>

  <div class="linea bloque respuesta">
    <p>Forma en la que desea recibir la respuesta a su petición. (Marque con una X una única opción)</p>
    <div class="medio">
      ${casilla('A- Domicilio', medio === 'A', 'fuerte')}
      ${campo('Dirección Completa', p.respDireccion, 'fuerte')}
      ${campo('Barrio y/o vereda', p.respBarrio, 'fuerte')}
      ${campo('Municipio', p.respMunicipio, 'fuerte segunda')}
    </div>
    <div class="medio">
      ${casilla('B- Personalmente', medio === 'B', 'fuerte')}
      ${campo('Teléfono', telefono(p.respTelefonoFijo), 'fuerte')}
      ${campo('N° celular', telefono(p.respCelular), 'fuerte')}
    </div>
    <div class="medio">
      ${casilla('C- Correo Electrónico', medio === 'C', 'fuerte')}
      ${campo('Dirección correo', medio === 'C' ? p.respCorreo || p.famEmail || p.pacEmail : '', 'fuerte ancho')}
    </div>
  </div>

  <div class="linea">
    <p class="etiqueta">Observaciones</p>
    <div class="renglones observaciones">${esc((p.observaciones || '').trim())}</div>
  </div>

  <div class="linea bloque firma">
    <span>FIRMA</span>
    <div class="trazo">${/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.firma || '') ? `<img src="${p.firma}" alt="Firma" />` : ''}</div>
    <span>C.C.</span>
    <div class="trazo">${esc(p.firmaDocumento)}</div>
  </div>
</div>`;
}

/** Hoja A4: siempre cabe en una página, porque los textos largos no agregan renglones. */
export const ESTILOS_FORMATO = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font: 7.6pt/1.3 Arial, Helvetica, sans-serif; color: #111827; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .formato { width: 100%; max-width: 190mm; margin: 0 auto; border: 1px solid #1f2937; }
  .encabezado { display: grid; grid-template-columns: 36mm 1fr 32mm; border-bottom: 1.5px solid #1f2937; text-align: center; font-weight: 700; }
  .logo { display: flex; align-items: center; justify-content: center; padding: 1mm; }
  .logo img { max-width: 30mm; max-height: 13mm; }
  .titulo { display: grid; grid-template-rows: 1fr auto; border: solid #1f2937; border-width: 0 1px; }
  .titulo h1 { display: flex; align-items: center; justify-content: center; padding: 1.5mm; font-size: 8.6pt; }
  .titulo p { padding: 1mm; border-top: 1px solid #1f2937; }
  .codigo { display: flex; flex-direction: column; font-size: 7pt; }
  .codigo p { flex: 1; padding: .8mm; }
  .codigo p + p { border-top: 1px solid #1f2937; }
  .intro { padding: 1.2mm 2.5mm; border-bottom: 1.5px solid #1f2937; font-style: italic; font-weight: 700; font-size: 7.2pt; }
  h2 { padding: .9mm; border: solid #1f2937; border-width: 1.5px 0 1px; text-align: center; font-size: 8.2pt; break-after: avoid; }
  h3 { padding: .9mm 2.5mm; border-bottom: 1.5px solid #1f2937; font-size: 7.8pt; break-after: avoid; }
  h3.arriba-linea { border-top: 1.5px solid #1f2937; }
  .linea { border-top: 1px solid #1f2937; }
  .bloque, .fila, .encabezado { break-inside: avoid; }
  .marque { padding: .8mm 2.5mm 0; font-size: 7pt; }
  .fila { display: grid; gap: 1.1mm 4mm; align-items: center; padding: 1mm 2.5mm; }
  .nombres { grid-template-columns: repeat(4, minmax(0, 1fr)); padding-bottom: 0; align-items: start; }
  .opciones { grid-template-columns: repeat(5, minmax(0, 1fr)); column-gap: 3mm; font-size: 7pt; line-height: 1.15; }
  .tipos { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .contacto { grid-template-columns: minmax(0, 2.4fr) minmax(0, 1fr); padding-top: 0; }
  .dos, .recepcion { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .correo { grid-template-columns: 95mm; justify-content: end; padding-top: 0; }
  .campo { display: flex; align-items: center; gap: 1.8mm; min-width: 0; }
  .campo.arriba { flex-direction: column; align-items: stretch; gap: .5mm; text-align: center; font-weight: 700; }
  .campo > span { white-space: nowrap; }
  .campo.fuerte > span { font-weight: 700; }
  .campo > b { flex: 1; min-width: 0; min-height: 4.4mm; padding: .35mm 1.6mm; border: 1px solid #1f2937; border-radius: 1mm;
               text-align: left; font-size: 8pt; font-weight: 400; overflow-wrap: anywhere; }
  .campo.arriba > b { flex: none; }
  .casilla { display: flex; align-items: center; justify-content: space-between; gap: 1mm; }
  .casilla.fuerte { font-weight: 700; }
  .casilla i { flex: 0 0 5.4mm; height: 3.8mm; border: 1px solid #1f2937; border-radius: .8mm; text-align: center; font: 700 8.5pt/3.5mm Arial, sans-serif; }
  .renglones { padding: 0 2.5mm; font-size: 8.4pt; line-height: 5.1mm; white-space: pre-wrap; overflow-wrap: anywhere;
               background: repeating-linear-gradient(transparent 0, transparent calc(5.1mm - .25mm), #4b5563 calc(5.1mm - .25mm), #4b5563 5.1mm);
               -webkit-box-decoration-break: clone; box-decoration-break: clone; }
  /* Renglones fijos: 5 y 2. El texto que no cabe termina en «…» (ver recortarTextos en pdf.js) */
  .descripcion { height: 25.5mm; overflow: hidden; }
  .observaciones { height: 10.2mm; overflow: hidden; }
  .etiqueta { padding: .8mm 2.5mm 0; font-weight: 700; }
  .respuesta { display: grid; gap: 1.2mm; padding: 1mm 2.5mm 1.6mm; }
  .medio { display: grid; grid-template-columns: 36mm minmax(0, 1.4fr) minmax(0, 1fr); gap: 1mm 5mm; align-items: center; }
  .segunda { grid-column: 2; }
  .ancho { grid-column: 2 / -1; }
  .firma { display: grid; grid-template-columns: auto 72mm auto 50mm; justify-content: start; gap: 1mm 3mm; align-items: end; padding: 1.4mm 2.5mm 2mm; font-weight: 700; }
  .trazo { min-height: 5mm; border-bottom: 1px solid #1f2937; font-size: 8.4pt; font-weight: 400; }
  .trazo img { display: block; max-width: 60mm; max-height: 13mm; }
`;
