import React, { useEffect, useRef, useState } from 'react';
import Icon from '../common/Icon';
import { api } from '../../../services/api';

/** Formato PSIAU-FO-05 del buzón físico: se sube el escaneado, se llena el formulario con lo que se lea y la hoja queda a la vista. */
export default function FormatoEscaneado({ onLeido, onArchivo }) {
  const [hoja, setHoja] = useState(null); // { nombre, url, pdf }
  const [leyendo, setLeyendo] = useState(false);
  const [notas, setNotas] = useState([]);
  const [error, setError] = useState('');
  const url = useRef('');
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);

  const subir = async (archivo) => {
    if (!archivo) return;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(archivo);
    setHoja({ nombre: archivo.name, url: url.current, pdf: /\.pdf$/i.test(archivo.name) });
    onArchivo(archivo);
    setNotas([]);
    setError('');
    setLeyendo(true);
    try {
      const r = await api.interpretarCorreo([archivo], '');
      if (!vivo.current) return;
      const llenos = onLeido(r.datos);
      setNotas([
        llenos
          ? `Se llenaron ${llenos} campos. Compárelos con la hoja antes de radicar.`
          : 'No se pudo leer lo escrito: digítelo mirando la hoja.',
        ...r.notas.filter((n) => !n.includes('compare'))
      ]);
    } catch (e) {
      if (vivo.current) setError(`${e.message} Puede digitarlo mirando la hoja.`);
    } finally {
      if (vivo.current) setLeyendo(false);
    }
  };

  return (
    <section className={`form-card-block formato-escaneado ${hoja ? 'con-hoja' : ''}`}>
      <div className="formato-escaneado-barra">
        <div>
          <strong>Formato del buzón PQRSF</strong>
          <small>Suba el formato escaneado o una foto: se llena el formulario y el archivo queda adjunto.</small>
        </div>
        <label className={`formato-escaneado-boton ${leyendo ? 'ocupado' : ''}`}>
          <Icon name="paperclip" size={16} /> {leyendo ? 'Leyendo…' : hoja ? 'Cambiar archivo' : 'Subir formato'}
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            hidden
            disabled={leyendo}
            onChange={(e) => {
              subir(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {error && (
        <div className="form-error-banner" role="alert">
          {error}
        </div>
      )}
      {notas.length > 0 && (
        <ul className="formato-escaneado-notas" aria-live="polite">
          {notas.map((n) => (
            <li key={n}>{n.charAt(0).toUpperCase() + n.slice(1)}</li>
          ))}
        </ul>
      )}
      {hoja &&
        (hoja.pdf ? (
          <iframe src={`${hoja.url}#toolbar=0&navpanes=0&view=FitH`} title={hoja.nombre} className="formato-escaneado-hoja" />
        ) : (
          <div className="formato-escaneado-hoja">
            <img src={hoja.url} alt={hoja.nombre} />
          </div>
        ))}
    </section>
  );
}
