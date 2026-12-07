import React, { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import Icon from '../common/Icon';
import { EstadoBadge } from '../common/Badges';
import FilePreviewModal from './FilePreviewModal';
import { api } from '../../../services/api';
import { estadoLabel, normalizarEstado } from '../../../constants/pqrsf';
import { etiquetaDocumento } from '../../../constants/reintegro';
import { formatearBytes, formatearFechaHora } from '../../../utils/format';
import { imprimirReporteReintegro } from '../../../utils/imprimir';

/** Persona natural / jurídica (las solicitudes anteriores al cambio no tienen tipo). */
const tipoPersona = (tipo) => ({ NATURAL: 'Natural', JURIDICA: 'Jurídica' })[tipo] || '—';

const TABS = [
  { id: 'solicitud', label: 'Solicitud' },
  { id: 'adjuntos', label: 'Documentos' },
  { id: 'traza', label: 'Trazabilidad' }
];

/** Detalle de una solicitud de reintegro: datos, documentos soporte y trazabilidad. */
export default function DetalleReintegroModal({ reintegro: inicial, user, onClose }) {
  const [r, setR] = useState(inicial);
  const [tab, setTab] = useState('solicitud');
  const [adjunto, setAdjunto] = useState(null);
  const [error, setError] = useState('');
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    let vivo = true;
    api
      .obtenerDetalleReintegro(inicial.id)
      .then((d) => {
        if (vivo && d) {
          setR(d);
          setCargado(true);
        }
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [inicial.id]);

  const hayTercero = Boolean(r.terceroNombre || r.terceroNumeroDocumento);

  // Movimiento de la traza con el que se cerró la solicitud (igual que en PQRSF)
  const cierre =
    r && normalizarEstado(r.estado) === 'solucionado'
      ? [...(r.trazas || [])]
          .filter((t) => normalizarEstado(t.estadoNuevo) === 'solucionado' && normalizarEstado(t.estadoAnterior) !== 'solucionado')
          .sort((a, b) => new Date(b.fechaRegistro) - new Date(a.fechaRegistro))[0]
      : null;

  return (
    <>
      <Modal
        width={880}
        onClose={onClose}
        title={
          <div className="tail-detail-title">
            <span className="tail-radicado-pill static">{r.consecutivo}</span>
            <span className="tail-tipo-pill">Reintegro</span>
            <EstadoBadge estado={r.estado} />
          </div>
        }
        subtitle={`Radicada el ${formatearFechaHora(r.fechaRadicacion)} · Sede: ${r.sede || 'Sin sede'} · Responsable: ${r.responsableAsignado || 'Sin asignar'}`}
        footer={
          <>
            <button
              type="button"
              className="tail-btn-secondary"
              onClick={() => imprimirReporteReintegro(r, user)}
              disabled={!cargado}
              title="Reporte completo para imprimir o guardar como PDF"
            >
              <Icon name="printer" size={16} /> Imprimir / PDF
            </button>
            <a
              className="tail-btn-primary"
              href={`mailto:${r.pagadorCorreo}?subject=${encodeURIComponent(`Solicitud de reintegro ${r.consecutivo}`)}`}
            >
              <Icon name="mail" size={16} /> Escribir al solicitante
            </a>
          </>
        }
      >
        {error && <div className="tail-detail-inline-error">{error}</div>}
        {normalizarEstado(r.estado) === 'solucionado' && (
          <div className="tail-closed-banner">
            <Icon name="lock" size={16} />
            <span>
              Solicitud cerrada como <strong>Solucionada</strong>
              {cierre ? (
                <>
                  {' '}
                  el {formatearFechaHora(cierre.fechaRegistro)} por {cierre.usuarioResponsable}
                </>
              ) : null}
              . El estado ya no se puede modificar.
            </span>
          </div>
        )}

        <div className="tail-tabs">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
              {t.label}
              {t.id === 'adjuntos' && <span className="tail-tab-count">{cargado ? r.adjuntos.length : (r.totalAdjuntos ?? 0)}</span>}
              {t.id === 'traza' && <span className="tail-tab-count">{r.trazas?.length || 0}</span>}
            </button>
          ))}
        </div>

        <div className="tail-modal-body">
          {tab === 'solicitud' && (
            <>
              <div className="tail-detail-section">
                <h4>Motivo del reintegro</h4>
                <div className="tail-detail-text">{r.motivo}</div>
              </div>

              <div className="tail-detail-grid">
                <div className="tail-detail-section">
                  <h4>Quien realizó el pago</h4>
                  <dl>
                    <dt>Persona</dt>
                    <dd>{tipoPersona(r.pagadorTipoPersona)}</dd>
                    <dt>{r.pagadorTipoPersona === 'JURIDICA' ? 'Razón social' : 'Nombre'}</dt>
                    <dd>{r.pagadorNombre}</dd>
                    {r.pagadorRepresentanteLegal && (
                      <>
                        <dt>Rep. legal</dt>
                        <dd>{r.pagadorRepresentanteLegal}</dd>
                      </>
                    )}
                    <dt>Documento</dt>
                    <dd>
                      {r.pagadorTipoDocumento} {r.pagadorNumeroDocumento}
                    </dd>
                    <dt>Correo</dt>
                    <dd>{r.pagadorCorreo}</dd>
                    <dt>Teléfono</dt>
                    <dd>{r.pagadorTelefono || '—'}</dd>
                  </dl>
                  <h4 style={{ marginTop: 18 }}>Transacción</h4>
                  <dl>
                    <dt>Servicio</dt>
                    <dd>{r.servicioAdquirido || '—'}</dd>
                    <dt>Factura</dt>
                    <dd>{r.numeroFactura || '—'}</dd>
                    <dt>Recepción</dt>
                    <dd>{r.fechaRecepcion || '—'}</dd>
                  </dl>
                </div>
                <div className="tail-detail-section">
                  <h4>Cuenta para la transferencia</h4>
                  <dl>
                    <dt>Titular</dt>
                    <dd>{r.titularNombre}</dd>
                    <dt>Persona</dt>
                    <dd>{tipoPersona(r.titularTipoPersona)}</dd>
                    <dt>Identificación</dt>
                    <dd>
                      {r.titularTipoDocumento} {r.titularNumeroDocumento}
                    </dd>
                    <dt>Banco</dt>
                    <dd>{r.banco}</dd>
                    <dt>Tipo de cuenta</dt>
                    <dd>{r.tipoCuenta}</dd>
                    <dt>Número</dt>
                    <dd>
                      <strong>{r.numeroCuenta}</strong>
                    </dd>
                  </dl>
                  <h4 style={{ marginTop: 18 }}>Pago a tercero</h4>
                  {hayTercero ? (
                    <dl>
                      <dt>Persona</dt>
                      <dd>{tipoPersona(r.terceroTipoPersona)}</dd>
                      <dt>{r.terceroTipoPersona === 'JURIDICA' ? 'Razón social' : 'Nombre'}</dt>
                      <dd>{r.terceroNombre || '—'}</dd>
                      {r.terceroRepresentanteLegal && (
                        <>
                          <dt>Rep. legal</dt>
                          <dd>{r.terceroRepresentanteLegal}</dd>
                        </>
                      )}
                      <dt>Identificación</dt>
                      <dd>
                        {r.terceroTipoDocumento} {r.terceroNumeroDocumento}
                      </dd>
                    </dl>
                  ) : (
                    <p className="tail-cell-muted" style={{ margin: 0 }}>
                      No aplica: el pago es para quien lo realizó.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'adjuntos' &&
            (!r.adjuntos?.length ? (
              <div className="tail-chart-empty">{cargado ? 'Esta solicitud no tiene documentos.' : 'Cargando documentos…'}</div>
            ) : (
              <div className="tail-attachments-grid">
                {r.adjuntos.map((a) => (
                  <button key={a.id} type="button" className="tail-attachment-card" onClick={() => setAdjunto(a)}>
                    <span className="tail-attachment-icon">
                      <Icon name="paperclip" size={20} />
                    </span>
                    <span className="tail-attachment-name" title={a.nombreOriginal}>
                      {etiquetaDocumento(a.tipoDocumento)}
                    </span>
                    <span className="tail-cell-sub" title={a.nombreOriginal}>
                      {a.nombreOriginal}
                    </span>
                    <span className="tail-cell-sub">{formatearBytes(a.tamanoBytes)} · Ver preliminar</span>
                  </button>
                ))}
              </div>
            ))}

          {tab === 'traza' &&
            (!r.trazas?.length ? (
              <div className="tail-chart-empty">Sin movimientos registrados.</div>
            ) : (
              <ol className="tail-timeline">
                {[...r.trazas]
                  .sort((a, b) => new Date(b.fechaRegistro) - new Date(a.fechaRegistro))
                  .map((t) => (
                    <li key={t.id}>
                      <div className="tail-timeline-head">
                        <strong>
                          {t.estadoAnterior && t.estadoAnterior !== t.estadoNuevo
                            ? `${estadoLabel(t.estadoAnterior)} → ${estadoLabel(t.estadoNuevo)}`
                            : estadoLabel(t.estadoNuevo)}
                        </strong>
                        <span>{formatearFechaHora(t.fechaRegistro)}</span>
                      </div>
                      <div className="tail-cell-sub">Por {t.usuarioResponsable}</div>
                      {t.observacion && <div className="tail-timeline-note">{t.observacion}</div>}
                    </li>
                  ))}
              </ol>
            ))}
        </div>
      </Modal>

      {adjunto && <FilePreviewModal adjunto={adjunto} onClose={() => setAdjunto(null)} />}
    </>
  );
}
