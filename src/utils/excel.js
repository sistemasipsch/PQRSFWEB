// ============================================================================
// Genera un libro de Excel (.xlsx) con el mismo formato del PDF, en celdas, listo para imprimir en una hoja A4.
// Un .xlsx es un ZIP con archivos XML.
// ============================================================================

import { maquetar } from './celdas';
import { conHoja } from './hoja';

const COLUMNA_PX = 10; // ancho de columna en Excel; al imprimir, la hoja se ajusta sola a su tamaño real
const EMU_PX = 9525;
const NEGRO = 'FF1F2937';

export const xml = (v) =>
  String(v)
    // Caracteres de control: Excel no abre el archivo si los encuentra
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export const letra = (i) => (i < 26 ? '' : String.fromCharCode(64 + Math.floor(i / 26))) + String.fromCharCode(65 + (i % 26));
const n = (v) => Number(v.toFixed(3));

/** Lista sin repetidos que devuelve la posición de cada elemento. */
const catalogo = (iniciales = []) => {
  const lista = [...iniciales];
  return {
    lista,
    indice: (x) => {
      const i = lista.indexOf(x);
      return i >= 0 ? i : lista.push(x) - 1;
    }
  };
};

function hojaXml({ columnas, filas, regiones, bordes }, escala, margen) {
  const fuentes = catalogo(['<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>']);
  const marcos = catalogo(['<border><left/><right/><top/><bottom/><diagonal/></border>']);
  const estilos = catalogo(['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']);

  const lado = (etiqueta, grosor) =>
    grosor ? `<${etiqueta} style="${grosor > 1.2 ? 'medium' : 'thin'}"><color rgb="${NEGRO}"/></${etiqueta}>` : `<${etiqueta}/>`;
  const marco = (b = {}) =>
    marcos.indice(
      `<border>${lado('left', b.izquierda)}${lado('right', b.derecha)}${lado('top', b.arriba)}${lado('bottom', b.abajo)}<diagonal/></border>`
    );
  const estilo = (region, borde) => {
    if (!region) return estilos.indice(`<xf numFmtId="0" fontId="0" fillId="0" borderId="${marco(borde)}" xfId="0" applyBorder="1"/>`);
    // Los textos de varios renglones van un poco más pequeños, por si Excel los reparte distinto
    const puntos = Math.round(region.tamano * 0.75 * escala * (region.varias ? 0.94 : 1) * 2) / 2;
    const fuente = fuentes.indice(
      `<font>${region.negrita ? '<b/>' : ''}${region.cursiva ? '<i/>' : ''}<sz val="${puntos}"/><color rgb="FF111827"/><name val="Arial"/><family val="2"/></font>`
    );
    const ajuste = region.varias ? 'wrapText="1"' : 'shrinkToFit="1"';
    const horizontal = region.centrado ? 'center' : 'left';
    return estilos.indice(
      `<xf numFmtId="49" fontId="${fuente}" fillId="0" borderId="${marco(borde)}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${horizontal}" vertical="center" ${ajuste}${region.sangria ? ` indent="${region.sangria}"` : ''}/></xf>`
    );
  };

  const celdas = filas.map(() => new Map());
  regiones.forEach((r) => {
    for (let f = r.f0; f < r.f1; f += 1) for (let c = r.c0; c < r.c1; c += 1) celdas[f].set(c, r);
  });
  const cuerpo = filas
    .map((alto, f) => {
      let salida = '';
      for (let c = 0; c < columnas; c += 1) {
        const region = celdas[f].get(c);
        const borde = bordes.get(`${f},${c}`);
        if (region || borde) {
          const ref = `${letra(c)}${f + 1}`;
          // Todo va como texto: conserva los ceros de los documentos y nunca se interpreta como fórmula
          salida +=
            region?.texto && region.f0 === f && region.c0 === c
              ? `<c r="${ref}" s="${estilo(region, borde)}" t="inlineStr"><is><t xml:space="preserve">${xml(region.texto)}</t></is></c>`
              : `<c r="${ref}" s="${estilo(region, borde)}"/>`;
        }
      }
      return `<row r="${f + 1}" ht="${n(alto * escala * 0.75)}" customHeight="1">${salida}</row>`;
    })
    .join('');
  const combinadas = regiones
    .filter((r) => r.f1 - r.f0 > 1 || r.c1 - r.c0 > 1)
    .map((r) => `<mergeCell ref="${letra(r.c0)}${r.f0 + 1}:${letra(r.c1 - 1)}${r.f1}"/>`);
  const pulgadas = (mm) => n(mm / 25.4);

  return {
    hoja: `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="${columnas}" width="${n(COLUMNA_PX / 7)}" customWidth="1"/></cols><sheetData>${cuerpo}</sheetData><mergeCells count="${combinadas.length}">${combinadas.join('')}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="${pulgadas(margen.lados)}" right="${pulgadas(margen.lados)}" top="${pulgadas(margen.arriba)}" bottom="${pulgadas(margen.abajo)}" header="0" footer="0"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/><drawing r:id="rId1"/></worksheet>`,
    estilos: `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${fuentes.lista.length}">${fuentes.lista.join('')}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="${marcos.lista.length}">${marcos.lista.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${estilos.lista.length}">${estilos.lista.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  };
}

/** Logo y firma, anclados a la celda donde empiezan. */
function dibujosXml({ filas, anchoColumna, imagenes }, escala) {
  const emu = (px) => Math.round(px * escala * EMU_PX);
  const anclas = imagenes.map((img, i) => {
    const col = Math.floor(img.x / anchoColumna);
    let fila = 0;
    let y = img.y;
    while (fila < filas.length - 1 && y >= filas[fila]) {
      y -= filas[fila];
      fila += 1;
    }
    return `<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>${emu(img.x - col * anchoColumna)}</xdr:colOff><xdr:row>${fila}</xdr:row><xdr:rowOff>${emu(y)}</xdr:rowOff></xdr:from><xdr:ext cx="${emu(img.ancho)}" cy="${emu(img.alto)}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Imagen ${i + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(img.ancho)}" cy="${emu(img.alto)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
  });
  return `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anclas.join('')}</xdr:wsDr>`;
}

