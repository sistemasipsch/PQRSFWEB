import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

/** Si el servidor tarda más que esto, el formulario sigue sin el modal (no se deja esperando al ciudadano). */
const ESPERA_MAXIMA_MS = 5000;

/**
 * ?vistaPrevia=1: el formulario se muestra de fondo en la vista previa del panel (/gestion → Modales).
 * En ese modo no se muestran ni el modal habilitado ni la autorización de datos.
 */
const esVistaPrevia = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('vistaPrevia');

/**
 * Modal informativo (imagen) habilitado para un formulario público, configurado en /gestion → Modales.
 *
 * Devuelve:
 *  - listo:       ya se sabe si hay modal (mientras tanto no se muestra la autorización de datos)
 *  - modal:       { titulo, imagen, anchoPorcentaje, proporcion } o null si no hay o ya se cerró
 *  - cerrar:      oculta el modal (después se muestra la autorización de tratamiento de datos)
 *  - vistaPrevia: el formulario está de fondo en la vista previa del panel
 */
export default function useModalFormulario(formulario) {
  const [vistaPrevia] = useState(esVistaPrevia);
  const [estado, setEstado] = useState(() => (vistaPrevia ? { listo: true, modal: null } : { listo: false, modal: null }));

  useEffect(() => {
    if (vistaPrevia) return undefined;
    let vigente = true;
    const terminar = (modal) => vigente && setEstado((e) => (e.listo ? e : { listo: true, modal }));
    const espera = setTimeout(() => terminar(null), ESPERA_MAXIMA_MS);

    api
      .modalPublico(formulario)
      .then((m) => {
        if (!m?.imagen) return terminar(null);
        // Se descarga la imagen antes de mostrar el modal, para que no aparezca vacío
        const img = new Image();
        img.onload = () => terminar({ ...m, proporcion: img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1 });
        img.onerror = () => terminar(null);
        img.src = m.imagen;
        return undefined;
      })
      .catch(() => terminar(null));

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [formulario, vistaPrevia]);

  const cerrar = useCallback(() => setEstado({ listo: true, modal: null }), []);
  return { listo: estado.listo, modal: estado.modal, cerrar, vistaPrevia };
}
