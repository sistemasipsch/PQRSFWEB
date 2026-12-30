import React from 'react';
import { MEDIOS_RESPUESTA } from '../../../constants/pqrsf';
import Icon from '../common/Icon';
import { sinInformar } from '../../../utils/format';

const falta = (v) => !v || sinInformar(v);

const destino = (d) =>
  (d.medioRespuesta === 'A'
    ? [d.respDireccion, d.respBarrio, d.respMunicipio]
    : d.medioRespuesta === 'B'
      ? [d.respCelular, d.respTelefono]
      : [d.respCorreo]
  )
    .filter(Boolean)
    .join(', ');

/** Une los valores que haya; si no hay ninguno, resalta que falta (o pone un guion si no es obligatorio). */
function Valor({ de, opcional = false }) {
  const hay = de.filter((v) => v && !sinInformar(v));
  if (hay.length) return <dd>{hay.join(' ')}</dd>;
  return opcional ? <dd>—</dd> : <dd className="falta">No informado</dd>;
}

function Persona({ d, de }) {
  const v = (campo) => d[de + campo];
  const sinNumero = !v('NumeroDocumento') || sinInformar(v('NumeroDocumento'));
  return (
    <>
      <dt>Nombre</dt>
      <dd>
        {falta(v('PrimerNombre')) && falta(v('PrimerApellido')) ? (
          <span className="falta">No informado</span>
        ) : (
          <>
            {falta(v('PrimerNombre')) ? (
              <span className="falta">Nombre no informado</span>
            ) : (
              [v('PrimerNombre'), v('SegundoNombre')].filter(Boolean).join(' ')
            )}{' '}
            {falta(v('PrimerApellido')) ? (
              <span className="falta">Apellido no informado</span>
            ) : (
              [v('PrimerApellido'), v('SegundoApellido')].filter(Boolean).join(' ')
            )}
          </>
        )}
      </dd>
      <dt>Documento</dt>
      <dd>
        {sinInformar(v('TipoDocumento')) || !v('TipoDocumento') ? <span className="falta">Tipo no informado</span> : v('TipoDocumento')}{' '}
        {!sinNumero ? (
          v('NumeroDocumento')
        ) : /sin identificaci/i.test(v('TipoDocumento') || '') ? (
          ''
        ) : (
          <span className="falta">Número no informado</span>
        )}
      </dd>
      <dt>Teléfono</dt>
      <Valor de={[v('Telefono')]} />
      <dt>Dirección</dt>
      <Valor de={[v('Direccion')]} />
    </>
  );
}

/** Lo que la persona debe comparar con el correo o el escaneado antes de aceptar. */
export function PorRevisar({ notas }) {
  if (!notas.length) return null;
  return (
    <div className="tail-correo-revisar">
      <Icon name="alert" size={16} />
      <ul>
        {notas.map((n) => (
          <li key={n}>{n.charAt(0).toUpperCase() + n.slice(1)}</li>
        ))}
      </ul>
    </div>
  );
}

/** La PQRSF que se armó con un correo, con la misma forma del detalle de una PQRSF. Lo que falta sale resaltado. */
export default function DatosLeidos({ datos: d }) {
  return (
    <>
      <div className="tail-detail-section">
        <h4>Descripción</h4>
        <div className="tail-detail-text">{d.descripcionPeticion}</div>
      </div>
      {d.observaciones && (
        <div className="tail-detail-section">
          <h4>Observaciones</h4>
          <div className="tail-detail-text">{d.observaciones}</div>
        </div>
      )}
      <div className="tail-detail-grid">
        <div className="tail-detail-section">
          <h4>Paciente</h4>
          <dl>
            <Persona d={d} de="pac" />
            <dt>Correo</dt>
            <Valor de={[d.pacEmail]} opcional />
            <dt>EPS o entidad</dt>
            <Valor de={[d.pacEntidad]} />
            <dt>Régimen</dt>
            <Valor de={[d.pacRegimen]} />
            <dt>Población</dt>
            <Valor de={[d.pacPoblacion]} />
          </dl>
        </div>
        <div className="tail-detail-section">
          <h4>Remitente / familiar</h4>
          <dl>
            <Persona d={d} de="fam" />
          </dl>
          {d.medioRespuesta && (
            <>
              <h4 style={{ marginTop: 18 }}>Respuesta solicitada</h4>
              <dl>
                <dt>Medio</dt>
                <dd>{MEDIOS_RESPUESTA[d.medioRespuesta]}</dd>
                {destino(d) && (
                  <>
                    <dt>Destino</dt>
                    <dd>{destino(d)}</dd>
                  </>
                )}
              </dl>
            </>
          )}
        </div>
      </div>
    </>
  );
}
