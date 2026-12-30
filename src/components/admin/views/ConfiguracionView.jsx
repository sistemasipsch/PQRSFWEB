import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import usePaginado from '../../../hooks/usePaginado';
import Modal from '../common/Modal';
import Field, { Alert, EmptyRow, FilasCargando } from '../common/Field';
import ConfirmarModal from '../modals/ConfirmarModal';
import AlertasTab from './AlertasTab';
import ConsecutivosTab from './ConsecutivosTab';
import TiposTutelaTab from './TiposTutelaTab';
import TarjetaQrTab from './TarjetaQrTab';
import SelectorSedes from '../common/SelectorSedes';
import SelectorUsuarios from '../common/SelectorUsuarios';
import useSedes from '../../../hooks/useSedes';
import { api } from '../../../services/api';
import { HORAS_URGENTE, NIVELES_RIESGO, aplicarConfigSla, textoPlazo } from '../../../constants/pqrsf';
import { enTodas, esSuperAdmin, puede, puedeEnTodasEstas, sedesAsignables } from '../../../utils/permisos';
import { formatearFechaHora } from '../../../utils/format';

const PESTANAS = [
  { id: 'tiempos', label: 'Tiempos de respuesta', icon: 'clock', permiso: 'VER_TIEMPOS' },
  { id: 'alertas', label: 'Alertas', icon: 'bell', permiso: 'VER_ALERTAS' },
  { id: 'consecutivos', label: 'Consecutivos', icon: 'file', permiso: 'VER_CONSECUTIVOS' },
  { id: 'tipos_tutela', label: 'Tipos de tutela', icon: 'scale', permiso: 'VER_TIPOS_TUTELA' },
  { id: 'tarjeta_qr', label: 'Tarjeta QR', icon: 'qr', permiso: 'CONFIGURAR_TARJETA_SERVICIOS' },
  { id: 'sedes', label: 'Sedes', icon: 'mapPin', permiso: 'VER_SEDES' },
  { id: 'areas', label: 'Áreas', icon: 'sliders', permiso: 'VER_AREAS' },
  { id: 'cargos', label: 'Cargos', icon: 'user', permiso: 'VER_CARGOS' },
  { id: 'roles', label: 'Roles', icon: 'users', permiso: 'VER_ROLES' },
  { id: 'permisos', label: 'Permisos', icon: 'lock', permiso: 'VER_PERMISOS' }
];

/** Pestañas de Configuración que puede abrir el usuario. */
export const pestanasConfiguracion = (user) => PESTANAS.filter((t) => puede(user, t.permiso));

/**
 * Configuración del sistema.
 * Cada pestaña aparece con su permiso de ver, y cada botón (crear, editar, activar, eliminar) con el suyo.
 */
export default function ConfiguracionView({ user, onNotificar, onSlaCambiado }) {
  const tabs = pestanasConfiguracion(user);
  const [tab, setTab] = useState(tabs[0]?.id);

  if (!tabs.length) {
    return <div className="tail-chart-card tail-chart-empty">Su rol no tiene opciones de configuración disponibles.</div>;
  }

  return (
    <div className="tail-config">
      <div className="tail-config-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            <Icon name={t.icon} size={16} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'tiempos' && <TiemposTab editable={puede(user, 'EDITAR_TIEMPOS')} onNotificar={onNotificar} onSlaCambiado={onSlaCambiado} />}
      {tab === 'alertas' && <AlertasTab user={user} onNotificar={onNotificar} />}
      {tab === 'consecutivos' && <ConsecutivosTab user={user} onNotificar={onNotificar} />}
      {tab === 'tipos_tutela' && <TiposTutelaTab user={user} onNotificar={onNotificar} />}
      {tab === 'tarjeta_qr' && <TarjetaQrTab onNotificar={onNotificar} />}
      {tab === 'sedes' && (
        <CatalogoTab
          key="sedes"
          user={user}
          catalogo="sedes"
          titulo="Sedes"
          descripcion="Sedes de la IPS. Cada usuario ve solo las solicitudes de sus sedes (o todas, según los permisos de su rol); el ciudadano elige la sede en los formularios."
          singular="sede"
          femenino
          listar={api.listarSedes}
          guardar={api.guardarSede}
          eliminar={api.eliminarSede}
          onNotificar={onNotificar}
        />
      )}
      {tab === 'areas' && (
        <CatalogoTab
          key="areas"
          user={user}
          catalogo="areas"
          titulo="Áreas / servicios"
          descripcion="Cada área pertenece a una o varias sedes. Al radicar o gestionar una solicitud solo se ofrecen las áreas de su sede."
          singular="área"
          femenino
          listar={api.listarAreas}
          guardar={api.guardarArea}
          eliminar={api.eliminarArea}
          conSedes
          conJefes
          onNotificar={onNotificar}
        />
      )}
      {tab === 'cargos' && (
        <CatalogoTab
          key="cargos"
          user={user}
          catalogo="cargos"
          titulo="Cargos"
          descripcion="Nombre del puesto de cada funcionario. No da permisos: los permisos los da el rol."
          singular="cargo"
          listar={api.listarCargos}
          guardar={api.guardarCargo}
          eliminar={api.eliminarCargo}
          onNotificar={onNotificar}
        />
      )}
      {tab === 'roles' && (
        <CatalogoTab
          key="roles"
          user={user}
          catalogo="roles"
          titulo="Roles"
          descripcion="Roles que se asignan a los usuarios. Cada usuario recibe los permisos de su rol; márquelos en la pestaña Permisos. El Super administrador siempre tiene todo y no se puede desactivar ni eliminar."
          singular="rol"
          listar={api.listarRoles}
          guardar={api.guardarRol}
          eliminar={api.eliminarRol}
          fijo={(r) => r.codigo === 'SUPER_ADMIN'}
          copiarPermisos
          onNotificar={onNotificar}
        />
      )}
      {tab === 'permisos' && <PermisosTab user={user} onNotificar={onNotificar} />}
    </div>
  );
}

