/** Descarga un archivo generado en el navegador. */
export function descargarArchivo(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const ESPERA = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Preparando PDF…</title><style>
body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:16px system-ui,sans-serif;color:#4b5563;background:#f3f4f6}
span{width:34px;height:34px;border:3px solid #c3d8fb;border-top-color:#1062ea;border-radius:50%;animation:g .8s linear infinite}@keyframes g{to{transform:rotate(360deg)}}
</style></head><body><span></span>Preparando el documento…</body></html>`;

/**
 * Abre un PDF en una pestaña nueva del navegador, sin descargarlo. Se debe llamar directamente desde el clic:
 * la pestaña se abre de una vez (si no, el navegador la bloquea) y muestra el PDF cuando `generar` lo entrega.
 * `generar` devuelve { blob }; sin blob, la pestaña se cierra. Devuelve lo que entregó `generar`, o null si el
 * navegador bloqueó la pestaña. `antesDeMostrar`: se espera antes de mostrarlo (trazabilidad).
 */
export async function abrirPdf(generar, antesDeMostrar) {
  const pestana = window.open('', '_blank');
  if (!pestana) return null;
  try {
    pestana.document.write(ESPERA);
    pestana.document.close();
    const documento = await generar();
    if (!documento.blob) pestana.close();
    else if (!pestana.closed) {
      await antesDeMostrar?.();
      // La dirección no se libera: el visor del navegador la usa para descargar o imprimir
      pestana.location.replace(URL.createObjectURL(documento.blob));
    }
    return documento;
  } catch (e) {
    pestana.close();
    throw e;
  }
}
