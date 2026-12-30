// PDF en A4 horizontal: por cada módulo, una hoja con sus cifras y luego la tabla con todos los registros.
// Se escribe como texto (no como imagen, a diferencia de pdf.js): pesa poco aunque tenga cientos de registros.
import { TONOS, tonoDe } from '../constants/tonos';
import { textoPorcentaje } from './format';
import { hexadecimal, utf16 } from './pdf';

const HOJA = { ancho: 842, alto: 595, margen: 28 }; // puntos
const UTIL = HOJA.ancho - HOJA.margen * 2;
const PIE = HOJA.margen + 14; // hasta dónde bajan las filas
const LETRA = 7;
const RENGLON = 8.6;
const RELLENO = 4;
const MAX_RENGLONES = 8;
const COLOR = { azul: '2F6FD6', titulo: '0B52C7', texto: '1F2937', gris: '6B7280', linea: 'DCE3EC', par: 'F6F9FE', pista: 'EDF1F7' };
/** Barras del resumen: un poco más intensas que el fondo suave de cada tono. */
const BARRA = { azul: '7FAAF0', verde: '86CFA6', ambar: 'F0C678', rosa: 'E5A79F', lila: 'B3A7E8', gris: 'B4BECB' };
const BLOQUE = { separacion: 22, titulo: 20, fila: 15, maxFilas: 14 }; // indicadores del resumen, en dos columnas
const LOGO = { url: '/assets/logo-clinical-house.png', alto: 34 };

const n = (v) => Number(v.toFixed(2));
/** 'FF8000' → '1 0.502 0' (color del PDF). */
const rgb = (hex) => [0, 2, 4].map((i) => Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3))).join(' ');
const p2 = (v) => String(v).padStart(2, '0');
const comoTexto = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return `${p2(v.getDate())}/${p2(v.getMonth() + 1)}/${v.getFullYear()} ${p2(v.getHours())}:${p2(v.getMinutes())}`;
  return String(v).normalize('NFC').replace(/\s+/g, ' ').trim();
};

/** Mide con Arial, que tiene los mismos anchos de la Helvetica del PDF. */
const crearMedidor = () => {
  const ctx = document.createElement('canvas').getContext('2d');
  return (texto, tamano, negrita) => {
    ctx.font = `${negrita ? 'bold ' : ''}100px Arial, Helvetica, sans-serif`;
    return (ctx.measureText(texto).width * tamano) / 100;
  };
};

/** Reparte un texto en renglones; parte las palabras que no caben (correos largos) y corta los textos muy extensos. */
function repartir(texto, ancho, medir) {
  const renglones = [];
  let actual = '';
  for (let palabra of texto.split(' ')) {
    if (actual && medir(`${actual} ${palabra}`) <= ancho) {
      actual += ` ${palabra}`;
      continue;
    }
    if (actual) renglones.push(actual);
    while (palabra.length > 1 && medir(palabra) > ancho) {
      let corte = palabra.length - 1;
      while (corte > 1 && medir(palabra.slice(0, corte)) > ancho) corte -= 1;
      renglones.push(palabra.slice(0, corte));
      palabra = palabra.slice(corte);
    }
    actual = palabra;
  }
  if (actual) renglones.push(actual);
  if (renglones.length <= MAX_RENGLONES) return renglones;
  let ultimo = renglones[MAX_RENGLONES - 1];
  while (ultimo && medir(`${ultimo}…`) > ancho) ultimo = ultimo.slice(0, -1);
  return [...renglones.slice(0, MAX_RENGLONES - 1), `${ultimo}…`];
}

async function cargarLogo() {
  const img = new Image();
  img.src = LOGO.url;
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = img.naturalWidth;
  lienzo.height = img.naturalHeight;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.95));
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), ancho: lienzo.width, alto: lienzo.height };
}

