// Libro de Excel (.xlsx): una hoja con el resumen y una por módulo, con logo, encabezado fijo, filtros y colores suaves.
import { TONOS, tonoDe } from '../constants/tonos';
import { letra, xml, zip } from './excel';

export const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
export const PKG = 'http://schemas.openxmlformats.org/package/2006';
export const HOJA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
export const DIBUJO = 'http://schemas.openxmlformats.org/drawingml/2006';
export const TIPO = 'application/vnd.openxmlformats-officedocument';
export const LOGO = { url: '/assets/logo-clinical-house.png', ancho: 113, alto: 52 }; // px

export async function cargarLogo() {
  const respuesta = await fetch(LOGO.url);
  if (!respuesta.ok) throw new Error('No se pudo cargar el logo del documento.');
  return new Uint8Array(await respuesta.arrayBuffer());
}

const FILA_ENCABEZADO = 4;
const MAX_TEXTO = 32767; // letras que admite una celda

// ---------- Estilos ----------

const FUENTES = [
  { tamano: 10, color: '1F2937' },
  { tamano: 16, color: '0B52C7', negrita: true },
  { tamano: 9, color: '6B7280' },
  { tamano: 10, color: 'FFFFFF', negrita: true },
  { tamano: 10, color: '1F2937', negrita: true },
  ...Object.values(TONOS).map((t) => ({ tamano: 10, color: t.letra, negrita: true }))
];
const FONDOS = [null, null, '2F6FD6', 'F6F9FE', 'E3EDFD', ...Object.values(TONOS).map((t) => t.fondo)]; // los dos primeros los reserva Excel
const FORMATO = { fecha: 164, porcentaje: 165 };
const TABLA = [
  { nombre: 'encabezado', fuente: 3, fondo: 2 },
  { nombre: 'texto' },
  { nombre: 'textoPar', fondo: 3 },
  { nombre: 'fecha', formato: FORMATO.fecha },
  { nombre: 'fechaPar', formato: FORMATO.fecha, fondo: 3 },
  { nombre: 'porcentaje', formato: FORMATO.porcentaje },
  { nombre: 'grupo', fuente: 4, fondo: 4 },
  { nombre: 'negrita', fuente: 4 },
  ...Object.keys(TONOS).map((t, i) => ({ nombre: t, fuente: 5 + i, fondo: 5 + i }))
];
/** Colores de cada estilo, para dibujar la vista preliminar: { encabezado: { fondo, letra, negrita }, … }. */
export const APARIENCIA = Object.fromEntries(
  TABLA.map(({ nombre, fuente = 0, fondo = 0 }) => [
    nombre,
    { fondo: `#${FONDOS[fondo] || 'FFFFFF'}`, letra: `#${FUENTES[fuente].color}`, negrita: Boolean(FUENTES[fuente].negrita) }
  ])
);
const ESTILO = { titulo: 1, info: 2, ...Object.fromEntries(TABLA.map((t, i) => [t.nombre, i + 3])) };

const lista = (etiqueta, partes) => `<${etiqueta} count="${partes.length}">${partes.join('')}</${etiqueta}>`;
const alineada = (horizontal) =>
  `<alignment horizontal="${horizontal}" vertical="center"${horizontal === 'center' ? ' wrapText="1"' : ''}/>`;
