import React from 'react';
import Field from '../common/Field';
import { SelectorSede } from '../common/Sedes';
import { SIN_ASIGNAR } from '../../../constants/pqrsf';
import { CLASES, UNIDADES, ahoraLocal, faltantesTutela, textoTermino } from '../../../constants/tutelas';
import { soloDigitos } from '../../../utils/validacion';

/**
 * Formato de una tutela o de un requerimiento de un ente de control. `f`: valores del formulario; `onCambio(cambios)`.
 * `tipos`: catálogo. `asignacion`: { user, sedes, responsables } para elegir también la sede (si `sedes`) y el responsable.
 */
export default function CamposTutela({ f, onCambio, tipos, asignacion }) {
  const tipo = tipos.find((t) => String(t.id) === f.tipoId);
  const ente = tipo?.clase === 'ENTE_CONTROL';
  const faltan = new Set(faltantesTutela(f, tipo?.clase).map(([c]) => c));
  const texto = (campo, max, extra = {}) => ({
    value: f[campo],
    maxLength: max,
    className: faltan.has(campo) ? 'falta' : undefined,
    onChange: (e) => onCambio({ [campo]: e.target.value }),
    ...extra
  });
  const documento = (campo) => ({
    value: f[campo],
    inputMode: 'numeric',
    maxLength: 15,
    onChange: (e) => onCambio({ [campo]: soloDigitos(e.target.value) })
  });

  // Al cambiar el tipo se propone su término, salvo que ya se haya puesto otro
  const cambiarTipo = (id) => {
    const nuevo = tipos.find((t) => String(t.id) === id);
    const esPropuesto = !f.plazo || (tipo && Number(f.plazo) === tipo.plazo && f.unidad === tipo.unidad);
    onCambio({ tipoId: id, ...(nuevo && esPropuesto ? { plazo: String(nuevo.plazo), unidad: nuevo.unidad } : {}) });
  };

  return (
    <div className="tail-form-grid tail-completar tail-tutela-form">
      <h4 className="tail-completar-titulo">Qué llegó</h4>
      <div className="tail-form-row">
        <Field label="Tipo" required hint={tipo?.descripcion}>
          <select value={f.tipoId} onChange={(e) => cambiarTipo(e.target.value)} className={faltan.has('tipoId') ? 'falta' : undefined}>
            <option value="">Seleccione el tipo</option>
            {CLASES.filter((c) => c.value === 'TUTELA' || ente).map((c) => (
              <optgroup key={c.value} label={c.label}>
                {tipos
                  .filter((t) => t.clase === c.value && (t.activo || String(t.id) === f.tipoId))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nombre}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field
          label={ente ? 'Número del oficio' : 'Número del proceso'}
          required
          hint={ente ? 'Como aparece en el oficio.' : 'Los 23 dígitos del proceso judicial, con o sin guiones.'}
        >
          <input type="text" {...texto('radicadoExterno', 60)} />
        </Field>
      </div>
      <div className="tail-form-row">
        <Field label={ente ? 'Ente de control' : 'Juzgado'} required>
          <input type="text" {...texto('entidad', 200)} />
        </Field>
        <Field label="Correo para responder">
          <input type="email" {...texto('correoEntidad', 150)} />
        </Field>
      </div>

      <h4 className="tail-completar-titulo">Personas</h4>
      <div className="tail-form-row">
        <Field label={ente ? 'Peticionario o quejoso' : 'Accionante'} required={!ente}>
          <input type="text" {...texto('accionante', 200)} />
        </Field>
        <Field label="Documento" hint="Solo números.">
          <input type="text" {...documento('accionanteDocumento')} />
        </Field>
      </div>
      <div className="tail-form-row">
        <Field label="Paciente" hint="Si es otra persona.">
          <input type="text" {...texto('afectado', 200)} />
        </Field>
        <Field label="Documento del paciente" hint="Solo números.">
          <input type="text" {...documento('afectadoDocumento')} />
        </Field>
      </div>
      {!ente && (
        <Field label="Accionado" hint="Contra quién va: la IPS, la EPS…">
          <input type="text" {...texto('accionado', 300)} />
        </Field>
      )}

      <h4 className="tail-completar-titulo">Término para responder</h4>
      <div className="tail-form-row">
        <Field label="Notificada el" required hint="Desde aquí corre el término.">
          <input
            type="datetime-local"
            value={f.fechaRecepcion}
            max={ahoraLocal()}
            onChange={(e) => onCambio({ fechaRecepcion: e.target.value })}
          />
        </Field>
        {f.exacta ? (
          <Field label="Fecha y hora límite" required>
            <input
              type="datetime-local"
              value={f.fechaLimite}
              min={f.fechaRecepcion || undefined}
              onChange={(e) => onCambio({ fechaLimite: e.target.value })}
            />
          </Field>
        ) : (
          <Field
            label="Término"
            hint={
              tipo
                ? `Manda el que diga el documento. Si no dice, el de este tipo: ${textoTermino(tipo.plazo, tipo.unidad)}.`
                : 'Manda el que diga el documento.'
            }
          >
            <span className="tail-tutela-termino">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={f.plazo}
                onChange={(e) => onCambio({ plazo: soloDigitos(e.target.value) })}
                aria-label="Cantidad"
              />
              <select value={f.unidad} onChange={(e) => onCambio({ unidad: e.target.value })} aria-label="Unidad del término">
                {UNIDADES.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </span>
          </Field>
        )}
      </div>
      <label className="tail-checkbox">
        <input type="checkbox" checked={f.exacta} onChange={(e) => onCambio({ exacta: e.target.checked })} />
        El documento da el día y la hora límite
      </label>

      <h4 className="tail-completar-titulo">Contenido</h4>
      <Field label="Asunto">
        <input type="text" {...texto('asunto', 300)} />
      </Field>
      <Field label={ente ? 'Qué solicita' : 'Qué pide o qué ordena'}>
        <textarea rows={3} {...texto('descripcion', 20000)} />
      </Field>
      <Field label="Observaciones internas">
        <textarea rows={2} {...texto('observaciones', 20000)} />
      </Field>

      {asignacion && (
        <div className="tail-form-row">
          {asignacion.sedes && (
            <Field label="Sede">
              <SelectorSede
                user={asignacion.user}
                permiso={asignacion.permiso}
                sedes={asignacion.sedes}
                value={f.sede}
                onChange={(sede) => onCambio({ sede })}
                className=""
              />
            </Field>
          )}
          <Field label="Responsable">
            <select value={f.responsable} onChange={(e) => onCambio({ responsable: e.target.value })}>
              <option value="">{SIN_ASIGNAR}</option>
              {asignacion.responsables.map((r) => (
                <option key={r.id} value={r.nombre}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}
    </div>
  );
}
