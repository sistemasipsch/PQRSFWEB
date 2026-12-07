// Módulo de Modales: imagen informativa que se muestra al abrir un formulario público.
// Los códigos deben coincidir con ModalFormulario.FORMULARIOS del backend.

export const FORMULARIOS_MODAL = [
  { codigo: 'PQRSF', label: 'Formulario PQRSF', ruta: '/pqrsf' },
  { codigo: 'REINTEGROS', label: 'Formulario de reintegros', ruta: '/reintegros' },
  { codigo: 'SATISFACCION', label: 'Encuesta de satisfacción', ruta: '/satisfaccion' }
];

export const formularioModal = (codigo) => FORMULARIOS_MODAL.find((f) => f.codigo === codigo) || { codigo, label: codigo, ruta: '/' };

/** Tamaños rápidos (porcentaje del ancho de la pantalla). En celulares siempre ocupa casi todo el ancho. */
export const TAMANOS_MODAL = [
  { valor: 40, label: 'Pequeño' },
  { valor: 60, label: 'Mediano' },
  { valor: 80, label: 'Grande' }
];

export const ANCHO_MIN = 30;
export const ANCHO_MAX = 100;

export const etiquetaTamano = (pct) => {
  const t = TAMANOS_MODAL.find((x) => x.valor === pct);
  return t ? `${t.label} · ${pct}%` : `Personalizado · ${pct}%`;
};

/** Igual que el backend: 5 MB y solo imágenes. */
export const TAMANO_MAXIMO_MODAL = 5 * 1024 * 1024;
export const TIPOS_IMAGEN_MODAL = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
