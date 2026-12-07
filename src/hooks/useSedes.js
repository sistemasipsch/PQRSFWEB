import { useEffect, useState } from 'react';
import { api } from '../services/api';

/**
 * Sedes de la IPS.
 *  - publico: solo los nombres de las sedes activas (formularios del ciudadano, sin sesión).
 *  - panel: el catálogo completo [{ id, nombre, activo, ... }].
 */
export default function useSedes({ publico = false } = {}) {
  const [sedes, setSedes] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vigente = true;
    (publico ? api.sedesActivas() : api.listarSedes())
      .then((r) => vigente && setSedes(Array.isArray(r) ? r : []))
      .catch(() => vigente && setSedes([]))
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, [publico]);

  return { sedes, cargando };
}
