import { useEffect, useState } from 'react';
import { api } from '../services/api';

/**
 * Consecutivos activos de las salidas (respuestas y solicitudes internas), con el principal primero: [{ base, prefijo, ultimo, siguiente }].
 * Se consultan cada poco porque otro funcionario puede tomar el número mientras se redacta.
 */
export default function useSeriesSalida(recargar = 0) {
  const [series, setSeries] = useState([]);

  useEffect(() => {
    let vivo = true;
    const consultar = () =>
      api.consecutivosActivos().then(
        (l) => vivo && setSeries((l || []).filter((s) => s.moduloBase === 'CH').sort((a, b) => b.principal - a.principal)),
        () => {} // el servidor asigna el número al guardar: sin este dato solo no se ve antes
      );
    consultar();
    const reloj = setInterval(consultar, 15000);
    return () => {
      vivo = false;
      clearInterval(reloj);
    };
  }, [recargar]);

  return series;
}
