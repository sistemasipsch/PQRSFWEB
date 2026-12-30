import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { SERIE_TUTELAS } from '../constants/tutelas';

/** Tipos de tutela y de ente de control (los administra Configuración). */
export function useTiposTutela() {
  const [tipos, setTipos] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    api
      .tiposTutela()
      .then((l) => vivo && setTipos(l || []))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, []);
  return { tipos, error };
}

/** Consecutivos activos de las tutelas, con el principal primero. */
export function useSeriesTutela() {
  const [series, setSeries] = useState([]);
  useEffect(() => {
    let vivo = true;
    api.consecutivosActivos().then(
      (l) => vivo && setSeries((l || []).filter((s) => s.moduloBase === SERIE_TUTELAS).sort((a, b) => b.principal - a.principal)),
      () => {} // sin este dato se radica con el principal
    );
    return () => {
      vivo = false;
    };
  }, []);
  return series;
}
