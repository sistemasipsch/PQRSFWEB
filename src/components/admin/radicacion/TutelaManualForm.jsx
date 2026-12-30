import React, { useState } from 'react';
import Icon from '../common/Icon';
import CamposTutela from './CamposTutela';
import AdjuntoLightbox from '../../form/modals/AdjuntoLightbox';
import RadicacionExitosaModal from '../../form/modals/RadicacionExitosaModal';
import useAdjuntos from '../../form/hooks/useAdjuntos';
import { ArchivosEnviar } from '../modals/RespuestaCorreoModal';
import { api } from '../../../services/api';
import { useTiposTutela } from '../../../hooks/useTutelas';
import useResponsables from '../../../hooks/useResponsables';
import {
  FORMATOS_TUTELA,
  MAX_ARCHIVOS_TUTELA,
  MAX_BYTES_TUTELA,
  aDatos,
  aFormulario,
  errorTutela,
  faltantesTutela
} from '../../../constants/tutelas';
import { pdfTutela } from '../../../utils/documentos';
import { formatearFechaHora } from '../../../utils/format';

/** Tutela o requerimiento que llegó en papel, por una plataforma o en una visita. La sede se elige arriba, como en los demás formularios. */
export default function TutelaManualForm({ manual }) {
  const [f, setF] = useState(() => aFormulario());
  const [enviando, setEnviando] = useState(false);
  const [radicada, setRadicada] = useState(null);
  const [viendo, setViendo] = useState(null);
  const { tipos } = useTiposTutela();
  const { responsables } = useResponsables();
  const adjuntos = useAdjuntos(MAX_BYTES_TUTELA, MAX_ARCHIVOS_TUTELA);
  const faltan = faltantesTutela(f, tipos.find((t) => String(t.id) === f.tipoId)?.clase);

  const radicar = async (e) => {
    e.preventDefault();
    if (!manual.sede) return manual.onError('Elija a qué sede corresponde.');
    if (faltan.length) return manual.onError(`Para radicarla falta: ${faltan.map(([, n]) => n).join(', ')}.`);
    const mal = errorTutela(f);
    if (mal) return manual.onError(mal);
    setEnviando(true);
    try {
      const t = await api.crearTutela({ archivos: adjuntos.archivos, datos: aDatos({ ...f, sede: manual.sede }), serie: manual.serie });
      setRadicada(t);
      manual.onRadicada(t);
    } catch (err) {
      manual.onError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <form onSubmit={radicar} noValidate className="form-card-block">
        <CamposTutela f={f} onCambio={(c) => setF((antes) => ({ ...antes, ...c }))} tipos={tipos} asignacion={{ responsables }} />
        <div className="tail-respuesta-archivos tail-tutela-documentos">
          <label className="tail-btn-secondary">
            <Icon name="paperclip" size={16} /> Adjuntar documentos
            <input
              type="file"
              multiple
              hidden
              accept={FORMATOS_TUTELA.join(',')}
              onChange={(e) => {
                adjuntos.agregar(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          {adjuntos.items.length ? (
            <ArchivosEnviar items={adjuntos.items} onVer={setViendo} onQuitar={adjuntos.quitar} />
          ) : (
            <small>El auto, el fallo o el oficio. Hasta {MAX_ARCHIVOS_TUTELA} archivos, 45 MB en total.</small>
          )}
          {adjuntos.error && <small className="tail-text-danger">{adjuntos.error}</small>}
        </div>
        <div className="papel-pie">
          <span aria-live="polite">
            {faltan.length ? `Falta: ${faltan.map(([, n]) => n).join(', ')}` : 'Tiene los datos necesarios para radicarla.'}
          </span>
          <button type="submit" className="btn-submit" disabled={enviando}>
            {enviando ? 'Radicando…' : 'Radicar'}
          </button>
        </div>
      </form>
      {viendo && <AdjuntoLightbox item={viendo} onClose={() => setViendo(null)} />}
      {radicada && (
        <RadicacionExitosaModal
          radicacion={radicada}
          onNueva={manual.onNueva}
          generarPdf={pdfTutela}
          texto={`${radicada.tipo} · ${radicada.entidad}. Vence el ${formatearFechaHora(radicada.fechaLimite)}`}
        />
      )}
    </>
  );
}
