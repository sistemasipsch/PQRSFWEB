import { useEffect, useState } from 'react';
import { api } from '../services/api';

/** Catálogos de cargos, áreas, sedes y roles (para listas desplegables). */
export default function useCatalogos() {
  const [cargos, setCargos] = useState([]);
  const [areas, setAreas] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [roles, setRoles] = useState([]);

  useEffect(() => {
    let vivo = true;
    api
      .listarCargos()
      .then((l) => vivo && setCargos(l || []))
      .catch(() => {});
    api
      .listarAreas()
      .then((l) => vivo && setAreas(l || []))
      .catch(() => {});
    api
      .listarSedes()
      .then((l) => vivo && setSedes(l || []))
      .catch(() => {});
    api
      .listarRoles()
      .then((l) => vivo && setRoles(l || []))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  return { cargos, areas, sedes, roles };
}
