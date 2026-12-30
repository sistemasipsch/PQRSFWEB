import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon';
import { Alert } from '../common/Field';
import { Filtro } from '../common/Filtros';
import ReporteCruce from '../charts/ReporteCruce';
import { DatosServicios, EvolucionServicios, MapaServicios, PreguntasServicios } from '../charts/ServiciosGraficas';
import SubirServiciosModal from '../modals/SubirServiciosModal';
import TarjetaQrModal from '../modals/TarjetaQrModal';
import RespuestasServicios from './RespuestasServicios';
import { api } from '../../../services/api';
import { abrirPdf, descargarArchivo } from '../../../utils/archivos';
import { formatearFechaHora } from '../../../utils/format';
import { generarReportePdf } from '../../../utils/pdfReporte';
import { puede } from '../../../utils/permisos';
import { SIN_FILTROS_REPORTE, agrupar, aplicarFiltros, filtrosDe, positivas, textoPct } from '../../../utils/reportes';
import { DIMENSIONES, MODULO, PREGUNTAS, armarFilas, filtrar, parametros, periodoAnterior } from '../../../utils/servicios';
import '../../../styles/reportes.css';
import '../../../styles/servicios.css';

const CADA_MS = 60000; // cada cuánto mira si alguien subió respuestas nuevas
const n = (v) => v.toLocaleString('es-CO');
const FILTROS = DIMENSIONES.filter((d) => d.id !== 'responsable');

/** Diferencia frente al periodo anterior: "+3,2 puntos" o "+12%". */
const variacion = (ahora, antes, puntos) => {
  if (ahora === null || antes === null || antes === undefined || (!puntos && !antes)) return null;
  const v = puntos ? ahora - antes : ((ahora - antes) / antes) * 100;
  const redondo = Math.round(v * 10) / 10;
  return {
    texto: `${redondo > 0 ? '+' : ''}${String(redondo).replace('.', ',')}${puntos ? ' puntos' : '%'}`,
    clase: redondo > 0 ? 'up' : redondo < 0 ? 'danger' : 'neutral'
  };
};

/** Encuesta de satisfacción de servicios: tablero con filtros que cambian todo, respuestas, Excel dinámico y tarjeta QR. */
export default function ServiciosView({ user, onNotificar }) {
  const [ventana, setVentana] = useState(''); // 'subir' | 'tarjeta'
  const [cargas, setCargas] = useState(0);
  return (
    <>
      <Contenido user={user} onNotificar={onNotificar} onAbrir={setVentana} cargas={cargas} />
      {ventana === 'subir' && <SubirServiciosModal onClose={() => setVentana('')} onCargado={() => setCargas((c) => c + 1)} />}
      {ventana === 'tarjeta' && (
        <TarjetaQrModal puedeConfigurar={puede(user, 'CONFIGURAR_TARJETA_SERVICIOS')} onClose={() => setVentana('')} />
      )}
    </>
  );
}

