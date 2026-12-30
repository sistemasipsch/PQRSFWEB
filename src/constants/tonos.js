// Colores suaves de los estados, semáforos y respuestas en los archivos exportados (Excel y PDF).
import { TONO_OPCION } from './encuesta';

export const TONOS = {
  azul: { fondo: 'E3EDFD', letra: '1D4F9E' },
  verde: { fondo: 'DDF3E6', letra: '23694A' },
  ambar: { fondo: 'FDF0D5', letra: '855A15' },
  rosa: { fondo: 'F9E4E1', letra: '8C4A42' },
  lila: { fondo: 'ECE8FA', letra: '56479B' },
  gris: { fondo: 'EEF1F5', letra: '4B5563' }
};

const POR_TEXTO = {
  radicado: 'azul',
  revisado: 'lila',
  'en proceso': 'ambar',
  solucionado: 'verde',
  'en término': 'verde',
  verde: 'verde',
  'por vencer': 'ambar',
  naranja: 'ambar',
  vencida: 'rosa',
  rojo: 'rosa',
  solucionada: 'gris',
  finalizado: 'gris'
};
const POR_RESPUESTA = { excelente: 'verde', bien: 'azul', medio: 'ambar', bajo: 'rosa', malo: 'rosa' };

/** Nombre del tono que le corresponde a un texto ("Vencida" → "rosa"), o undefined. */
export const tonoDe = (texto) => {
  const t = String(texto ?? '').toLowerCase();
  return POR_TEXTO[t] || POR_RESPUESTA[TONO_OPCION[t]];
};
