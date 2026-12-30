// ============================================================================
// Hoja institucional: el documento HTML ya armado y medido, del que salen el PDF (pdf.js) y el Excel (excel.js).
// ============================================================================

export const A4 = { ancho: 210, alto: 297 };
export const PX_MM = 96 / 25.4;
export const PT_PX = 72 / 96;

export const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const comoDataUrl = async (url) => {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error('No se pudo cargar una imagen del documento.');
  const blob = await respuesta.blob();
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result);
    lector.onerror = mal;
    lector.readAsDataURL(blob);
  });
};

/** Monta el documento en un iframe fuera de la vista, con el ancho útil de la hoja. */
async function montar({ nombre, cuerpo, estilos, margen }) {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;
  const ancho = (A4.ancho - margen.lados * 2) * PX_MM;
  Object.assign(iframe.style, { position: 'fixed', left: '-10000px', top: '0', width: `${ancho}px`, height: '100px', border: '0' });
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(nombre)}</title>
    <base href="${window.location.origin}/"><style>html{overflow:hidden}${estilos}</style></head><body>${cuerpo}</body></html>`);
  doc.close();
  await Promise.all(
    [...doc.images].map(async (img) => {
      // Dentro del dibujo no se pueden pedir archivos: las imágenes van incluidas
      if (!img.src.startsWith('data:')) img.src = await comoDataUrl(img.src);
      await img.decode();
    })
  );
  return { iframe, doc, ancho };
}

/**
 * Los renglones del formato (`.renglones`) tienen un alto fijo: si el texto no cabe, se llenan y termina en «…»,
 * para que la hoja conserve su estructura. Devuelve si hubo que recortar algo.
 */
function recortarTextos(doc) {
  let recortado = false;
  doc.querySelectorAll('.renglones').forEach((el) => {
    const cabe = () => el.scrollHeight <= el.clientHeight + 2;
    if (cabe()) return;
    recortado = true;
    const letras = [...el.textContent];
    let [minimo, maximo] = [0, letras.length];
    while (minimo < maximo) {
      const mitad = Math.ceil((minimo + maximo) / 2);
      el.textContent = `${letras.slice(0, mitad).join('').trimEnd()}…`;
      if (cabe()) minimo = mitad;
      else maximo = mitad - 1;
    }
    el.textContent = `${letras.slice(0, minimo).join('').trimEnd()}…`;
  });
  return recortado;
}

/** Llama a `ver(palabra, rectángulo, tamañoLetra)` por cada palabra del documento. */
export function recorrerTexto(doc, ver, raiz = doc.body) {
  const nodos = doc.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const rango = doc.createRange();
  while (nodos.nextNode()) {
    const nodo = nodos.currentNode;
    const tamano = parseFloat(doc.defaultView.getComputedStyle(nodo.parentElement).fontSize);
    for (const m of nodo.data.matchAll(/\S+/g)) {
      rango.setStart(nodo, m.index);
      rango.setEnd(nodo, m.index + m[0].length);
      const partes = rango.getClientRects();
      // Una palabra larguísima puede ocupar varios renglones: cada uno cuenta para no partirlo entre hojas
      for (let i = 0; i < partes.length; i += 1) ver(i === 0 ? m[0] : '', partes[i], tamano);
    }
  }
}

/**
 * Monta la hoja, se la entrega a `usar({ doc, ancho })` y la retira al terminar.
 * hoja: { nombre, cuerpo, estilos, margen: { arriba, abajo, lados } en milímetros }.
 */
export async function conHoja(hoja, usar) {
  const vista = await montar(hoja);
  try {
    const recortado = recortarTextos(vista.doc);
    return { ...(await usar(vista)), margen: hoja.margen, recortado };
  } finally {
    vista.iframe.remove();
  }
}
