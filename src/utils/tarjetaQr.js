// Tarjeta con el QR de la encuesta de satisfacción de servicios: se dibuja en el navegador y se descarga como imagen.
import qrcode from 'qrcode-generator';

const LOGO = '/assets/logo-clinical-house.png';
const ANCHO = 1200;
const ALTO = 1500;
const MARGEN_QR = 4; // módulos en blanco alrededor: sin ellos algunas cámaras no lo leen

const cargarImagen = (src) =>
  new Promise((listo, falla) => {
    const img = new Image();
    img.onload = () => listo(img);
    img.onerror = () => falla(new Error('No se pudo cargar la imagen de la tarjeta.'));
    img.src = src;
  });

/** Dibuja el código en un cuadro blanco de `lado` píxeles. Cada módulo mide píxeles enteros, para que quede nítido al imprimir. */
function dibujarQr(ctx, enlace, x, y, lado) {
  const qr = qrcode(0, 'M');
  qr.addData(enlace);
  qr.make();
  const n = qr.getModuleCount();
  const modulo = Math.max(1, Math.floor(lado / (n + MARGEN_QR * 2)));
  const inicio = (lado - modulo * n) / 2;
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, lado, lado);
  ctx.fillStyle = '#000';
  for (let f = 0; f < n; f += 1)
    for (let c = 0; c < n; c += 1)
      if (qr.isDark(f, c)) ctx.fillRect(Math.round(x + inicio) + c * modulo, Math.round(y + inicio) + f * modulo, modulo, modulo);
}

/** Texto centrado en varios renglones. Devuelve la altura en la que terminó. */
function escribir(ctx, texto, y, ancho, alto) {
  const renglones = [''];
  String(texto || '')
    .split(/\s+/)
    .filter(Boolean)
    .forEach((p) => {
      const actual = renglones[renglones.length - 1];
      const junto = actual ? `${actual} ${p}` : p;
      if (actual && ctx.measureText(junto).width > ancho) renglones.push(p);
      else renglones[renglones.length - 1] = junto;
    });
  renglones.forEach((r, i) => ctx.fillText(r, ANCHO / 2, y + i * alto));
  return y + renglones.length * alto;
}

async function disenoDelSistema(ctx, { titulo, texto, enlace }) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = '#1062EA';
  ctx.fillRect(0, 0, ANCHO, 28);
  ctx.fillRect(0, ALTO - 120, ANCHO, 120);

  const logo = await cargarImagen(LOGO);
  const alto = 150;
  const ancho = Math.min(760, (logo.width / logo.height) * alto);
  ctx.drawImage(logo, (ANCHO - ancho) / 2, 80, ancho, (logo.height / logo.width) * ancho);

  const letra = (peso, px) => `${peso} ${px}px Outfit, Arial, sans-serif`;
  await Promise.all([document.fonts?.load(letra(700, 72)), document.fonts?.load(letra(400, 38))]).catch(() => {});
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#111827';
  ctx.font = letra(700, 72);
  let y = escribir(ctx, titulo, 285, 1040, 84) + 14;
  ctx.fillStyle = '#4B5563';
  ctx.font = letra(400, 38);
  y = escribir(ctx, texto, y, 980, 50) + 36;

  // El código ocupa lo que quede libre
  const lado = Math.min(720, ALTO - 120 - 50 - y);
  const x = (ANCHO - lado) / 2;
  ctx.strokeStyle = '#1062EA';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(x - 18, y - 18, lado + 36, lado + 36, 36);
  ctx.stroke();
  dibujarQr(ctx, enlace, x, y, lado);

  ctx.fillStyle = '#fff';
  ctx.font = letra(600, 36);
  ctx.textBaseline = 'middle';
  ctx.fillText('Encuesta de satisfacción de servicios', ANCHO / 2, ALTO - 58);
}

/** Dibuja la tarjeta en `canvas`. `t`: { enlace, titulo, texto, imagen, ponerQr, qrX, qrY, qrLado }. */
export async function dibujarTarjeta(canvas, t) {
  const propia = t.imagen ? await cargarImagen(t.imagen) : null;
  // Se dibuja aparte y se copia al final: así dos cambios seguidos no se mezclan
  const lienzo = document.createElement('canvas');
  lienzo.width = propia ? propia.naturalWidth : ANCHO;
  lienzo.height = propia ? propia.naturalHeight : ALTO;
  const ctx = lienzo.getContext('2d');
  if (propia) {
    ctx.drawImage(propia, 0, 0);
    if (t.ponerQr && t.enlace) {
      const lado = (lienzo.width * t.qrLado) / 100;
      dibujarQr(ctx, t.enlace, (lienzo.width * t.qrX) / 100 - lado / 2, (lienzo.height * t.qrY) / 100 - lado / 2, lado);
    }
  } else await disenoDelSistema(ctx, { ...t, enlace: t.enlace || ' ' });
  canvas.width = lienzo.width;
  canvas.height = lienzo.height;
  canvas.getContext('2d').drawImage(lienzo, 0, 0);
}

/** La tarjeta como archivo PNG. */
export const pngDe = (canvas) =>
  new Promise((listo, falla) => {
    canvas.toBlob((b) => (b ? listo(b) : falla(new Error('No se pudo generar la imagen.'))), 'image/png');
  });
