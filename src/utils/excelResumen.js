// Resumen de Reportes en Excel: una hoja con las gráficas de la página y otra con los datos de donde salen.
// Las gráficas son de Excel (no imágenes): se pueden editar y copiar a una presentación.
import { COLORES, ESTADOS, MEDIOS_RESPUESTA, NIVELES_RIESGO, SEMAFORO_GRUPOS, SLA_UMBRAL, TIPOS_SOLICITUD } from '../constants/pqrsf';
import { tonoDe } from '../constants/tonos';
import { letra, xml, zip } from './excel';
import { ANCLA_LOGO, DIBUJO, ESTILOS, HOJA, PKG, REL, TIPO, cargarLogo, celda } from './excelTablas';

const GRAFICA = `${DIBUJO}/chart`;
const COLUMNAS = 8; // ancho de la hoja de gráficas, en columnas
const FILAS_PAGINA = 50; // las que caben en una hoja A4 impresa
const PRIMERA_GRAFICA = 7;

// ---------- Datos ----------

const pct = (parte, total) => ({ valor: total ? parte / total : 0, estilo: 'porcentaje' });
const pct100 = (valor) => ({ valor: (valor ?? 0) / 100, estilo: 'porcentaje' });

/** Tablas del resumen. `grafica`: cómo se dibuja; sus series son columnas de la misma tabla. */
function armarSecciones(r, serie, periodoSerie) {
  const total = r.totalRequerimientos || 0;
  const riesgo = r.distribucionRiesgo || {};
  const estados = r.distribucionEstados || {};
  const tipos = r.distribucionTipos || {};
  const canales = r.distribucionCanales || {};
  const solicitudes = (columna) => [{ columna, color: COLORES.azul }];

  const porGrupo = (numero, titulo, encabezado, campo, lista) => ({
    titulo: `${numero}. ${titulo}`,
    columnas: [encabezado, ...SEMAFORO_GRUPOS.map((s) => s.label), 'Solicitudes', '% del total', 'Cumplimiento'],
    filas: lista
      .filter((g) => g.total > 0)
      .map((g) => [
        g[campo],
        ...SEMAFORO_GRUPOS.map((s) => g[s.clave] || 0),
        g.total,
        pct(g.total, total),
        pct100(g.cumplimientoPorcentaje)
      ]),
    grafica: { titulo, series: SEMAFORO_GRUPOS.map((s, i) => ({ columna: i + 1, color: s.color })) }
  });

  return [
    {
      titulo: '1. Indicadores generales',
      columnas: ['Indicador', 'Valor', '% del total'],
      filas: [
        ['Total de solicitudes', total, pct(total, total)],
        ['En término', r.enTerminoVerde || 0, pct(r.enTerminoVerde || 0, total)],
        ['Por vencer', r.alertaAmarillo || 0, pct(r.alertaAmarillo || 0, total)],
        ['Vencidas', r.vencidasRojo || 0, pct(r.vencidasRojo || 0, total)],
        ['Solucionadas', r.solucionados || 0, pct(r.solucionados || 0, total)],
        ['Cumplimiento SLA', pct100(r.cumplimientoPorcentaje ?? 100), ''],
        ['Antigüedad promedio (días)', r.tiempoPromedioDias ?? 0, '']
      ]
    },
    {
      titulo: `2. Radicadas vs. solucionadas (${periodoSerie})`,
      columnas: ['Fecha', 'Radicadas', 'Solucionadas'],
      filas: serie.etiquetas.map((e, i) => [e, serie.radicadas[i] || 0, serie.solucionadas[i] || 0]),
      grafica: {
        titulo: `Radicadas vs. solucionadas · ${periodoSerie}`,
        lineas: true,
        series: [
          { columna: 1, color: COLORES.azul },
          { columna: 2, color: COLORES.negro }
        ]
      }
    },
    {
      titulo: '3. Tipo de solicitud',
      columnas: ['Tipo', 'Solicitudes', '% del total', 'Nivel de riesgo'],
      filas: TIPOS_SOLICITUD.map((t) => [
        t.label,
        tipos[t.value] || 0,
        pct(tipos[t.value] || 0, total),
        NIVELES_RIESGO[t.riesgo]?.label || ''
      ]),
      grafica: { titulo: 'Tipo de solicitud', media: true, series: solicitudes(1) }
    },
    {
      titulo: `4. Nivel de riesgo y plazos vigentes (alerta desde el ${SLA_UMBRAL.porcentaje}% del plazo)`,
      columnas: ['Nivel de riesgo', 'Solicitudes', '% del total', 'Plazo (horas)', 'Tipo de horas', 'Tipos de solicitud'],
      filas: Object.entries(NIVELES_RIESGO).map(([k, v]) => [
        v.label,
        riesgo[k] || 0,
        pct(riesgo[k] || 0, total),
        v.plazoHoras,
        v.laborales ? 'Laborales' : 'Corridas',
        v.tipos
      ]),
      grafica: { titulo: 'Nivel de riesgo', media: true, series: solicitudes(1) }
    },
    {
      titulo: '5. Estado',
      columnas: ['Estado', 'Solicitudes', '% del total'],
      filas: ESTADOS.map((e) => [e.label, estados[e.value] || 0, pct(estados[e.value] || 0, total)]),
      grafica: { titulo: 'Estado de las solicitudes', media: true, series: solicitudes(1) }
    },
    {
      titulo: '6. Medio de respuesta',
      columnas: ['Medio', 'Solicitudes', '% del total'],
      filas: Object.entries(MEDIOS_RESPUESTA).map(([k, v]) => [v, canales[k] || 0, pct(canales[k] || 0, total)]),
      grafica: { titulo: 'Medio de respuesta', media: true, series: solicitudes(1) }
    },
    porGrupo(7, 'Solicitudes por sede', 'Sede', 'sede', r.reportePorSede || []),
    porGrupo(8, 'Solicitudes por área', 'Área', 'area', r.reportePorArea || []),
    {
      titulo: '9. Carga por responsable',
      columnas: ['Responsable', 'Solucionadas', 'En proceso', 'Pendientes', 'Asignadas', 'Vencidas', 'Efectividad'],
      filas: (r.reportePorResponsable || []).map((x) => [
        x.responsable,
        x.solucionadas || 0,
        x.enProceso || 0,
        x.pendientes || 0,
        x.totalAsignadas || 0,
        x.vencidas || 0,
        pct100(x.efectividadPorcentaje)
      ]),
      grafica: {
        titulo: 'Carga por responsable',
        series: [
          { columna: 1, color: COLORES.azulOscuro },
          { columna: 2, color: COLORES.azulSuave },
          { columna: 3, color: COLORES.gris }
        ]
      }
    }
  ];
}