export const ESTILOS = `<styleSheet xmlns="${HOJA}">${[
  lista('numFmts', [
    `<numFmt numFmtId="${FORMATO.fecha}" formatCode="dd/mm/yyyy\\ hh:mm"/>`,
    `<numFmt numFmtId="${FORMATO.porcentaje}" formatCode="0.0%"/>`
  ]),
  lista(
    'fonts',
    FUENTES.map((f) => `<font>${f.negrita ? '<b/>' : ''}<sz val="${f.tamano}"/><color rgb="FF${f.color}"/><name val="Arial"/></font>`)
  ),
  lista(
    'fills',
    FONDOS.map((color, i) =>
      color
        ? `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`
        : `<fill><patternFill patternType="${i ? 'gray125' : 'none'}"/></fill>`
    )
  ),
  lista('borders', [
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    `<border>${['left', 'right', 'top', 'bottom'].map((l) => `<${l} style="thin"><color rgb="FFDCE3EC"/></${l}>`).join('')}<diagonal/></border>`
  ]),
  lista('cellStyleXfs', ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>']),
  lista('cellXfs', [
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    ...[1, 2].map(
      (f) => `<xf numFmtId="0" fontId="${f}" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">${alineada('left')}</xf>`
    ),
    ...TABLA.map(
      ({ fuente = 0, fondo = 0, formato = 0 }) =>
        `<xf numFmtId="${formato}" fontId="${fuente}" fillId="${fondo}" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${alineada('center')}</xf>`
    )
  ]),
  lista('cellStyles', ['<cellStyle name="Normal" xfId="0" builtinId="0"/>'])
].join('')}</styleSheet>`;

// ---------- Hojas ----------

/** Fecha → número de serie de Excel, con la hora local. */
const serie = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / 86400000 + 25569;

export const celda = (columna, fila, valor, estilo) => {
  const inicio = `<c r="${letra(columna)}${fila}" s="${ESTILO[estilo]}"`;
  if (valor === null || valor === undefined || valor === '') return `${inicio}/>`;
  if (valor instanceof Date) return `${inicio}><v>${serie(valor)}</v></c>`;
  if (typeof valor === 'number') return `${inicio}><v>${valor}</v></c>`;
  // Como texto: conserva los ceros de los documentos y nunca se interpreta como fórmula
  return `${inicio} t="inlineStr"><is><t xml:space="preserve">${xml(String(valor).slice(0, MAX_TEXTO))}</t></is></c>`;
};

/** XML de una hoja. combinadas: [{ columna, desde, hasta }] (posiciones en `filas`). */
const hojaXml = ({ titulo, info, columnas, filas, filtros, combinadas = [], barras, horizontal, altoFila }) => {
  const primera = FILA_ENCABEZADO + 1;
  const ultima = FILA_ENCABEZADO + filas.length;
  const extra = [
    filtros && `<autoFilter ref="A${FILA_ENCABEZADO}:${letra(columnas.length - 1)}${ultima}"/>`,
    combinadas.length &&
      lista(
        'mergeCells',
        combinadas.map(
          ({ columna, desde, hasta }) => `<mergeCell ref="${letra(columna)}${primera + desde}:${letra(columna)}${primera + hasta}"/>`
        )
      ),
    barras !== undefined &&
      `<conditionalFormatting sqref="${letra(barras)}${primera}:${letra(barras)}${ultima}"><cfRule type="dataBar" priority="1"><dataBar minLength="0" maxLength="100"><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FFA9C8F7"/></dataBar></cfRule></conditionalFormatting>`
  ]
    .filter(Boolean)
    .join('');
  return `<worksheet xmlns="${HOJA}" xmlns:r="${REL}"><sheetPr><tabColor rgb="FF2F6FD6"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${FILA_ENCABEZADO}" topLeftCell="A${FILA_ENCABEZADO + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20"/><cols>${columnas
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.ancho}" customWidth="1"/>`)
    .join(
      ''
    )}</cols><sheetData><row r="1" ht="28" customHeight="1">${celda(1, 1, titulo, 'titulo')}</row><row r="2" ht="18" customHeight="1">${celda(1, 2, info, 'info')}</row><row r="3" ht="8" customHeight="1"/><row r="${FILA_ENCABEZADO}" ht="34" customHeight="1">${columnas
    .map((c, i) => celda(i, FILA_ENCABEZADO, c.titulo, 'encabezado'))
    .join('')}</row>${filas
    .map((fila, i) => {
      const n = FILA_ENCABEZADO + 1 + i;
      return `<row r="${n}"${altoFila ? ` ht="${altoFila}" customHeight="1"` : ''}>${fila.map((c, j) => celda(j, n, c.valor, c.estilo)).join('')}</row>`;
    })
    .join(
      ''
    )}</sheetData>${extra}<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.2" footer="0.3"/><pageSetup paperSize="9" orientation="${horizontal ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter><drawing r:id="rId1"/></worksheet>`;
};

function hojaRegistros({ nombre, titulo, columnas, filas }, info) {
  const celdas = filas.map((registro, i) => {
    const par = i % 2 ? 'Par' : '';
    return columnas.map((c) => {
      const valor = c.valor(registro);
      return { valor, estilo: (c.color && tonoDe(valor)) || (valor instanceof Date ? `fecha${par}` : `texto${par}`) };
    });
  });
  return { nombre, titulo, info, columnas, filas: celdas, filtros: true, horizontal: true };
}

const COLUMNAS_RESUMEN = [
  { titulo: 'Módulo', ancho: 20 },
  { titulo: 'Indicador', ancho: 30 },
  { titulo: 'Detalle', ancho: 40 },
  { titulo: 'Cantidad', ancho: 14 },
  { titulo: 'Porcentaje', ancho: 22 }
];

/** Los indicadores de cada módulo, con el módulo y el indicador en celdas combinadas y una barra en el porcentaje. */
function hojaResumen(titulo, secciones, info) {
  const filas = [];
  const combinadas = [];
  const combinar = (columna, desde) => {
    const hasta = filas.length - 1;
    if (hasta > desde) combinadas.push({ columna, desde, hasta });
  };
  secciones.forEach((s) => {
    const inicioModulo = filas.length;
    [{ titulo: 'Total de registros', total: s.filas.length, filas: [['Todos', s.filas.length]] }, ...s.bloques].forEach((b) => {
      const inicio = filas.length;
      b.filas.forEach(([detalle, cantidad]) =>
        filas.push([
          { valor: s.nombre, estilo: 'grupo' },
          { valor: b.titulo, estilo: 'negrita' },
          { valor: detalle, estilo: tonoDe(detalle) || 'texto' },
          { valor: cantidad, estilo: 'texto' },
          { valor: b.total ? cantidad / b.total : 0, estilo: 'porcentaje' }
        ])
      );
      combinar(1, inicio);
    });
    combinar(0, inicioModulo);
  });
  return { nombre: 'Resumen', titulo, info, columnas: COLUMNAS_RESUMEN, filas, combinadas, barras: 4, horizontal: false, altoFila: 21 };
}

const EMU = 9525;
/** Logo en la esquina de la hoja; su imagen es la relación rId1 del dibujo. */
export const ANCLA_LOGO = `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${4 * EMU}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${4 * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${LOGO.ancho * EMU}" cy="${LOGO.alto * EMU}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="IPS Clinical House"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${LOGO.ancho * EMU}" cy="${LOGO.alto * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
const DIBUJO_LOGO = `<xdr:wsDr xmlns:xdr="${DIBUJO}/spreadsheetDrawing" xmlns:a="${DIBUJO}/main" xmlns:r="${REL}">${ANCLA_LOGO}</xdr:wsDr>`;

/**
 * secciones: [{ nombre, titulo, columnas: [{ titulo, valor(fila), ancho, color }], filas, bloques }].
 * Devuelve { blob, libro }: el archivo y sus hojas (para la vista preliminar).
 */
export async function excelTablas(titulo, secciones, info) {
  const logo = await cargarLogo();
  const hojas = [hojaResumen(titulo, secciones, info), ...secciones.map((s) => hojaRegistros(s, info))];
  const relaciones = (destinos) =>
    `<Relationships xmlns="${PKG}/relationships">${destinos.map(([tipo, destino], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${tipo}" Target="${destino}"/>`).join('')}</Relationships>`;
  const parte = (ruta, tipo) => `<Override PartName="/xl/${ruta}" ContentType="${TIPO}.${tipo}+xml"/>`;
  const encabezadoFijo = `$${FILA_ENCABEZADO}:$${FILA_ENCABEZADO}`;
  const archivos = [
    [
      '[Content_Types].xml',
      `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${parte('workbook.xml', 'spreadsheetml.sheet.main')}${parte('styles.xml', 'spreadsheetml.styles')}${hojas
        .map((_, i) => parte(`worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet') + parte(`drawings/drawing${i + 1}.xml`, 'drawing'))
        .join('')}</Types>`
    ],
    ['_rels/.rels', relaciones([['officeDocument', 'xl/workbook.xml']])],
    [
      'xl/workbook.xml',
      `<workbook xmlns="${HOJA}" xmlns:r="${REL}"><sheets>${hojas
        .map((h, i) => `<sheet name="${h.nombre}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join('')}</sheets><definedNames>${hojas
        .map((h, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${h.nombre}'!${encabezadoFijo}</definedName>`)
        .join('')}</definedNames></workbook>`
    ],
    [
      'xl/_rels/workbook.xml.rels',
      relaciones([...hojas.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`]), ['styles', 'styles.xml']])
    ],
    ['xl/styles.xml', ESTILOS],
    ['xl/media/logo.png', logo],
    ...hojas.flatMap((h, i) => [
      [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h)],
      [`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, relaciones([['drawing', `../drawings/drawing${i + 1}.xml`]])],
      [`xl/drawings/drawing${i + 1}.xml`, DIBUJO_LOGO],
      [`xl/drawings/_rels/drawing${i + 1}.xml.rels`, relaciones([['image', '../media/logo.png']])]
    ])
  ];
  return { blob: new Blob(zip(archivos), { type: `${TIPO}.spreadsheetml.sheet` }), libro: hojas };
}
