import { useCallback, useEffect, useState } from 'react';

export const RUTA_PANEL = '/gestion-siau';
export const RUTA_REINTEGROS = '/reintegros';

const calcularRuta = () => {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (['/gestion-siau', '/admin'].some((r) => path.includes(r)) || hash.includes('gestion-siau') || hash.includes('admin')) return 'panel';
  if (path.includes('reintegro') || hash.includes('reintegro')) return 'reintegro';
  return 'publico';
};

const RUTAS = { panel: RUTA_PANEL, reintegro: RUTA_REINTEGROS, publico: '/' };

/** Enrutador mínimo: "publico" (formulario PQRSF), "reintegro" (/reintegros) o "panel" (/gestion-siau, /admin). */
export default function useRuta() {
  const [ruta, setRuta] = useState(calcularRuta);

  useEffect(() => {
    const actualizar = () => setRuta(calcularRuta());
    window.addEventListener('popstate', actualizar);
    window.addEventListener('hashchange', actualizar);
    return () => {
      window.removeEventListener('popstate', actualizar);
      window.removeEventListener('hashchange', actualizar);
    };
  }, []);

  const irA = useCallback((destino) => {
    window.history.pushState({}, '', RUTAS[destino] || '/');
    setRuta(destino);
  }, []);

  return { ruta, irA };
}