const ESTILO_TARJETA = { azul: 'azul', verde: 'verde', ambar: 'ambar', rosa: 'rosa' };
const MAX_BARRAS = 25; // en una gráfica con más nombres no se lee ninguno; la tabla de datos los trae todos

/** Las mismas tablas y gráficas del PDF de un módulo (`seccionReporte` de pdfReporte.js), con la serie de la página. */
function armarDeModulo({ tarjetas, bloques, tablas }, serie, periodoSerie, conSolucionadas) {
  const lineas = {
    titulo: `Recibidas${conSolucionadas ? ' vs. solucionadas' : ''} (${periodoSerie})`,
    columnas: ['Fecha', 'Recibidas', ...(conSolucionadas ? ['Solucionadas'] : [])],
    filas: serie.etiquetas.map((e, i) => [e, serie.radicadas[i] || 0, ...(conSolucionadas ? [serie.solucionadas[i] || 0] : [])]),
    grafica: {
      titulo: `Recibidas${conSolucionadas ? ' vs. solucionadas' : ''} · ${periodoSerie}`,
      lineas: true,
      series: [{ columna: 1, color: COLORES.azul }, ...(conSolucionadas ? [{ columna: 2, color: COLORES.negro }] : [])]
    }
  };
  // Las de pocos nombres van de a dos por fila; primero todas ellas, para que no queden huecos
  const media = (b) => b.filas.length <= 7;
  const enOrden = [...bloques.filter(media), ...bloques.filter((b) => !media(b))];
  return {
    kpis: tarjetas.map(([nombre, valor, tono]) => [nombre, valor, ESTILO_TARJETA[tono] || 'negrita']),
    secciones: [
      lineas,
      ...enOrden.map((b) => ({
        titulo: b.titulo,
        columnas: [b.titulo, 'Cantidad', '% del total'],
        filas: b.filas.map(([nombre, n]) => [nombre, n, pct(n, b.total)]),
        grafica: b.filas.length <= MAX_BARRAS && { titulo: b.titulo, media: media(b), series: [{ columna: 1, color: COLORES.azul }] }
      })),
      ...tablas.map((t) => ({
        titulo: t.titulo,
        columnas: t.columnas.map((c) => c.titulo),
        filas: t.filas.map((f) => t.columnas.map((c) => c.valor(f)))
      }))
    ].map((s, i) => ({ ...s, titulo: `${i + 1}. ${s.titulo}` }))
  };
}

