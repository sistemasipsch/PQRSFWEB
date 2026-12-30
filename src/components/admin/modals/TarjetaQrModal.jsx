import React, { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import { Alert } from '../common/Field';
import { api } from '../../../services/api';
import { descargarArchivo } from '../../../utils/archivos';
import { dibujarTarjeta, pngDe } from '../../../utils/tarjetaQr';

/** Tarjeta lista para imprimir o compartir, con lo que se guardó en Configuración → Tarjeta QR. */
export default function TarjetaQrModal({ puedeConfigurar, onClose }) {
  const lienzo = useRef(null);
  const [lista, setLista] = useState(false);
  const [sinEnlace, setSinEnlace] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    api
      .tarjetaQr()
      .then(async (t) => {
        if (!vivo) return;
        if (t.ponerQr && !t.enlace) return setSinEnlace(true);
        await dibujarTarjeta(lienzo.current, t);
        if (vivo) setLista(true);
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, []);

  const descargar = async () => {
    try {
      descargarArchivo(await pngDe(lienzo.current), 'Tarjeta_QR_satisfaccion_servicios.png');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Modal
      title="Tarjeta con el código QR"
      subtitle="Lista para imprimir o enviar"
      onClose={onClose}
      width={520}
      footer={
        <button type="button" className="tail-btn-primary" onClick={descargar} disabled={!lista}>
          <Icon name="download" size={16} /> Descargar imagen
        </button>
      }
    >
      <div className="tail-modal-body">
        {error && <Alert tipo="error">{error}</Alert>}
        {sinEnlace ? (
          <Alert tipo="error">
            Falta el enlace del formulario.{' '}
            {puedeConfigurar
              ? 'Escríbalo en Configuración → Tarjeta QR.'
              : 'Pídale al administrador que lo escriba en Configuración → Tarjeta QR.'}
          </Alert>
        ) : (
          <canvas ref={lienzo} className="srv-tarjeta" aria-label="Tarjeta con el código QR de la encuesta" />
        )}
      </div>
    </Modal>
  );
}
