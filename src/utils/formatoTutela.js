// PDF y Excel de una tutela o requerimiento: misma hoja y encabezado que el formato de PQRSF (formatoPqrsf.js).
import { numeroProceso } from '../constants/tutelas';
import { estadoLabel } from '../constants/pqrsf';
import { ESTILOS_FORMATO, campo, casilla, esc, fecha } from './formatoPqrsf';
import { formatearFechaHora } from './format';

/** `t`: el detalle que entrega el servidor. */
export function cuerpoFormatoTutela(t) {
  const ente = t.clase === 'ENTE_CONTROL';
  const documentos = (t.adjuntos || []).filter((a) => a.tipoDocumento !== 'RESPUESTA').map((a) => a.nombreOriginal);
  return `
<div class="formato">
  <div class="encabezado">
    <div class="logo"><img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" /></div>
    <div class="titulo"><h1>TUTELAS Y ENTES DE CONTROL</h1><p>PROCESO: SIAU</p></div>
    <div class="codigo"><p>N° de radicado:<br/>${esc(t.consecutivo)}</p><p>Fecha de radicación:<br/>${fecha(t.fechaRadicacion)}</p></div>
  </div>

  <div class="fila dos">
    ${casilla('Tutela', !ente, 'fuerte')}
    ${casilla('Ente de control', ente, 'fuerte')}
  </div>
  <div class="fila dos">
    ${campo('Tipo', t.tipo, 'fuerte')}
    ${campo('Sede', t.sede)}
  </div>

  <h2>1. ${ente ? 'ENTE DE CONTROL' : 'JUZGADO Y PROCESO'}</h2>
  <div class="fila">${campo(ente ? 'Entidad' : 'Juzgado', t.entidad, 'fuerte')}</div>
  <div class="fila">${campo(ente ? 'N° del oficio' : 'N° del proceso', numeroProceso(t.radicadoExterno), 'fuerte')}</div>
  <div class="fila">${campo('E-Mail', t.correoEntidad)}</div>

  <h2>2. PERSONAS</h2>
  <div class="fila persona">
    ${campo(ente ? 'Peticionario' : 'Accionante', t.accionante, 'fuerte')}
    ${campo('Documento', t.accionanteDocumento)}
  </div>
  <div class="fila persona">
    ${campo('Paciente', t.afectado)}
    ${campo('Documento', t.afectadoDocumento)}
  </div>
  ${ente ? '' : `<div class="fila">${campo('Accionado', t.accionado)}</div>`}

  <h2>3. TÉRMINO PARA RESPONDER</h2>
  <div class="fila dos">
    ${campo('Notificada', formatearFechaHora(t.fechaRecepcion))}
    ${campo('Término', t.termino)}
  </div>
  <div class="fila dos">
    ${campo('Vence', formatearFechaHora(t.fechaLimite), 'fuerte')}
    ${campo('Responsable', t.responsableAsignado)}
  </div>

  <h2>4. CONTENIDO</h2>
  <div class="fila">${campo('Asunto', t.asunto)}</div>
  <p class="etiqueta">${ente ? 'Qué solicita' : 'Qué pide o qué ordena'}</p>
  <div class="renglones descripcion">${esc((t.descripcion || '').trim())}</div>
  <p class="etiqueta">Observaciones</p>
  <div class="renglones observaciones">${esc((t.observaciones || '').trim())}</div>

  <h2>5. GESTIÓN</h2>
  <div class="fila dos">
    ${campo('Estado', estadoLabel(t.estado), 'fuerte')}
    ${campo('Consecutivo de respuesta', t.consecutivoRespuesta)}
  </div>
  <div class="fila">${campo('Documentos recibidos', documentos.join(', ') || 'Ninguno')}</div>
</div>`;
}

export const ESTILOS_TUTELA = `${ESTILOS_FORMATO}
  .fila:not([class*=' ']) { grid-template-columns: minmax(0, 1fr); }
  .persona { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
`;
