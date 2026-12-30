import React, { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { Alert } from '../common/Field';
import { PorRevisar } from '../radicacion/DatosLeidos';
import CamposTutela from '../radicacion/CamposTutela';
import SerieTutela from '../radicacion/SerieTutela';
import { api } from '../../../services/api';
import { useSeriesTutela, useTiposTutela } from '../../../hooks/useTutelas';
import useCatalogos from '../../../hooks/useCatalogos';
import useResponsables from '../../../hooks/useResponsables';
import useDebounce from '../../../hooks/useDebounce';
import {
  FORMATOS_TUTELA,
  MAX_ARCHIVOS_TUTELA,
  MAX_BYTES_TUTELA,
  aDatos,
  aFormulario,
  errorTutela,
  faltantesTutela
} from '../../../constants/tutelas';

const admite = (nombre, formatos) => formatos.some((f) => nombre.toLowerCase().endsWith(f));

/**
 * Agrega una tutela o un requerimiento: a la izquierda el correo o los documentos, a la derecha su formato, que se llena solo y se
 * puede corregir. También sirve sin correo, llenándolo a mano. Con los datos completos se radica; si no, queda en la sala de espera.
 */
export default function AgregarTutelaModal({ user, sede = '', onClose, onAgregada }) {
  const [archivos, setArchivos] = useState([]);
  const [texto, setTexto] = useState('');
  const [vista, setVista] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [f, setF] = useState(() => aFormulario({ sede }));
  const [serie, setSerie] = useState('');
  const { tipos, error: errorTipos } = useTiposTutela();
  const series = useSeriesTutela();
  const { sedes } = useCatalogos();
  const { responsables } = useResponsables();
  const textoListo = useDebounce(texto, 600);
  const turno = useRef(0);
  const tocados = useRef(new Set()); // lo que escribió la persona no lo cambia una nueva lectura

  const cambiar = (cambios) => {
    Object.keys(cambios).forEach((c) => tocados.current.add(c));
    setError('');
    setF((antes) => ({ ...antes, ...cambios }));
  };

  useEffect(() => {
    const mio = ++turno.current; // solo cuenta la última lectura
    const llenar = (datos) =>
      setF((antes) => ({ ...aFormulario({ sede, ...datos }), ...Object.fromEntries([...tocados.current].map((c) => [c, antes[c]])) }));
    setError('');
    if (!archivos.length && !textoListo.trim()) {
      setVista(null);
      llenar({});
      setLeyendo(false);
      return;
    }
    setLeyendo(true);
    api
      .interpretarTutela(archivos, textoListo)
      .then((v) => {
        if (mio !== turno.current) return;
        setVista(v);
        llenar({ ...v.datos, sede: v.datos.sede || sede });
      })
      .catch((e) => {
        if (mio !== turno.current) return;
        setVista(null);
        setError(e.message);
      })
      .finally(() => mio === turno.current && setLeyendo(false));
  }, [archivos, textoListo, sede]);

  const agregar = (lista) => {
    const nuevos = [...archivos, ...Array.from(lista || [])];
    const malo = nuevos.find((a) => !admite(a.name, ['.eml', ...FORMATOS_TUTELA]));
    if (malo) return setError(`«${malo.name}» no se puede agregar: use el correo (.eml), PDF, Word o imágenes (JPG, PNG).`);
    if (nuevos.length > MAX_ARCHIVOS_TUTELA) return setError(`Suba máximo ${MAX_ARCHIVOS_TUTELA} archivos.`);
    if (nuevos.reduce((s, a) => s + a.size, 0) > MAX_BYTES_TUTELA) return setError('Los archivos suman más de 45 MB.');
    setArchivos(nuevos);
  };

  const tipo = tipos.find((t) => String(t.id) === f.tipoId);
  const faltan = faltantesTutela(f, tipo?.clase);
  // Lo que no se pudo leer como correo se puede guardar igual, como documento de una tutela escrita a mano
  const soloDocumentos = !vista && !texto.trim() && archivos.every((a) => admite(a.name, FORMATOS_TUTELA));
  const listo = !leyendo && !guardando && texto === textoListo && (Boolean(vista) || soloDocumentos);

  const guardar = async (esperar) => {
    const mal = errorTutela(f);
    if (mal) return setError(mal);
    setGuardando(true);
    setError('');
    try {
      onAgregada(await api.crearTutela({ archivos, texto, datos: aDatos(f), correo: Boolean(vista), esperar, serie }));
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  };

  return (
    <Modal
      title="Agregar tutela"
      subtitle="Suba o pegue el correo y el formato se llena solo. Si no llegó por correo, llénelo a mano."
      onClose={guardando ? undefined : onClose}
      width={1360}
      footer={
        <>
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button
            type="button"
            className={faltan.length ? 'tail-btn-primary' : 'tail-btn-secondary'}
            onClick={() => guardar(true)}
            disabled={!listo}
          >
            {guardando ? 'Guardando…' : 'Dejar en la sala de espera'}
          </button>
          {!faltan.length && (
            <button type="button" className="tail-btn-primary" onClick={() => guardar(false)} disabled={!listo}>
              <Icon name="check" size={16} /> Radicar
            </button>
          )}
        </>
      }
    >
      <div className="tail-modal-body tail-importar tail-importar-tutela">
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
            <strong>Subir el correo o los documentos</strong>
            <span>
              En Gmail: abra el correo, menú ⋮ y «Descargar mensaje». También sirve el auto, el fallo o el oficio en PDF, Word o foto.
            </span>
            <input
              type="file"
              multiple
              accept={['.eml', ...FORMATOS_TUTELA].join(',')}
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
              placeholder={'De: Juzgado <correo@cendoj.ramajudicial.gov.co>\nAsunto: Notificación auto admisorio tutela…\n\nMensaje'}
            />
          </label>
        </section>

        <section className="tail-importar-vista" aria-busy={leyendo}>
          <div aria-live="polite" className="tail-tutela-avisos">
            {(error || errorTipos) && <Alert tipo="error">{error || errorTipos}</Alert>}
            {leyendo && <p className="tail-correo-nota">Leyendo… Un escaneado o una foto puede tardar unos segundos.</p>}
            {vista && (
              <>
                <p className="tail-correo-nota">
                  {vista.motivo ? `Se reconoció por: ${vista.motivo}.` : 'No se reconoció qué es: elija el tipo.'}
                  {vista.archivos.length > 0 &&
                    ` Se guardarán ${vista.archivos.length} documento${vista.archivos.length === 1 ? '' : 's'}.`}
                </p>
                <PorRevisar notas={vista.notas} />
                {vista.relacionadas.length > 0 && (
                  <p className="tail-correo-nota">
                    Del mismo proceso ya hay:{' '}
                    {vista.relacionadas.map((r) => `${r.consecutivo || 'en espera'} (${r.tipo || 'sin tipo'})`).join(', ')}.
                  </p>
                )}
              </>
            )}
            <p className="tail-correo-nota">
              {faltan.length
                ? `Para radicarla falta: ${faltan.map(([, n]) => n).join(', ')}. Puede dejarla en la sala de espera y completarla después.`
                : 'Tiene los datos necesarios para radicarla.'}
            </p>
          </div>
          <fieldset className={`tail-importar-hoja ${leyendo ? 'tail-loading-fade' : ''}`} disabled={guardando}>
            <CamposTutela f={f} onCambio={cambiar} tipos={tipos} asignacion={{ user, sedes, permiso: 'RADICAR_TUTELAS', responsables }} />
            <SerieTutela series={series} value={serie} onChange={setSerie} />
          </fieldset>
        </section>
      </div>
    </Modal>
  );
}