// ---------- Hojas ----------

const filaXml = (n, alto, celdas) => `<row r="${n}" ht="${alto}" customHeight="1">${celdas}</row>`;
const encabezadoHoja = (titulo, info) => filaXml(1, 28, celda(1, 1, titulo, 'titulo')) + filaXml(2, 18, celda(1, 2, info, 'info'));
const valorDe = (c) => (c?.estilo ? c.valor : c);

const hojaXml = ({ anchos, filas, combinadas = [], cortes = [], escala }) =>
  `<worksheet xmlns="${HOJA}" xmlns:r="${REL}"><sheetPr><tabColor rgb="FF2F6FD6"/>${escala ? '' : '<pageSetUpPr fitToPage="1"/>'}</sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="20" customHeight="1"/><cols>${anchos
    .map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`)
    .join('')}</cols><sheetData>${filas.join('')}</sheetData>${
    combinadas.length
      ? `<mergeCells count="${combinadas.length}">${combinadas.map((c) => `<mergeCell ref="${c}"/>`).join('')}</mergeCells>`
      : ''
  }<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.2" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" ${
    escala ? `scale="${escala}"` : 'fitToWidth="1" fitToHeight="0"'
  }/><headerFooter><oddFooter>&amp;C&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter>${
    cortes.length
      ? `<rowBreaks count="${cortes.length}" manualBreakCount="${cortes.length}">${cortes.map((f) => `<brk id="${f}" max="16383" man="1"/>`).join('')}</rowBreaks>`
      : ''
  }<drawing r:id="rId1"/></worksheet>`;

/** Escribe las tablas una debajo de otra y anota en cada sección la fila de su encabezado (`fila`). */
function hojaDatos(titulo, info, secciones) {
  const filas = [encabezadoHoja(titulo, info)];
  const combinadas = [];
  let n = 4;
  secciones.forEach((s) => {
    filas.push(filaXml(n, 22, s.columnas.map((_, i) => celda(i, n, i ? '' : s.titulo, 'grupo')).join('')));
    combinadas.push(`A${n}:${letra(s.columnas.length - 1)}${n}`);
    s.fila = n + 1;
    filas.push(filaXml(s.fila, 30, s.columnas.map((c, i) => celda(i, s.fila, c, 'encabezado')).join('')));
    s.filas.forEach((f, i) => {
      const k = s.fila + 1 + i;
      filas.push(filaXml(k, 20, f.map((c, j) => celda(j, k, valorDe(c), c?.estilo || (j === 0 && tonoDe(c)) || 'texto')).join('')));
    });
    n = s.fila + s.filas.length + 2;
  });
  return hojaXml({
    anchos: [34, 16, 16, 16, 16, 34, ...Array(Math.max(2, ...secciones.map((s) => s.columnas.length - 6))).fill(16)],
    filas,
    combinadas
  });
}

/** Ubica cada gráfica (dos por fila si son `media`) y pasa a la página siguiente las que quedarían partidas. */
function ubicar(secciones) {
  const cortes = [];
  const graficas = [];
  let fila = PRIMERA_GRAFICA;
  let inicioPagina = 1;
  let izquierda = null; // fila de la gráfica media que espera pareja
  secciones
    .filter((s) => s.grafica && s.filas.length)
    .forEach((s) => {
      const { media, lineas } = s.grafica;
      if (media && izquierda !== null) {
        graficas.push({ ...s, desde: [4, izquierda], hasta: [COLUMNAS, izquierda + 12] });
        izquierda = null;
        return;
      }
      const alto = lineas ? 14 : media ? 12 : Math.min(FILAS_PAGINA - 4, Math.max(9, 5 + Math.ceil(s.filas.length * 1.4)));
      if (fila + alto > inicioPagina + FILAS_PAGINA) {
        cortes.push(fila - 1);
        inicioPagina = fila;
      }
      graficas.push({ ...s, desde: [0, fila], hasta: [media ? 4 : COLUMNAS, fila + alto] });
      izquierda = media ? fila : null;
      fila += alto + 1;
    });
  return { graficas, cortes };
}

const kpisPqrsf = (r) => {
  const total = r.totalRequerimientos || 0;
  return [
    ['Total solicitudes', total, 'negrita'],
    ['En término', r.enTerminoVerde || 0, 'verde'],
    ['Por vencer', r.alertaAmarillo || 0, 'ambar'],
    ['Vencidas', r.vencidasRojo || 0, 'rosa'],
    ['Solucionadas', r.solucionados || 0, 'azul'],
    ['% solucionadas', total ? (r.solucionados || 0) / total : 0, 'porcentaje'],
    ['Cumplimiento SLA', (r.cumplimientoPorcentaje ?? 100) / 100, 'porcentaje'],
    ['Antigüedad promedio (días)', r.tiempoPromedioDias ?? 0, 'negrita']
  ];
};

function hojaGraficas(titulo, info, kpis, cortes) {
  return hojaXml({
    anchos: Array(COLUMNAS).fill(17),
    filas: [
      encabezadoHoja(titulo, info),
      filaXml(4, 32, kpis.map(([nombre], i) => celda(i, 4, nombre, 'encabezado')).join('')),
      filaXml(5, 30, kpis.map(([, valor, estilo], i) => celda(i, 5, valor, estilo)).join(''))
    ],
    cortes,
    escala: 70
  });
}

// ---------- Gráficas ----------

const relleno = (color) => `<a:solidFill><a:srgbClr val="${color.replace('#', '')}"/></a:solidFill>`;
const letras = (tamano, color, negrita = 0) =>
  `<a:defRPr sz="${tamano * 100}" b="${negrita}">${relleno(color)}<a:latin typeface="Arial"/></a:defRPr>`;
const textoXml = (tamano, color) =>
  `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>${letras(tamano, color)}</a:pPr><a:endParaRPr lang="es-CO"/></a:p></c:txPr>`;
const SIN_LINEA = '<a:ln><a:noFill/></a:ln>';
const ETIQUETA_OSCURA = COLORES.negro;

/** Letra blanca sobre colores oscuros y negra sobre los claros. */
const contraste = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? ETIQUETA_OSCURA : '#FFFFFF';
};

function graficaXml({ fila, columnas, filas, grafica }) {
  const { titulo, lineas, series } = grafica;
  const apilada = !lineas && series.length > 1;
  const rango = (c) => `Datos!$${letra(c)}$${fila + 1}:$${letra(c)}$${fila + filas.length}`;
  // Los valores también van dentro de la gráfica: se ve aunque Excel abra el archivo en vista protegida
  const puntos = (c) =>
    `<c:ptCount val="${filas.length}"/>${filas.map((f, i) => `<c:pt idx="${i}"><c:v>${xml(valorDe(f[c]) ?? '')}</c:v></c:pt>`).join('')}`;
  const etiquetas = (color) =>
    `<c:dLbls><c:numFmt formatCode="${apilada ? '0;;;' : '0'}" sourceLinked="0"/><c:spPr><a:noFill/>${SIN_LINEA}</c:spPr>${textoXml(9, apilada ? contraste(color) : ETIQUETA_OSCURA)}<c:dLblPos val="${apilada ? 'ctr' : 'outEnd'}"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;
  const formato = (color) =>
    lineas
      ? `<c:spPr><a:ln w="28575" cap="rnd">${relleno(color)}<a:round/></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="${filas.length <= 12 ? 7 : 3}"/><c:spPr>${relleno(color)}<a:ln w="9525">${relleno('#FFFFFF')}</a:ln></c:spPr></c:marker>`
      : `<c:spPr>${relleno(color)}<a:ln w="12700">${relleno('#FFFFFF')}</a:ln></c:spPr><c:invertIfNegative val="0"/>${etiquetas(color)}`;
  const cuerpo = series
    .map(
      ({ columna, color }, i) =>
        `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>Datos!$${letra(columna)}$${fila}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xml(columnas[columna])}</c:v></c:pt></c:strCache></c:strRef></c:tx>${formato(color)}<c:cat><c:strRef><c:f>${rango(0)}</c:f><c:strCache>${puntos(0)}</c:strCache></c:strRef></c:cat><c:val><c:numRef><c:f>${rango(columna)}</c:f><c:numCache><c:formatCode>General</c:formatCode>${puntos(columna)}</c:numCache></c:numRef></c:val>${lineas ? '<c:smooth val="0"/>' : ''}</c:ser>`
    )
    .join('');
  const ejes = '<c:axId val="1001"/><c:axId val="1002"/>';
  const trazado = lineas
    ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${cuerpo}<c:marker val="1"/>${ejes}</c:lineChart>`
    : `<c:barChart><c:barDir val="bar"/><c:grouping val="${apilada ? 'stacked' : 'clustered'}"/><c:varyColors val="0"/>${cuerpo}<c:gapWidth val="60"/>${apilada ? '<c:overlap val="100"/>' : ''}${ejes}</c:barChart>`;
  // En las barras el primer nombre va arriba y el valor se lee en cada barra, sin eje
  const ejeNombres = `<c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="${lineas ? 'minMax' : 'maxMin'}"/></c:scaling><c:delete val="0"/><c:axPos val="${lineas ? 'b' : 'l'}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525">${relleno(COLORES.grisClaro)}</a:ln></c:spPr>${textoXml(9, '#374151')}<c:crossAx val="1002"/><c:crosses val="autoZero"/><c:auto val="0"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="1"/></c:catAx>`;
  const ejeValores = `<c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="${lineas ? 0 : 1}"/><c:axPos val="${lineas ? 'l' : 'b'}"/>${lineas ? `<c:majorGridlines><c:spPr><a:ln w="6350">${relleno('#E5E7EB')}</a:ln></c:spPr></c:majorGridlines>` : ''}<c:numFmt formatCode="0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr>${SIN_LINEA}</c:spPr>${textoXml(9, COLORES.gris)}<c:crossAx val="1001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  const leyenda = series.length > 1 ? `<c:legend><c:legendPos val="t"/><c:overlay val="0"/>${textoXml(9, '#374151')}</c:legend>` : '';
  return `<c:chartSpace xmlns:c="${GRAFICA}" xmlns:a="${DIBUJO}/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr>${letras(12, COLORES.negro, 1)}</a:pPr><a:r><a:rPr lang="es-CO" sz="1200" b="1">${relleno(COLORES.negro)}<a:latin typeface="Arial"/></a:rPr><a:t>${xml(titulo)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${trazado}${ejeNombres}${ejeValores}</c:plotArea>${leyenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="zero"/></c:chart><c:spPr>${relleno('#FFFFFF')}<a:ln w="9525">${relleno('#DCE3EC')}</a:ln></c:spPr></c:chartSpace>`;
}

