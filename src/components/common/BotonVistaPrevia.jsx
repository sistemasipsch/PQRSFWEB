import React, { useState } from 'react';
import { abrirPdf } from '../../utils/archivos';
import VistaPrevia from './VistaPrevia';

/**
 * Botón que muestra un documento antes de descargarlo. `generar`: función que lo crea.
 *  - tipo="pdf": se abre directamente en otra pestaña del navegador.
 *  - tipo="excel": se muestra en una ventana, desde donde se descarga.
 * `alDescargar(tipo)`: se espera antes de entregar el archivo (para dejarlo en la trazabilidad); si falla, no se entrega.
 */
export default function BotonVistaPrevia({ tipo, generar, alDescargar, children, className = 'tail-btn-secondary', title, disabled }) {
  const [abierta, setAbierta] = useState(false);
  const [abriendo, setAbriendo] = useState(false);

  const ver = async () => {
    if (tipo !== 'pdf') {
      setAbierta(true);
      return;
    }
    setAbriendo(true);
    try {
      // Si el navegador bloqueó la pestaña, el PDF se muestra en la ventana de la aplicación
      if (!(await abrirPdf(generar, () => alDescargar?.('pdf')))) setAbierta(true);
    } catch (e) {
      console.error(e);
      setAbierta(true); // la ventana avisa del error y permite intentar otra vez
    } finally {
      setAbriendo(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={ver} disabled={disabled || abriendo} title={title}>
        {children}
      </button>
      {abierta && <VistaPrevia generar={generar} alDescargar={alDescargar} onClose={() => setAbierta(false)} />}
    </>
  );
}