// ============================================================================
// TIEMPOS DE RESPUESTA
// ============================================================================
/** Cuántas horas del plazo pasa una solicitud en cada color. */
function BarraSemaforo({ horas, umbral }) {
  const rojoDesde = Math.max(0, horas - HORAS_URGENTE);
  const naranjaDesde = Math.min((horas * umbral) / 100, rojoDesde);
  const tramos = [
    ['verde', 'Verde', naranjaDesde],
    ['amarillo', 'Naranja', rojoDesde - naranjaDesde],
    ['rojo', 'Rojo', horas - rojoDesde]
  ].filter(([, , h]) => h > 0);
  const texto = (h) => `${Math.round(h * 10) / 10} h`;
  return (
    <div className="tail-semaforo-plazo">
      <div className="tail-semaforo-barra" aria-hidden="true">
        {tramos.map(([tono, , h]) => (
          <span key={tono} className={tono} style={{ width: `${(h / horas) * 100}%` }} />
        ))}
      </div>
      <div className="tail-semaforo-leyenda">
        {tramos.map(([tono, nombre, h]) => (
          <span key={tono}>
            <span className={`tail-sla-dot ${tono}`} /> {nombre} <strong>{texto(h)}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const JORNADAS = ['Mañana', 'Tarde'];
const aMinutos = (hora) => {
  const [h, m] = (hora || '').split(':').map(Number);
  return h * 60 + m;
};

function TiemposTab({ editable, onNotificar, onSlaCambiado }) {
  const [config, setConfig] = useState(null);
  const [plazos, setPlazos] = useState({});
  const [umbral, setUmbral] = useState(50);
  const [laborales, setLaborales] = useState({}); // nivel → true si su plazo se cuenta en horas laborales
  const [jornada, setJornada] = useState({ dias: [], tramos: [] });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    try {
      const c = await api.obtenerConfigSla();
      setConfig(c);
      setLaborales(Object.fromEntries((c.niveles || []).map((n) => [n.nivel, Boolean(n.laborales)])));
      if (c.jornada) setJornada(c.jornada);
      setPlazos(Object.fromEntries((c.niveles || []).map((n) => [n.nivel, n.plazoHoras])));
      setUmbral(c.umbralAlertaPorcentaje || 50);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const hayLaborales = Object.values(laborales).some(Boolean);
  const cambios =
    config &&
    ((config.niveles || []).some((n) => Number(plazos[n.nivel]) !== n.plazoHoras || laborales[n.nivel] !== Boolean(n.laborales)) ||
      Number(umbral) !== config.umbralAlertaPorcentaje ||
      (hayLaborales && JSON.stringify(jornada) !== JSON.stringify(config.jornada)));

  const tramos = JORNADAS.map((_, i) => jornada.tramos?.[i] || { inicio: '', fin: '' });
  const horasDia = tramos.reduce((suma, t) => suma + aMinutos(t.fin) - aMinutos(t.inicio), 0) / 60; // NaN si falta una hora
  const cambiarHora = (i, campo, valor) =>
    setJornada((j) => ({ ...j, tramos: tramos.map((t, k) => (k === i ? { ...t, [campo]: valor } : t)) }));
  const equivalencia = (nivel, horas) => {
    if (!laborales[nivel]) return textoPlazo(horas);
    if (!(horasDia > 0)) return textoPlazo(horas, true);
    const dias = Math.round((horas / horasDia) * 10) / 10;
    return `${String(dias).replace('.', ',')} día${dias === 1 ? ' laboral' : 's laborales'}`;
  };
  const alternarDia = (d) =>
    setJornada((j) => ({ ...j, dias: j.dias.includes(d) ? j.dias.filter((x) => x !== d) : [...j.dias, d].sort() }));

  const guardar = async () => {
    const invalido = Object.entries(plazos).find(([, h]) => !(Number(h) >= 1 && Number(h) <= 2160));
    if (invalido) return setError(`El plazo de ${NIVELES_RIESGO[invalido[0]]?.label.toLowerCase()} debe estar entre 1 y 2160 horas.`);
    if (!(umbral >= 10 && umbral <= 95)) return setError('El umbral de alerta debe estar entre 10% y 95%.');
    if (hayLaborales && !jornada.dias.length) return setError('Seleccione al menos un día laboral.');
    if (hayLaborales) {
      if (tramos.some((t) => !t.inicio || !t.fin)) return setError('Complete las horas de la jornada de la mañana y de la tarde.');
      const alReves = tramos.findIndex((t) => t.inicio >= t.fin);
      if (alReves >= 0)
        return setError(`En la jornada de la ${JORNADAS[alReves].toLowerCase()}, la hora de inicio debe ser anterior a la de fin.`);
      if (tramos[1].inicio < tramos[0].fin)
        return setError('La jornada de la tarde debe empezar cuando termine la de la mañana, o después.');
    }
    setGuardando(true);
    setError('');
    try {
      const c = await api.guardarConfigSla({
        plazosHoras: Object.fromEntries(Object.entries(plazos).map(([k, v]) => [k, Number(v)])),
        umbralAlertaPorcentaje: Number(umbral),
        laborales,
        ...(hayLaborales && { jornada })
      });
      setConfig(c);
      if (c.jornada) setJornada(c.jornada);
      aplicarConfigSla(c);
      onSlaCambiado?.(c);
      onNotificar(
        'exito',
        'Tiempos de respuesta actualizados. Aplican a las PQRSF que se radiquen desde ahora; las anteriores conservan los suyos.'
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const restablecer = () => {
    setPlazos(Object.fromEntries((config?.niveles || []).map((n) => [n.nivel, n.plazoPredeterminadoHoras])));
    setUmbral(50);
    setLaborales(Object.fromEntries((config?.niveles || []).map((n) => [n.nivel, false])));
    if (config?.jornada) setJornada(config.jornada);
  };

  if (!config) {
    return (
      <section className="tail-chart-card">
        {error ? <Alert tipo="error">{error}</Alert> : <div className="tail-chart-empty tail-cargando">Cargando…</div>}
      </section>
    );
  }

  return (
    <section className="tail-chart-card">
      <div className="tail-chart-header">
        <div className="tail-chart-header-left">
          <h3>Tiempos de respuesta (SLA)</h3>
          <p>Plazo máximo para responder según el nivel de riesgo del tipo de solicitud.</p>
        </div>
      </div>

      <p className="tail-sla-nota">
        <Icon name="clock" size={16} />
        <span>
          Los cambios aplican solo a las PQRSF que se radiquen <strong>después de guardar</strong>. Las que ya existen conservan sus
          tiempos.
        </span>
      </p>

      {error && (
        <Alert tipo="error" onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      <fieldset className="tail-fieldset-plano" disabled={!editable}>
        <div className="tail-sla-config-grid">
          {(config.niveles || []).map((n) => {
            const info = NIVELES_RIESGO[n.nivel];
            const horas = Number(plazos[n.nivel]) || 0;
            return (
              <div key={n.nivel} className={`tail-sla-config-card ${n.nivel.toLowerCase()}`}>
                <div className="tail-sla-config-head">
                  <span className={`tail-riesgo-dot ${n.nivel.toLowerCase()}`} />
                  <strong>{n.etiqueta}</strong>
                </div>
                <p className="tail-cell-sub">{info?.tipos}</p>
                <Field label="Plazo en horas" hint={horas > 0 ? `Equivale a ${equivalencia(n.nivel, horas)}` : ' '}>
                  <input
                    type="number"
                    min={1}
                    max={2160}
                    value={plazos[n.nivel] ?? ''}
                    onChange={(e) => setPlazos({ ...plazos, [n.nivel]: e.target.value })}
                  />
                </Field>
                <div className="tail-tipo-horas" role="radiogroup" aria-label={`Tipo de horas de ${n.etiqueta.toLowerCase()}`}>
                  {[
                    [true, 'Laborales'],
                    [false, 'Corridas']
                  ].map(([valor, texto]) => (
                    <button
                      key={texto}
                      type="button"
                      role="radio"
                      aria-checked={Boolean(laborales[n.nivel]) === valor}
                      className={Boolean(laborales[n.nivel]) === valor ? 'active' : ''}
                      onClick={() => setLaborales({ ...laborales, [n.nivel]: valor })}
                      title={valor ? 'Solo cuentan las horas del horario laboral' : 'Cuentan todas las horas, día y noche, todos los días'}
                    >
                      {texto}
                    </button>
                  ))}
                </div>
                {horas > 0 && <BarraSemaforo horas={horas} umbral={umbral} />}
                {horas !== n.plazoPredeterminadoHoras && (
                  <span className="tail-cell-sub">Predeterminado: {n.plazoPredeterminadoHoras} h</span>
                )}
              </div>
            );
          })}
        </div>

        {hayLaborales && (
          <div className="tail-sla-umbral tail-jornada">
            <div className="tail-sla-umbral-texto">
              <strong>Horario laboral</strong>
              <span>
                El tiempo solo corre dentro de las dos jornadas
                {horasDia > 0 && ` (${String(Math.round(horasDia * 10) / 10).replace('.', ',')} horas al día)`}. Los festivos de Colombia no
                cuentan.
              </span>
            </div>
            <div className="tail-jornada-control">
              <div className="tail-jornada-dias" role="group" aria-label="Días laborales">
                {DIAS_SEMANA.map((dia, i) => (
                  <button
                    key={dia}
                    type="button"
                    aria-pressed={jornada.dias.includes(i + 1)}
                    className={jornada.dias.includes(i + 1) ? 'active' : ''}
                    onClick={() => alternarDia(i + 1)}
                  >
                    {dia}
                  </button>
                ))}
              </div>
              {tramos.map((t, i) => (
                <div
                  key={JORNADAS[i]}
                  className="tail-jornada-horas"
                  role="group"
                  aria-label={`Jornada de la ${JORNADAS[i].toLowerCase()}`}
                >
                  <strong>{JORNADAS[i]}</strong>
                  <input
                    type="time"
                    aria-label="Hora de inicio"
                    value={t.inicio}
                    onChange={(e) => cambiarHora(i, 'inicio', e.target.value)}
                  />
                  <span>a</span>
                  <input type="time" aria-label="Hora de fin" value={t.fin} onChange={(e) => cambiarHora(i, 'fin', e.target.value)} />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="tail-sla-umbral">
          <div className="tail-sla-umbral-texto">
            <strong>¿Cuándo pasa a naranja?</strong>
            <span>Cuando se consume este porcentaje del plazo. El rojo empieza cuando faltan {HORAS_URGENTE} horas o menos.</span>
          </div>
          <div className="tail-sla-umbral-control">
            <input
              type="range"
              aria-label="Porcentaje del plazo para pasar a naranja"
              min={10}
              max={95}
              step={5}
              value={umbral}
              onChange={(e) => setUmbral(Number(e.target.value))}
            />
            <output>{umbral}%</output>
          </div>
        </div>
      </fieldset>

      <div className="tail-config-actions">
        <span className="tail-cell-sub">
          {cambios ? (
            <span className="tail-config-pendiente">Hay cambios sin guardar</span>
          ) : config.actualizadoEl ? (
            <>
              Última modificación: {formatearFechaHora(config.actualizadoEl)} por {config.actualizadoPor}
            </>
          ) : (
            'Usando los valores predeterminados.'
          )}
        </span>
        {editable && (
          <div className="tail-header-actions-group">
            <button type="button" className="tail-btn-ghost" onClick={restablecer}>
              Restablecer predeterminados
            </button>
            <button type="button" className="tail-btn-primary" onClick={guardar} disabled={!cambios || guardando}>
              {guardando ? 'Guardando…' : 'Guardar tiempos'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ============================================================================
// CATÁLOGO GENÉRICO (SEDES / ÁREAS / CARGOS / ROLES)
// `catalogo`: 'sedes' | 'areas' | 'cargos' | 'roles'; de ahí sale el permiso de cada acción (CREAR_SEDES, EDITAR_AREAS…).
// `fijo(item)`: no se puede desactivar ni eliminar. `copiarPermisos`: al crear, ofrece partir de los permisos de otro ítem (roles).
// `conSedes`: cada ítem pertenece a una o varias sedes (áreas).
// `conJefes`: usuarios que reciben los avisos de las PQRSF del área sin gestión o vencidas.
// ============================================================================
function CatalogoTab({
  user,
  catalogo,
  titulo,
  descripcion,
  singular,
  femenino = false,
  listar,
  guardar,
  eliminar,
  fijo = () => false,
  copiarPermisos = false,
  conSedes = false,
  conJefes = false,
  onNotificar
}) {
  const permiso = (accion) => `${accion}_${catalogo.toUpperCase()}`;
  const puedeHacer = (accion) => puede(user, permiso(accion));
  const porSede = conSedes || catalogo === 'sedes'; // sus permisos valen en las sedes del usuario o en todas
  const sedesDe = (i) => (conSedes ? i.sedes || [] : [i.nombre]);
  const puedeCon = (accion, i) => (porSede ? puedeEnTodasEstas(user, permiso(accion), sedesDe(i)) : puedeHacer(accion));
  const superAdmin = esSuperAdmin(user);
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null); // {} nuevo | item
  const [borrar, setBorrar] = useState(null);
  const [filtro, setFiltro] = useState('');
  const [filtroSede, setFiltroSede] = useState('');
  const { sedes } = useSedes();
  const [usuarios, setUsuarios] = useState([]);
  const columnas = 4 + (conSedes ? 1 : 0) + (conJefes ? 1 : 0);

  useEffect(() => {
    if (!conJefes) return;
    // Quien no es Super Admin no ve todas las cuentas: para elegir jefes le bastan los funcionarios activos
    (superAdmin ? api.listarUsuarios() : api.listarResponsables())
      .then((l) => setUsuarios(l || []))
      .catch((e) => onNotificar('error', e.message));
  }, [conJefes, superAdmin, onNotificar]);

  const nombresJefes = (i) =>
    usuarios
      .filter((u) => i.jefes?.includes(u.id))
      .map((u) => u.nombre)
      .join(' · ');

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      setItems((await listar()) || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [listar]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    const veTodas = !porSede || enTodas(user, `VER_${catalogo.toUpperCase()}`);
    const suyas = new Set((user?.sedes || []).map((s) => s.toLowerCase()));
    const ve = (i) => veTodas || (conSedes ? i.sedes || [] : [i.nombre]).some((s) => suyas.has(s.toLowerCase()));
    return items.filter(
      (i) => ve(i) && `${i.nombre} ${i.descripcion || ''}`.toLowerCase().includes(q) && (!filtroSede || i.sedes?.includes(filtroSede))
    );
  }, [items, filtro, filtroSede, porSede, conSedes, catalogo, user]);
  const paginado = usePaginado(visibles, `${filtro}|${filtroSede}`);

  const alternarActivo = async (item) => {
    try {
      await api.estadoCatalogo(catalogo, item.id, !item.activo);
      onNotificar('exito', `${item.nombre} ${item.activo ? 'desactivado(a)' : 'activado(a)'}.`);
      cargar();
    } catch (e) {
      onNotificar('error', e.message);
    }
  };

  const confirmarBorrado = async () => {
    const item = borrar;
    setBorrar(null);
    try {
      await eliminar(item.id);
      onNotificar('exito', `${item.nombre} eliminad${femenino ? 'a' : 'o'}.`);
      cargar();
    } catch (e) {
      onNotificar('error', e.message);
    }
  };

  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">
            {titulo}
            {!cargando && !error && <span className="tail-config-conteo">{filtro || filtroSede ? items.length : visibles.length}</span>}
          </div>
          <div className="tail-card-sub">{descripcion}</div>
        </div>
        <div className="tail-header-actions-group">
          {conSedes && (
            <select
              className="tail-select-control"
              value={filtroSede}
              onChange={(e) => setFiltroSede(e.target.value)}
              aria-label="Filtrar por sede"
            >
              <option value="">Todas las sedes</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.nombre}>
                  {s.nombre}
                </option>
              ))}
            </select>
          )}
          <div className="tail-inline-search">
            <Icon name="search" size={16} />
            <input type="text" placeholder={`Buscar ${singular}…`} value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          </div>
          {puedeHacer('CREAR') && (
            <button type="button" className="tail-btn-primary" onClick={() => setEditando({})}>
              <Icon name="plus" size={16} /> {`${femenino ? 'Nueva' : 'Nuevo'} ${singular}`}
            </button>
          )}
        </div>
      </div>

      <div className="tail-table-wrapper">
        <table className="tail-modern-table">
          <thead>
            <tr>
              <th>Nombre</th>
              {conSedes && <th>Sedes</th>}
              {conJefes && <th>Jefe del área</th>}
              <th>Descripción</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={columnas}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : cargando && !visibles.length ? (
              <FilasCargando columnas={columnas} />
            ) : !visibles.length ? (
              <EmptyRow colSpan={columnas}>
                {items.length
                  ? 'No hay resultados con esa búsqueda o filtro.'
                  : `No hay ${titulo.toLowerCase()} registrad${femenino ? 'as' : 'os'}.`}
              </EmptyRow>
            ) : (
              paginado.visibles.map((i) => (
                <tr key={i.id}>
                  <td className="tail-cell-strong">{i.nombre}</td>
                  {conSedes && (
                    <td className="tail-cell-muted">
                      {sedes.length > 1 && sedes.every((s) => i.sedes?.includes(s.nombre))
                        ? 'Todas las sedes'
                        : i.sedes?.join(' · ') || '—'}
                    </td>
                  )}
                  {conJefes && <td>{nombresJefes(i) || <span className="tail-cell-muted">Sin jefe</span>}</td>}
                  <td className="tail-cell-muted">{i.descripcion || '—'}</td>
                  <td>
                    <span className={`tail-status-pill ${i.activo ? 'solucionado' : 'inactivo'}`}>{i.activo ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  <td>
                    <div className="tail-action-btn-group">
                      {puedeCon('EDITAR', i) && (
                        <button type="button" className="tail-icon-action-btn" title="Editar" onClick={() => setEditando(i)}>
                          <Icon name="edit" size={15} />
                        </button>
                      )}
                      {!fijo(i) && (
                        <>
                          {puedeCon(i.activo ? 'DESACTIVAR' : 'ACTIVAR', i) && (
                            <button type="button" className="tail-btn-secondary sm" onClick={() => alternarActivo(i)}>
                              {i.activo ? 'Desactivar' : 'Activar'}
                            </button>
                          )}
                          {puedeCon('ELIMINAR', i) && (
                            <button type="button" className="tail-icon-action-btn danger" title="Eliminar" onClick={() => setBorrar(i)}>
                              <Icon name="trash" size={15} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Paginacion {...paginado.props} />

      {editando && (
        <CatalogoItemModal
          item={editando}
          singular={singular}
          femenino={femenino}
          sedes={conSedes ? sedesAsignables(user, sedes, permiso(editando.id ? 'EDITAR' : 'CREAR')) : null}
          usuarios={conJefes ? usuarios : null}
          copiarDe={copiarPermisos && !editando.id ? items.filter((i) => i.activo) : null}
          onClose={() => setEditando(null)}
          onGuardar={async (datos) => {
            await guardar(datos);
            setEditando(null);
            onNotificar('exito', `${datos.nombre} guardado(a).`);
            cargar();
          }}
        />
      )}

      {borrar && (
        <ConfirmarModal
          titulo={`Eliminar ${singular}`}
          confirmar="Eliminar"
          peligro
          onCancelar={() => setBorrar(null)}
          onConfirmar={confirmarBorrado}
        >
          ¿Eliminar <strong>{borrar.nombre}</strong>? Si está en uso no se podrá eliminar; en ese caso desactívelo para que no aparezca en
          las listas.
        </ConfirmarModal>
      )}
    </div>
  );
}

function CatalogoItemModal({ item, singular, femenino = false, sedes = null, usuarios = null, copiarDe = null, onClose, onGuardar }) {
  const [nombre, setNombre] = useState(item.nombre || '');
  const [descripcion, setDescripcion] = useState(item.descripcion || '');
  const [base, setBase] = useState('');
  const [elegidas, setElegidas] = useState(item.sedes || []);
  const [jefes, setJefes] = useState(item.jefes || []);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    if (nombre.trim().length < 2) return setError('El nombre debe tener al menos 2 caracteres.');
    if (sedes && !elegidas.length) return setError('Elija al menos una sede.');
    setGuardando(true);
    setError('');
    try {
      await onGuardar({
        ...item,
        nombre: nombre.trim(),
        descripcion: descripcion.trim(),
        activo: item.id ? item.activo : true,
        ...(sedes ? { sedes: elegidas } : {}),
        ...(usuarios ? { jefes } : {}),
        ...(copiarDe && base ? { copiarDe: base } : {})
      });
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal title={item.id ? `Editar ${singular}` : `${femenino ? 'Nueva' : 'Nuevo'} ${singular}`} onClose={onClose} width={480}>
      <form onSubmit={enviar} noValidate>
        <div className="tail-modal-body tail-form-grid">
          {error && (
            <Alert tipo="error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          <Field
            label="Nombre"
            required
            hint={item.id ? 'Si lo renombra, se actualiza en los usuarios y solicitudes que lo tienen.' : undefined}
          >
            <input type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} autoFocus />
          </Field>
          <Field label="Descripción">
            <input
              type="text"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              maxLength={255}
              placeholder="Opcional"
            />
          </Field>
          {sedes && (
            <Field label="Sedes" required hint="Elija una o varias. El área solo aparecerá en las solicitudes de estas sedes.">
              <SelectorSedes sedes={sedes} valor={elegidas} onChange={setElegidas} />
            </Field>
          )}
          {usuarios && (
            <Field
              label="Jefe del área"
              hint="Recibe un correo cuando a una PQRSF del área le faltan 7 horas para vencer y sigue sin solución. Si hay varios, se avisa a los de la sede de la solicitud. Sin jefe, el aviso llega al Jefe SIAU."
            >
              <SelectorUsuarios usuarios={usuarios} valor={jefes} onChange={setJefes} placeholder="Agregar jefe…" />
            </Field>
          )}
          {copiarDe && (
            <Field label="Permisos iniciales" hint="Después puede ajustarlos en la pestaña Permisos.">
              <select value={base} onChange={(e) => setBase(e.target.value)}>
                <option value="">Sin permisos (los marco después)</option>
                {copiarDe.map((r) => (
                  <option key={r.codigo} value={r.codigo}>
                    Copiar los de «{r.nombre}»
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================================
// PERMISOS POR ROL
// ============================================================================
/** Sufijo del permiso cuando vale en todas las sedes (ver Permiso.java). */
const TODAS = ':TODAS';

const ICONO_GRUPO = {
  Reportes: 'chart',
  PQRSF: 'file',
  'Radicadas por correo': 'mail',
  Reintegros: 'cash',
  Tutelas: 'scale',
  'Tipos de tutela': 'scale',
  Encuestas: 'star',
  'Satisfacción de servicios': 'qr',
  'Solicitud interna': 'send',
  Modales: 'image',
  Usuarios: 'users',
  Consecutivos: 'edit',
  Sedes: 'mapPin',
  Áreas: 'sliders',
  Cargos: 'user',
  Roles: 'shield',
  Permisos: 'lock',
  Alertas: 'bell'
};
const FILTROS_PERMISO = [
  ['todos', 'Todos'],
  ['dados', 'Concedidos'],
  ['sinDar', 'Sin conceder']
];
const sinTildes = (t) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Dónde vale el permiso. `valor`: 'suyas', 'todas' o null (mezclado, en el encabezado de un módulo). */
function Alcance({ valor, etiqueta, onCambio, disabled }) {
  return (
    <div className="tail-perm-alcance" role="group" aria-label={etiqueta}>
      {[
        ['suyas', 'Sus sedes'],
        ['todas', 'Todas']
      ].map(([v, texto]) => (
        <button
          key={v}
          type="button"
          aria-pressed={valor === v}
          className={valor === v ? 'active' : ''}
          disabled={disabled}
          title={v === 'todas' ? 'Vale en todas las sedes' : 'Vale solo en las sedes del usuario'}
          onClick={() => valor !== v && onCambio(v === 'todas')}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

function PermisosTab({ user, onNotificar }) {
  const [matriz, setMatriz] = useState(null);
  const [sel, setSel] = useState(null); // código del rol seleccionado
  const [edicion, setEdicion] = useState(new Set());
  const [filtro, setFiltro] = useState('');
  const [busqueda, setBusqueda] = useState(''); // entre los permisos del rol
  const [mostrar, setMostrar] = useState('todos');
  const [abiertos, setAbiertos] = useState(new Set(['PQRSF']));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const aplicar = useCallback((m, rolSel) => {
    setMatriz(m);
    const actual = m.roles.find((c) => c.rol === rolSel) || m.roles[0] || null;
    setSel(actual?.rol || null);
    setEdicion(new Set(actual?.permisos || []));
  }, []);

  const cargar = useCallback(async () => {
    try {
      aplicar(await api.obtenerPermisos(), null);
    } catch (e) {
      setError(e.message);
    }
  }, [aplicar]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const grupos = useMemo(
    () => (matriz?.permisos || []).reduce((acc, p) => ({ ...acc, [p.grupo]: [...(acc[p.grupo] || []), p] }), {}),
    [matriz]
  );

  if (!matriz) {
    return (
      <section className="tail-chart-card">
        {error ? <Alert tipo="error">{error}</Alert> : <div className="tail-chart-empty tail-cargando">Cargando…</div>}
      </section>
    );
  }

  const total = matriz.permisos.length;
  // Sin ser Super Admin solo se dan o quitan los permisos propios (el servidor también lo valida)
  const editable = (codigo) => puede(user, 'EDITAR_PERMISOS') && puede(user, codigo);
  const requiere = Object.fromEntries(matriz.permisos.map((p) => [p.codigo, p.requiere]));
  const porSede = new Set(matriz.permisos.filter((p) => p.porSede).map((p) => p.codigo));
  const contar = (codigos) => [...codigos].filter((c) => !c.endsWith(TODAS)).length;
  /** Quitarle a un rol algo que tiene en todas las sedes también pide tenerlo en todas. */
  const bloqueado = (s, codigo) => !editable(codigo) || (s.has(codigo + TODAS) && !editable(codigo + TODAS));
  /** Marca o quita con sus dependencias: editar necesita ver, y sin ver no sirve editar. */
  const poner = (s, codigo, marcar) => {
    if (bloqueado(s, codigo)) return;
    if (marcar) {
      s.add(codigo);
      if (requiere[codigo] && !s.has(requiere[codigo])) poner(s, requiere[codigo], true);
    } else {
      s.delete(codigo);
      s.delete(codigo + TODAS);
      matriz.permisos.filter((p) => p.requiere === codigo && s.has(p.codigo)).forEach((p) => poner(s, p.codigo, false));
    }
  };
  /** Alcance: en todas las sedes o solo en las del usuario. Hacer algo en todas pide ver todas, y al revés. */
  const ponerAlcance = (s, codigo, todas) => {
    if (!porSede.has(codigo) || !s.has(codigo) || !editable(codigo + TODAS)) return;
    if (todas) {
      s.add(codigo + TODAS);
      if (requiere[codigo] && !s.has(requiere[codigo] + TODAS)) ponerAlcance(s, requiere[codigo], true);
    } else {
      s.delete(codigo + TODAS);
      matriz.permisos.filter((p) => p.requiere === codigo && s.has(p.codigo + TODAS)).forEach((p) => ponerAlcance(s, p.codigo, false));
    }
  };
  const rol = matriz.roles.find((c) => c.rol === sel);
  const original = new Set(rol?.permisos || []);
  /** ¿Cambió el permiso (o sus sedes) desde que se guardó? */
  const cambio = (c) => original.has(c) !== edicion.has(c) || original.has(c + TODAS) !== edicion.has(c + TODAS);
  const cambios = rol ? matriz.permisos.filter((p) => cambio(p.codigo)).length : 0;
  const cambiado = cambios > 0;
  // Los filtros miran lo guardado, para que una fila no desaparezca al marcarla
  const filtrando = Boolean(busqueda.trim()) || mostrar !== 'todos';
  const coincide = (p) =>
    sinTildes(`${p.grupo} ${p.descripcion}`).includes(sinTildes(busqueda.trim())) &&
    (mostrar === 'todos' || original.has(p.codigo) === (mostrar === 'dados'));
  const gruposVisibles = Object.entries(grupos)
    .map(([grupo, lista]) => [grupo, lista, lista.filter(coincide)])
    .filter(([, , v]) => v.length);
  const todosAbiertos = Object.keys(grupos).every((g) => abiertos.has(g));
  const alternarAbierto = (g) =>
    setAbiertos((a) => {
      const n = new Set(a);
      if (!n.delete(g)) n.add(g);
      return n;
    });
  const visibles = matriz.roles.filter((c) => c.nombre.toLowerCase().includes(filtro.trim().toLowerCase()));

  const seleccionar = (c) => {
    if (c.rol === sel) return;
    if (cambiado && !window.confirm(`Hay cambios sin guardar en «${rol?.nombre}». ¿Descartarlos?`)) return;
    setSel(c.rol);
    setEdicion(new Set(c.permisos));
  };

  const alternar = (codigo) => {
    const s = new Set(edicion);
    poner(s, codigo, !s.has(codigo));
    setEdicion(s);
  };

  const alternarGrupo = (lista, marcar) => {
    const s = new Set(edicion);
    lista.forEach((p) => poner(s, p.codigo, marcar));
    setEdicion(s);
  };

  const cambiarAlcance = (codigos, todas) => {
    const s = new Set(edicion);
    codigos.forEach((c) => ponerAlcance(s, c, todas));
    setEdicion(s);
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      aplicar(await api.guardarPermisos(sel, [...edicion]), sel);
      onNotificar('exito', `Permisos del rol «${rol?.nombre}» guardados. Se aplican cuando esos usuarios recarguen el panel.`);
    } catch (e) {
      onNotificar('error', e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="tail-table-card tail-perm-card">
      <div className="tail-table-toolbar">
        <div>
          <div className="tail-card-title">Permisos de funcionalidades por rol</div>
          <div className="tail-card-sub">
            Elija un rol y marque lo que puede hacer. Al marcar una acción se marca también lo que necesita para usarla. Solo puede dar o
            quitar los permisos que usted tiene.
          </div>
        </div>
      </div>

      {!matriz.roles.length ? (
        <div className="tail-chart-empty">No hay roles. Créelos en la pestaña Roles.</div>
      ) : (
        <div className="tail-perm-layout">
          <aside className="tail-perm-cargos">
            <input
              type="search"
              className="tail-perm-buscar"
              aria-label="Buscar rol"
              placeholder={`Buscar entre ${matriz.roles.length} roles…`}
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
            />
            <ul>
              {visibles.map((c) => {
                const n = contar(c.rol === sel ? edicion : c.permisos);
                return (
                  <li key={c.rol}>
                    <button
                      type="button"
                      aria-current={c.rol === sel || undefined}
                      className={`tail-perm-cargo ${c.rol === sel ? 'active' : ''}`}
                      onClick={() => seleccionar(c)}
                    >
                      <span className="tail-perm-cargo-nombre">
                        {c.nombre}
                        {!c.activo && <span className="tail-perm-tag">Inactivo</span>}
                      </span>
                      <span className="tail-perm-cargo-meta">
                        {c.usuarios.length} usuario{c.usuarios.length === 1 ? '' : 's'} · {n}/{total} permisos
                      </span>
                      <span className="tail-perm-bar">
                        <span style={{ width: `${(n / total) * 100}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
              {!visibles.length && <li className="tail-cell-muted tail-perm-vacio">Sin coincidencias</li>}
            </ul>
          </aside>

          {rol && (
            <section className="tail-perm-detalle">
              <header className="tail-perm-detalle-head">
                <div>
                  <h4>{rol.nombre}</h4>
                  <div className="tail-cell-sub">
                    {rol.usuarios.length ? rol.usuarios.map((u) => u.nombre).join(' · ') : 'Ningún usuario tiene este rol todavía.'}
                  </div>
                </div>
                {puede(user, 'EDITAR_PERMISOS') && !filtrando && (
                  <div className="tail-perm-acciones-rapidas">
                    <button type="button" className="tail-btn-secondary sm" onClick={() => alternarGrupo(matriz.permisos, true)}>
                      Marcar todo
                    </button>
                    <button type="button" className="tail-btn-secondary sm" onClick={() => alternarGrupo(matriz.permisos, false)}>
                      Quitar todo
                    </button>
                  </div>
                )}
              </header>

              <div className="tail-perm-filtros">
                <input
                  type="search"
                  className="tail-perm-buscar"
                  aria-label="Buscar permiso"
                  placeholder="Buscar un permiso: adjuntos, descargar, solucionado…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
                <div className="tail-perm-alcance grande" role="group" aria-label="Permisos que se muestran">
                  {FILTROS_PERMISO.map(([v, texto]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={mostrar === v}
                      className={mostrar === v ? 'active' : ''}
                      onClick={() => setMostrar(v)}
                    >
                      {texto}
                    </button>
                  ))}
                </div>
                {!filtrando && (
                  <button
                    type="button"
                    className="tail-perm-enlace"
                    onClick={() => setAbiertos(new Set(todosAbiertos ? [] : Object.keys(grupos)))}
                  >
                    {todosAbiertos ? 'Contraer todo' : 'Desplegar todo'}
                  </button>
                )}
              </div>

              <div className="tail-perm-grupos">
                {!gruposVisibles.length && <div className="tail-chart-empty">Ningún permiso coincide con la búsqueda.</div>}
                {gruposVisibles.map(([grupo, lista, vistos]) => {
                  const dados = lista.filter((p) => edicion.has(p.codigo)).length;
                  const vistosDados = vistos.filter((p) => edicion.has(p.codigo)).length;
                  const todos = vistosDados === vistos.length;
                  const conSede = vistos.filter((p) => p.porSede && edicion.has(p.codigo)).map((p) => p.codigo);
                  const enTodas = conSede.filter((c) => edicion.has(c + TODAS)).length;
                  const abierto = filtrando || abiertos.has(grupo);
                  const pendientes = lista.filter((p) => cambio(p.codigo)).length;
                  return (
                    <section key={grupo} className={`tail-perm-grupo ${abierto ? 'abierto' : ''}`}>
                      <header>
                        <input
                          type="checkbox"
                          aria-label={`${todos ? 'Quitar' : 'Marcar'} todo en ${grupo}`}
                          title={todos ? 'Quitar todo el módulo' : 'Marcar todo el módulo'}
                          checked={todos}
                          ref={(el) => el && (el.indeterminate = vistosDados > 0 && !todos)}
                          disabled={vistos.every((p) => bloqueado(edicion, p.codigo))}
                          onChange={() => alternarGrupo(vistos, !todos)}
                        />
                        <button
                          type="button"
                          className="tail-perm-grupo-titulo"
                          aria-expanded={abierto}
                          disabled={filtrando}
                          onClick={() => alternarAbierto(grupo)}
                        >
                          <span className="tail-perm-icono">
                            <Icon name={ICONO_GRUPO[grupo] || 'settings'} size={16} />
                          </span>
                          <strong>{grupo}</strong>
                          <span className={`tail-perm-cuenta ${dados ? 'on' : ''}`}>
                            {dados} de {lista.length}
                          </span>
                          {pendientes > 0 && <span className="tail-perm-cuenta cambio">{pendientes} sin guardar</span>}
                          {!filtrando && <Icon name="chevronRight" size={16} className="tail-perm-flecha" />}
                        </button>
                        {abierto && conSede.length > 1 && (
                          <Alcance
                            etiqueta={`Sedes en las que vale lo marcado en ${grupo}`}
                            valor={enTodas === conSede.length ? 'todas' : enTodas ? null : 'suyas'}
                            disabled={conSede.every((c) => !editable(c + TODAS))}
                            onCambio={(todas) => cambiarAlcance(conSede, todas)}
                          />
                        )}
                      </header>
                      {abierto && (
                        <div className="tail-perm-lista">
                          {vistos.map((p) => {
                            const on = edicion.has(p.codigo);
                            const fijo = bloqueado(edicion, p.codigo);
                            return (
                              <div key={p.codigo} className={`tail-perm-fila ${on ? 'on' : ''} ${cambio(p.codigo) ? 'cambio' : ''}`}>
                                <label className="tail-perm-item" title={fijo ? 'Usted no puede cambiar este permiso' : undefined}>
                                  <input type="checkbox" checked={on} disabled={fijo} onChange={() => alternar(p.codigo)} />
                                  <span>{p.descripcion}</span>
                                </label>
                                {p.porSede && on && (
                                  <Alcance
                                    etiqueta={`Sedes en las que vale: ${p.descripcion}`}
                                    valor={edicion.has(p.codigo + TODAS) ? 'todas' : 'suyas'}
                                    disabled={!editable(p.codigo + TODAS)}
                                    onCambio={(todas) => cambiarAlcance([p.codigo], todas)}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>

              <footer className="tail-perm-footer">
                <span className="tail-cell-muted">
                  {cambiado ? (
                    <span className="tail-config-pendiente">
                      {cambios === 1 ? '1 cambio sin guardar' : `${cambios} cambios sin guardar`}
                    </span>
                  ) : (
                    'Sin cambios.'
                  )}
                </span>
                <div className="tail-header-actions-group">
                  <button
                    type="button"
                    className="tail-btn-secondary sm"
                    disabled={!cambiado || guardando}
                    onClick={() => setEdicion(new Set(rol.permisos))}
                  >
                    Descartar
                  </button>
                  <button type="button" className="tail-btn-primary sm" disabled={!cambiado || guardando} onClick={guardar}>
                    <Icon name="check" size={14} /> {guardando ? 'Guardando…' : 'Guardar permisos'}
                  </button>
                </div>
              </footer>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
