import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import { ENTES_CONTROL, TIPOS_SOLICITUD } from '../../../constants/pqrsf';
import { NO_INFORMADO, sinInformar } from '../../../utils/format';
import { POBLACIONES, REGIMENES, TIPOS_DOCUMENTO_PQRSF, sinNumeroDocumento } from '../../../constants/formulario';

const persona = (q) => [
  [q + 'PrimerNombre', 'Primer nombre', true],
  [q + 'SegundoNombre', 'Segundo nombre'],
  [q + 'PrimerApellido', 'Primer apellido', true],
  [q + 'SegundoApellido', 'Segundo apellido'],
  [q + 'TipoDocumento', 'Tipo de documento', true, TIPOS_DOCUMENTO_PQRSF],
  [q + 'NumeroDocumento', 'Número de documento', true],
  [q + 'Telefono', 'Teléfono', true],
  [q + 'Direccion', 'Dirección', true]
];

const SECCIONES = [
  [
    'Paciente',
    [
      ...persona('pac'),
      ['pacEmail', 'Correo electrónico'],
      ['pacEntidad', 'EPS o entidad', true],
      ['pacRegimen', 'Régimen', true, REGIMENES],
      ['pacPoblacion', 'Tipo de población', true, POBLACIONES]
    ]
  ],
  ['Familiar o quien radica', persona('fam')]
];
const CAMPOS = [...SECCIONES.flatMap(([, campos]) => campos.map(([campo]) => campo)), 'respCorreo', 'enteControl'];
const DE_LA_SOLICITUD = ['tipoPeticion', 'descripcionPeticion'];

/**
 * Corrige o completa los datos de una PQRSF recibida por correo. Lo que se deje vacío sigue como «No informado».
 * `valores`: los datos actuales. `onGuardar(datos)`: los guarda (promesa). `sinRadicar`: también deja cambiar el tipo y la descripción.
 */
export default function CompletarDatosModal({ valores, subtitulo, onClose, onGuardar, sinRadicar = false }) {
  const [d, setD] = useState(() =>
    Object.fromEntries([...CAMPOS, ...(sinRadicar ? DE_LA_SOLICITUD : [])].map((c) => [c, sinInformar(valores[c]) ? '' : valores[c] || '']))
  );
  const [comunicacion, setComunicacion] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const falta = (campo, obligatorio) =>
    obligatorio && !d[campo] && !(campo.endsWith('NumeroDocumento') && sinNumeroDocumento(d[campo.replace('Numero', 'Tipo')]));

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    const datos = { respCorreo: d.respCorreo.trim(), enteControl: d.enteControl.trim(), comunicacion };
    if (sinRadicar) DE_LA_SOLICITUD.forEach((c) => (datos[c] = d[c]));
    SECCIONES.forEach(([, campos]) =>
      campos.forEach(([campo, , obligatorio]) => {
        const sinNumero = campo.endsWith('NumeroDocumento') && sinNumeroDocumento(d[campo.replace('Numero', 'Tipo')]);
        datos[campo] = sinNumero ? '' : d[campo].trim() || (obligatorio ? NO_INFORMADO : '');
      })
    );
    try {
      await onGuardar(datos);
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los datos.');
      setGuardando(false);
    }
  };

  return (
    <Modal
      title="Editar datos"
      subtitle={`${subtitulo} · Lo que deje vacío queda como «No informado».`}
      onClose={guardando ? undefined : onClose}
      width={720}
    >
      <form onSubmit={guardar} noValidate>
        <div className="tail-modal-body tail-form-grid tail-completar">
          <Field label="Comunicación con el paciente (opcional)" hint="Queda en la trazabilidad, con su usuario y la fecha.">
            <input
              type="text"
              maxLength={500}
              placeholder="Ej. Se llamó al hijo y dio la dirección y la EPS"
              value={comunicacion}
              onChange={(e) => setComunicacion(e.target.value)}
            />
          </Field>
          <Field label="Ente de control que la envía" hint="Déjelo vacío si la envió un ciudadano.">
            <input
              type="text"
              list="entesControlDatos"
              maxLength={150}
              placeholder="Ej. Superintendencia Nacional de Salud"
              value={d.enteControl}
              onChange={(e) => setD({ ...d, enteControl: e.target.value })}
            />
            <datalist id="entesControlDatos">
              {ENTES_CONTROL.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </Field>
          {sinRadicar && (
            <>
              <h4 className="tail-completar-titulo">Solicitud</h4>
              <Field label="Tipo de solicitud">
                <select value={d.tipoPeticion} onChange={(e) => setD({ ...d, tipoPeticion: e.target.value })}>
                  {TIPOS_SOLICITUD.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Descripción" hint="El correo original se conserva aunque cambie este texto.">
                <textarea
                  rows={5}
                  maxLength={20000}
                  value={d.descripcionPeticion}
                  onChange={(e) => setD({ ...d, descripcionPeticion: e.target.value })}
                />
              </Field>
            </>
          )}
          {SECCIONES.map(([titulo, campos]) => (
            <React.Fragment key={titulo}>
              <h4 className="tail-completar-titulo">{titulo}</h4>
              <div className="tail-form-row">
                {campos.map(([campo, etiqueta, obligatorio, opciones]) => (
                  <Field key={campo} label={etiqueta} hint={falta(campo, obligatorio) ? 'Falta este dato' : undefined}>
                    {opciones ? (
                      <select
                        className={falta(campo, obligatorio) ? 'falta' : ''}
                        value={d[campo]}
                        onChange={(e) => setD({ ...d, [campo]: e.target.value })}
                      >
                        <option value="">Sin informar</option>
                        {opciones.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        className={falta(campo, obligatorio) ? 'falta' : ''}
                        value={d[campo]}
                        onChange={(e) => setD({ ...d, [campo]: e.target.value })}
                        disabled={campo.endsWith('NumeroDocumento') && sinNumeroDocumento(d[campo.replace('Numero', 'Tipo')])}
                      />
                    )}
                  </Field>
                ))}
              </div>
            </React.Fragment>
          ))}
          <Field label="Correo para responder" hint="Vacío: se le responde a quien escribió.">
            <input type="email" value={d.respCorreo} onChange={(e) => setD({ ...d, respCorreo: e.target.value })} />
          </Field>
          {error && <Alert tipo="error">{error}</Alert>}
        </div>
        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar datos'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
