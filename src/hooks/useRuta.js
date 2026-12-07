import { useCallback, useEffect, useState } from 'react';

/** Ruta de cada pantalla de la aplicación. */
const RUTAS = {
  pqrsf: '/pqrsf',
  reintegros: '/reintegros',
  satisfaccion: '/satisfaccion',
  gestion: '/gestion'
};

/** Rutas anteriores que se redirigen a las actuales (enlaces ya compartidos y correos enviados). */
const ALIAS = {
  '': 'pqrsf',
  'gestion-siau': 'gestion',
  admin: 'gestion',
  encuesta: 'satisfaccion',
  reintegro: 'reintegros'
};

const calcularRuta = () => {
  const segmento = window.location.pathname.split('/')[1]?.toLowerCase() || '';
  if (RUTAS[segmento]) return segmento;
  const destino = ALIAS[segmento] || 'pqrsf';
  window.history.replaceState({}, '', RUTAS[destino]);
  return destino;
};

/** Enrutador mínimo: "pqrsf", "reintegros", "satisfaccion" o "gestion". */
export default function useRuta() {
  const [ruta, setRuta] = useState(calcularRuta);

  useEffect(() => {
    const actualizar = () => setRuta(calcularRuta());
    window.addEventListener('popstate', actualizar);
    return () => window.removeEventListener('popstate', actualizar);
  }, []);

  const irA = useCallback((destino) => {
    window.history.pushState({}, '', RUTAS[destino] || RUTAS.pqrsf);
    setRuta(destino);
  }, []);

  return { ruta, irA };
}
