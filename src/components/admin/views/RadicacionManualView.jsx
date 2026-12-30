import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../services/api';
import useSedes from '../../../hooks/useSedes';
import { puede, sedesDelUsuario } from '../../../utils/permisos';
import { areasDeSedes } from '../../../utils/areas';
import { SelectField } from '../../form/fields/FormFields';
import ReintegroForm from '../../reintegro/ReintegroForm';
import EncuestaForm from '../../encuesta/EncuestaForm';
import PqrsfManualForm from '../radicacion/PqrsfManualForm';
import TutelaManualForm from '../radicacion/TutelaManualForm';
import Paso from '../radicacion/Paso';
import ConfirmarModal from '../modals/ConfirmarModal';
import Icon from '../common/Icon';
import { ENTES_CONTROL } from '../../../constants/pqrsf';
import '../../../styles/form.css';
import '../../../styles/radicacion-manual.css';

const FORMULARIOS = [
  {
    id: 'pqrsf',
    icon: 'file',
    titulo: 'PQRSF',
    texto: 'Petición, queja, reclamo, sugerencia o felicitación',
    permiso: 'RADICAR_PQRSF',
    modulo: 'PQRSF-CH'
  },
  {
    id: 'buzon',
    icon: 'edit',
    titulo: 'Buzón PQRSF',
    texto: 'Pasar la hoja PSIAU-FO-05 que dejaron en el buzón',
    permiso: 'RADICAR_PQRSF',
    modulo: 'PQRSF-CH'
  },
  {
    id: 'tutela',
    icon: 'scale',
    titulo: 'Tutela',
    texto: 'Tutela, desacato o fallo de un juzgado que llegó por otro medio',
    permiso: 'RADICAR_TUTELAS',
    modulo: 'TUT-CH'
  },
  {
    id: 'reintegro',
    icon: 'cash',
    titulo: 'Reintegro',
    texto: 'Solicitud de devolución de dinero con sus soportes',
    permiso: 'RADICAR_REINTEGROS',
    modulo: 'CH-REI'
  },
  {
    id: 'encuesta',
    icon: 'star',
    titulo: 'Satisfacción',
    texto: 'Encuesta sobre la atención que recibió el paciente',
    permiso: 'REGISTRAR_ENCUESTAS',
    modulo: 'CH-SAT'
  }
];

/**
 * Radicación manual: un funcionario registra lo que recibió (ventanilla, teléfono, carta…) en cualquiera de los
 * formularios (el del buzón físico es una PQRSF con la hoja igual al papel). Primero elige qué radica, luego la sede (y el área, solo en las PQRSF) y confirma la autorización de
 * datos; ahí se abre el formulario.
 * Quién radica lo toma el servidor de la sesión.
 */
