// ============================================================================
// Pasa la hoja institucional a una cuadrícula de celdas para Excel: columnas iguales y angostas (como papel
// cuadriculado) y filas donde el formato tiene líneas, recuadros o textos.
// ============================================================================

import { PX_MM, recorrerTexto } from './hoja';

const COLUMNA = 2 * PX_MM; // ancho de cada columna en la hoja
// px: lo que esté más cerca que esto comparte fila (los textos se acomodan a las líneas y recuadros)
const AJUSTE = { lineas: 2, textos: 4 };

const visible = (r) => r.width > 0 && r.height > 0;

/** Renglones de texto tal como se ven: [{ texto, izquierda, derecha, arriba, abajo }]. */
function renglones(doc, el) {
  const lista = [];
  recorrerTexto(
    doc,
    (palabra, r) => {
      const ultimo = lista[lista.length - 1];
      if (ultimo && Math.abs(ultimo.arriba - r.top) < r.height / 2) {
        ultimo.texto += palabra ? ` ${palabra}` : '';
        ultimo.derecha = Math.max(ultimo.derecha, r.right);
      } else lista.push({ texto: palabra, izquierda: r.left, derecha: r.right, arriba: r.top, abajo: r.bottom });
    },
    el
  );
  return lista;
}

/** Un elemento de bloque con texto propio (directo o dentro de negritas y similares). */
const tieneTexto = (vista, el) =>
  vista.getComputedStyle(el).display !== 'inline' &&
  [...el.childNodes].some(
    (n) =>
      (n.nodeType === 3 && n.data.trim()) || (n.nodeType === 1 && vista.getComputedStyle(n).display === 'inline' && n.textContent.trim())
  );

/** Lee la hoja: recuadros, líneas, textos e imágenes, con sus medidas en píxeles. */
function leer(doc) {
  const vista = doc.defaultView;
  const piezas = { cajas: [], textos: [], lineas: [], imagenes: [] };
  doc.body.querySelectorAll('*').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (!visible(r)) return;
    if (el.tagName === 'IMG') {
      piezas.imagenes.push({ src: el.src, x: r.left, y: r.top, ancho: r.width, alto: r.height });
      return;
    }
    const css = vista.getComputedStyle(el);
    const grosor = (lado) => parseFloat(css[`border${lado}Width`]) || 0;
    const [t, d, b, i] = ['Top', 'Right', 'Bottom', 'Left'].map(grosor);
    const caja = t && d && b && i && !el.children.length;
    if (!caja) {
      if (t) piezas.lineas.push({ y: r.top, x0: r.left, x1: r.right, grosor: t });
      if (b) piezas.lineas.push({ y: r.bottom, x0: r.left, x1: r.right, grosor: b });
      if (i) piezas.lineas.push({ x: r.left, y0: r.top, y1: r.bottom, grosor: i });
      if (d) piezas.lineas.push({ x: r.right, y0: r.top, y1: r.bottom, grosor: d });
    }

    const letra = (elemento) => {
      const c = vista.getComputedStyle(elemento);
      return { tamano: parseFloat(c.fontSize), negrita: Number(c.fontWeight) >= 600, cursiva: c.fontStyle === 'italic' };
    };

    if (el.classList.contains('renglones')) {
      // Cada renglón del formato es una fila con su línea debajo
      const alto = parseFloat(css.lineHeight);
      const textos = renglones(doc, el);
      for (let n = 0; n < Math.round(r.height / alto); n += 1) {
        const y0 = r.top + n * alto;
        const texto = textos.find((x) => (x.arriba + x.abajo) / 2 >= y0 && (x.arriba + x.abajo) / 2 < y0 + alto)?.texto || '';
        piezas.cajas.push({
          x0: r.left,
          x1: r.right,
          y0,
          y1: y0 + alto,
          texto,
          ...letra(el),
          centrado: false,
          varias: false,
          sangria: 1,
          marco: { abajo: 1 }
        });
      }
      return;
    }

    if (!caja && !tieneTexto(vista, el)) return;
    const lineas = renglones(doc, el);
    const primero = el.firstElementChild && !el.firstChild.data?.trim() ? el.firstElementChild : el;
    const pieza = {
      texto: lineas.map((l) => l.texto).join(el.querySelector('br') ? '\n' : ' '),
      ...letra(primero),
      varias: lineas.length > 1
    };
    const centrado = css.textAlign === 'center' || (css.display === 'flex' && css.justifyContent === 'center');
    if (caja)
      piezas.cajas.push({
        ...pieza,
        x0: r.left,
        x1: r.right,
        y0: r.top,
        y1: r.bottom,
        centrado,
        sangria: centrado ? 0 : 1,
        marco: { arriba: t, abajo: b, izquierda: i, derecha: d }
      });
    else if (centrado) piezas.textos.push({ ...pieza, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, centrado });
    else {
      piezas.textos.push({
        ...pieza,
        x0: Math.min(...lineas.map((l) => l.izquierda)),
        x1: Math.max(r.right, ...lineas.map((l) => l.derecha)) + (pieza.varias ? 0 : COLUMNA),
        y0: lineas[0].arriba,
        y1: lineas[lineas.length - 1].abajo,
        centrado
      });
    }
  });
  return piezas;
}