// ---------- ZIP (sin comprimir) ----------

const TABLA_CRC = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLA_CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
/** Números en little-endian: [[valor, bytes], …]. */
const binario = (campos) => {
  const vista = new DataView(new ArrayBuffer(campos.reduce((s, [, t]) => s + t, 0)));
  let p = 0;
  campos.forEach(([v, t]) => {
    if (t === 2) vista.setUint16(p, v, true);
    else vista.setUint32(p, v, true);
    p += t;
  });
  return new Uint8Array(vista.buffer);
};

export function zip(archivos) {
  const locales = [];
  const indice = [];
  let posicion = 0;
  archivos.forEach(([ruta, contenido]) => {
    const codificar = (t) => new TextEncoder().encode(t);
    const nombre = codificar(ruta);
    const datos =
      typeof contenido === 'string' ? codificar(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${contenido}`) : contenido;
    // versión, marcas, método (0 = sin comprimir), hora, fecha (1/1/1980), CRC, tamaños, largo del nombre, extra
    const comun = [[20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(datos), 4], [datos.length, 4], [datos.length, 4], [nombre.length, 2], [0, 2]]; // prettier-ignore
    const cabecera = binario([[0x04034b50, 4], ...comun]);
    locales.push(cabecera, nombre, datos);
    indice.push(binario([[0x02014b50, 4], [20, 2], ...comun, [0, 2], [0, 2], [0, 2], [0, 4], [posicion, 4]]), nombre);
    posicion += cabecera.length + nombre.length + datos.length;
  });
  const largo = indice.reduce((s, x) => s + x.length, 0);
  const cuantos = archivos.length;
  return [...locales, ...indice, binario([[0x06054b50, 4], [0, 2], [0, 2], [cuantos, 2], [cuantos, 2], [largo, 4], [posicion, 4], [0, 2]])]; // prettier-ignore
}

function escribirExcel(maqueta, margen) {
  const escala = COLUMNA_PX / maqueta.anchoColumna;
  const { hoja, estilos } = hojaXml(maqueta, escala, margen);
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const PKG = 'http://schemas.openxmlformats.org/package/2006';
  const TIPO = 'application/vnd.openxmlformats-officedocument';
  const relaciones = (lista) =>
    `<Relationships xmlns="${PKG}/relationships">${lista.map(([tipo, destino], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${tipo}" Target="${destino}"/>`).join('')}</Relationships>`;
  const parte = (ruta, tipo) => `<Override PartName="/xl/${ruta}" ContentType="${TIPO}.${tipo}+xml"/>`;
  const area = `Formato!$A$1:$${letra(maqueta.columnas - 1)}$${maqueta.filas.length}`;
  const imagenes = maqueta.imagenes.map(({ src }, i) => [
    `xl/media/imagen${i + 1}.png`,
    Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  ]);

  const archivos = [
    [
      '[Content_Types].xml',
      `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${parte('workbook.xml', 'spreadsheetml.sheet.main')}${parte('styles.xml', 'spreadsheetml.styles')}${parte('worksheets/sheet1.xml', 'spreadsheetml.worksheet')}${parte('drawings/drawing1.xml', 'drawing')}</Types>`
    ],
    ['_rels/.rels', relaciones([['officeDocument', 'xl/workbook.xml']])],
    [
      'xl/workbook.xml',
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><sheets><sheet name="Formato" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">${area}</definedName></definedNames></workbook>`
    ],
    ['xl/_rels/workbook.xml.rels', relaciones([['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']])], // prettier-ignore
    ['xl/styles.xml', estilos],
    ['xl/worksheets/sheet1.xml', hoja],
    ['xl/worksheets/_rels/sheet1.xml.rels', relaciones([['drawing', '../drawings/drawing1.xml']])],
    ['xl/drawings/drawing1.xml', dibujosXml(maqueta, escala)],
    ['xl/drawings/_rels/drawing1.xml.rels', relaciones(imagenes.map((_, i) => ['image', `../media/imagen${i + 1}.png`]))],
    ...imagenes
  ];
  return new Blob(zip(archivos), { type: `${TIPO}.spreadsheetml.sheet` });
}

/** Genera `<nombre>.xlsx`. Devuelve { tipo, nombre, blob, maqueta, margen, recortado }. */
export const generarExcel = (hoja) =>
  conHoja(hoja, ({ doc, ancho }) => {
    const maqueta = maquetar(doc, ancho);
    return { tipo: 'excel', nombre: `${hoja.nombre}.xlsx`, blob: escribirExcel(maqueta, hoja.margen), maqueta };
  });
