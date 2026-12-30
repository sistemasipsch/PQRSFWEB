// Áreas por sede: cada área pertenece a una o varias sedes (Configuración → Áreas).

/** ¿El área existe en alguna de las sedes? Sin sedes no se restringe. */
export const areaEnSedes = (area, sedes = []) => {
  const buscadas = sedes.filter(Boolean).map((s) => s.toLowerCase());
  return !buscadas.length || (area?.sedes || []).some((s) => buscadas.includes(s.toLowerCase()));
};

/** Áreas activas que existen en alguna de las sedes indicadas (una sede o una lista). */
export const areasDeSedes = (areas = [], sedes = []) => areas.filter((a) => a.activo && areaEnSedes(a, [].concat(sedes || [])));