function Contenido({ user, onNotificar, onAbrir, cargas }) {
  const [todas, setTodas] = useState(null);
  const [estado, setEstado] = useState(null);
  const [google, setGoogle] = useState(null); // conexión con la hoja: { conectada, revisada, error }
  const [error, setError] = useState('');
  const [filtros, setFiltros] = useState(SIN_FILTROS_REPORTE);
  const [vista, setVista] = useState('tablero');
  const [cruce, setCruce] = useState({ fila: 'sede', columna: 'experiencia', metrica: 'cantidad' });
  const [generando, setGenerando] = useState('');
  const huella = useRef('');

  // -------- Datos: se traen una vez y los filtros se aplican aquí, por eso las gráficas cambian al instante
  const cargar = useCallback(async () => {
    try {
      const { google: g, ...e } = await api.estadoServicios();
      setGoogle(g);
      const nueva = JSON.stringify(e);
      if (nueva === huella.current) return;
      const datos = armarFilas(await api.datosServicios());
      huella.current = nueva;
      setEstado(e);
      setTodas(datos);
      setError('');
    } catch (e) {
      if (!huella.current) setError(e.message);
    }
  }, []);
  useEffect(() => {
    cargar();
    const t = setInterval(() => !document.hidden && cargar(), CADA_MS);
    return () => clearInterval(t);
  }, [cargar, cargas]);

  const { desde, hasta } = filtros;
  const fechasMal = Boolean(desde && hasta && desde > hasta);
  const puestos = useMemo(() => filtrosDe(MODULO, filtros), [filtros]);
  const filas = useMemo(() => filtrar(todas || [], filtros), [todas, filtros]);
  const delPeriodo = useMemo(() => filtrar(todas || [], { desde, hasta }), [todas, desde, hasta]);
  const antes = useMemo(() => {
    const p = periodoAnterior({ desde, hasta });
    return p && filtrar(todas || [], { ...filtros, ...p });
  }, [todas, filtros, desde, hasta]);

  /** Valores de cada filtro con los demás puestos, y cuántas hay de cada uno. */
  const opciones = useMemo(
    () =>
      Object.fromEntries(
        FILTROS.map((d) => {
          const otros = { modulos: { [MODULO]: { ...puestos, [d.id]: '' } } };
          const lista = agrupar(aplicarFiltros(MODULO, delPeriodo, otros), d).map(([v, l]) => [v, l.length]);
          if (!d.orden) lista.sort((a, b) => a[0].localeCompare(b[0], 'es'));
          if (puestos[d.id] && !lista.some(([v]) => v === puestos[d.id])) lista.unshift([puestos[d.id], 0]);
          return [d.id, lista];
        })
      ),
    [delPeriodo, puestos]
  );

  const filtrarPor = useCallback(
    (campo, valor) =>
      setFiltros((f) =>
        campo === 'sede' ? { ...f, sede: valor } : { ...f, modulos: { [MODULO]: { ...f.modulos[MODULO], [campo]: valor || undefined } } }
      ),
    []
  );
  const activos = Object.entries(puestos).filter(([, v]) => v);
  const hayFiltros = Boolean(desde || hasta || activos.length);

  // -------- Descargas
  const preparar = async (nombre, accion) => {
    setGenerando(nombre);
    try {
      await accion();
    } catch (e) {
      onNotificar('error', e.message || 'No se pudo generar el archivo.');
    } finally {
      setGenerando('');
    }
  };
  const verPdf = () =>
    preparar('pdf', async () => {
      const doc = await abrirPdf(() => generarReportePdf({ idModulo: MODULO, filas, dims: DIMENSIONES, filtros, cruce, user }));
      if (!doc)
        onNotificar('error', 'El navegador bloqueó la pestaña del PDF. Permita las ventanas emergentes de este sitio e intente otra vez.');
    });
  const bajarExcel = () =>
    preparar('excel', async () => {
      const blob = await api.excelServicios(parametros(filtros));
      descargarArchivo(blob, `Satisfaccion_servicios_dinamico_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
      onNotificar('exito', 'Excel descargado. Al abrirlo, oprima «Habilitar edición» para que las gráficas respondan.');
    });

  const actualizar = () =>
    preparar('google', async () => {
      try {
        const c = await api.actualizarServicios();
        onNotificar('exito', c.nuevas ? `Respuestas nuevas: ${n(c.nuevas)}.` : 'No hay respuestas nuevas en la hoja de Google.');
      } finally {
        await cargar();
      }
    });

  const kpis = [
    { label: 'Encuestas', valor: n(filas.length), cambio: antes && variacion(filas.length, antes.length, false) },
    ...PREGUNTAS.map((p) => {
      const v = positivas(filas, p.campo);
      return {
        label: p.corta,
        valor: textoPct(v),
        sub: 'positivas',
        cambio: antes?.length ? variacion(v, positivas(antes, p.campo), true) : null
      };
    })
  ];

  const vacio = todas && !todas.length;
  const subir = puede(user, 'IMPORTAR_SERVICIOS') && (
    <button type="button" className={vacio ? 'tail-btn-primary' : 'tail-btn-secondary'} onClick={() => onAbrir('subir')}>
      <Icon name="plus" size={16} /> Subir Excel
    </button>
  );
  const traer = google?.conectada && puede(user, 'IMPORTAR_SERVICIOS') && (
    <button
      type="button"
      className="tail-btn-secondary"
      onClick={actualizar}
      disabled={Boolean(generando)}
      title="Entran solas cada pocos minutos. Este botón las trae ya. La hoja solo se lee."
    >
      <Icon name="refresh" size={16} /> {generando === 'google' ? 'Trayendo…' : 'Traer de Google'}
    </button>
  );
  const avisoGoogle = google?.conectada && google.error && <Alert tipo="error">Hoja de Google: {google.error}</Alert>;
  const tarjeta = puede(user, 'TARJETA_SERVICIOS') && (
    <button type="button" className="tail-btn-secondary" onClick={() => onAbrir('tarjeta')}>
      <Icon name="qr" size={16} /> Generar tarjeta QR
    </button>
  );

  if (error) return <Alert tipo="error">{error}</Alert>;
  if (!todas) return <div className="tail-chart-empty">Cargando encuestas…</div>;
  if (vacio)
    return (
      <section className="tail-chart-card srv-vacio">
        <h3>Aún no hay respuestas</h3>
        {avisoGoogle}
        <p>Suba el Excel que descarga la hoja de respuestas de Google y aquí aparecen los reportes.</p>
        <div>
          {traer} {subir} {tarjeta}
        </div>
      </section>
    );

  return (
    <div>
      <div className="srv-barra-superior">
        <div className="rep-modulos" role="tablist" aria-label="Qué ver">
          {[['tablero', 'Tablero', 'chart'], ...(puede(user, 'RESPUESTAS_SERVICIOS') ? [['respuestas', 'Respuestas', 'file']] : [])].map(
            ([id, texto, icono]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={vista === id}
                className={vista === id ? 'active' : ''}
                onClick={() => setVista(id)}
              >
                <Icon name={icono} size={16} /> {texto}
              </button>
            )
          )}
        </div>
        <p>
          Última respuesta: {formatearFechaHora(estado.ultimaRespuesta)} ·{' '}
          {google?.conectada && google.revisada
            ? `Hoja de Google revisada: ${formatearFechaHora(google.revisada)}`
            : `Última carga: ${formatearFechaHora(estado.ultimaCarga)}`}
        </p>
      </div>
      {avisoGoogle}

      <div className="tail-table-card tail-filtros-card">
        <div className="tail-filtros">
          <div className="tail-filtros-superior">
            <div className="tail-filtros-buscar">
              <strong>{n(filas.length)}</strong> encuestas {hayFiltros ? `con estos filtros, de ${n(todas.length)}` : 'en total'}
            </div>
            <div className="tail-filtros-acciones">
              {puede(user, 'EXPORTAR_SERVICIOS') && (
                <>
                  <button
                    type="button"
                    className="tail-btn-primary"
                    onClick={bajarExcel}
                    disabled={Boolean(generando) || !filas.length || fechasMal}
                    title="Tablas y gráficas dinámicas con botones de filtro, y los registros, con los filtros puestos aquí"
                  >
                    <Icon name="download" size={16} /> {generando === 'excel' ? 'Generando…' : 'Excel dinámico'}
                  </button>
                  <button type="button" className="tail-btn-secondary" onClick={verPdf} disabled={Boolean(generando) || !filas.length}>
                    <Icon name="external" size={16} /> {generando === 'pdf' ? 'Generando…' : 'PDF'}
                  </button>
                </>
              )}
              {traer}
              {subir}
              {tarjeta}
            </div>
          </div>
          <div className="tail-filtros-campos">
            <Filtro label="Desde">
              <input
                type="date"
                value={desde}
                max={hasta || undefined}
                onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })}
              />
            </Filtro>
            <Filtro label="Hasta">
              <input
                type="date"
                value={hasta}
                min={desde || undefined}
                onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })}
              />
            </Filtro>
            {FILTROS.map((d) => (
              <Filtro key={d.id} label={d.label}>
                <select className="tail-select-control" value={puestos[d.id] || ''} onChange={(e) => filtrarPor(d.id, e.target.value)}>
                  <option value="">{opciones[d.id].length > 8 ? `Todos (${n(opciones[d.id].length)})` : 'Todos'}</option>
                  {opciones[d.id].map(([v, c]) => (
                    <option key={v} value={v}>
                      {v} ({n(c)})
                    </option>
                  ))}
                </select>
              </Filtro>
            ))}
            <div className="tail-filtro tail-filtro-limpiar">
              <button type="button" className="tail-btn-ghost" onClick={() => setFiltros(SIN_FILTROS_REPORTE)} disabled={!hayFiltros}>
                Limpiar filtros
              </button>
            </div>
          </div>
          {activos.length > 0 && (
            <div className="srv-activos">
              {activos.map(([id, v]) => (
                <button key={id} type="button" onClick={() => filtrarPor(id, '')} title="Quitar este filtro">
                  {DIMENSIONES.find((d) => d.id === id).label}: <strong>{v}</strong> <Icon name="x" size={14} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {fechasMal && <Alert tipo="error">La fecha «Hasta» debe ser posterior a «Desde».</Alert>}

      {vista === 'respuestas' ? (
        <RespuestasServicios filtros={parametros(filtros)} recargarToken={estado.ultimaCarga} />
      ) : !filas.length ? (
        <section className="tail-chart-card">
          <div className="tail-chart-empty">No hay encuestas con estos filtros.</div>
        </section>
      ) : (
        <>
          <div className="tail-kpi-grid srv-kpis">
            {kpis.map((k) => (
              <div key={k.label} className="tail-kpi-card">
                <span className="tail-kpi-label">{k.label}</span>
                <span className="tail-kpi-row">
                  <span className="tail-kpi-value">{k.valor}</span>
                  {k.sub && <small>{k.sub}</small>}
                </span>
                {k.cambio && (
                  <span className={`tail-trend-pill ${k.cambio.clase}`} title="Frente a los mismos días justo antes del periodo elegido">
                    {k.cambio.texto}
                  </span>
                )}
              </div>
            ))}
          </div>
          <section className="rep-seccion">
            <div className="rep-columna">
              <EvolucionServicios filas={filas} />
              <PreguntasServicios filas={filas} puestos={puestos} onFiltrar={filtrarPor} />
            </div>
          </section>
          <DatosServicios filas={filas} puestos={puestos} onFiltrar={filtrarPor} />
          <section className="rep-seccion">
            <h2>Comparar</h2>
            <div className="rep-columna">
              <MapaServicios filas={filas} onFiltrar={filtrarPor} />
              <ReporteCruce filas={filas} idModulo={MODULO} dims={DIMENSIONES} cruce={cruce} onCruce={setCruce} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
