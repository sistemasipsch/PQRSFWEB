// ============================================================================
// PDF de la solicitud de reintegro: misma hoja, encabezado y casillas que el formato de PQRSF
// (formatoPqrsf.js), con las secciones del formulario de reintegro.
// ============================================================================

import { DECLARACION_TERMINOS, DOCUMENTOS_REINTEGRO, TIPOS_CUENTA, TIPOS_DOCUMENTO_REINTEGRO } from '../constants/reintegro';
import { ESTILOS_FORMATO, MARQUE, campo, casilla, casillas, esc, fecha, telefono } from './formatoPqrsf';

const DOCUMENTOS = TIPOS_DOCUMENTO_REINTEGRO.map((t) => [t]);
const CUENTAS = TIPOS_CUENTA.map((t) => [t]);

const cuentaEnmascarada = (c) => (c && c.length > 4 ? `•••• ${c.slice(-4)}` : c);

/** Nombre por partes; las personas jurídicas y las solicitudes antiguas solo tienen el nombre completo. */
const nombre = (r, q) => {
  const n = r[q];
  if (n?.primerApellido || n?.primerNombre) {
    return `
  <div class="fila nombres">
    ${campo('Primer Apellido', n.primerApellido, 'arriba')}
    ${campo('Segundo Apellido', n.segundoApellido, 'arriba')}
    ${campo('Primer Nombre', n.primerNombre, 'arriba')}
    ${campo('Segundo Nombre', n.segundoNombre, 'arriba')}
  </div>`;
  }
  const etiqueta = r[`${q}TipoPersona`] === 'JURIDICA' ? 'Razón social' : 'Nombre completo';
  return `<div class="fila">${campo(etiqueta, r[`${q}Nombre`], 'fuerte')}</div>`;
};

const persona = (r, q) => {
  const tipo = r[`${q}TipoPersona`];
  const representante = r[`${q}RepresentanteLegal`];
  return `
  <div class="fila tipo-persona">
    <strong>Tipo de persona:</strong>
    ${casilla('Persona natural', tipo === 'NATURAL')}
    ${casilla('Persona jurídica', tipo === 'JURIDICA')}
  </div>
  ${nombre(r, q)}
  ${representante ? `<div class="fila">${campo('Representante legal', representante)}</div>` : ''}
  ${MARQUE}
  <div class="fila documentos">
    <strong>Tipo de documento T.D</strong>
    ${casillas(DOCUMENTOS, r[`${q}TipoDocumento`])}
    ${campo('N° T.D', r[`${q}NumeroDocumento`], 'fuerte')}
  </div>`;
};

/**
 * Cuerpo del documento (`r`: la respuesta del servidor).
 * @param cuentaCompleta false en el comprobante del ciudadano: solo se ven los últimos 4 dígitos de la cuenta.
 */
export function cuerpoFormatoReintegro(r, { cuentaCompleta }) {
  const hayTercero = Boolean(r.terceroNombre || r.terceroNumeroDocumento);
  const adjuntos = new Set((r.adjuntos || []).map((a) => a.tipoDocumento));
  return `
<div class="formato">
  <div class="encabezado">
    <div class="logo"><img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" /></div>
    <div class="titulo"><h1>FORMATO SOLICITUD DE REINTEGRO</h1><p>PROCESO: SIAU</p></div>
    <div class="codigo"><p>N° de radicado:<br/>${esc(r.consecutivo)}</p><p>Fecha de radicación:<br/>${fecha(r.fechaRadicacion)}</p></div>
  </div>

  <div class="intro">
    <p>Apreciado usuario: Una vez recibidos los documentos conforme a lo solicitado, se procederá con el trámite correspondiente.</p>
  </div>

  <div class="fila recepcion">
    ${campo('Fecha de Recepción', fecha(r.fechaRecepcion || r.fechaRadicacion))}
    ${campo('Sede', r.sede)}
  </div>

  <h2>1. DATOS DE QUIEN REALIZÓ EL PAGO</h2>
  ${persona(r, 'pagador')}
  <div class="fila contacto">
    ${campo('E-Mail', r.pagadorCorreo)}
    ${campo('Teléfono', telefono(r.pagadorTelefono))}
  </div>

  <h2>2. INFORMACIÓN DE LA TRANSACCIÓN</h2>
  <div class="fila contacto transaccion">
    ${campo('Servicio adquirido', r.servicioAdquirido, 'fuerte')}
    ${campo('N° de factura', r.numeroFactura, 'fuerte')}
  </div>
  <p class="etiqueta">Motivo del reintegro</p>
  <div class="renglones descripcion">${esc((r.motivo || '').trim())}</div>

  <h2>3. AUTORIZACIÓN DE PAGOS A TERCEROS</h2>
  ${hayTercero ? persona(r, 'tercero') : '<p class="no-aplica">No aplica: el pago no se hace a un tercero.</p>'}

  <h2>4. FORMA DE PAGO</h2>
  <p class="nota">Autorizo a la Sociedad IPS CLINICAL HOUSE S.A.S. para que este reintegro de dinero se realice por medio de transferencia electrónica a la siguiente cuenta:</p>
  <h3>DATOS DEL TITULAR DE LA CUENTA:</h3>
  ${persona(r, 'titular')}
  <div class="fila cuenta linea">
    ${campo('Entidad bancaria', r.banco, 'fuerte')}
    ${casillas(CUENTAS, r.tipoCuenta, 'fuerte')}
    ${campo('N° de cuenta', cuentaCompleta ? r.numeroCuenta : cuentaEnmascarada(r.numeroCuenta), 'fuerte')}
  </div>

  <h2>5. DOCUMENTOS ADJUNTOS</h2>
  ${
    // Al radicar, el servidor informa cuántos documentos recibió pero no cuáles
    !adjuntos.size && r.totalAdjuntos
      ? `<p class="no-aplica">Documentos recibidos con la solicitud: <strong>${r.totalAdjuntos}</strong></p>`
      : `<div class="fila soportes">${DOCUMENTOS_REINTEGRO.map((d) => casilla(d.label, adjuntos.has(d.tipo))).join('')}</div>`
  }

  <div class="linea terminos">
    <p><strong>Declaración y aceptación de términos</strong></p>
    <p>${esc(DECLARACION_TERMINOS)}</p>
  </div>
</div>`;
}

export const ESTILOS_REINTEGRO = `${ESTILOS_FORMATO}
  .fila:not([class*=' ']) { grid-template-columns: minmax(0, 1fr); }
  .tipo-persona { grid-template-columns: 30mm 34mm 34mm; column-gap: 8mm; padding-bottom: 0; }
  .documentos { grid-template-columns: repeat(4, minmax(0, 1fr)); font-size: 7pt; line-height: 1.15; }
  .transaccion { padding-top: 1mm; padding-bottom: 0; }
  .cuenta { grid-template-columns: minmax(0, 1.5fr) 18mm 20mm minmax(0, 1.4fr); }
  .soportes { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 10mm; }
  .nota, .no-aplica { padding: 1mm 2.5mm; }
  .nota { border-bottom: 1px solid #1f2937; font-style: italic; }
  .terminos { break-inside: avoid; padding: 1mm 2.5mm 1.5mm; font-size: 6.6pt; line-height: 1.25; text-align: justify; }
`;
