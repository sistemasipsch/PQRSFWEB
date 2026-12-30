import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

/** Descarga la imagen antes de mostrar el modal, para que no aparezca vacío. null si no hay modal o falla. */
const consultar = async (formulario, sede) => {
  const m = await api.modalPublico(formulario, sede);
  if (!m?.imagen) return null;
  return new Promise((resolver) => {
    const img = new Image();
    img.onload = () => resolver({ ...m, proporcion: img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1 });
    img.onerror = () => resolver(null);
    img.src = m.imagen;
  });
};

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
 * Al entrar se muestra el general; cuando el ciudadano elige `sede`, el de esa sede (una sola vez por sede).
 * Sin formulario (radicación manual en el panel) no se consulta ni se muestra nada.
 *
 * Devuelve:
 *  - listo:       ya se sabe si hay modal (mientras tanto no se muestra la autorización de datos)
 *  - modal:       { titulo, imagen, anchoPorcentaje, proporcion } o null si no hay o ya se cerró
 *  - cerrar:      oculta el modal (después se muestra la autorización de tratamiento de datos)
 *  - vistaPrevia: el formulario está de fondo en la vista previa del panel
 */
export default function useModalFormulario(formulario, sede) {
  const vistas = useRef(new Set()); // sedes cuyo modal ya se consultó
  const [vistaPrevia] = useState(esVistaPrevia);
  const [estado, setEstado] = useState(() => (vistaPrevia || !formulario ? { listo: true, modal: null } : { listo: false, modal: null }));

  useEffect(() => {
    if (vistaPrevia || !formulario) return undefined;
    let vigente = true;
    const terminar = (modal) => vigente && setEstado((e) => (e.listo ? e : { listo: true, modal }));
    const espera = setTimeout(() => terminar(null), ESPERA_MAXIMA_MS);

    consultar(formulario).then(terminar, () => terminar(null));

    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [formulario, vistaPrevia]);

  useEffect(() => {
    if (vistaPrevia || !formulario || !sede || vistas.current.has(sede)) return undefined;
    let vigente = true;
    consultar(formulario, sede).then(
      (modal) => {
        if (!vigente) return;
        vistas.current.add(sede);
        if (modal) setEstado({ listo: true, modal });
      },
      () => {}
    );
    return () => {
      vigente = false;
    };
  }, [formulario, sede, vistaPrevia]);

  const cerrar = useCallback(() => setEstado({ listo: true, modal: null }), []);
  return { listo: estado.listo, modal: estado.modal, cerrar, vistaPrevia };
}
