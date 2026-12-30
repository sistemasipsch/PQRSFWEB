import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { FormGroup, SelectField, TextField } from '../form/fields/FormFields';
import NombreFields from '../form/fields/NombreFields';
import TratamientoDatosModal from '../form/modals/TratamientoDatosModal';
import ModalAnuncio from '../form/modals/ModalAnuncio';
import FondoCargando from '../form/modals/FondoCargando';
import useModalFormulario from '../../hooks/useModalFormulario';
import SelectSemaforo from './SelectSemaforo';
import {
  AVISO_ENCUESTA,
  ENTIDADES,
  ENTIDAD_OTRA,
  INTRO_ENCUESTA,
  PREGUNTAS_CALIFICACION,
  PREGUNTA_EXPECTATIVAS,
  PREGUNTA_MEJORAR,
  SECCIONES_DATOS_ENCUESTA,
  SERVICIOS,
  TEXTO_ACEPTACION_DATOS_ENCUESTA,
  TEXTO_CONFIRMACION_DATOS_ENCUESTA,
  TITULO_ENCUESTA,
  TONO_OPCION,
  etiquetaOpcion,
  crearEncuestaInicial
} from '../../constants/encuesta';
import AutorizacionCiudadano from '../admin/radicacion/AutorizacionCiudadano';
import { TIPOS_DOCUMENTO } from '../../constants/formulario';
import { nombreValido, propsNombre, soloDigitos } from '../../utils/validacion';
import { errorTelefonoAlEnviar } from '../../utils/telefono';
import CampoTelefono from '../form/fields/CampoTelefono';
import CampoSede from '../form/fields/CampoSede';
import '../../styles/form.css';
import '../../styles/reintegro.css';
import '../../styles/encuesta.css';
import useBloquearScroll from '../../hooks/useBloquearScroll';

// REGLA: documentos, teléfonos y cuentas reciben SOLO números (sin puntos, guiones, letras ni signos)
const RE_DOCUMENTO = /^[0-9]{3,15}$/;
const soloDocumento = (v = '') => soloDigitos(v).slice(0, 15);

/** Pregunta de selección única con las opciones como tarjetas. */
/** Pregunta de calificación con su lista desplegable en semáforo. */
function PreguntaCalificacion({ numero, pregunta, valor, onSeleccionar }) {
  const id = `pregunta-${pregunta.campo}`;
  return (
    <div className="encuesta-pregunta">
      <label htmlFor={id} className="encuesta-pregunta-texto">
        <span className="encuesta-numero">{numero}</span>
        <span>
          {pregunta.texto}{' '}
          {pregunta.requerido ? <span className="required">*</span> : <span className="encuesta-opcional">(Opcional)</span>}
        </span>
      </label>
      <SelectSemaforo
        id={id}
        valor={valor}
        opciones={pregunta.opciones}
        onCambiar={(o) => onSeleccionar(pregunta.campo, o)}
        tonoDe={(o) => TONO_OPCION[o] || 'medio'}
        etiqueta={etiquetaOpcion}
      />
    </div>
  );
}