const MARGEN = 57150; // aire alrededor de cada gráfica
const punto = (etiqueta, [columna, fila], signo) => {
  // `hasta` apunta al borde: se retrocede una celda para poder dejar el margen por dentro
  const corrida = signo < 0 ? 1 : 0;
  const ancho = 124 * 9525;
  const alto = 20 * 12700;
  return `<xdr:${etiqueta}><xdr:col>${columna - corrida}</xdr:col><xdr:colOff>${corrida ? ancho - MARGEN : MARGEN}</xdr:colOff><xdr:row>${fila - 1 - corrida}</xdr:row><xdr:rowOff>${corrida ? alto - MARGEN : MARGEN}</xdr:rowOff></xdr:${etiqueta}>`;
};
const anclaGrafica = ({ desde, hasta, grafica }, i) =>
  `<xdr:twoCellAnchor>${punto('from', desde, 1)}${punto('to', hasta, -1)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 3}" name="Gráfica ${i + 1}" descr="${xml(grafica.titulo)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${GRAFICA}"><c:chart xmlns:c="${GRAFICA}" r:id="rId${i + 2}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
const dibujoXml = (anclas) =>
  `<xdr:wsDr xmlns:xdr="${DIBUJO}/spreadsheetDrawing" xmlns:a="${DIBUJO}/main" xmlns:r="${REL}">${anclas}</xdr:wsDr>`;

// ---------- Libro ----------

/** reporte: el de resumirPqrsf; en los demás módulos, `seccion` (seccionReporte de pdfReporte.js). serie: { etiquetas, radicadas, solucionadas } que se ve en la página. Devuelve el archivo. */
export async function excelResumen({ reporte, seccion, conSolucionadas, serie, periodoSerie, info }) {
  const logo = await cargarLogo();
  const { kpis, secciones } = seccion
    ? armarDeModulo(seccion, serie, periodoSerie, conSolucionadas)
    : { kpis: kpisPqrsf(reporte), secciones: armarSecciones(reporte, serie, periodoSerie) };
  const datos = hojaDatos('Datos del resumen', info, secciones);
  const { graficas, cortes } = ubicar(secciones);
  const ultimaFila = Math.max(PRIMERA_GRAFICA, ...graficas.map((g) => g.hasta[1]));
  const relaciones = (destinos) =>
    `<Relationships xmlns="${PKG}/relationships">${destinos.map(([tipo, destino], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${tipo}" Target="${destino}"/>`).join('')}</Relationships>`;
  const parte = (ruta, tipo) => `<Override PartName="/xl/${ruta}" ContentType="${TIPO}.${tipo}+xml"/>`;
  const imagen = ['image', '../media/logo.png'];
  const archivos = [
    [
      '[Content_Types].xml',
      `<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${parte('workbook.xml', 'spreadsheetml.sheet.main')}${parte('styles.xml', 'spreadsheetml.styles')}${[
        1, 2
      ]
        .map((i) => parte(`worksheets/sheet${i}.xml`, 'spreadsheetml.worksheet') + parte(`drawings/drawing${i}.xml`, 'drawing'))
        .join('')}${graficas.map((_, i) => parte(`charts/chart${i + 1}.xml`, 'drawingml.chart')).join('')}</Types>`
    ],
    ['_rels/.rels', relaciones([['officeDocument', 'xl/workbook.xml']])],
    [
      'xl/workbook.xml',
      `<workbook xmlns="${HOJA}" xmlns:r="${REL}"><sheets><sheet name="Gráficas" sheetId="1" r:id="rId1"/><sheet name="Datos" sheetId="2" r:id="rId2"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'Gráficas'!$A$1:$${letra(COLUMNAS - 1)}$${ultimaFila}</definedName></definedNames></workbook>`
    ],
    [
      'xl/_rels/workbook.xml.rels',
      relaciones([
        ['worksheet', 'worksheets/sheet1.xml'],
        ['worksheet', 'worksheets/sheet2.xml'],
        ['styles', 'styles.xml']
      ])
    ],
    ['xl/styles.xml', ESTILOS],
    ['xl/media/logo.png', logo],
    ['xl/worksheets/sheet1.xml', hojaGraficas(seccion?.titulo || 'Reporte SIAU', info, kpis, cortes)],
    ['xl/worksheets/sheet2.xml', datos],
    ...[1, 2].map((i) => [`xl/worksheets/_rels/sheet${i}.xml.rels`, relaciones([['drawing', `../drawings/drawing${i}.xml`]])]),
    ['xl/drawings/drawing1.xml', dibujoXml(ANCLA_LOGO + graficas.map(anclaGrafica).join(''))],
    ['xl/drawings/_rels/drawing1.xml.rels', relaciones([imagen, ...graficas.map((_, i) => ['chart', `../charts/chart${i + 1}.xml`])])],
    ['xl/drawings/drawing2.xml', dibujoXml(ANCLA_LOGO)],
    ['xl/drawings/_rels/drawing2.xml.rels', relaciones([imagen])],
    ...graficas.map((g, i) => [`xl/charts/chart${i + 1}.xml`, graficaXml(g)])
  ];
  return new Blob(zip(archivos), { type: `${TIPO}.spreadsheetml.sheet` });
}
