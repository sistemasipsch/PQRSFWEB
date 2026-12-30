import React, { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { Alert } from '../common/Field';
import { PorRevisar } from '../radicacion/DatosLeidos';
import HojaBuzon, { HOJA_EN_BLANCO, faltantesDeLaHoja } from '../radicacion/HojaBuzon';
import useSolicitudForm from '../../form/hooks/useSolicitudForm';
import { api } from '../../../services/api';
import useDebounce from '../../../hooks/useDebounce';

const FORMATOS = '.eml,.pdf,.doc,.docx,.jpg,.jpeg,.png';
const MAX_ARCHIVOS = 4; // el correo y hasta 3 adjuntos

/** Correo exportado de Gmail → PQRSF: a la izquierda el correo, a la derecha la hoja PSIAU-FO-05, que se dibuja sola y se puede corregir. */
export default function ImportarCorreoModal({ onClose, onImportado }) {
  const [archivos, setArchivos] = useState([]);
  const [texto, setTexto] = useState('');
  const [vista, setVista] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const textoListo = useDebounce(texto, 600);
  const turno = useRef(0);
  const form = useSolicitudForm(HOJA_EN_BLANCO);
  const { dibujar } = form;

  useEffect(() => {
    const mio = ++turno.current; // solo cuenta la última lectura
    setError('');
    if (!archivos.length && !textoListo.trim()) {
      setVista(null);
      dibujar({});
      setLeyendo(false);
      return;
    }
    setLeyendo(true);
    api
      .interpretarCorreo(archivos, textoListo)
      .then((v) => {
        if (mio !== turno.current) return;
        setVista(v);
        dibujar({ ...v.datos, fechaRecepcion: v.recibidoEl.slice(0, 10) });
      })
      .catch((e) => {
        if (mio !== turno.current) return;
        setVista(null);
        setError(e.message);
      })
      .finally(() => mio === turno.current && setLeyendo(false));
  }, [archivos, textoListo, dibujar]);

  const agregar = (lista) => {
    const nuevos = [...archivos, ...Array.from(lista || [])];
    if (nuevos.length > MAX_ARCHIVOS) return setError('Suba el correo y máximo 3 adjuntos.');
    setArchivos(nuevos);
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      onImportado(await api.importarCorreo(archivos, texto, form.corregidos()));
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  };

  // En un correo el e-mail del paciente no es obligatorio
  const faltan = vista ? faltantesDeLaHoja(form.datos).filter(([c]) => c !== 'pacEmail') : [];
  // El tipo que no se reconoció queda como Petición hasta que alguien lo confirme
  const sinTipo = vista?.faltantes.some((f) => f.startsWith('Tipo de solicitud')) && !form.corregidos().tipoPeticion;
  const alDia = vista && !leyendo && texto === textoListo;

  return (
    <Modal
      title="Correo de Gmail a PQRSF"
      subtitle="Suba o pegue el correo: la PQRSF se dibuja sola al lado. Dé clic en cualquier casilla para corregirla."
      onClose={guardando ? undefined : onClose}
      width={1560}
      footer={
        <>
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="button" className="tail-btn-primary" onClick={guardar} disabled={!alDia || guardando}>
            {guardando ? 'Guardando…' : 'Generar PQRSF'}
          </button>
        </>
      }
    >
      <div className="tail-modal-body tail-importar">
        <section>
          <label
            className="tail-importar-zona"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              agregar(e.dataTransfer.files);
            }}
          >
            <Icon name="mail" size={22} />
            <strong>Subir el correo</strong>
            <span>En Gmail: abra el correo, menú ⋮ y «Descargar mensaje». También sirve un PDF, un Word o una foto.</span>
            <input
              type="file"
              multiple
              accept={FORMATOS}
              hidden
              onChange={(e) => {
                agregar(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {archivos.length > 0 && (
            <ul className="tail-archivos-lista">
              {archivos.map((a, i) => (
                <li key={`${a.name}-${i}`}>
                  <Icon name="paperclip" size={14} />
                  <span title={a.name}>{a.name}</span>
                  <button
                    type="button"
                    onClick={() => setArchivos(archivos.filter((_, j) => j !== i))}
                    aria-label={`Quitar ${a.name}`}
                    title="Quitar"
                  >
                    <Icon name="x" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="tail-importar-texto">
            O pegue aquí el texto del correo
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={100000}
              placeholder={'De: Nombre <correo@ejemplo.com>\nAsunto: …\n\nMensaje'}
            />
          </label>
        </section>

        <section className="tail-correo tail-importar-vista" aria-live="polite" aria-busy={leyendo}>
          {error && <Alert>{error}</Alert>}
          {leyendo && <p className="tail-correo-nota">Leyendo… Un escaneado o una foto puede tardar unos segundos.</p>}
          {vista && (
            <>
              <p className="tail-correo-nota">
                {vista.remitente
                  ? `Escribe ${vista.nombreRemitente || ''} (${vista.remitente}). Al radicarla se le responde con el número.`
                  : 'No se sabe quién lo envió: al radicarla no se le responde a nadie.'}
              </p>
              <PorRevisar notas={vista.notas} />
              <p className="tail-correo-nota">
                {faltan.length
                  ? `Faltan ${faltan.length}: ${faltan.map(([, n]) => n).join(', ')}. Puede llenarlos ahora o después.`
                  : sinTipo
                    ? 'No se reconoció el tipo de solicitud: quedará en la sala de espera para que lo confirme.'
                    : 'La hoja está completa: al generarla se radica de una vez.'}
              </p>
            </>
          )}
          <div className={`radicar-manual ${leyendo ? 'tail-loading-fade' : ''}`}>
            <fieldset className="tail-importar-hoja" disabled={!vista || guardando}>
              <HojaBuzon form={form} faltantes={faltan} delCorreo />
            </fieldset>
          </div>
        </section>
      </div>
    </Modal>
  );
}
