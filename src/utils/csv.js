// Exportación CSV pensada para Excel en español (Colombia):
// separador ";", decimales con coma, BOM UTF-8 (tildes y ñ correctas) y saltos de línea CRLF.

class NumeroTexto {
  constructor(valor) {
    this.valor = String(valor ?? '').trim();
  }
}

/** Número que en Excel debe quedar como texto, con todos sus dígitos. */
export const numeroTexto = (valor) => new NumeroTexto(valor);

const celda = (v) => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v).replace('.', ',');
  // Números largos (cuentas, documentos): como texto, o Excel los muestra en notación científica y pierde ceros
  if (v instanceof NumeroTexto) return /^\d+$/.test(v.valor) ? `"=""${v.valor}"""` : celda(v.valor);
  const s = String(v);
  // Evita que Excel interprete el texto como fórmula (=, +, -, @)
  const seguro = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[";\r\n]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
};

export function descargarCSV(nombreArchivo, filas) {
  const csv = '﻿' + filas.map((f) => (f || []).map(celda).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombreArchivo });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Fecha y hora van en columnas separadas: Excel reconoce "19/11/2026 14:05" como fecha con hora y,
// con el ancho de columna por defecto, la muestra como "#######". Por separado se ven bien y siguen
// siendo fecha y hora reales (se pueden ordenar y filtrar).
const p2 = (n) => String(n).padStart(2, '0');
const aFecha = (valor) => {
  if (!valor) return null;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "19/11/2026" */
export const fechaCSV = (valor) => {
  const d = aFecha(valor);
  return d ? `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}` : '';
};

/** "14:05" */
export const horaCSV = (valor) => {
  const d = aFecha(valor);
  return d ? `${p2(d.getHours())}:${p2(d.getMinutes())}` : '';
};

export const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 1000) / 10 : 0);
