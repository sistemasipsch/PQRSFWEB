import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { FormGroup, SelectField, TextField } from '../form/fields/FormFields';
import TratamientoDatosModal from '../form/modals/TratamientoDatosModal';
import ModalAnuncio from '../form/modals/ModalAnuncio';
import FondoCargando from '../form/modals/FondoCargando';
import useModalFormulario from '../../hooks/useModalFormulario';
import AdjuntoLightbox from '../form/modals/AdjuntoLightbox';
import DocumentoSoporteField from './DocumentoSoporteField';
import ReintegroPreviewModal from './ReintegroPreviewModal';
import ReintegroExitosoModal from './ReintegroExitosoModal';
import PersonaReintegroFields from './PersonaReintegroFields';
import {
  DECLARACION_TERMINOS,
  DOCUMENTOS_REINTEGRO,
  DOCUMENTO_REINTEGRO,
  REQUISITOS_REINTEGRO,
  SECCIONES_DATOS_REINTEGRO,
  TEXTO_ACEPTACION_DATOS_REINTEGRO,
  TEXTO_CONFIRMACION_DATOS_REINTEGRO,
  TIPOS_CUENTA,
  TIPOS_DOCUMENTO_REINTEGRO,
  crearReintegroInicial,
  datosSegunTipoPersona,
  hayTerceroReintegro,
  validarPersonaReintegro
} from '../../constants/reintegro';
import AutorizacionCiudadano from '../admin/radicacion/AutorizacionCiudadano';
import { hoyISO } from '../../constants/formulario';
import { formatearBytes } from '../../utils/format';
import { soloDigitos, validarEmail } from '../../utils/validacion';
import { errorTelefonoAlEnviar } from '../../utils/telefono';
import CampoTelefono from '../form/fields/CampoTelefono';
import CampoSede from '../form/fields/CampoSede';
import '../../styles/form.css';
import '../../styles/reintegro.css';

// REGLA: documentos, teléfonos y cuentas reciben SOLO números (sin puntos, guiones, letras ni signos)
const RE_DOCUMENTO = /^[0-9]{3,15}$/;
const soloDocumento = (v = '') => soloDigitos(v).slice(0, 15);
const extension = (nombre) => nombre.substring(nombre.lastIndexOf('.')).toLowerCase();

/** Un archivo por documento soporte (con vista previa por URL de objeto). */
function useDocumentos() {
  const [items, setItems] = useState({}); // campo → { file, name, size, type, url }
  const [errores, setErrores] = useState({});
  const ref = useRef(items);
  ref.current = items;

  useEffect(() => () => Object.values(ref.current).forEach((i) => i?.url && URL.revokeObjectURL(i.url)), []);

  const seleccionar = useCallback((campo, file) => {
    if (!file) return;
    let error = '';
    if (!DOCUMENTO_REINTEGRO.extensiones.includes(extension(file.name)))
      error = 'Formato no permitido. Adjunte un PDF o una imagen (JPG, PNG).';
    else if (file.size > DOCUMENTO_REINTEGRO.maxBytes) error = `El archivo pesa ${formatearBytes(file.size)}; el máximo es 10 MB.`;
    setErrores((e) => ({ ...e, [campo]: error }));
    if (error) return;
    setItems((prev) => {
      if (prev[campo]?.url) URL.revokeObjectURL(prev[campo].url);
      const type = extension(file.name) === '.pdf' ? 'pdf' : 'image';
      return { ...prev, [campo]: { file, name: file.name, size: formatearBytes(file.size), type, url: URL.createObjectURL(file) } };
    });
  }, []);

  const quitar = useCallback((campo) => {
    setItems((prev) => {
      if (prev[campo]?.url) URL.revokeObjectURL(prev[campo].url);
      const { [campo]: _, ...resto } = prev;
      return resto;
    });
    setErrores((e) => ({ ...e, [campo]: '' }));
  }, []);

  const limpiar = useCallback(() => {
    Object.values(ref.current).forEach((i) => i?.url && URL.revokeObjectURL(i.url));
    setItems({});
    setErrores({});
  }, []);

  return { items, errores, setErrores, seleccionar, quitar, limpiar };
}

