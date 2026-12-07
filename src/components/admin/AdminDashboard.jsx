import React, { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './layout/Sidebar';
import Topbar from './layout/Topbar';
import { Alert } from './common/Field';
import AnalyticsView from './views/AnalyticsView';
import PqrsfView from './views/PqrsfView';
import AuditoriaView from './views/AuditoriaView';
import UsuariosView from './views/UsuariosView';
import PerfilView from './views/PerfilView';
import ConfiguracionView from './views/ConfiguracionView';
import DetallePqrsfModal from './modals/DetallePqrsfModal';
import ReintegrosView from './views/ReintegrosView';
import DetalleReintegroModal from './modals/DetalleReintegroModal';
import EncuestasView from './views/EncuestasView';
import ModalesView from './views/ModalesView';
import RespuestaCorreoModal from './modals/RespuestaCorreoModal';
import { api, SESSION_EXPIRED_EVENT } from '../../services/api';
import { NIVELES_RIESGO, aplicarConfigSla } from '../../constants/pqrsf';
import { primerNombre, saludoSegunHora } from '../../utils/format';
import { esSuperAdmin, gestionaUsuarios, puede } from '../../utils/permisos';
import useLocalStorage from '../../hooks/useLocalStorage';
import '../../styles/admin.css';

/** Títulos de cada sección (se calculan en cada render: los plazos SLA son configurables). */
const titulos = () => ({
  analytics: { titulo: 'Reportes y SLA', sub: 'Indicadores de oportunidad y cumplimiento del SIAU' },
  pqrsf: {
    titulo: 'Gestión de PQRSF',
    sub: `Semáforo automático · ${Object.values(NIVELES_RIESGO)
      .map((n) => `${n.label.replace('Riesgo ', '')}: ${n.plazo}`)
      .join(' · ')}`
  },
  reintegros: {
    titulo: 'Solicitudes de reintegro',
    sub: 'Radicadas desde el formulario público de reintegros · documentos soporte y cuenta para la transferencia'
  },
  encuestas: {
    titulo: 'Encuestas de satisfacción',
    sub: 'Atención ambulatoria y domiciliaria · resultados por pregunta y respuestas de los pacientes'
  },
  modales: {
    titulo: 'Modales de los formularios',
    sub: 'Imagen que ve el ciudadano al abrir cada formulario, antes de la autorización de datos'
  },
  auditoria: { titulo: 'Auditoría', sub: 'Eventos del día · las fechas anteriores se consultan por día' },
  configuracion: { titulo: 'Configuración', sub: 'Tiempos de respuesta, áreas, cargos y permisos' },
  usuarios: { titulo: 'Usuarios', sub: 'Cuentas del panel SIAU · Super Administradores y coordinadores de sede' },
  perfil: { titulo: 'Mi perfil', sub: 'Sus datos de acceso y contraseña' }
});

/** Secciones visibles según los permisos del rol. */
const seccionesPermitidas = (user) => ({
  analytics: puede(user, 'VER_REPORTES'),
  pqrsf: puede(user, 'VER_PQRSF'),
  reintegros: puede(user, 'VER_REINTEGROS'),
  encuestas: puede(user, 'VER_ENCUESTAS'),
  modales: puede(user, 'GESTIONAR_MODALES'),
  auditoria: puede(user, 'VER_AUDITORIA'),
  configuracion: esSuperAdmin(user) || puede(user, 'CONFIGURAR_TIEMPOS'),
  usuarios: gestionaUsuarios(user), // Super Administrador o coordinador de sede (solo sus sedes)
  perfil: true
});

/** Cada cuánto el panel consulta lo nuevo por su cuenta (sin recargar la página). */
const INTERVALO_ACTUALIZACION_MS = 30000;

const esMovil = () => typeof window !== 'undefined' && window.innerWidth < 900;

/** Contenedor del panel administrativo SIAU. */
export default function AdminDashboard({ user, onUserUpdate, onLogout }) {
  const [activeTab, setActiveTab] = useLocalStorage('siau_tab', 'analytics');
  const [colapsado, setColapsado] = useLocalStorage('siau_sidebar_colapsado', false);
  const [menuMovil, setMenuMovil] = useState(false);

  const [busqueda, setBusqueda] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState(null);
  const [filtroSla, setFiltroSla] = useState('todos');

  const [reporte, setReporte] = useState(null);
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [fechas, setFechas] = useState({ desde: '', hasta: '' });
  const [stats, setStats] = useState(null);
  const [recargarToken, setRecargarToken] = useState(0);
  const [, setSlaVersion] = useState(0);

  const [detalle, setDetalle] = useState(null);
  const [detalleReintegro, setDetalleReintegro] = useState(null);
  const [reintegrosPendientes, setReintegrosPendientes] = useState(null);
  const [respuesta, setRespuesta] = useState(null);
  const [aviso, setAviso] = useState(null);

  const permitidas = seccionesPermitidas(user);
  const tab = permitidas[activeTab] ? activeTab : Object.keys(permitidas).find((k) => permitidas[k]);

  // -------------------------------------------------------------- Notificaciones
  const notificar = useCallback((tipo, mensaje) => setAviso({ tipo, mensaje, id: Date.now() }), []);
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => setAviso(null), 4500);
    return () => clearTimeout(t);
  }, [aviso]);

  // -------------------------------------------------------------- Sesión vencida
  useEffect(() => {
    const vencida = () => onLogout('Su sesión expiró. Inicie sesión nuevamente.');
    window.addEventListener(SESSION_EXPIRED_EVENT, vencida);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, vencida);
  }, [onLogout]);

  // -------------------------------------------------------------- Permisos y tiempos de respuesta vigentes
  useEffect(() => {
    // Trae los permisos actuales del rol (pueden haber cambiado desde el último inicio de sesión)
    api
      .sesionActual()
      .then((s) => s && onUserUpdate({ ...user, ...s, token: undefined }))
      .catch(() => {});
    api
      .obtenerConfigSla()
      .then((c) => {
        aplicarConfigSla(c);
        setSlaVersion((v) => v + 1);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------------------------------------------------------------- Datos globales
  const verReportes = puede(user, 'VER_REPORTES');

  const cargarReporte = useCallback(
    async (f = fechas) => {
      if (!verReportes) return;
      setCargandoReporte(true);
      try {
        setReporte(await api.obtenerReportes(f.desde, f.hasta));
      } catch (e) {
        notificar('error', e.message);
      } finally {
        setCargandoReporte(false);
      }
    },
    [fechas, notificar, verReportes]
  );

  const cargarStats = useCallback(async () => {
    try {
      setStats(await api.obtenerEstadisticas());
    } catch {
      /* no bloquea el panel */
    }
  }, []);

  const verReintegros = puede(user, 'VER_REINTEGROS');
  const cargarStatsReintegros = useCallback(async () => {
    if (!verReintegros) return;
    try {
      const s = await api.estadisticasReintegros();
      setReintegrosPendientes(s?.pendientes ?? null);
    } catch {
      /* no bloquea el panel */
    }
  }, [verReintegros]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    cargarReporte();
    cargarStats();
  }, [verReportes]);
  useEffect(() => {
    cargarStatsReintegros();
  }, [cargarStatsReintegros]);

  // -------------------------------------------------------------- Indicador de encuestas nuevas
  // Cuenta las encuestas recibidas desde la última vez que el usuario abrió el módulo (se guarda por usuario).
  const verEncuestas = puede(user, 'VER_ENCUESTAS');
  const [encuestasNuevas, setEncuestasNuevas] = useState(0);
  const [encuestasDesdeId, setEncuestasDesdeId] = useState(null); // las de id mayor se marcan "Nueva"
  const [encuestasToken, setEncuestasToken] = useState(0);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const encuestasPrevias = useRef(null); // contador de la consulta anterior (para avisar solo de las que acaban de llegar)

  const marcarEncuestasVistas = useCallback(async (conservarMarcas) => {
    try {
      const r = await api.marcarEncuestasVistas();
      setEncuestasNuevas(0);
      encuestasPrevias.current = 0;
      if (!conservarMarcas) setEncuestasDesdeId(r?.vistaHastaId ?? 0);
    } catch {
      /* no bloquea el panel */
    }
  }, []);

  const consultarEncuestasNuevas = useCallback(async () => {
    if (!verEncuestas) return;
    try {
      const r = await api.notificacionesEncuestas();
      const nuevas = r?.nuevas || 0;
      if (tabRef.current === 'encuestas' && nuevas > 0) {
        // Llegaron encuestas mientras el módulo está abierto: se muestran de una vez
        await marcarEncuestasVistas(true);
        setEncuestasToken((n) => n + 1);
        notificar('exito', nuevas === 1 ? 'Llegó 1 encuesta nueva.' : `Llegaron ${nuevas} encuestas nuevas.`);
      } else {
        const antes = encuestasPrevias.current;
        if (antes !== null && nuevas > antes) {
          const llegaron = nuevas - antes;
          notificar(
            'exito',
            llegaron === 1 ? 'Llegó 1 encuesta de satisfacción nueva.' : `Llegaron ${llegaron} encuestas de satisfacción nuevas.`
          );
        }
        setEncuestasNuevas(nuevas);
      }
      encuestasPrevias.current = tabRef.current === 'encuestas' ? 0 : nuevas;
    } catch {
      /* no bloquea el panel */
    }
  }, [verEncuestas, marcarEncuestasVistas, notificar]);

  useEffect(() => {
    if (tab === 'encuestas' && verEncuestas) marcarEncuestasVistas(false);
  }, [tab, verEncuestas, marcarEncuestasVistas]);

  // -------------------------------------------------------------- Actualización automática
  // REGLA: el panel se actualiza solo; nunca hay que recargar la página para ver lo nuevo.
  // Cada INTERVALO se consultan contadores, alertas y encuestas; si algo cambió, se refresca la bandeja abierta
  // y se avisa de las solicitudes nuevas. Con la pestaña del navegador oculta se pausa y al volver se actualiza de una vez.
  const huellas = useRef({ pqrsf: null, reintegros: null });
  const fechasRef = useRef(fechas);
  fechasRef.current = fechas;

  const actualizarSolo = useCallback(async () => {
    if (document.hidden) return;
    let cambio = false;

    try {
      const s = await api.obtenerEstadisticas();
      const huella = JSON.stringify(s);
      const antes = huellas.current.pqrsf;
      if (antes && huella !== antes) {
        cambio = true;
        const nuevas = (s?.total || 0) - (JSON.parse(antes)?.total || 0);
        if (nuevas > 0) notificar('exito', nuevas === 1 ? 'Llegó 1 PQRSF nueva.' : `Llegaron ${nuevas} PQRSF nuevas.`);
      }
      huellas.current.pqrsf = huella;
      setStats(s);
    } catch {
      /* sin conexión: se intenta en la próxima vuelta */
    }

    if (verReintegros) {
      try {
        const r = await api.estadisticasReintegros();
        const huella = JSON.stringify(r);
        const antes = huellas.current.reintegros;
        if (antes && huella !== antes) {
          cambio = true;
          const nuevos = (r?.total || 0) - (JSON.parse(antes)?.total || 0);
          if (nuevos > 0) {
            notificar(
              'exito',
              nuevos === 1 ? 'Llegó 1 solicitud de reintegro nueva.' : `Llegaron ${nuevos} solicitudes de reintegro nuevas.`
            );
          }
        }
        huellas.current.reintegros = huella;
        setReintegrosPendientes(r?.pendientes ?? null);
      } catch {
        /* sin conexión */
      }
    }

    if (verReportes) {
      try {
        // Sin indicador de "cargando": las alertas se actualizan en silencio
        setReporte(await api.obtenerReportes(fechasRef.current.desde, fechasRef.current.hasta));
      } catch {
        /* sin conexión */
      }
    }

    await consultarEncuestasNuevas();
    if (cambio) setRecargarToken((n) => n + 1); // refresca la bandeja abierta (PQRSF o reintegros)
  }, [verReintegros, verReportes, consultarEncuestasNuevas, notificar]);

  useEffect(() => {
    actualizarSolo();
    const t = setInterval(actualizarSolo, INTERVALO_ACTUALIZACION_MS);
    const alVolver = () => !document.hidden && actualizarSolo();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [actualizarSolo]);

  const datosCambiados = useCallback(() => {
    cargarReporte();
    cargarStats();
  }, [cargarReporte, cargarStats]);

  // -------------------------------------------------------------- Navegación
  const navegar = (id) => {
    // Cada bandeja tiene su propio buscador junto a sus filtros: al cambiar de sección empieza vacío
    if (id !== tab) {
      setBusqueda('');
      setResultados(null);
    }
    setActiveTab(id);
    setMenuMovil(false);
  };

  const toggleSidebar = () => (esMovil() ? setMenuMovil((v) => !v) : setColapsado((v) => !v));

  const cambiarBusqueda = (valor) => {
    setBusqueda(valor);
    if (!valor) setResultados(null);
  };

  /** Buscador que cada bandeja muestra junto a sus filtros. */
  const buscador = { valor: busqueda, onCambiar: cambiarBusqueda, buscando, resultados: busqueda ? resultados : null };

  const verSemaforo = (nivel) => {
    setFiltroSla(nivel);
    navegar('pqrsf');
  };

  /** Tras responder por correo: refresca la bandeja, los KPI y el detalle abierto. */
  const respuestaRegistrada = (act, mensaje) => {
    notificar('exito', mensaje);
    setRecargarToken((n) => n + 1);
    datosCambiados();
  };

  const alertasSla = (reporte?.alertaAmarillo || 0) + (reporte?.vencidasRojo || 0);
  const pendientes = stats ? (stats.total || 0) - (stats.solucionados || 0) : null;
  const TITULOS = titulos();
  const info = TITULOS[tab] || TITULOS.analytics;

  return (
    <div className={`tail-dashboard-layout ${colapsado ? 'sidebar-collapsed' : ''}`}>
      <Sidebar
        user={user}
        activeTab={tab}
        onNavigate={navegar}
        collapsed={colapsado}
        mobileOpen={menuMovil}
        onCloseMobile={() => setMenuMovil(false)}
        contadores={{ pendientes, reintegros: reintegrosPendientes, encuestas: encuestasNuevas }}
        permitidas={permitidas}
      />

      <div className="tail-main-wrapper">
        <Topbar
          user={user}
          onToggleSidebar={toggleSidebar}
          alertasSla={alertasSla}
          onVerAlertas={() => verSemaforo(reporte?.vencidasRojo ? 'rojo' : 'amarillo')}
          onNavigate={navegar}
          onLogout={() => onLogout()}
        />

        <main className="tail-body-container">
          {aviso && (
            <div className="tail-toast" key={aviso.id}>
              <Alert tipo={aviso.tipo} onClose={() => setAviso(null)}>
                {aviso.mensaje}
              </Alert>
            </div>
          )}

          {tab === 'analytics' ? (
            <div className="tail-welcome">
              <div>
                <p className="tail-welcome-eyebrow">{saludoSegunHora()}</p>
                <h1>Te damos la bienvenida, {primerNombre(user?.nombre)}</h1>
                <p>
                  {alertasSla > 0 ? (
                    <>
                      Tienes <strong>{alertasSla}</strong> solicitud{alertasSla === 1 ? '' : 'es'} por vencer o vencida
                      {alertasSla === 1 ? '' : 's'}.{' '}
                    </>
                  ) : (
                    'Todas las solicitudes están dentro del plazo. '
                  )}
                  {pendientes !== null && (
                    <>
                      Hay <strong>{pendientes}</strong> PQRSF sin solucionar.
                    </>
                  )}
                </p>
              </div>
              <div className="tail-welcome-actions">
                {alertasSla > 0 && permitidas.pqrsf && (
                  <button
                    type="button"
                    className="tail-btn-primary"
                    onClick={() => verSemaforo(reporte?.vencidasRojo ? 'rojo' : 'amarillo')}
                  >
                    Atender alertas
                  </button>
                )}
                {permitidas.pqrsf && (
                  <button type="button" className="tail-btn-secondary" onClick={() => navegar('pqrsf')}>
                    Ir a la bandeja
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="tail-breadcrumb-bar">
              <div className="tail-page-title-group">
                <h1>{info.titulo}</h1>
                <p>{info.sub}</p>
              </div>
            </div>
          )}

          {tab === 'analytics' && (
            <AnalyticsView
              user={user}
              reporte={reporte}
              cargando={cargandoReporte}
              fechas={fechas}
              onFechasChange={setFechas}
              onAplicarFechas={(f) => cargarReporte(f && 'desde' in f ? f : fechas)}
              onVerSemaforo={verSemaforo}
              onError={(m) => notificar('error', m)}
            />
          )}

          {tab === 'pqrsf' && (
            <PqrsfView
              user={user}
              termino={busqueda}
              buscador={buscador}
              filtroSla={filtroSla}
              onFiltroSlaChange={setFiltroSla}
              onBuscando={setBuscando}
              onResultados={setResultados}
              onVerDetalle={setDetalle}
              onResponder={setRespuesta}
              onNotificar={notificar}
              recargarToken={recargarToken}
              onDatosCambiados={datosCambiados}
            />
          )}

          {tab === 'reintegros' && (
            <ReintegrosView
              user={user}
              termino={busqueda}
              buscador={buscador}
              onBuscando={setBuscando}
              onResultados={setResultados}
              onVerDetalle={setDetalleReintegro}
              onNotificar={notificar}
              recargarToken={recargarToken}
              onDatosCambiados={cargarStatsReintegros}
            />
          )}

          {tab === 'encuestas' && (
            <EncuestasView
              user={user}
              termino={busqueda}
              buscador={buscador}
              onBuscando={setBuscando}
              onResultados={setResultados}
              onNotificar={notificar}
              nuevasDesdeId={encuestasDesdeId}
              recargarToken={encuestasToken}
            />
          )}

          {tab === 'modales' && <ModalesView onNotificar={notificar} />}

          {tab === 'auditoria' && <AuditoriaView />}
          {tab === 'configuracion' && (
            <ConfiguracionView
              user={user}
              onNotificar={notificar}
              onSlaCambiado={() => {
                setSlaVersion((v) => v + 1);
                setRecargarToken((n) => n + 1);
                datosCambiados();
              }}
            />
          )}
          {tab === 'usuarios' && <UsuariosView user={user} onNotificar={notificar} />}
          {tab === 'perfil' && <PerfilView user={user} onUserUpdate={onUserUpdate} />}
        </main>
      </div>

      {detalle && (
        <DetallePqrsfModal
          pqrsf={detalle}
          user={user}
          onClose={() => setDetalle(null)}
          onResponder={(p) => {
            setDetalle(null);
            setRespuesta(p);
          }}
          onActualizada={() => setRecargarToken((n) => n + 1)}
        />
      )}

      {detalleReintegro && <DetalleReintegroModal reintegro={detalleReintegro} user={user} onClose={() => setDetalleReintegro(null)} />}

      {respuesta && (
        <RespuestaCorreoModal
          pqrsf={respuesta}
          user={user}
          onClose={() => setRespuesta(null)}
          onEnviado={(act, destino) => {
            setRespuesta(null);
            respuestaRegistrada(act, `Respuesta de ${act.consecutivo} enviada a ${destino}.`);
          }}
        />
      )}
    </div>
  );
}