function escribir(titulo, paginas, logo) {
  const partes = [];
  const posiciones = [];
  let largo = 0;
  const agregar = (trozo) => {
    const bytes = typeof trozo === 'string' ? new TextEncoder().encode(trozo) : trozo;
    partes.push(bytes);
    largo += bytes.length;
  };
  const objeto = (num, diccionario, flujo) => {
    posiciones[num] = largo;
    agregar(`${num} 0 obj\n<<${diccionario}${flujo ? `/Length ${flujo.length}` : ''}>>\n`);
    if (flujo) {
      agregar('stream\n');
      agregar(flujo);
      agregar('\nendstream\n');
    }
    agregar('endobj\n');
  };
  agregar('%PDF-1.4\n');
  agregar(new Uint8Array([37, 226, 227, 207, 211, 10])); // marca de archivo binario
  objeto(1, '/Type/Catalog/Pages 2 0 R/Lang(es-CO)');
  objeto(2, `/Type/Pages/Count ${paginas.length}/Kids[${paginas.map((_, i) => `${7 + i * 2} 0 R`).join(' ')}]`);
  objeto(3, '/Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding');
  objeto(4, '/Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding');
  objeto(
    5,
    `/Type/XObject/Subtype/Image/Width ${logo.ancho}/Height ${logo.alto}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,
    logo.jpeg
  );
  objeto(6, `/Title ${utf16(titulo)}/Producer(SIAU IPS Clinical House)`);
  paginas.forEach((contenido, i) => {
    objeto(
      7 + i * 2,
      `/Type/Page/Parent 2 0 R/MediaBox[0 0 ${HOJA.ancho} ${HOJA.alto}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>/XObject<</Logo 5 0 R>>>>/Contents ${8 + i * 2} 0 R`
    );
    objeto(8 + i * 2, '', new TextEncoder().encode(contenido.join('\n')));
  });
  const inicioTabla = largo;
  agregar(`xref\n0 ${posiciones.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < posiciones.length; i += 1) agregar(`${String(posiciones[i]).padStart(10, '0')} 00000 n \n`);
  agregar(`trailer\n<</Size ${posiciones.length}/Root 1 0 R/Info 6 0 R>>\nstartxref\n${inicioTabla}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

/**
 * Mismas secciones de excelTablas; en las tablas solo van las columnas con `pdf` (su ancho relativo). Devuelve el Blob.
 * Una sección con `tablas` [{ titulo, columnas, filas }] lleva esas, una debajo de otra, en vez del detalle de los registros.
 * `info`: texto bajo el título, o una lista con un texto por renglón.
 */
export async function pdfTablas(titulo, secciones, info) {
  const logo = await cargarLogo();
  const medir = crearMedidor();
  const paginas = [];
  let y = 0;

  const pintar = (orden) => paginas[paginas.length - 1].push(orden);
  const texto = (contenido, x, base, { tamano = LETRA, negrita = false, color = COLOR.texto } = {}) =>
    pintar(`BT ${rgb(color)} rg /F${negrita ? 2 : 1} ${tamano} Tf ${n(x)} ${n(base)} Td <${hexadecimal(contenido)}> Tj ET`);
  const centrado = (contenido, x, ancho, base, opciones = {}) =>
    texto(contenido, x + (ancho - medir(contenido, opciones.tamano || LETRA, opciones.negrita)) / 2, base, opciones);
  const rectangulo = (x, abajo, ancho, alto, color) => pintar(`${rgb(color)} rg ${n(x)} ${n(abajo)} ${n(ancho)} ${n(alto)} re f`);
  /** Rectángulo de esquinas redondeadas. */
  const redondeado = (x, abajo, ancho, alto, radio, color) => {
    const r = Math.min(radio, ancho / 2, alto / 2);
    const k = r * 0.4477; // punto de control de la curva
    const [d, t] = [x + ancho, abajo + alto];
    const p = (...v) => v.map(n).join(' ');
    pintar(
      `${rgb(color)} rg ${p(x + r, abajo)} m ${p(d - r, abajo)} l ${p(d - k, abajo, d, abajo + k, d, abajo + r)} c ${p(d, t - r)} l ${p(d, t - k, d - k, t, d - r, t)} c ${p(x + r, t)} l ${p(x + k, t, x, t - k, x, t - r)} c ${p(x, abajo + r)} l ${p(x, abajo + k, x + k, abajo, x + r, abajo)} c f`
    );
  };
  const abreviar = (contenido, ancho, tamano) => {
    if (medir(contenido, tamano) <= ancho) return contenido;
    let corto = contenido;
    while (corto && medir(`${corto}…`, tamano) > ancho) corto = corto.slice(0, -1);
    return `${corto.trimEnd()}…`;
  };

  /** Hoja nueva con el título, el periodo y el logo. */
  const nuevaPagina = (encabezado) => {
    paginas.push([]);
    const techo = HOJA.alto - HOJA.margen;
    const anchoLogo = (logo.ancho / logo.alto) * LOGO.alto;
    pintar(`q ${n(anchoLogo)} 0 0 ${LOGO.alto} ${n(HOJA.ancho - HOJA.margen - anchoLogo)} ${n(techo - LOGO.alto)} cm /Logo Do Q`);
    texto(encabezado, HOJA.margen, techo - 14, { tamano: 15, negrita: true, color: COLOR.titulo });
    const renglones = [info].flat().flatMap((t) => repartir(t, UTIL - anchoLogo - 20, (parte) => medir(parte, 8)));
    renglones.forEach((t, i) => texto(t, HOJA.margen, techo - 28 - i * 11, { tamano: 8, color: COLOR.gris }));
    y = techo - Math.max(LOGO.alto, 32 + (renglones.length - 1) * 11) - 7;
    rectangulo(HOJA.margen, y, UTIL, 1.2, COLOR.azul);
    y -= 12;
  };

  const dibujarTarjetas = (tarjetas) => {
    const [alto, espacio] = [52, 10];
    const ancho = (UTIL - espacio * (tarjetas.length - 1)) / tarjetas.length;
    tarjetas.forEach(([nombre, valor, tono], i) => {
      const x = HOJA.margen + i * (ancho + espacio);
      redondeado(x, y - alto, ancho, alto, 7, TONOS[tono].fondo);
      centrado(String(valor), x, ancho, y - 27, { tamano: 20, negrita: true, color: TONOS[tono].letra });
      centrado(nombre, x, ancho, y - 42, { tamano: 8.5, color: TONOS[tono].letra });
    });
    y -= alto + 24;
  };

  /** Indicadores con una barra por valor, en dos columnas: cada uno va en la que tenga más espacio. */
  const dibujarBloques = (encabezado, bloques) => {
    const ancho = (UTIL - 32) / 2;
    const equis = [HOJA.margen, HOJA.margen + ancho + 32];
    const anchoNombre = ancho * 0.4;
    const anchoBarra = ancho * 0.36;
    // Las listas muy largas continúan en otro bloque
    const partes = bloques.flatMap((b) =>
      Array.from({ length: Math.ceil(b.filas.length / BLOQUE.maxFilas) }, (_, i) => ({
        ...b,
        titulo: i ? `${b.titulo} (continuación)` : b.titulo,
        filas: b.filas.slice(i * BLOQUE.maxFilas, (i + 1) * BLOQUE.maxFilas)
      }))
    );
    let alturas = [y, y];
    partes.forEach((b) => {
      const alto = BLOQUE.titulo + b.filas.length * BLOQUE.fila;
      if (Math.max(...alturas) - alto < PIE) {
        nuevaPagina(encabezado);
        alturas = [y, y];
      }
      const c = alturas[1] > alturas[0] ? 1 : 0;
      const x = equis[c];
      let base = alturas[c] - 9;
      texto(b.titulo, x, base, { tamano: 10, negrita: true });
      rectangulo(x, base - 6, ancho, 0.6, COLOR.linea);
      base -= BLOQUE.titulo - 1;
      b.filas.forEach(([detalle, cantidad]) => {
        const parte = b.total ? cantidad / b.total : 0;
        const tono = tonoDe(detalle);
        texto(abreviar(comoTexto(detalle), anchoNombre - 8, 8), x, base, { tamano: 8 });
        redondeado(x + anchoNombre, base - 1, anchoBarra, 7, 3.5, COLOR.pista);
        if (parte) redondeado(x + anchoNombre, base - 1, Math.max(7, anchoBarra * parte), 7, 3.5, BARRA[tono] || BARRA.azul);
        const cifra = `${cantidad}  (${textoPorcentaje(parte)})`;
        texto(cifra, x + ancho - medir(cifra, 8), base, { tamano: 8 });
        base -= BLOQUE.fila;
      });
      alturas[c] -= alto + BLOQUE.separacion;
    });
    y = Math.min(...alturas);
  };

  /** `subtitulo`: la tabla sigue en la misma hoja, si cabe, con ese nombre encima. */
  const dibujarTabla = (encabezado, seccion, subtitulo) => {
    const columnas = seccion.columnas.filter((c) => c.pdf);
    // Las pastillas de color (estado, semáforo) no se parten: su columna mide al menos lo que su palabra más larga
    const minimos = columnas.map((c) => {
      if (!c.color) return 0;
      const palabras = new Set(seccion.filas.flatMap((r) => comoTexto(c.valor(r)).split(' ')));
      return Math.max(0, ...[...palabras].map((t) => medir(t, LETRA))) + (RELLENO + 3) * 2 + 0.5;
    });
    const suma = columnas.reduce((s, c) => s + c.pdf, 0);
    const iguales = columnas.map((c) => (c.pdf / suma) * UTIL);
    const fijas = iguales.map((ancho, i) => ancho < minimos[i]);
    const resto = UTIL - minimos.reduce((s, m, i) => s + (fijas[i] ? m : 0), 0);
    const sumaResto = iguales.reduce((s, ancho, i) => s + (fijas[i] ? 0 : ancho), 0);
    const anchos = iguales.map((ancho, i) => (fijas[i] ? minimos[i] : (ancho / sumaResto) * resto));

    const fila = (valores, { titulos = false, fondo = 'FFFFFF' } = {}) => {
      const celdas = valores.map((v, i) => {
        const contenido = comoTexto(v);
        const tono = !titulos && columnas[i].color && tonoDe(contenido);
        const margen = tono ? RELLENO + 3 : RELLENO;
        const negrita = titulos;
        return { tono, negrita, renglones: repartir(contenido, anchos[i] - margen * 2, (t) => medir(t, LETRA, negrita)) };
      });
      const alto = Math.max(1, ...celdas.map((c) => c.renglones.length)) * RENGLON + (RELLENO + 1.5) * 2;
      return {
        alto,
        dibujar: () => {
          rectangulo(HOJA.margen, y - alto, UTIL, alto, fondo);
          if (!titulos) rectangulo(HOJA.margen, y - alto, UTIL, 0.5, COLOR.linea);
          let x = HOJA.margen;
          celdas.forEach(({ tono, negrita, renglones }, i) => {
            const altoTexto = renglones.length * RENGLON;
            const arriba = y - (alto - altoTexto) / 2;
            if (tono) {
              const anchoPastilla = Math.max(...renglones.map((t) => medir(t, LETRA))) + 10;
              redondeado(x + (anchos[i] - anchoPastilla) / 2, arriba - altoTexto - 1.5, anchoPastilla, altoTexto + 3, 6, TONOS[tono].fondo);
            }
            const color = titulos ? 'FFFFFF' : tono ? TONOS[tono].letra : COLOR.texto;
            renglones.forEach((t, j) => centrado(t, x, anchos[i], arriba - j * RENGLON - LETRA * 0.95, { negrita, color }));
            x += anchos[i];
          });
          y -= alto;
        }
      };
    };
    const titulos = fila(
      columnas.map((c) => c.titulo),
      { titulos: true, fondo: COLOR.azul }
    );
    const empezar = (nombre = subtitulo && `${subtitulo} (continuación)`) => {
      nuevaPagina(encabezado);
      nombrar(nombre);
      titulos.dibujar();
    };
    const nombrar = (nombre) => {
      if (!nombre) return;
      texto(nombre, HOJA.margen, y - 9, { tamano: 10, negrita: true });
      y -= 17;
    };

    if (subtitulo && y - 17 - titulos.alto - RENGLON * 6 > PIE) {
      nombrar(subtitulo);
      titulos.dibujar();
    } else empezar(subtitulo);
    seccion.filas.forEach((registro, i) => {
      const f = fila(
        columnas.map((c) => c.valor(registro)),
        { fondo: i % 2 ? COLOR.par : 'FFFFFF' }
      );
      if (y - f.alto < PIE) empezar();
      f.dibujar();
    });
  };

  secciones.forEach((seccion) => {
    nuevaPagina(seccion.titulo);
    dibujarTarjetas(seccion.tarjetas);
    if (!seccion.filas.length) {
      centrado('No hay registros en el periodo.', HOJA.margen, UTIL, y - 20, { tamano: 10, color: COLOR.gris });
      return;
    }
    dibujarBloques(seccion.titulo, seccion.bloques);
    if (!seccion.tablas) return dibujarTabla(`${seccion.titulo} · Detalle`, seccion);
    seccion.tablas.forEach((t) => {
      dibujarTabla(seccion.titulo, t, t.titulo);
      y -= 20;
    });
  });

  paginas.forEach((pagina, i) => {
    const pie = `IPS Clinical House · SIAU · Página ${i + 1} de ${paginas.length}`;
    const x = (HOJA.ancho - medir(pie, 7, false)) / 2;
    pagina.push(`BT ${rgb(COLOR.gris)} rg /F1 7 Tf ${n(x)} ${HOJA.margen - 6} Td <${hexadecimal(pie)}> Tj ET`);
  });
  return escribir(titulo, paginas, logo);
}