function SeccionHeader({ titulo, subtitulo, children }) {
  return (
    <div className="form-section-header">
      <div className="section-title-wrap">
        <h2 className="section-title">{titulo}</h2>
        {subtitulo && <h3 className="section-subtitle">{subtitulo}</h3>}
      </div>
      {children}
    </div>
  );
}

/**
 * Formulario público de Solicitud de reintegro.
 * Mismo flujo y estilos que el formulario PQRSF: autorización de datos → diligenciar → vista previa → radicar → confirmación.
 *
 * `manual`: lo usa un funcionario en /gestion → Radicación manual. La sede y los mensajes de error se manejan arriba,
 * en esa vista, y no aparecen la presentación, el modal informativo ni «No soy un robot».
 */
export default function ReintegroForm({ manual = null }) {
  const [datos, setDatos] = useState(crearReintegroInicial);
  const docs = useDocumentos();
  const [error, setError] = useState('');
  const [correoInvalido, setCorreoInvalido] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [previewAbierto, setPreviewAbierto] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [radicacion, setRadicacion] = useState(null);
  const [aceptoDatos, setAceptoDatos] = useState(false);
  const [modalDatos, setModalDatos] = useState(manual ? null : 'aceptar'); // 'aceptar' | 'ver' | null
  // Modal informativo configurado en /gestion → Modales: se muestra antes de la autorización de datos
  const anuncio = useModalFormulario(manual ? null : 'REINTEGROS', datos.sede);
  const [noSoyRobot, setNoSoyRobot] = useState(false);
  // Radicación manual: la sección del tercero solo se abre si el pago va a un tercero
  const [conTercero, setConTercero] = useState(!manual);

  const setCampo = useCallback((nombre, valor) => {
    setDatos((d) => ({ ...d, [nombre]: valor }));
    if (nombre === 'pagadorCorreo') setCorreoInvalido(valor.length > 0 && !validarEmail(valor));
  }, []);
  const onChange = (e) => setCampo(e.target.name, e.target.value);
  const onDocumento = (e) => setCampo(e.target.name, soloDocumento(e.target.value));
  const onDigitos = (max) => (e) => setCampo(e.target.name, soloDigitos(e.target.value).slice(0, max));

  const marcarTercero = (si) => {
    setConTercero(si);
    if (si) return;
    // Al desmarcar no pueden quedar datos ocultos del tercero
    const vacios = Object.entries(crearReintegroInicial()).filter(([k]) => k.startsWith('tercero'));
    setDatos((d) => ({ ...d, ...Object.fromEntries(vacios) }));
  };

  const mostrarError = (mensaje) => {
    if (manual) return manual.onError(mensaje);
    setError(mensaje);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Mensaje de la primera regla incumplida, o null. */
  const validar = () => {
    const d = datos;
    if (manual && !manual.sede) return 'Seleccione la sede de la solicitud.';
    if (!d.fechaRecepcion) return 'Indique la fecha de recepción.';
    const pagador = validarPersonaReintegro(d, 'pagador', 'de quien realizó el pago', true);
    if (pagador) return pagador;
    if (!RE_DOCUMENTO.test(d.pagadorNumeroDocumento))
      return 'El número de documento de quien realizó el pago solo puede contener números, sin puntos ni letras (entre 3 y 15 dígitos).';
    if (!validarEmail(d.pagadorCorreo)) return 'El correo electrónico no es válido. Debe contener @ y un dominio (ej: nombre@correo.com).';
    const telefonoMal = errorTelefonoAlEnviar(d.pagadorTelefono, 'Teléfono de contacto', { indicativo: d.pagadorPaisTel });
    if (telefonoMal) return telefonoMal;
    if (!d.motivo.trim()) return 'Describa el motivo de la solicitud de reintegro.';
    if (hayTerceroReintegro(d)) {
      const tercero = validarPersonaReintegro(d, 'tercero', 'del tercero', true);
      if (tercero) return `${tercero} (o ${manual ? 'desmarque el pago a un tercero' : 'deje la sección 3 en blanco'})`;
      if (!RE_DOCUMENTO.test(d.terceroNumeroDocumento))
        return 'Para el pago a un tercero, indique un número de identificación válido (solo números, entre 3 y 15 dígitos).';
    }
    const titular = validarPersonaReintegro(d, 'titular', 'del titular de la cuenta', false);
    if (titular) return titular;
    if (!RE_DOCUMENTO.test(d.titularNumeroDocumento))
      return 'El número de identificación del titular de la cuenta solo puede contener números, sin puntos ni letras (entre 3 y 15 dígitos).';
    if (!d.banco.trim()) return 'Ingrese el nombre de la entidad bancaria.';
    if (!TIPOS_CUENTA.includes(d.tipoCuenta)) return 'Seleccione el tipo de cuenta (Ahorros o Corriente).';
    if (!/^[0-9]{4,30}$/.test(d.numeroCuenta)) return 'Ingrese un número de cuenta válido (solo números).';
    const faltante = DOCUMENTOS_REINTEGRO.find((doc) => doc.requerido && !docs.items[doc.campo]);
    if (faltante) {
      docs.setErrores((e) => ({ ...e, [faltante.campo]: 'Este documento es obligatorio.' }));
      return `Adjunte el documento: ${faltante.label}.`;
    }
    if (!d.aceptaTerminos) return 'Debe aceptar la declaración y los términos para enviar la solicitud.';
    if (!manual && !noSoyRobot) return 'Marque la casilla «No soy un robot» para enviar la solicitud.';
    return null;
  };

  const revisar = (e) => {
    e.preventDefault();
    if (!aceptoDatos) return setModalDatos('aceptar');
    const problema = validar();
    if (problema) return mostrarError(problema);
    setError('');
    manual?.onError('');
    setPreviewAbierto(true);
  };

  const radicar = async () => {
    setEnviando(true);
    setError('');
    try {
      const payload = new FormData();
      const { pagadorPaisTel, ...envio } = datosSegunTipoPersona(datos);
      // El teléfono viaja con el indicativo elegido con la bandera: "+57 3001234567"
      if (envio.pagadorTelefono) envio.pagadorTelefono = `${pagadorPaisTel || '+57'} ${envio.pagadorTelefono}`;
      Object.entries(envio).forEach(([k, v]) => payload.append(k, typeof v === 'boolean' ? String(v) : (v || '').trim()));
      payload.append('aceptaTratamientoDatos', 'true');
      if (manual) {
        payload.set('sede', manual.sede);
        if (manual.serie) payload.set('serie', manual.serie);
      } else payload.append('noSoyRobot', String(noSoyRobot));
      DOCUMENTOS_REINTEGRO.forEach((doc) => {
        const item = docs.items[doc.campo];
        if (item) payload.append(doc.campo, item.file);
      });
      const respuesta = await (manual ? api.radicarReintegroManual(payload) : api.radicarReintegro(payload));
      setPreviewAbierto(false);
      setRadicacion(respuesta);
      manual?.onRadicada(respuesta);
    } catch (err) {
      setPreviewAbierto(false);
      mostrarError(err.message || 'Ocurrió un error al procesar la solicitud.');
    } finally {
      setEnviando(false);
    }
  };

  const nuevaSolicitud = () => {
    setRadicacion(null);
    setDatos(crearReintegroInicial());
    setCorreoInvalido(false);
    docs.limpiar();
    setNoSoyRobot(false);
    setAceptoDatos(false);
    setModalDatos('aceptar');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const accept = DOCUMENTO_REINTEGRO.extensiones.join(',');

  const Marco = manual ? 'div' : 'main';
  return (
    <Marco className={manual ? undefined : 'main-wrapper'}>
      <div className={manual ? undefined : 'form-container'}>
        {!manual && (
          <section className="intro-section">
            <h1 className="main-title">Solicitud de reintegro</h1>
            <div className="intro-content">
              <p>
                Apreciado usuario: Para dar trámite a esta solicitud, lo invitamos a radicar su requerimiento en el formulario de solicitud
                de reintegro dispuesto en la página web de la IPS, a través de la opción:{' '}
                <span className="brand-text">Atención al usuario / Solicitud de reintegros</span>.
              </p>
              <p>Para ello, es necesario adjuntar los siguientes documentos:</p>
              <ul className="reintegro-requisitos">
                {REQUISITOS_REINTEGRO.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p>Una vez recibidos los documentos conforme a lo solicitado, se procederá con el trámite correspondiente.</p>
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
              Para diligenciar el formulario debe aceptar la <strong>protección de datos personales</strong>.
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

        <form className={`pqrs-form ${aceptoDatos ? '' : 'form-bloqueado'}`} onSubmit={revisar} noValidate aria-disabled={!aceptoDatos}>
          <fieldset className="form-fieldset-reset" disabled={!aceptoDatos}>
            {/* 1. Datos de quien realizó el pago */}
            <section className="form-card-block">
              <SeccionHeader
                titulo="1. Datos de quien realizó el pago"
                subtitulo="A continuación, indíquenos la información de quien realizó el pago:"
              >
                <div className="reception-date-box">
                  <label htmlFor="fechaRecepcion">
                    Fecha de Recepción <span className="required">*</span>
                  </label>
                  <div className="styled-date-input">
                    <input
                      type="date"
                      id="fechaRecepcion"
                      name="fechaRecepcion"
                      max={hoyISO()}
                      value={datos.fechaRecepcion}
                      onChange={onChange}
                      required
                    />
                  </div>
                </div>
              </SeccionHeader>

              <fieldset className="form-fieldset">
                <PersonaReintegroFields prefijo="pagador" datos={datos} setCampo={setCampo} conRepresentante />
                <div className="form-row grid-2">
                  <SelectField
                    name="pagadorTipoDocumento"
                    label="Tipo de documento (T.D.)"
                    required
                    opciones={TIPOS_DOCUMENTO_REINTEGRO}
                    datos={datos}
                    onChange={onChange}
                  />
                  <TextField
                    name="pagadorNumeroDocumento"
                    label="Número"
                    required
                    datos={datos}
                    onChange={onDocumento}
                    inputMode="numeric"
                  />
                </div>
                <div className="form-row grid-2">
                  <FormGroup
                    id="pagadorCorreo"
                    label="Correo electrónico"
                    required
                    error={correoInvalido ? "Debe incluir '@' y un dominio válido" : null}
                  >
                    <input
                      type="email"
                      id="pagadorCorreo"
                      name="pagadorCorreo"
                      value={datos.pagadorCorreo}
                      onChange={onChange}
                      placeholder="ejemplo@correo.com"
                      className={correoInvalido ? 'input-has-error' : undefined}
                      maxLength={150}
                    />
                    {!correoInvalido && <span className="field-hint">Correo donde recibirá la confirmación y el número de radicado.</span>}
                  </FormGroup>
                  <CampoTelefono
                    id="pagadorTelefono"
                    label="Teléfono de contacto"
                    paisCodigo={datos.pagadorPaisTel}
                    onPaisChange={(codigo) => setCampo('pagadorPaisTel', codigo)}
                    value={datos.pagadorTelefono}
                    onValor={(v) => setCampo('pagadorTelefono', v)}
                  />
                </div>
              </fieldset>
            </section>

            {/* 2. Información de la transacción */}
            <section className="form-card-block seccion-transaccion">
              <SeccionHeader titulo="2. Información de la transacción" />
              <fieldset className="form-fieldset">
                <div className="form-row grid-2">
                  <TextField name="servicioAdquirido" label="Servicio adquirido" datos={datos} onChange={onChange} maxLength={200} />
                  <TextField name="numeroFactura" label="Número de factura" datos={datos} onChange={onChange} maxLength={60} />
                </div>
                {!manual && (
                  <div className="form-row grid-2">
                    <CampoSede datos={datos} onChange={onChange} label="Sede donde realizó el pago" />
                  </div>
                )}
                <div className="form-row single-field-row">
                  <div className="form-group full-width">
                    <label htmlFor="motivo">
                      Motivo de reintegro <span className="required">*</span>
                    </label>
                    <textarea
                      id="motivo"
                      name="motivo"
                      rows="6"
                      value={datos.motivo}
                      onChange={onChange}
                      maxLength={5000}
                      placeholder="Por favor, describa a continuación el motivo de la solicitud..."
                    />
                  </div>
                </div>
              </fieldset>
            </section>

            {/* 3. Autorización de pagos a terceros */}
            <section className="form-card-block">
              <SeccionHeader titulo="3. Autorización de pagos a terceros">
                {manual && (
                  <label className={`datos-check tercero-check ${conTercero ? 'on' : ''}`}>
                    <input type="checkbox" checked={conTercero} onChange={(e) => marcarTercero(e.target.checked)} />
                    <span>El pago se hace a un tercero</span>
                  </label>
                )}
              </SeccionHeader>
              {!manual && (
                <div className="form-tip-box reintegro-tip">
                  <p>Si el pago debe hacerse a un tercero diligencie la siguiente información. En caso contrario, déjelo en blanco.</p>
                </div>
              )}
              {conTercero && (
                <fieldset className="form-fieldset">
                  <PersonaReintegroFields
                    prefijo="tercero"
                    de="(Tercero)"
                    datos={datos}
                    setCampo={setCampo}
                    requerido={false}
                    conRepresentante
                  />
                  <div className="form-row grid-2">
                    <SelectField
                      name="terceroTipoDocumento"
                      label="Tipo de identificación (Tercero)"
                      opciones={TIPOS_DOCUMENTO_REINTEGRO}
                      datos={datos}
                      onChange={onChange}
                    />
                    <TextField
                      name="terceroNumeroDocumento"
                      label="Número de identificación (Tercero)"
                      datos={datos}
                      onChange={onDocumento}
                      inputMode="numeric"
                    />
                  </div>
                </fieldset>
              )}
            </section>

            {/* 4. Forma de pago */}
            <section className="form-card-block">
              <SeccionHeader titulo="4. Forma de pago" />
              <div className="form-tip-box reintegro-tip">
                <p>
                  Autorizo a la Sociedad <strong>IPS CLINICAL HOUSE S.A.S.</strong> para que este reintegro de dinero se realice por medio
                  de transferencia electrónica a la siguiente cuenta:
                </p>
              </div>
              <fieldset className="form-fieldset">
                <PersonaReintegroFields prefijo="titular" de="(Titular)" datos={datos} setCampo={setCampo} />
                <div className="form-row grid-2">
                  <SelectField
                    name="titularTipoDocumento"
                    label="Tipo de identificación (Titular)"
                    required
                    opciones={TIPOS_DOCUMENTO_REINTEGRO}
                    datos={datos}
                    onChange={onChange}
                  />
                  <TextField
                    name="titularNumeroDocumento"
                    label="Número de identificación (Titular)"
                    required
                    datos={datos}
                    onChange={onDocumento}
                    inputMode="numeric"
                  />
                </div>
                <div className="form-row grid-3">
                  <TextField
                    name="banco"
                    label="Nombre de entidad bancaria"
                    required
                    datos={datos}
                    onChange={onChange}
                    maxLength={120}
                    placeholder="Ej. Bancolombia, Davivienda..."
                  />
                  <FormGroup id="tipoCuenta" label="Tipo de cuenta" required>
                    <div className="tipo-cuenta-row" role="radiogroup" aria-label="Tipo de cuenta">
                      {TIPOS_CUENTA.map((t) => (
                        <label key={t} className={`channel-option-card tipo-cuenta-card ${datos.tipoCuenta === t ? 'active' : ''}`}>
                          <input type="radio" name="tipoCuenta" value={t} checked={datos.tipoCuenta === t} onChange={onChange} />
                          <span className="channel-card-title">{t}</span>
                        </label>
                      ))}
                    </div>
                  </FormGroup>
                  <TextField
                    name="numeroCuenta"
                    label="Número de cuenta"
                    required
                    datos={datos}
                    onChange={onDigitos(30)}
                    inputMode="numeric"
                  />
                </div>
              </fieldset>
            </section>

            {/* 5. Documentos adjuntos */}
            <section className="form-card-block">
              <SeccionHeader titulo="5. Documentos adjuntos" />
              <p className="section-desc reintegro-desc">Adjunte los soportes requeridos (Archivos PDF o imágenes legibles, máx. 10 MB).</p>

              <div className="doc-slot-grid">
                {DOCUMENTOS_REINTEGRO.map((doc) => (
                  <DocumentoSoporteField
                    key={doc.campo}
                    documento={doc}
                    item={docs.items[doc.campo]}
                    error={docs.errores[doc.campo]}
                    accept={accept}
                    onSeleccionar={(f) => docs.seleccionar(doc.campo, f)}
                    onQuitar={() => docs.quitar(doc.campo)}
                    onVer={setLightbox}
                  />
                ))}
              </div>

              <div className="subsection-divider">
                <h3 className="section-subtitle subtitle-strong">
                  Declaración y aceptación de términos <span className="required">*</span>
                </h3>
              </div>
              <div className="terminos-box" tabIndex={0}>
                {DECLARACION_TERMINOS}
              </div>
              <label className={`datos-check terminos-check ${datos.aceptaTerminos ? 'on' : ''}`}>
                <input type="checkbox" checked={datos.aceptaTerminos} onChange={(e) => setCampo('aceptaTerminos', e.target.checked)} />
                <span>
                  {manual
                    ? 'Confirmo que el usuario conoce y acepta la declaración y los términos anteriores.'
                    : 'He leído y acepto la declaración y los términos anteriores.'}
                </span>
              </label>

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
                  {manual ? 'Radicar solicitud' : 'Enviar solicitud'}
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
          secciones={SECCIONES_DATOS_REINTEGRO}
          textoAceptacion={manual ? TEXTO_CONFIRMACION_DATOS_REINTEGRO : TEXTO_ACEPTACION_DATOS_REINTEGRO}
          subtitulo={
            manual
              ? 'Infórmela al usuario antes de registrar su solicitud.'
              : 'Lea esta información antes de diligenciar la solicitud de reintegro.'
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

      {lightbox && <AdjuntoLightbox item={lightbox} onClose={() => setLightbox(null)} />}

      {previewAbierto && (
        <ReintegroPreviewModal
          datos={manual ? { ...datos, sede: manual.sede } : datos}
          documentos={docs.items}
          enviando={enviando}
          onEditar={() => setPreviewAbierto(false)}
          onConfirmar={radicar}
        />
      )}

      {radicacion && (
        <ReintegroExitosoModal
          radicacion={radicacion}
          onNueva={manual ? manual.onNueva : nuevaSolicitud}
          texto={
            manual
              ? `Sede: ${radicacion.sede}. Radicada por ${radicacion.radicadoPorNombre}. La confirmación se envía a ${radicacion.pagadorCorreo}.`
              : undefined
          }
        />
      )}
    </Marco>
  );
}
