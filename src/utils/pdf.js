// ============================================================================
// Convierte un documento HTML en un archivo PDF, sin abrir el diálogo de impresión.
// El navegador dibuja cada hoja A4 como imagen (queda igual que en pantalla) y encima se pone el texto
// invisible, para que en el PDF se pueda buscar, seleccionar y copiar.
// ============================================================================

import { A4, PT_PX, PX_MM, conHoja, esc, recorrerTexto } from './hoja';

const ESCALA = 3; // ≈ 290 ppp: nítido al imprimir

/** Dónde cortar las hojas sin partir renglones, filas de tabla ni recuadros. Devuelve [{ inicio, fin }] en píxeles. */
function repartirHojas(doc, altoHoja) {
  const total = Math.ceil(doc.body.getBoundingClientRect().height);
  const enteros = [];
  doc.body.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (/^H[1-3]$/.test(el.tagName))
      enteros.push([r.top, r.bottom + 40]); // un título no se queda solo al final
    else if (el.tagName === 'IMG' || doc.defaultView.getComputedStyle(el).breakInside === 'avoid') enteros.push([r.top, r.bottom]);
  });
  recorrerTexto(doc, (_texto, r) => enteros.push([r.top, r.bottom]));

  const hojas = [];
  let inicio = 0;
  while (total - inicio > altoHoja) {
    let fin = inicio + altoHoja;
    for (let movio = true; movio;) {
      const cortado = enteros.find(([a, b]) => a < fin - 0.5 && b > fin + 0.5 && a > inicio + 1 && b - a < altoHoja);
      movio = Boolean(cortado);
      if (cortado) [fin] = cortado;
    }
    hojas.push({ inicio, fin });
    inicio = fin;
  }
  hojas.push({ inicio, fin: total });
  return hojas;
}

/** Dibuja un tramo del documento y lo entrega como JPEG. */
async function dibujarHoja({ doc, ancho }, { inicio, fin }) {
  const alto = fin - inicio;
  const cuerpo = new XMLSerializer().serializeToString(doc.body);
  const estilos = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho * ESCALA}" height="${alto * ESCALA}" viewBox="0 ${inicio} ${ancho} ${alto}">
    <style>${esc(estilos)}</style><foreignObject x="0" y="0" width="${ancho}" height="${fin + 10}">${cuerpo}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(ancho * ESCALA);
  lienzo.height = Math.round(alto * ESCALA);
  const ctx = lienzo.getContext('2d');
  const pintar = () => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  };
  pintar();
  // Safari puede tardar un momento en mostrar el logo dentro del dibujo: se pinta otra vez
  await new Promise((ok) => setTimeout(ok, 80));
  pintar();
  const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.93));
  if (!blob) throw new Error('El navegador no pudo dibujar el documento.');
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), anchoPx: lienzo.width, altoPx: lienzo.height };
}

// ---------- Escritura del archivo ----------

const WIN_ANSI = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
/** Texto → literal hexadecimal en WinAnsi (tildes y ñ incluidas); lo que no exista en esa tabla sale como «?». */
export const hexadecimal = (texto) =>
  [...texto].map((c) => (WIN_ANSI[c] || (c.codePointAt(0) < 256 ? c.codePointAt(0) : 63)).toString(16).padStart(2, '0')).join('');
