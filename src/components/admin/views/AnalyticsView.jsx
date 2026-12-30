import React, { useEffect, useMemo, useState } from 'react';
import Icon from '../common/Icon';
import { Alert } from '../common/Field';
import { Filtro } from '../common/Filtros';
import ReporteCruce from '../charts/ReporteCruce';
import ReporteCumplimiento from '../charts/ReporteCumplimiento';
import ReporteDimension from '../charts/ReporteDimension';
import ReporteSatisfaccion from '../charts/ReporteSatisfaccion';
import ReporteSerie, { RANGOS } from '../charts/ReporteSerie';
import ReporteTiempos from '../charts/ReporteTiempos';
import ExportarConsolidadoModal from '../modals/ExportarConsolidadoModal';
import { SLA_UMBRAL } from '../../../constants/pqrsf';
import { api } from '../../../services/api';
import useCatalogos from '../../../hooks/useCatalogos';
import useDebounce from '../../../hooks/useDebounce';
import { abrirPdf, descargarArchivo } from '../../../utils/archivos';
import { fechaCSV, horaCSV } from '../../../utils/csv';
import { excelResumen } from '../../../utils/excelResumen';
import { exportarDetallePqrsf } from '../../../utils/exportarPqrsf';
import { exportarReintegros } from '../../../utils/exportarReintegros';
import { traerTodo } from '../../../utils/paginas';
import { generarReportePdf, seccionReporte } from '../../../utils/pdfReporte';
import { puede, sedesDelUsuario } from '../../../utils/permisos';
import {
  MODULOS_PAGINA,
  MODULOS_REPORTE,
  SIN_FILTROS_REPORTE,
  agrupar,
  aplicarFiltros,
  filtrosDe,
  positivas,
  resumirPqrsf,
  serieDe,
  textoDuracion,
  textoFiltros,
  textoPct,
  textoPeriodo,
  tiemposDe
} from '../../../utils/reportes';
import '../../../styles/reportes.css';

const ICONOS = { pqrsf: 'file', reintegros: 'cash', satisfaccion: 'star', tutelas: 'scale' };
/** Con cualquiera de estos permisos se descargan los registros del módulo (los de PQRSF van en el detalle SLA). */
const PERMISOS_REGISTROS = {
  reintegros: ['EXPORTAR_REINTEGROS', 'REINTEGROS_REPORTES', 'CONSOLIDADO_REPORTES'],
  satisfaccion: ['EXPORTAR_ENCUESTAS', 'CONSOLIDADO_REPORTES'],
  tutelas: ['EXPORTAR_TUTELAS']
};
/** Mientras se escribe una fecha el año pasa por valores como 0002: esas todavía no cuentan. */
const fechaCompleta = (f) => !f || f >= '2000';

const sufijoArchivo = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
};

/**
 * Reportes de PQRSF, reintegros, satisfacción y tutelas. Los filtros se aplican a todo lo que se ve y a todo lo que se
 * descarga (PDF, Excel y CSV). Los guarda el panel, para que sigan puestos al volver.
 */