/**
 * Devuelve { columnas, anchoColumna, filas: [alto en px], regiones, bordes, imagenes }.
 * regiones: celdas combinadas { f0, f1, c0, c1, texto, tamano, negrita, cursiva, centrado, varias } (f1 y c1 no incluidos).
 * bordes: Map 'fila,columna' → { arriba, abajo, izquierda, derecha } con el grosor de cada lado.
 */
export function maquetar(doc, ancho) {
  const { cajas, textos, lineas, imagenes } = leer(doc);
  const columnas = Math.round(ancho / COLUMNA);
  const col = (x) => Math.max(0, Math.min(columnas, Math.round(x / COLUMNA)));

  // Las líneas y los recuadros fijan las filas; los textos se acomodan a ellas si están cerca
  const cortes = [];
  const agregar = (y, ajuste) => {
    if (!cortes.some((c) => Math.abs(c - y) <= ajuste)) cortes.push(y);
  };
  [0, ...lineas.flatMap((l) => (l.y === undefined ? [] : [l.y]))].forEach((y) => agregar(y, AJUSTE.lineas));
  cajas.forEach((c) => [c.y0, c.y1].forEach((y) => agregar(y, AJUSTE.lineas)));
  textos.forEach((c) => [c.y0, c.y1].forEach((y) => agregar(y, AJUSTE.textos)));
  cortes.sort((a, b) => a - b);
  const fila = (y) => cortes.reduce((mejor, c, i) => (Math.abs(c - y) < Math.abs(cortes[mejor] - y) ? i : mejor), 0);
  const total = cortes.length - 1;

  const bordes = new Map();
  const borde = (f, c, lado, grosor) => {
    const clave = `${f},${c}`;
    const actual = bordes.get(clave) || {};
    bordes.set(clave, { ...actual, [lado]: Math.max(actual[lado] || 0, grosor) });
  };

  // Combina celdas sin que se monten unas con otras (Excel no abre el archivo si pasa)
  const ocupada = Array.from({ length: total }, () => new Uint8Array(columnas));
  const regiones = [];
  const poner = (p, esCaja) => {
    let f0 = fila(p.y0);
    let f1 = Math.max(f0 + 1, fila(p.y1));
    if (p.varias && !esCaja) {
      // Un texto de varios renglones toma también la fila de al lado si no le alcanza el alto
      while (f0 > 0 && cortes[f0] > p.y0 + 1) f0 -= 1;
      while (f1 < total && cortes[f1] < p.y1 - 1) f1 += 1;
    }
    if (f1 > total) [f0, f1] = [total - 1, total];
    const c0 = Math.min(col(p.x0), columnas - 1);
    const deseada = Math.max(c0 + 1, !esCaja && !p.centrado ? Math.min(columnas, Math.ceil(p.x1 / COLUMNA - 0.2)) : col(p.x1));
    const alcance = (a, b) => {
      let c = c0;
      while (c < deseada && ocupada.slice(a, b).every((f) => !f[c])) c += 1;
      return c;
    };
    // Si no hay campo, prueba con menos filas y se queda con la opción más amplia
    let mejor = null;
    for (let a = f0; a < f1; a += 1) {
      for (let b = f1; b > a; b -= 1) {
        const c1 = alcance(a, b);
        const area = (c1 - c0) * (cortes[b] - cortes[a]);
        if (c1 > c0 && (!mejor || area > mejor.area)) mejor = { a, b, c1, area };
      }
    }
    if (!mejor) return;
    for (let f = mejor.a; f < mejor.b; f += 1) ocupada[f].fill(1, c0, mejor.c1);
    if (p.marco) {
      // El recuadro va en sus propias celdas: en las vecinas podría perderse o alargarse
      for (let c = c0; c < mejor.c1; c += 1) {
        if (p.marco.arriba) borde(mejor.a, c, 'arriba', p.marco.arriba);
        if (p.marco.abajo) borde(mejor.b - 1, c, 'abajo', p.marco.abajo);
      }
      for (let f = mejor.a; f < mejor.b; f += 1) {
        if (p.marco.izquierda) borde(f, c0, 'izquierda', p.marco.izquierda);
        if (p.marco.derecha) borde(f, mejor.c1 - 1, 'derecha', p.marco.derecha);
      }
    }
    const { texto, tamano, negrita, cursiva, centrado, varias, sangria } = p;
    regiones.push({ f0: mejor.a, f1: mejor.b, c0, c1: mejor.c1, texto, tamano, negrita, cursiva, centrado, varias, sangria });
  };
  cajas.forEach((c) => poner(c, true));
  textos.forEach((t) => poner(t, false));

  lineas.forEach((l) => {
    if (l.y !== undefined) {
      const f = fila(l.y);
      for (let c = col(l.x0); c < col(l.x1); c += 1) borde(f ? f - 1 : 0, c, f ? 'abajo' : 'arriba', l.grosor);
    } else {
      const c = col(l.x);
      for (let f = fila(l.y0); f < fila(l.y1); f += 1) borde(f, c ? c - 1 : 0, c ? 'derecha' : 'izquierda', l.grosor);
    }
  });

  return { columnas, anchoColumna: COLUMNA, filas: cortes.slice(1).map((y, i) => y - cortes[i]), regiones, bordes, imagenes };
}