export const utf16 = (texto) =>
  `<FEFF${[...Array(texto.length).keys()].map((i) => texto.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;
const n = (v) => Number(v.toFixed(2));

function escribirPdf(titulo, hojas) {
  const codificar = (t) => new TextEncoder().encode(t);
  const partes = [];
  const posiciones = [];
  let largo = 0;
  const agregar = (trozo) => {
    const bytes = typeof trozo === 'string' ? codificar(trozo) : trozo;
    partes.push(bytes);
    largo += bytes.length;
  };
  const objeto = (num, diccionario, flujo) => {
    posiciones[num] = largo;
    agregar(`${num} 0 obj\n`);
    if (flujo) {
      agregar(`<<${diccionario}/Length ${flujo.length}>>\nstream\n`);
      agregar(flujo);
      agregar('\nendstream');
    } else agregar(`<<${diccionario}>>`);
    agregar('\nendobj\n');
  };

  const pt = (mm) => n((mm * 72) / 25.4);
  agregar('%PDF-1.4\n');
  agregar(new Uint8Array([37, 226, 227, 207, 211, 10])); // marca de archivo binario
  objeto(1, '/Type/Catalog/Pages 2 0 R/Lang(es-CO)');
  objeto(2, `/Type/Pages/Count ${hojas.length}/Kids[${hojas.map((_, i) => `${5 + i * 3} 0 R`).join(' ')}]`);
  objeto(3, '/Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding');
  objeto(4, `/Title ${utf16(titulo)}/Producer(SIAU IPS Clinical House)`);
  hojas.forEach((h, i) => {
    const num = 5 + i * 3;
    objeto(
      num,
      `/Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(A4.ancho)} ${pt(A4.alto)}]/Resources<</Font<</F1 3 0 R>>/XObject<</Im ${num + 2} 0 R>>>>/Contents ${num + 1} 0 R`
    );
    objeto(num + 1, '', codificar(h.contenido));
    objeto(
      num + 2,
      `/Type/XObject/Subtype/Image/Width ${h.anchoPx}/Height ${h.altoPx}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`,
      h.jpeg
    );
  });
  const inicioTabla = largo;
  const cuantos = posiciones.length;
  agregar(`xref\n0 ${cuantos}\n0000000000 65535 f \n`);
  for (let i = 1; i < cuantos; i += 1) agregar(`${String(posiciones[i]).padStart(10, '0')} 00000 n \n`);
  agregar(`trailer\n<</Size ${cuantos}/Root 1 0 R/Info 4 0 R>>\nstartxref\n${inicioTabla}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

/** Genera `<nombre>.pdf` en hojas A4. Devuelve { tipo, nombre, blob, hojas: [imagen de cada hoja], margen, recortado }. */
export function generarPdf(hoja) {
  const { nombre, margen } = hoja;
  return conHoja(hoja, async (vista) => {
    const { doc, ancho } = vista;
    const cortes = repartirHojas(doc, (A4.alto - margen.arriba - margen.abajo) * PX_MM);

    const medidor = document.createElement('canvas').getContext('2d');
    const palabras = [];
    recorrerTexto(doc, (texto, r, tamano) => texto && palabras.push({ texto, r, tamano }));

    const izquierda = margen.lados * PX_MM * PT_PX;
    const techo = (A4.alto - margen.arriba) * PX_MM * PT_PX;
    const hojas = [];
    for (const corte of cortes) {
      const dibujo = await dibujarHoja(vista, corte);
      const altoPt = (corte.fin - corte.inicio) * PT_PX;
      const textos = palabras
        .filter(({ r }) => r.top >= corte.inicio - 0.5 && r.top < corte.fin - 0.5)
        .map(({ texto, r, tamano }) => {
          medidor.font = `${tamano}px Arial, Helvetica, sans-serif`;
          const estirar = (r.width / (medidor.measureText(texto).width || 1)) * 100;
          const base = r.top + (r.height + tamano * 0.72) / 2 - corte.inicio;
          return `/F1 ${n(tamano * PT_PX)} Tf ${n(estirar)} Tz 1 0 0 1 ${n(izquierda + r.left * PT_PX)} ${n(techo - base * PT_PX)} Tm <${hexadecimal(`${texto} `)}> Tj`;
        });
      hojas.push({
        ...dibujo,
        contenido: `q ${n(ancho * PT_PX)} 0 0 ${n(altoPt)} ${n(izquierda)} ${n(techo - altoPt)} cm /Im Do Q\nBT 3 Tr\n${textos.join('\n')}\nET`
      });
    }
    return {
      tipo: 'pdf',
      nombre: `${nombre}.pdf`,
      blob: escribirPdf(nombre, hojas),
      hojas: hojas.map((h) => new Blob([h.jpeg], { type: 'image/jpeg' }))
    };
  });
}