export default function AnalyticsView({ user, filtros, onFiltros, recargarToken, onVerSemaforo, onError, onNotificar }) {
  const [datos, setDatos] = useState(null); // { desde, hasta, pqrsf, reintegros, tutelas, satisfaccion }
  const [error, setError] = useState('');
  const [elegido, setElegido] = useState('pqrsf');
  const [cruces, setCruces] = useState({});
  const [rango, setRango] = useState('12m');
  const [consolidado, setConsolidado] = useState(''); // módulo de la ventana de exportar, o 'todos'
  const [generando, setGenerando] = useState(''); // archivo que se está preparando
  const { sedes, areas } = useCatalogos();

  // -------- Datos del periodo (los demás filtros se aplican aquí, sin volver al servidor)
  const { desde, hasta } = filtros;
  const fechasMal = Boolean(desde && hasta && desde > hasta);
  const periodo = useDebounce(`${desde}|${hasta}`, 350);
  useEffect(() => {
    const [d, h] = periodo.split('|');
    if (!fechaCompleta(d) || !fechaCompleta(h) || (d && h && d > h)) return undefined;
    let vivo = true;
    api
      .datosReportes({ desde: d, hasta: h })
      .then((r) => {
        if (!vivo) return;
        setDatos({ ...r, desde: d, hasta: h });
        setError('');
      })
      .catch((e) => vivo && setError(e.message));
    return () => {
      vivo = false;
    };
  }, [periodo, recargarToken]);
  const alDia = Boolean(datos) && datos.desde === desde && datos.hasta === hasta; // lo que se ve ya es de las fechas elegidas

  const modulos = MODULOS_PAGINA.filter((id) => !datos || datos[id]);
  const id = modulos.includes(elegido) ? elegido : 'pqrsf';
  const modulo = MODULOS_REPORTE[id];
  const dims = useMemo(() => modulo.dimensiones.filter((d) => !d.permiso || puede(user, d.permiso)), [modulo, user]);
  const todas = useMemo(() => datos?.[id] || [], [datos, id]);
  const filas = useMemo(() => aplicarFiltros(id, todas, filtros), [id, todas, filtros]);

  // -------- Filtros
  const puestos = filtrosDe(id, filtros);
  const filtrar = (campo, valor) =>
    onFiltros((f) =>
      campo === 'sede'
        ? { ...f, sede: valor }
        : { ...f, modulos: { ...f.modulos, [id]: { ...f.modulos[id], [campo]: valor || undefined } } }
    );
  /** Valores que existen en el periodo con los demás filtros puestos, y cuántas hay de cada uno. */
  const opcionesDe = (d) => {
    const otros = { ...puestos, [d.id]: '' };
    const lista = agrupar(aplicarFiltros(id, todas, { modulos: { [id]: otros } }), d).map(([v, l]) => [v, l.length]);
    if (puestos[d.id] && !lista.some(([v]) => v === puestos[d.id])) lista.unshift([puestos[d.id], 0]);
    return lista;
  };
  const conFiltros = textoFiltros(id, filtros);
  const hayFiltros = Boolean(desde || hasta || conFiltros);

  // -------- Cruce elegido en cada módulo
  const base = modulo.cruce.filter((x) => dims.some((d) => d.id === x));
  const libres = dims.map((d) => d.id).filter((x) => !base.includes(x));
  const [fila, columna] = base.length === 2 ? base : [libres[0], base[0] || libres[1]];
  const cruce = cruces[id] || { fila, columna, metrica: 'cantidad' };

  // -------- PQRSF: resumen con el que se dibujan sus gráficas
  const r = useMemo(() => {
    if (id !== 'pqrsf') return null;
    // Sin filtros también salen las sedes y áreas que no tienen solicitudes
    const catalogo = conFiltros
      ? {}
      : {
          sedes: sedesDelUsuario(user, sedes, 'SEDES_REPORTES'),
          areas: areas.filter((a) => a.activo).map((a) => a.nombre)
        };
    return resumirPqrsf(filas, catalogo);
  }, [id, filas, conFiltros, user, sedes, areas]);
  const tiempos = tiemposDe(filas);

  // -------- Descargas
  const preparar = async (nombre, accion) => {
    setGenerando(nombre);
    try {
      await accion();
    } catch (e) {
      onError?.(e.message || 'No se pudo generar el archivo.');
    } finally {
      setGenerando('');
    }
  };

  const verPdf = () =>
    preparar('pdf', async () => {
      const doc = await abrirPdf(() => generarReportePdf({ idModulo: id, filas, dims, filtros, cruce, user }));
      if (!doc) onError?.('El navegador bloqueó la pestaña del PDF. Permita las ventanas emergentes de este sitio e intente otra vez.');
      else onNotificar?.('exito', `El PDF se abrió en otra pestaña${conFiltros ? `, con los filtros: ${conFiltros}` : ''}.`);
    });

  /** Resumen en Excel: las gráficas de esta página y las tablas de donde salen. */
  const exportarResumen = () =>
    preparar('resumen', async () => {
      const ahora = new Date();
      const conFechas = Boolean(desde || hasta);
      const blob = await excelResumen({
        reporte: r,
        seccion: id !== 'pqrsf' && seccionReporte({ idModulo: id, filas, dims, cruce, completo: true }),
        conSolucionadas: id !== 'satisfaccion',
        serie: serieDe(filas, modulo.fecha, conFechas ? 'periodo' : rango, filtros),
        periodoSerie: conFechas ? textoPeriodo(filtros) : RANGOS.find((x) => x.id === rango).label,
        info: [
          `Periodo: ${textoPeriodo(filtros)}`,
          conFiltros && `Filtros: ${conFiltros}`,
          `Generado el ${fechaCSV(ahora)} ${horaCSV(ahora)}${user?.nombre ? ` por ${user.nombre}` : ''}`
        ]
          .filter(Boolean)
          .join(' · ')
      });
      descargarArchivo(blob, `Reporte_SIAU_resumen${id === 'pqrsf' ? '' : `_${id}`}_${sufijoArchivo()}.xlsx`);
    });

  const encabezado = { usuario: user?.nombre, periodo: textoPeriodo(filtros), filtros: conFiltros };
  const exportarDetalle = () =>
    preparar('detalle', async () =>
      exportarDetallePqrsf(aplicarFiltros('pqrsf', (await api.exportarPqrsf(desde, hasta)) || [], filtros), {
        ...encabezado,
        archivo: `Reporte_SIAU_detalle_SLA_${sufijoArchivo()}.csv`
      })
    );
  const exportarDetalleReintegros = () =>
    preparar('reintegros', async () => {
      const lista = await traerTodo((page, size) => api.exportarReintegros({ page, size }));
      const dia = (x) => String(x.fechaRadicacion).slice(0, 10);
      const delPeriodo = lista.filter((x) => (!desde || dia(x) >= desde) && (!hasta || dia(x) <= hasta));
      exportarReintegros(aplicarFiltros('reintegros', delPeriodo, filtros), encabezado);
    });

  const botones = [
    puede(user, 'RESUMEN_REPORTES') && {
      id: 'pdf',
      label: 'PDF del reporte',
      icon: 'external',
      accion: verPdf,
      principal: true,
      title: 'Lo que se ve en esta página, con los filtros puestos',
      vacio: !filas.length
    },
    puede(user, 'RESUMEN_REPORTES') && {
      id: 'resumen',
      label: 'Resumen Excel',
      accion: exportarResumen,
      title: 'Las gráficas de esta página y sus datos, en Excel',
      vacio: id !== 'pqrsf' && !filas.length
    },
    (PERMISOS_REGISTROS[id] || []).some((p) => puede(user, p)) && {
      id: 'registros',
      label: 'Registros completos',
      accion: () => setConsolidado(id),
      title: 'Una fila por registro con todos sus datos, en Excel o PDF',
      vacio: !filas.length
    },
    id === 'pqrsf' &&
      puede(user, 'DETALLE_REPORTES') && {
        id: 'detalle',
        label: 'Detalle SLA CSV',
        accion: exportarDetalle,
        title: 'Una fila por solicitud con su semáforo SLA'
      },
    id === 'reintegros' &&
      puede(user, 'REINTEGROS_REPORTES') && {
        id: 'reintegros',
        label: 'Reintegros CSV',
        accion: exportarDetalleReintegros,
        title: 'Una fila por solicitud de reintegro'
      },
    puede(user, 'CONSOLIDADO_REPORTES') && {
      id: 'consolidado',
      label: 'Consolidado general',
      accion: () => setConsolidado('todos'),
      title: 'Todos los módulos con sus registros, en Excel o PDF'
    }
  ].filter(Boolean);

  // -------- Indicadores
  const color = (c) => filas.filter((x) => x.nivelSemaforo === c).length;
  const kpi = (label, valor, pill, clase = 'neutral', semaforo) => ({ label, valor, pill, clase, semaforo });
  const kpis = {
    satisfaccion: () => [
      kpi('Encuestas', filas.length),
      kpi('Experiencia positiva', textoPct(positivas(filas, 'experienciaGlobal')), 'Buena o muy buena', 'up'),
      kpi('Recomendaría', textoPct(positivas(filas, 'recomendaria')), 'Sí', 'up'),
      kpi('Atención positiva', textoPct(positivas(filas, 'atencionAsistencial')), 'Buena o muy buena', 'up')
    ],
    reintegros: () => [
      kpi('Total reintegros', filas.length),
      kpi('Sin solucionar', filas.length - tiempos.solucionadas, 'En trámite', 'warning'),
      kpi('Solucionados', tiempos.solucionadas, 'Cerrados', 'up'),
      kpi('Tiempo promedio', textoDuracion(tiempos.promedio), 'De respuesta')
    ]
  };
  const conSemaforo = () => [
    kpi(id === 'pqrsf' ? 'Total solicitudes' : 'Total', filas.length, `${color('FINALIZADO')} solucionadas`),
    kpi('En término', color('VERDE'), 'Verde', 'up', 'verde'),
    kpi('Por vencer', color('AMARILLO'), `≥ ${SLA_UMBRAL.porcentaje}% del plazo`, 'warning', 'amarillo'),
    kpi('Vencidas', color('ROJO'), color('ROJO') ? 'Requiere acción' : 'Sin casos', color('ROJO') ? 'danger' : 'up', 'rojo')
  ];
  const barras = (ids) =>
    ids
      .map((x) => dims.find((d) => d.id === x))
      .filter(Boolean)
      .map((d) => <ReporteDimension key={`${id}-${d.id}`} filas={filas} dim={d} unidad={modulo.unidad} />);
  const general = puede(user, 'GENERAL_REPORTES');

  return (
    <div className={datos && !alDia && !fechasMal ? 'tail-loading-fade' : ''}>
      <div className="rep-modulos" role="tablist" aria-label="Módulo del reporte">
        {modulos.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={m === id}
            className={m === id ? 'active' : ''}
            onClick={() => setElegido(m)}
          >
            <Icon name={ICONOS[m]} size={16} /> {MODULOS_REPORTE[m].corto || MODULOS_REPORTE[m].nombre}
          </button>
        ))}
      </div>

      <div className="tail-table-card tail-filtros-card">
        <div className="tail-filtros">
          <div className="tail-filtros-superior">
            <div className="tail-filtros-buscar">
              <strong>{datos ? filas.length : '…'}</strong> {modulo.unidad} {hayFiltros ? 'con estos filtros' : 'en total'}
            </div>
            <div className="tail-filtros-acciones">
              {botones.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={b.principal ? 'tail-btn-primary' : 'tail-btn-secondary'}
                  onClick={b.accion}
                  disabled={!alDia || Boolean(generando) || b.vacio}
                  title={b.title}
                >
                  <Icon name={b.icon || 'download'} size={16} /> {generando === b.id ? 'Generando…' : b.label}
                </button>
              ))}
            </div>
          </div>
          <div className="tail-filtros-campos">
            <Filtro label="Desde">
              <input
                type="date"
                value={desde}
                max={hasta || undefined}
                onChange={(e) => {
                  const v = e.target.value;
                  onFiltros((f) => ({ ...f, desde: v }));
                }}
              />
            </Filtro>
            <Filtro label="Hasta">
              <input
                type="date"
                value={hasta}
                min={desde || undefined}
                onChange={(e) => {
                  const v = e.target.value;
                  onFiltros((f) => ({ ...f, hasta: v }));
                }}
              />
            </Filtro>
            {dims.map((d) => (
              <Filtro key={d.id} label={d.label}>
                <select className="tail-select-control" value={puestos[d.id] || ''} onChange={(e) => filtrar(d.id, e.target.value)}>
                  <option value="">Todos</option>
                  {opcionesDe(d).map(([v, n]) => (
                    <option key={v} value={v}>
                      {v} ({n})
                    </option>
                  ))}
                </select>
              </Filtro>
            ))}
            <div className="tail-filtro tail-filtro-limpiar">
              <button type="button" className="tail-btn-ghost" onClick={() => onFiltros(SIN_FILTROS_REPORTE)} disabled={!hayFiltros}>
                Limpiar filtros
              </button>
            </div>
          </div>
        </div>
      </div>

      {consolidado && (
        <ExportarConsolidadoModal
          modulo={consolidado}
          user={user}
          fechas={{ desde, hasta }}
          filtros={filtros}
          onNotificar={onNotificar}
          onClose={() => setConsolidado('')}
        />
      )}

      {fechasMal && <Alert tipo="error">La fecha «Hasta» debe ser posterior a «Desde».</Alert>}
      {error && <Alert tipo="error">{error}</Alert>}

      {!datos ? (
        !error && <div className="tail-chart-empty">Cargando reportes…</div>
      ) : !todas.length || !filas.length ? (
        <section className="tail-chart-card">
          <div className="tail-chart-empty">
            {hayFiltros ? `No hay ${modulo.unidad} con estos filtros.` : `Aún no hay ${modulo.unidad}.`}
          </div>
        </section>
      ) : (
        <>
          {general && (
            <section className="rep-seccion">
              <h2>General</h2>
              <div className="tail-kpi-grid">
                {(kpis[id] || conSemaforo)().map((k) => {
                  const abre = id === 'pqrsf' && k.semaforo; // lleva a la bandeja
                  return (
                    <button
                      key={k.label}
                      type="button"
                      className={`tail-kpi-card ${abre ? 'clickable' : ''}`}
                      onClick={abre ? () => onVerSemaforo(k.semaforo) : undefined}
                      disabled={!abre}
                    >
                      <span className="tail-kpi-label">
                        {k.semaforo && <span className={`tail-sla-dot ${k.semaforo}`} />} {k.label}
                      </span>
                      <span className="tail-kpi-row">
                        <span className="tail-kpi-value">{k.valor}</span>
                        {k.pill && <span className={`tail-trend-pill ${k.clase}`}>{k.pill}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="rep-columna">
                <ReporteSerie filas={filas} modulo={modulo} filtros={filtros} rango={rango} onRango={setRango} />
                {id === 'pqrsf' && <div className="rep-dos">{barras(['tipo', 'estado'])}</div>}
                {id === 'reintegros' && (
                  <div className="rep-dos">{barras(['estado', 'servicio', 'sede', 'responsable', 'persona', 'origen'])}</div>
                )}
                {id === 'tutelas' && <div className="rep-dos">{barras(['tipo', 'estado', 'entidad', 'sede', 'responsable', 'clase'])}</div>}
                {id === 'satisfaccion' && <ReporteSatisfaccion filas={filas} dims={dims} />}
              </div>
            </section>
          )}

          <section className="rep-seccion">
            <h2>{id === 'satisfaccion' ? 'Comparar' : 'Tiempos y comparaciones'}</h2>
            <div className="rep-columna">
              {id !== 'satisfaccion' && <ReporteTiempos key={id} filas={filas} idModulo={id} dims={dims} />}
              <ReporteCruce
                key={`cruce-${id}`}
                filas={filas}
                idModulo={id}
                dims={dims}
                cruce={cruce}
                onCruce={(c) => setCruces((antes) => ({ ...antes, [id]: c }))}
              />
            </div>
          </section>

          {id === 'pqrsf' && <ReporteCumplimiento reporte={r} user={user} />}
        </>
      )}
    </div>
  );
}
