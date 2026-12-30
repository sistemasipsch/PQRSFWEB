import React, { useState } from 'react';
import { api } from '../../../services/api';
import { TEXTO_CONFIRMACION_FUNCIONARIO, VERSION_POLITICA_DATOS } from '../../../constants/politicaDatos';
import useSolicitudForm from '../../form/hooks/useSolicitudForm';
import useAdjuntos from '../../form/hooks/useAdjuntos';
import DatosBasicosSection from '../../form/sections/DatosBasicosSection';
import DescripcionSection from '../../form/sections/DescripcionSection';
import MedioRespuestaSection from '../../form/sections/MedioRespuestaSection';
import AdjuntosField from '../../form/sections/AdjuntosField';
import SolicitudPreviewModal from '../../form/modals/SolicitudPreviewModal';
import AdjuntoLightbox from '../../form/modals/AdjuntoLightbox';
import RadicacionExitosaModal from '../../form/modals/RadicacionExitosaModal';
import TratamientoDatosModal from '../../form/modals/TratamientoDatosModal';
import AutorizacionCiudadano from './AutorizacionCiudadano';
import FormatoEscaneado from './FormatoEscaneado';
import HojaBuzon, { HOJA_EN_BLANCO, faltantesDeLaHoja, irACasilla } from './HojaBuzon';

/**
 * PQRSF registrada por un funcionario, con la sede y el área elegidas arriba: las secciones del formulario público o,
 * con `buzon`, la hoja PSIAU-FO-05 del buzón físico tal como es en papel.
 */
export default function PqrsfManualForm({ manual, area, ente = '', buzon = false }) {
  const form = useSolicitudForm(buzon ? HOJA_EN_BLANCO : undefined);
  const adjuntos = useAdjuntos();
  const [enviando, setEnviando] = useState(false);
  const [previewAbierto, setPreviewAbierto] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [radicacion, setRadicacion] = useState(null);
  const [autorizado, setAutorizado] = useState(false);
  const [modalDatos, setModalDatos] = useState(null); // 'aceptar' | 'ver' | null
  const [hoja, setHoja] = useState(null); // formato del buzón: queda adjunto
  const [marcarFaltantes, setMarcarFaltantes] = useState(false);
  const faltan = buzon ? faltantesDeLaHoja(form.datos) : [];

  /** El escaneado ocupa un solo lugar entre los adjuntos: al cambiarlo se quita el anterior. */
  const cambiarHoja = (archivo) => {
    const anterior = adjuntos.items.findIndex((i) => i.file === hoja);
    if (anterior >= 0) adjuntos.quitar(anterior);
    setHoja(archivo);
    setTimeout(() => adjuntos.agregar([archivo]));
  };

  const revisar = (e) => {
    e.preventDefault();
    if (!manual.sede) return manual.onError('Seleccione la sede de la solicitud.');
    if (!area) return manual.onError('Seleccione el área a la que corresponde la solicitud.');
    if (faltan.length) {
      setMarcarFaltantes(true);
      manual.onError('');
      return irACasilla(faltan[0][0]);
    }
    const problema = form.validar();
    if (problema) return manual.onError(problema);
    manual.onError('');
    setPreviewAbierto(true);
  };

  const radicar = async () => {
    setEnviando(true);
    try {
      const payload = form.construirPayload(adjuntos.archivos);
      payload.set('sede', manual.sede);
      payload.set('area', area);
      if (ente) payload.set('enteControl', ente);
      if (manual.serie) payload.set('serie', manual.serie);
      payload.append('aceptaTratamientoDatos', String(autorizado));
      payload.append('versionPoliticaDatos', VERSION_POLITICA_DATOS);
      const respuesta = await api.radicarPqrsfManual(payload);
      setRadicacion(respuesta);
      manual.onRadicada(respuesta);
    } catch (err) {
      manual.onError(err.message || 'Ocurrió un error al procesar la solicitud.');
    } finally {
      setPreviewAbierto(false);
      setEnviando(false);
    }
  };

  return (
    <>
      <AutorizacionCiudadano autorizado={autorizado} onAbrir={setModalDatos} />

      <form className={`pqrs-form ${autorizado ? '' : 'form-bloqueado'}`} onSubmit={revisar} noValidate aria-disabled={!autorizado}>
        <fieldset className={`form-fieldset-reset ${hoja ? 'con-hoja' : ''}`} disabled={!autorizado}>
          {buzon ? (
            <>
              <FormatoEscaneado onLeido={form.llenar} onArchivo={cambiarHoja} />
              <HojaBuzon form={form} faltantes={marcarFaltantes ? faltan : []} />
              <section className="form-card-block">
                <AdjuntosField adjuntos={adjuntos} onVerPreliminar={setLightbox} />
                <div className="papel-pie">
                  {faltan.length ? (
                    <span aria-live="polite">
                      {faltan.length === 1 ? 'Falta 1 casilla' : `Faltan ${faltan.length} casillas`}: <strong>{faltan[0][1]}</strong>
                      <button type="button" className="datos-link" onClick={() => irACasilla(faltan[0][0])}>
                        Ir a llenarla
                      </button>
                    </span>
                  ) : (
                    <span aria-live="polite">La hoja está completa.</span>
                  )}
                  <button type="submit" className="btn-submit" disabled={enviando}>
                    Revisar y radicar
                  </button>
                </div>
              </section>
            </>
          ) : (
            <>
              <DatosBasicosSection form={form} conSede={false} />
              <DescripcionSection form={form} adjuntos={adjuntos} onVerPreliminar={setLightbox} tipoEnFichas />
              <MedioRespuestaSection form={form} enviando={enviando} conFirma={false} />
            </>
          )}
        </fieldset>
      </form>

      {modalDatos && (
        <TratamientoDatosModal
          aceptado={autorizado}
          soloLectura={modalDatos === 'ver'}
          subtitulo="Infórmela al ciudadano antes de registrar su solicitud."
          textoAceptacion={TEXTO_CONFIRMACION_FUNCIONARIO}
          textoRechazar="Cancelar"
          textoAceptar="Confirmar y continuar"
          onAceptar={() => {
            setAutorizado(true);
            setModalDatos(null);
          }}
          onRechazar={() => setModalDatos(null)}
          onCerrar={() => setModalDatos(null)}
        />
      )}

      {lightbox && <AdjuntoLightbox item={lightbox} onClose={() => setLightbox(null)} />}

      {previewAbierto && (
        <SolicitudPreviewModal
          datos={{ ...form.datos, sede: manual.sede, area }}
          archivos={adjuntos.items}
          enviando={enviando}
          onEditar={() => setPreviewAbierto(false)}
          onConfirmar={radicar}
        />
      )}

      {radicacion && (
        <RadicacionExitosaModal
          radicacion={radicacion}
          onNueva={manual.onNueva}
          texto={`Sede: ${radicacion.sede} · Área: ${radicacion.area}. Radicada y asignada por ${radicacion.radicadoPorNombre}.`}
        />
      )}
    </>
  );
}
