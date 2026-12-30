// Documentos institucionales. El PDF y el Excel salen de la misma hoja, así que siempre tienen el mismo formato.
import { ESTILOS_FORMATO, cuerpoFormatoPqrsf } from './formatoPqrsf';
import { ESTILOS_REINTEGRO, cuerpoFormatoReintegro } from './formatoReintegro';
import { ESTILOS_TUTELA, cuerpoFormatoTutela } from './formatoTutela';
import { generarExcel } from './excel';
import { generarPdf } from './pdf';

/** Márgenes de la hoja institucional, en milímetros. */
const MARGEN = { arriba: 6, abajo: 6, lados: 10 };

/** PQRSF en el formato PSIAU-FO-05. */
const hojaPqrsf = (p) => ({ nombre: p.consecutivo, cuerpo: cuerpoFormatoPqrsf(p), estilos: ESTILOS_FORMATO, margen: MARGEN });
export const pdfPqrsf = (p) => generarPdf(hojaPqrsf(p));
export const excelPqrsf = (p) => generarExcel(hojaPqrsf(p));

/** Solicitud de reintegro. La cuenta sale completa solo en el panel. */
const hojaReintegro = (r, cuentaCompleta) => ({
  nombre: r.consecutivo,
  cuerpo: cuerpoFormatoReintegro(r, { cuentaCompleta }),
  estilos: ESTILOS_REINTEGRO,
  margen: MARGEN
});
export const pdfReintegro = (r) => generarPdf(hojaReintegro(r, true));
export const excelReintegro = (r) => generarExcel(hojaReintegro(r, true));
/** Tutela o requerimiento de un ente de control. */
const hojaTutela = (t) => ({ nombre: t.consecutivo, cuerpo: cuerpoFormatoTutela(t), estilos: ESTILOS_TUTELA, margen: MARGEN });
export const pdfTutela = (t) => generarPdf(hojaTutela(t));
export const excelTutela = (t) => generarExcel(hojaTutela(t));

export const pdfComprobanteReintegro = (r) => generarPdf(hojaReintegro(r, false));