export default function RadicacionManualView({ user, onRadicada }) {
  const { sedes: catalogoSedes, cargando: cargandoSedes } = useSedes();
  const [areas, setAreas] = useState([]);
  const [sede, setSede] = useState('');
  const [area, setArea] = useState('');
  const [ente, setEnte] = useState('');
  const formularios = FORMULARIOS.filter((f) => puede(user, f.permiso)); // cada uno con su permiso
  const [tipo, setTipo] = useState(formularios[0]?.id);
  const [series, setSeries] = useState([]); // consecutivos activos
  const [serie, setSerie] = useState(''); // el elegido; vacío = el principal
  const [vuelta, setVuelta] = useState(0); // al cambiar, el formulario empieza de cero
  const [porConfirmar, setPorConfirmar] = useState(null); // formulario al que quiere pasar con datos sin radicar
  const [error, setError] = useState('');
  const conDatos = useRef(false);
  const conArea = tipo === 'pqrsf' || tipo === 'buzon';

  const mostrarError = useCallback((mensaje) => {
    setError(mensaje);
    if (mensaje) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    let vivo = true;
    api
      .listarAreas()
      .then((l) => vivo && setAreas(l || []))
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, []);

  // Si no cargan, se radica con el principal
  useEffect(() => {
    let vivo = true;
    api.consecutivosActivos().then(
      (l) => vivo && setSeries(l || []),
      () => {}
    );
    return () => {
      vivo = false;
    };
  }, [vuelta]);
  const seriesTipo = series.filter((s) => s.moduloBase === FORMULARIOS.find((f) => f.id === tipo)?.modulo);

  // Solo las sedes donde puede radicar ese formulario; si es una sola, queda elegida
  const sedes = sedesDelUsuario(user, catalogoSedes, FORMULARIOS.find((f) => f.id === tipo)?.permiso);
  const sedeAjena = Boolean(sede) && !cargandoSedes && !sedes.includes(sede);
  const sedeUnica = sedes.length === 1 ? sedes[0] : '';
  useEffect(() => {
    if (sedeAjena) setSede('');
    else if (sedeUnica && !sede) setSede(sedeUnica);
  }, [sedeUnica, sede, sedeAjena]);

  // Las áreas dependen de la sede: al cambiarla se conserva el área solo si también existe en la nueva
  const areasSede = sede ? areasDeSedes(areas, sede).map((a) => a.nombre) : [];
  const cambiarSede = (e) => {
    const nueva = e.target.value;
    setSede(nueva);
    if (!areasDeSedes(areas, nueva).some((a) => a.nombre === area)) setArea('');
  };

  /** Formulario en blanco. La sede se conserva; la autorización no: cada ciudadano da la suya. */
  const empezar = useCallback((nuevoTipo) => {
    if (nuevoTipo) setTipo(nuevoTipo);
    conDatos.current = false;
    setVuelta((v) => v + 1);
    setArea('');
    setEnte('');
    setSerie('');
    setError('');
    setPorConfirmar(null);
  }, []);

  const elegir = (id) => {
    if (id === tipo) return;
    if (conDatos.current) setPorConfirmar(id);
    else empezar(id);
  };

  const manual = {
    sede,
    serie,
    onError: mostrarError,
    onRadicada: (r) => {
      conDatos.current = false;
      setError('');
      onRadicada?.(r);
    },
    onNueva: () => {
      empezar();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const clave = `${tipo}-${vuelta}`;
  const nombreDe = (id) => FORMULARIOS.find((f) => f.id === id)?.titulo;

  return (
    <div className="form-container radicar-manual">
      {error && (
        <div className="form-error-banner" role="alert">
          {error}
        </div>
      )}

      {!cargandoSedes && !sedes.length && (
        <div className="form-error-banner" role="alert">
          No tiene sedes disponibles para radicar. Pida al administrador que le asigne una.
        </div>
      )}

      <section className="form-card-block radicar-datos">
        <div className="radicar-paso-head">
          <Paso listo titulo="¿Qué va a radicar?" id="radicar-pregunta" />
          <span className="radicar-autor" title="Queda registrado como quien radica">
            <Icon name="user" size={15} /> {conArea ? 'Radica y asigna' : 'Radica'}: <strong>{user?.nombre || user?.correo}</strong>
          </span>
        </div>
        <div className="radicar-tipos" role="group" aria-labelledby="radicar-pregunta">
          {formularios.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`radicar-tipo ${tipo === f.id ? 'activo' : ''}`}
              aria-pressed={tipo === f.id}
              onClick={() => elegir(f.id)}
            >
              <span className="radicar-tipo-icono">
                <Icon name={f.icon} size={22} />
              </span>
              <span className="radicar-tipo-texto">
                <strong>{f.titulo}</strong>
                <small>{f.texto}</small>
              </span>
              <span className="radicar-tipo-check" aria-hidden="true">
                {tipo === f.id && <Icon name="check" size={13} />}
              </span>
            </button>
          ))}
        </div>

        <div className="radicar-paso-head radicar-paso-sede">
          <Paso
            listo={Boolean(sede && (!conArea || area))}
            titulo={conArea ? '¿A qué sede y área corresponde?' : '¿A qué sede corresponde?'}
          />
        </div>
        <div className="form-row grid-2">
          <SelectField
            name="sedeRadicacion"
            label="Sede"
            required
            placeholder={cargandoSedes ? 'Cargando sedes…' : 'Seleccione la sede'}
            opciones={sedes}
            datos={{ sedeRadicacion: sede }}
            onChange={cambiarSede}
          />
          {conArea && (
            <SelectField
              name="area"
              label="Área"
              required
              placeholder={!sede ? 'Primero elija la sede' : areasSede.length ? 'Seleccione el área' : 'Esta sede no tiene áreas'}
              opciones={areasSede}
              datos={{ area }}
              onChange={(e) => setArea(e.target.value)}
            />
          )}
          {conArea && (
            <div className="form-group">
              <label htmlFor="enteControl">Ente de control que la envía</label>
              <input
                id="enteControl"
                type="text"
                list="entesControl"
                maxLength={150}
                placeholder="Solo si llegó por uno (Supersalud, Personería…)"
                value={ente}
                onChange={(e) => setEnte(e.target.value)}
              />
              <datalist id="entesControl">
                {ENTES_CONTROL.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>
          )}
          {seriesTipo.length > 1 && (
            <div className="form-group">
              <label htmlFor="serieRadicacion">Consecutivo</label>
              <select id="serieRadicacion" value={serie} onChange={(e) => setSerie(e.target.value)}>
                {[...seriesTipo]
                  .sort((a, b) => b.principal - a.principal)
                  .map((s) => (
                    <option key={s.base} value={s.principal ? '' : s.base}>
                      {s.prefijo}
                      {s.principal ? ' (principal)' : ''}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </section>

      <div
        onChangeCapture={(e) => {
          // Aceptar la autorización (en su ventana) no cuenta como haber diligenciado algo
          if (e.target.closest('form')) conDatos.current = true;
        }}
      >
        {conArea && <PqrsfManualForm key={clave} manual={manual} area={area} ente={ente.trim()} buzon={tipo === 'buzon'} />}
        {tipo === 'tutela' && <TutelaManualForm key={clave} manual={manual} />}
        {tipo === 'reintegro' && <ReintegroForm key={clave} manual={manual} />}
        {tipo === 'encuesta' && <EncuestaForm key={clave} manual={manual} />}
      </div>

      {porConfirmar && (
        <ConfirmarModal
          titulo={`¿Pasar a ${nombreDe(porConfirmar)}?`}
          confirmar="Sí, cambiar"
          onConfirmar={() => empezar(porConfirmar)}
          onCancelar={() => setPorConfirmar(null)}
        >
          Lo que diligenció en <strong>{nombreDe(tipo)}</strong> no se ha radicado y se perderá.
        </ConfirmarModal>
      )}
    </div>
  );
}