/** `registrada`: la encuesta guardada, cuando la registró un funcionario (radicación manual). */
function EncuestaEnviadaModal({ onNueva, registrada = null }) {
  useBloquearScroll();
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onNueva();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNueva]);

  return (
    <div className="modal-overlay">
      <div className="modal-content-card success-card" role="dialog" aria-modal="true" aria-labelledby="encuesta-ok">
        <button type="button" className="modal-close-x" onClick={onNueva} aria-label="Cerrar" title="Cerrar">
          &times;
        </button>
        <div className="success-badge-icon">&#10003;</div>
        <h2 id="encuesta-ok" className="success-title">
          {registrada ? '¡Encuesta registrada!' : '¡Gracias por responder la encuesta!'}
        </h2>
        <p className="success-text">
          {registrada
            ? `Radicado: ${registrada.consecutivo} · Paciente: ${registrada.pacienteNombre} · Sede: ${registrada.sede}. Registrada por ${registrada.radicadoPorNombre}.`
            : 'Sus respuestas fueron registradas. Nos ayudan a mejorar la calidad de los servicios de salud de la IPS Clinical House.'}
        </p>
        <div className="success-actions">
          <button type="button" className="btn-submit btn-inline" onClick={onNueva}>
            Diligenciar otra encuesta
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Formulario público de la Encuesta de satisfacción.
 * Flujo: autorización de datos → diligenciar → enviar → agradecimiento.
 *
 * `manual`: lo usa un funcionario en /gestion → Radicación manual (ver ReintegroForm).
 */
export default function EncuestaForm({ manual = null }) {
  const [datos, setDatos] = useState(crearEncuestaInicial);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);
  const [aceptoDatos, setAceptoDatos] = useState(false);
  const [modalDatos, setModalDatos] = useState(manual ? null : 'aceptar'); // 'aceptar' | 'ver' | null
  // Modal informativo configurado en /gestion → Modales: se muestra antes de la autorización de datos
  const anuncio = useModalFormulario(manual ? null : 'SATISFACCION', datos.sede);
  const [noSoyRobot, setNoSoyRobot] = useState(false);

  const setCampo = useCallback((nombre, valor) => setDatos((d) => ({ ...d, [nombre]: valor })), []);
  const onChange = (e) => setCampo(e.target.name, e.target.value);

  // La sede va junto a la entidad; si la entidad es «Otros», baja a la siguiente fila para dar espacio a «¿Cuál entidad?»
  // (en la radicación manual la sede se elige arriba, con los datos de quien radica)
  const campoSede = manual ? null : (
    <CampoSede name="sede" label="¿En qué sede recibió la atención?" required datos={datos} onChange={onChange} />
  );

  const mostrarError = (mensaje) => {
    if (manual) return manual.onError(mensaje);
    setError(mensaje);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Mensaje de la primera regla incumplida, o null. */
  const validar = () => {
    const d = manual ? { ...datos, sede: manual.sede } : datos;
    if (manual && !d.sede) return 'Seleccione la sede en la que recibió la atención.';
    if (!d.pacientePrimerApellido.trim()) return 'Ingrese el primer apellido del paciente.';
    if (!d.pacienteSegundoApellido.trim()) return 'Ingrese el segundo apellido del paciente.';
    if (!d.pacientePrimerNombre.trim()) return 'Ingrese el primer nombre del paciente.';
    const partes = [d.pacientePrimerApellido, d.pacienteSegundoApellido, d.pacientePrimerNombre, d.pacienteSegundoNombre];
    if (partes.some((p) => p.trim() && !nombreValido(p))) return 'Revise el nombre del paciente: solo se permiten letras.';
    if (!d.tipoDocumento) return 'Seleccione el tipo de documento de identidad.';
    if (!RE_DOCUMENTO.test(d.documento))
      return 'El documento de identidad solo puede contener números, sin puntos ni letras (entre 3 y 15 dígitos).';
    if (!d.telefono) return 'Ingrese el teléfono de contacto.';
    const telefonoMal = errorTelefonoAlEnviar(d.telefono, 'Teléfono de contacto', { indicativo: d.paisTel });
    if (telefonoMal) return telefonoMal;
    if (!d.entidad) return 'Seleccione la entidad a la que pertenece o si es servicio particular.';
    if (d.entidad === ENTIDAD_OTRA && !d.entidadOtra.trim()) return 'Escriba el nombre de la entidad a la que pertenece.';
    if (!d.sede) return 'Seleccione la sede en la que recibió la atención.';
    if (!d.servicio) return 'Seleccione el servicio que recibió por parte de la Clinical House.';
    if (!d.profesional.trim()) return 'Indique el profesional que lo atendió.';
    const sinResponder = PREGUNTAS_CALIFICACION.find((p) => p.requerido && !d[p.campo]);
    if (sinResponder) return `Responda la pregunta: ${sinResponder.texto}`;
    if (!d.servicioMejorar.trim()) return 'Indique qué servicio le gustaría que mejoremos y por qué.';
    if (!manual && !noSoyRobot) return 'Marque la casilla «No soy un robot» para enviar la encuesta.';
    return null;
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!aceptoDatos) return setModalDatos('aceptar');
    const problema = validar();
    if (problema) return mostrarError(problema);

    setEnviando(true);
    setError('');
    manual?.onError('');
    try {
      const { entidadOtra, paisTel, ...resto } = datos;
      const payload = Object.fromEntries(Object.entries(resto).map(([k, v]) => [k, (v || '').trim()]));
      // El teléfono viaja con el indicativo elegido con la bandera: "+57 3001234567"
      payload.telefono = `${paisTel || '+57'} ${payload.telefono}`;
      if (payload.entidad === ENTIDAD_OTRA) payload.entidad = `${ENTIDAD_OTRA}: ${entidadOtra.trim()}`;
      if (manual) {
        const registrada = await api.registrarEncuestaManual({
          ...payload,
          sede: manual.sede,
          serie: manual.serie,
          aceptaTratamientoDatos: true
        });
        setEnviada(registrada);
        manual.onRadicada(registrada);
      } else {
        await api.enviarEncuesta({ ...payload, aceptaTratamientoDatos: true, noSoyRobot });
        setEnviada(true);
      }
    } catch (err) {
      mostrarError(err.message || 'Ocurrió un error al enviar la encuesta.');
    } finally {
      setEnviando(false);
    }
  };

  const nuevaEncuesta = () => {
    setEnviada(false);
    setDatos(crearEncuestaInicial());
    setNoSoyRobot(false);
    setAceptoDatos(false);
    setModalDatos('aceptar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const Marco = manual ? 'div' : 'main';
  return (
    <Marco className={manual ? undefined : 'main-wrapper'}>
      <div className={manual ? undefined : 'form-container'}>
        {!manual && (
          <section className="intro-section encuesta-intro">
            <h1 className="main-title">{TITULO_ENCUESTA}</h1>
            <div className="intro-content">
              <p>{INTRO_ENCUESTA}</p>
              <p>
                <strong>{AVISO_ENCUESTA}</strong>
              </p>
            </div>
            <div className="star-divider">
              <span className="star-icon">★</span>
            </div>
          </section>
        )}

        {manual ? (
          <AutorizacionCiudadano autorizado={aceptoDatos} onAbrir={setModalDatos} />
        ) : aceptoDatos ? (
          <div className="datos-estado ok">
            <span>✓ Usted autorizó el tratamiento de sus datos personales.</span>
            <button type="button" className="datos-link" onClick={() => setModalDatos('ver')}>
              Ver protección de datos
            </button>
          </div>
        ) : (
          <div className="datos-estado pendiente" role="alert">
            <span>
              Para diligenciar la encuesta debe aceptar la <strong>protección de datos personales</strong>.
            </span>
            <button type="button" className="btn-submit btn-inline" onClick={() => setModalDatos('aceptar')}>
              Leer y aceptar
            </button>
          </div>
        )}

        {error && (
          <div className="form-error-banner" role="alert">
            {error}
          </div>
        )}

        <form className={`pqrs-form ${aceptoDatos ? '' : 'form-bloqueado'}`} onSubmit={enviar} noValidate aria-disabled={!aceptoDatos}>
          <fieldset className="form-fieldset-reset" disabled={!aceptoDatos}>
            {/* 1. Datos de quien diligencia la encuesta */}
            <section className="form-card-block seccion-encuesta">
              <div className="form-section-header">
                <div className="section-title-wrap">
                  <h2 className="section-title">1. Datos del paciente</h2>
                  <h3 className="section-subtitle">Información de la persona que recibió la atención.</h3>
                </div>
              </div>
              <fieldset className="form-fieldset">
                <NombreFields prefijo="paciente" datos={datos} setCampo={setCampo} />
                <div className="form-row grid-3">
                  <SelectField
                    name="tipoDocumento"
                    label="Tipo de documento"
                    required
                    datos={datos}
                    onChange={onChange}
                    opciones={TIPOS_DOCUMENTO}
                  />
                  <FormGroup id="documento" label="Número de documento de identidad" required>
                    <input
                      type="text"
                      id="documento"
                      name="documento"
                      inputMode="numeric"
                      placeholder="Solo números, sin puntos"
                      value={datos.documento}
                      onChange={(e) => setCampo('documento', soloDocumento(e.target.value))}
                    />
                  </FormGroup>
                  <CampoTelefono
                    id="telefono"
                    label="Teléfono de contacto"
                    required
                    paisCodigo={datos.paisTel}
                    onPaisChange={(codigo) => setCampo('paisTel', codigo)}
                    value={datos.telefono}
                    onValor={(v) => setCampo('telefono', v)}
                  />
                </div>
              </fieldset>
            </section>

            {/* 2. Entidad y atención recibida */}
            <section className="form-card-block seccion-encuesta">
              <div className="form-section-header">
                <div className="section-title-wrap">
                  <h2 className="section-title">2. Información de la atención</h2>
                  <h3 className="section-subtitle">Entidad a la que está afiliado y servicio que recibió.</h3>
                </div>
              </div>
              <fieldset className="form-fieldset">
                <div className={`form-row ${manual && datos.entidad !== ENTIDAD_OTRA ? 'single-field-row' : 'grid-2'}`}>
                  <SelectField
                    name="entidad"
                    label="Entidad a la que pertenece o si es servicio particular"
                    required
                    datos={datos}
                    onChange={onChange}
                    opciones={ENTIDADES}
                    placeholder="Seleccione la entidad a la que pertenece"
                  />
                  {datos.entidad === ENTIDAD_OTRA ? (
                    <TextField
                      name="entidadOtra"
                      label="¿Cuál entidad?"
                      required
                      datos={datos}
                      onChange={onChange}
                      maxLength={120}
                      placeholder="Escriba el nombre de la entidad"
                    />
                  ) : (
                    campoSede
                  )}
                </div>
                {campoSede && datos.entidad === ENTIDAD_OTRA && <div className="form-row grid-2">{campoSede}</div>}
                <div className="form-row grid-2">
                  <SelectField
                    name="servicio"
                    label="¿Qué servicio recibió por parte de la Clinical House?"
                    required
                    datos={datos}
                    onChange={onChange}
                    opciones={SERVICIOS}
                    placeholder="Seleccione el servicio que recibió"
                  />
                  <FormGroup id="profesional" label="Profesional que lo atendio?" required>
                    <input
                      type="text"
                      id="profesional"
                      name="profesional"
                      value={datos.profesional}
                      {...propsNombre((v) => setCampo('profesional', v))}
                      maxLength={200}
                      placeholder="Nombre del profesional"
                    />
                  </FormGroup>
                </div>
              </fieldset>
            </section>

            {/* 3. Calificación */}
            <section className="form-card-block">
              <div className="form-section-header">
                <div className="section-title-wrap">
                  <h2 className="section-title">3. Califique su experiencia</h2>
                  <h3 className="section-subtitle">Seleccione la opción que mejor describa la atención recibida.</h3>
                </div>
              </div>
              <div className="encuesta-preguntas">
                {PREGUNTAS_CALIFICACION.map((p, i) => (
                  <PreguntaCalificacion key={p.campo} numero={i + 1} pregunta={p} valor={datos[p.campo]} onSeleccionar={setCampo} />
                ))}
              </div>

              <div className="encuesta-abiertas">
                <div className="form-row single-field-row">
                  <div className="form-group full-width">
                    <label htmlFor="servicioMejorar">
                      {PREGUNTA_MEJORAR} <span className="required">*</span>
                    </label>
                    <textarea
                      id="servicioMejorar"
                      className="encuesta-textarea"
                      name="servicioMejorar"
                      rows="3"
                      value={datos.servicioMejorar}
                      onChange={onChange}
                      maxLength={3000}
                    />
                  </div>
                </div>

                <div className="form-row single-field-row">
                  <div className="form-group full-width">
                    <label htmlFor="expectativas">{PREGUNTA_EXPECTATIVAS}</label>
                    <textarea
                      id="expectativas"
                      className="encuesta-textarea"
                      name="expectativas"
                      rows="3"
                      value={datos.expectativas}
                      onChange={onChange}
                      maxLength={3000}
                    />
                  </div>
                </div>
              </div>

              {!manual && (
                <label className={`robot-check ${noSoyRobot ? 'on' : ''}`}>
                  <input type="checkbox" checked={noSoyRobot} onChange={(e) => setNoSoyRobot(e.target.checked)} />
                  <span>
                    No soy un robot <span className="required">*</span>
                  </span>
                </label>
              )}

              <div className="submit-action-row">
                <button
                  type="submit"
                  className="btn-submit"
                  disabled={enviando || (!manual && !noSoyRobot)}
                  title={manual || noSoyRobot ? undefined : 'Marque la casilla «No soy un robot» para enviar'}
                >
                  {enviando ? 'Enviando…' : manual ? 'Registrar encuesta' : 'ENVIAR'}
                </button>
              </div>
            </section>
          </fieldset>
        </form>
      </div>

      {/* Mientras se consulta si hay modal, el fondo oscuro ya está puesto: así no parpadea al aparecer */}
      {!anuncio.listo && <FondoCargando />}
      {anuncio.modal && <ModalAnuncio modal={anuncio.modal} onCerrar={anuncio.cerrar} />}

      {anuncio.listo && !anuncio.modal && !anuncio.vistaPrevia && modalDatos && (
        <TratamientoDatosModal
          aceptado={aceptoDatos}
          soloLectura={modalDatos === 'ver'}
          secciones={SECCIONES_DATOS_ENCUESTA}
          textoAceptacion={manual ? TEXTO_CONFIRMACION_DATOS_ENCUESTA : TEXTO_ACEPTACION_DATOS_ENCUESTA}
          subtitulo={
            manual ? 'Infórmela al paciente antes de registrar la encuesta.' : 'Lea esta información antes de diligenciar la encuesta.'
          }
          {...(manual && { textoRechazar: 'Cancelar', textoAceptar: 'Confirmar y continuar' })}
          onAceptar={() => {
            setAceptoDatos(true);
            setModalDatos(null);
          }}
          onRechazar={() => {
            setAceptoDatos(false);
            setModalDatos(null);
          }}
          onCerrar={() => setModalDatos(null)}
        />
      )}

      {enviada && <EncuestaEnviadaModal onNueva={manual ? manual.onNueva : nuevaEncuesta} registrada={manual ? enviada : null} />}
    </Marco>
  );
}
