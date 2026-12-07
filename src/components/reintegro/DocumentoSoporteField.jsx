import React from 'react';

const ICONO_PDF =
  'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9.5 8.5h-2v1h2c.55 0 1-.45 1-1s-.45-1-1-1zm5.5 0h-2v3h2c.55 0 1-.45 1-1v-1c0-.55-.45-1-1-1zm-7-5.5h10v2H8V6zm10 12H6V4h12v14z';

/**
 * Casilla de carga de UN documento soporte (cédula, RUT, soporte de pago…),
 * con el mismo estilo de la zona de adjuntos del formulario PQRSF.
 */
export default function DocumentoSoporteField({ documento, item, error, accept, onSeleccionar, onQuitar, onVer }) {
  const id = `doc-${documento.campo}`;

  return (
    <div className={`doc-slot ${item ? 'cargado' : ''} ${error ? 'con-error' : ''}`.trim()}>
      <div className="doc-slot-head">
        <label htmlFor={id} className="doc-slot-label">
          {documento.label} {documento.requerido && <span className="required">*</span>}
        </label>
        {!documento.requerido && <span className="doc-slot-opcional">Opcional</span>}
      </div>

      {item ? (
        <div className="doc-slot-file">
          <button type="button" className="doc-slot-thumb" onClick={() => onVer(item)} title="Ver preliminar">
            {item.type === 'image' ? (
              <img src={item.url} alt={item.name} />
            ) : (
              <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d={ICONO_PDF} />
              </svg>
            )}
          </button>
          <div className="doc-slot-meta">
            <span className="doc-slot-name" title={item.name}>
              {item.name}
            </span>
            <span className="doc-slot-size">{item.size}</span>
          </div>
          <div className="doc-slot-actions">
            <button type="button" className="doc-slot-btn" onClick={() => onVer(item)}>
              Ver
            </button>
            <label htmlFor={id} className="doc-slot-btn">
              Cambiar
            </label>
            <button type="button" className="doc-slot-btn danger" onClick={onQuitar} title="Quitar archivo">
              &times;
            </button>
          </div>
        </div>
      ) : (
        <label htmlFor={id} className="attachments-dropzone doc-slot-drop">
          <span className="dropzone-label">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
            <span>Seleccionar archivo</span>
            <span className="dropzone-subtext">PDF, JPG o PNG · máx. 10 MB</span>
          </span>
        </label>
      )}

      <input
        type="file"
        id={id}
        accept={accept}
        hidden
        onChange={(e) => {
          onSeleccionar(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <span className="input-error-hint">{error}</span>}
    </div>
  );
}
