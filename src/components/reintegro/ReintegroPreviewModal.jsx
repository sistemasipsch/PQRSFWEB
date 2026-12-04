import React, { useEffect } from 'react';
import { DOCUMENTOS_REINTEGRO } from '../../constants/reintegro';
import '../../styles/form-preview.css';

const Dato = ({ label, children }) => (
  <div className="sp-dato">
    <dt>{label}</dt>
    <dd>{children || '—'}</dd>
  </div>
);

const unir = (...partes) => partes.filter(Boolean).join(' ');

/** Vista preliminar de la solicitud de reintegro antes de radicarla (mismo diseño que la de PQRSF). */
export default function ReintegroPreviewModal({ datos: d, documentos, enviando, onEditar, onConfirmar }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !enviando && onEditar();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [enviando, onEditar]);

  const hayTercero = Boolean(d.terceroNombre.trim() || d.terceroNumeroDocumento.trim());
  const adjuntos = DOCUMENTOS_REINTEGRO.filter((doc) => documentos[doc.campo]);

  return (
    <div className="sp-overlay" role="dialog" aria-modal="true" aria-labelledby="sp-titulo">
      <div className="sp-card">
        <button type="button" className="modal-close-x" onClick={onEditar} disabled={enviando} aria-label="Cerrar" title="Cerrar">
          &times;
        </button>
        <header className="sp-header">
          <img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" className="sp-logo" />
          <div>
            <h2 id="sp-titulo">Vista preliminar de su solicitud de reintegro</h2>
            <p>Revise la información. Si todo está correcto, confirme para radicarla.</p>
          </div>
        </header>

        <div className="sp-body">
          <section>
            <h3>Motivo del reintegro</h3>
            <div className="sp-texto">{d.motivo || <em>Sin descripción</em>}</div>
          </section>

          <div className="sp-grid">
            <section>
              <h3>Quien realizó el pago</h3>
              <dl>
                <Dato label="Nombre">{d.pagadorNombre}</Dato>
                {d.pagadorRepresentanteLegal && <Dato label="Rep. legal">{d.pagadorRepresentanteLegal}</Dato>}
                <Dato label="Documento">{unir(d.pagadorTipoDocumento, d.pagadorNumeroDocumento)}</Dato>
                <Dato label="Correo">{d.pagadorCorreo}</Dato>
                <Dato label="Teléfono">{d.pagadorTelefono}</Dato>
              </dl>
            </section>

            <section>
              <h3>Transacción</h3>
              <dl>
                <Dato label="Servicio">{d.servicioAdquirido}</Dato>
                <Dato label="Factura">{d.numeroFactura}</Dato>
                <Dato label="Recepción">{d.fechaRecepcion}</Dato>
              </dl>
              {hayTercero && (
                <>
                  <h3 style={{ marginTop: 14 }}>Pago a tercero</h3>
                  <dl>
                    <Dato label="Nombre">{d.terceroNombre}</Dato>
                    {d.terceroRepresentanteLegal && <Dato label="Rep. legal">{d.terceroRepresentanteLegal}</Dato>}
                    <Dato label="Identificación">{unir(d.terceroTipoDocumento, d.terceroNumeroDocumento)}</Dato>
                  </dl>
                </>
              )}
            </section>
          </div>

          <div className="sp-grid">
            <section>
              <h3>Cuenta para la transferencia</h3>
              <dl>
                <Dato label="Titular">{d.titularNombre}</Dato>
                <Dato label="Identificación">{unir(d.titularTipoDocumento, d.titularNumeroDocumento)}</Dato>
                <Dato label="Banco">{d.banco}</Dato>
                <Dato label="Cuenta">{unir(d.tipoCuenta, d.numeroCuenta)}</Dato>
              </dl>
            </section>

            <section>
              <h3>Documentos ({adjuntos.length})</h3>
              <ul className="sp-adjuntos">
                {adjuntos.map((doc) => (
                  <li key={doc.campo} title={documentos[doc.campo].name}>
                    <span>{doc.label.replace(/\s*\(.*\)$/, '')}</span>
                    <small>{documentos[doc.campo].size}</small>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <p className="sp-aviso">
            Al confirmar, recibirá un <b>correo de confirmación</b> con su número de radicado en {d.pagadorCorreo}.
          </p>
        </div>

        <footer className="sp-footer">
          <button type="button" className="sp-btn-secundario" onClick={onEditar} disabled={enviando}>
            Corregir información
          </button>
          <button type="button" className="sp-btn-primario" onClick={onConfirmar} disabled={enviando}>
            {enviando ? 'Radicando solicitud…' : 'Confirmar y enviar'}
          </button>
        </footer>
      </div>
    </div>
  );
}
