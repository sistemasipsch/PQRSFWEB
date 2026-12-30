import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../common/Icon';
import Paginacion from '../common/Paginacion';
import usePaginado from '../../../hooks/usePaginado';
import useSedes from '../../../hooks/useSedes';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import ConfirmarModal from '../modals/ConfirmarModal';
import VistaPreviaFormulario from '../modals/VistaPreviaFormulario';
import ModalAnuncio from '../../form/modals/ModalAnuncio';
import { api } from '../../../services/api';
import { enTodas, puede, puedeEnTodasEstas, sedesDelUsuario } from '../../../utils/permisos';
import { formatearBytes, formatearFechaHora } from '../../../utils/format';
import {
  ANCHO_MAX,
  ANCHO_MIN,
  FORMULARIOS_MODAL,
  TAMANOS_MODAL,
  TAMANO_MAXIMO_MODAL,
  TIPOS_IMAGEN_MODAL,
  etiquetaTamano,
  formularioModal
} from '../../../constants/modales';

// Imágenes ya descargadas (id → data URL): la imagen de un modal no cambia al editarlo
const cacheImagenes = new Map();

function useImagenModal(id) {
  const [src, setSrc] = useState(() => cacheImagenes.get(id) || null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (id == null || cacheImagenes.has(id)) return undefined;
    let vigente = true;
    api
      .imagenModal(id)
      .then((r) => {
        cacheImagenes.set(id, r.imagen);
        if (vigente) setSrc(r.imagen);
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [id]);
  return { src, error };
}

/** Carga la proporción (ancho/alto) de una imagen para mostrar la vista previa igual que en el formulario. */
const proporcionDe = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
    img.onerror = () => resolve(1);
    img.src = src;
  });

// ============================================================================
// TARJETA DE UN MODAL
// ============================================================================

function TarjetaModal({ modal: m, onVista, onEditar, onEstado, onEliminar, ocupado, user }) {
  const { src, error } = useImagenModal(m.id);
  // Un modal general vale en todas las sedes: cambiarlo pide el permiso en todas
  const puedeCon = (accion) => puedeEnTodasEstas(user, `${accion}_MODALES`, [m.sede].filter(Boolean));
  return (
    <article className={`modales-card ${m.activo ? 'activo' : ''}`}>
      <button type="button" className="modales-thumb" onClick={() => src && onVista(m, src)} disabled={!src} title="Vista previa">
        {src ? (
          <img src={src} alt={m.titulo} loading="lazy" />
        ) : (
          <span className="modales-thumb-vacio">{error ? 'No se pudo cargar la imagen' : 'Cargando…'}</span>
        )}
        <span className={`tail-status-pill ${m.activo ? 'solucionado' : 'inactivo'} modales-estado`}>
          {m.activo ? 'Habilitado' : 'Inhabilitado'}
        </span>
      </button>

      <div className="modales-card-body">
        <div className="tail-cell-strong modales-titulo" title={m.titulo}>
          {m.titulo}
        </div>
        <div className="tail-cell-sub">{formularioModal(m.formulario).label}</div>
        <dl className="modales-meta">
          <dt>Sede</dt>
          <dd>{m.sede || 'Todas las sedes'}</dd>
          <dt>Tamaño</dt>
          <dd>{etiquetaTamano(m.anchoPorcentaje)}</dd>
          <dt>Archivo</dt>
          <dd title={m.nombreArchivo || ''}>
            {m.tipoMime?.replace('image/', '').toUpperCase()} · {formatearBytes(m.tamanoBytes)}
          </dd>
          <dt>Subido</dt>
          <dd title={m.creadoPor || ''}>{formatearFechaHora(m.fechaCreacion)}</dd>
          {m.actualizadoPor && (
            <>
              <dt>Últ. cambio</dt>
              <dd title={m.actualizadoPor}>
                {formatearFechaHora(m.fechaActualizacion)} · {m.actualizadoPor}
              </dd>
            </>
          )}
        </dl>
      </div>

      <div className="modales-card-acciones">
        <button type="button" className="tail-icon-action-btn" onClick={() => src && onVista(m, src)} disabled={!src} title="Vista previa">
          <Icon name="eye" size={16} />
        </button>
        {puedeCon('EDITAR') && (
          <button
            type="button"
            className="tail-icon-action-btn"
            onClick={() => onEditar(m)}
            title="Editar nombre, formulario, sede o tamaño"
          >
            <Icon name="edit" size={16} />
          </button>
        )}
        {m.activo ? (
          puedeCon('DESACTIVAR') && (
            <button type="button" className="tail-btn-secondary sm" onClick={() => onEstado(m, false)} disabled={ocupado}>
              Inhabilitar
            </button>
          )
        ) : (
          <>
            {puedeCon('ACTIVAR') && (
              <button type="button" className="tail-btn-primary sm" onClick={() => onEstado(m, true)} disabled={ocupado}>
                Habilitar
              </button>
            )}
            {puedeCon('ELIMINAR') && (
              <button
                type="button"
                className="tail-icon-action-btn modales-btn-eliminar"
                onClick={() => onEliminar(m)}
                disabled={ocupado}
                title="Eliminar definitivamente"
              >
                <Icon name="trash" size={16} />
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}

function TarjetasPaginadas({ lista, ...acciones }) {
  const paginado = usePaginado(lista);
  return (
    <>
      <div className="modales-grid">
        {paginado.visibles.map((m) => (
          <TarjetaModal key={m.id} modal={m} {...acciones} />
        ))}
      </div>
      <Paginacion {...paginado.props} />
    </>
  );
}

// ============================================================================
// SUBIR / EDITAR
// ============================================================================

function SelectorTamano({ valor, onChange }) {
  return (
    <div className="modales-tamano">
      <div className="modales-tamano-presets">
        {TAMANOS_MODAL.map((t) => (
          <button key={t.valor} type="button" className={valor === t.valor ? 'active' : ''} onClick={() => onChange(t.valor)}>
            {t.label}
            <small>{t.valor}%</small>
          </button>
        ))}
      </div>
      <div className="modales-tamano-slider">
        <input
          type="range"
          min={ANCHO_MIN}
          max={ANCHO_MAX}
          step={1}
          value={valor}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Ancho del modal en la pantalla"
        />
        <strong>{valor}%</strong>
      </div>
    </div>
  );
}

function FormularioModalDialog({ user, modal, formularioInicial, onClose, onGuardado }) {
  const editando = Boolean(modal?.id);
  const [titulo, setTitulo] = useState(modal?.titulo || '');
  const [formulario, setFormulario] = useState(modal?.formulario || formularioInicial || 'PQRSF');
  // Sedes donde puede ponerlo; «todas» solo si su permiso es en todas
  const permiso = editando ? 'EDITAR_MODALES' : 'CREAR_MODALES';
  const general = enTodas(user, permiso);
  const { sedes: catalogoSedes } = useSedes();
  const sedes = sedesDelUsuario(user, catalogoSedes, permiso);
  const [sedeElegida, setSede] = useState(modal?.sede || '');
  const sede = sedeElegida || (!general && sedes.length === 1 ? sedes[0] : '');
  const puedeHabilitar = puedeEnTodasEstas(user, 'ACTIVAR_MODALES', [sede].filter(Boolean));
  const [ancho, setAncho] = useState(modal?.anchoPorcentaje || 60);
  const [activo, setActivo] = useState(true);
  const [archivo, setArchivo] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const inputRef = useRef(null);
  const imagenExistente = useImagenModal(editando ? modal.id : null);
  const src = editando ? imagenExistente.src : preview;

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const elegirArchivo = (f) => {
    setError('');
    if (!f) return;
    if (!TIPOS_IMAGEN_MODAL.includes(f.type)) return setError('El archivo debe ser una imagen PNG, JPG, WEBP o GIF.');
    if (f.size > TAMANO_MAXIMO_MODAL)
      return setError(`La imagen pesa ${formatearBytes(f.size)}; el máximo es 5 MB. Redúzcala un poco e intente de nuevo.`);
    setArchivo(f);
    setPreview(URL.createObjectURL(f));
    if (!titulo.trim())
      setTitulo(
        f.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .slice(0, 150)
      );
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!editando && !archivo) return setError('Seleccione la imagen del modal.');
    if (titulo.trim().length < 2) return setError('Escriba un nombre para identificar el modal.');
    if (!general && !sede) return setError('Seleccione la sede del modal.');
    setGuardando(true);
    setError('');
    try {
      const datos = { titulo: titulo.trim(), formulario, sede, anchoPorcentaje: ancho };
      const r = editando
        ? await api.editarModal(modal.id, datos)
        : await api.crearModal({ ...datos, archivo, activo: activo && puedeHabilitar });
      onGuardado(r, editando);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  const otroHabilitado = !editando && activo && puedeHabilitar;

  return (
    <Modal
      title={editando ? 'Editar modal' : 'Subir modal'}
      subtitle="Imagen que verá el ciudadano al entrar al formulario, antes de la autorización de datos."
      onClose={onClose}
      width={1240}
      className="modales-editor-card"
    >
      <form onSubmit={enviar} noValidate>
        {/* Dos columnas: datos a la izquierda y la vista previa siempre visible a la derecha */}
        <div className="tail-modal-body modales-editor">
          <div className="modales-editor-datos">
            {error && (
              <Alert tipo="error" onClose={() => setError('')}>
                {error}
              </Alert>
            )}

            <div>
              {editando ? (
                <div className="modales-dropzone con-imagen">{src ? <img src={src} alt="" /> : <span>Cargando imagen…</span>}</div>
              ) : (
                <button
                  type="button"
                  className={`modales-dropzone ${src ? 'con-imagen' : ''}`}
                  onClick={() => inputRef.current?.click()}
                  onDragOver={(ev) => ev.preventDefault()}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    elegirArchivo(ev.dataTransfer.files?.[0]);
                  }}
                >
                  {src ? (
                    <img src={src} alt="Imagen seleccionada" />
                  ) : (
                    <span>
                      <Icon name="image" size={30} />
                      <strong>Seleccione o arrastre la imagen</strong>
                      <small>PNG, JPG, WEBP o GIF · máximo 5 MB · se guarda en su calidad original</small>
                    </span>
                  )}
                </button>
              )}
              <input
                ref={inputRef}
                type="file"
                accept={TIPOS_IMAGEN_MODAL.join(',')}
                hidden
                onChange={(ev) => {
                  elegirArchivo(ev.target.files?.[0]);
                  ev.target.value = '';
                }}
              />
              {!editando && archivo && (
                <div className="modales-archivo">
                  <span title={archivo.name}>
                    {archivo.name} · {formatearBytes(archivo.size)}
                  </span>
                  <button type="button" className="tail-link-btn" onClick={() => inputRef.current?.click()}>
                    Cambiar
                  </button>
                </div>
              )}
              {editando && <p className="tail-field-hint">Para usar otra imagen, suba un modal nuevo.</p>}
            </div>

            <Field label="Nombre del modal" required hint="Solo para identificarlo en el panel.">
              <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} maxLength={150} />
            </Field>
            <Field label="Formulario donde se muestra" required>
              <select className="tail-select-control" value={formulario} onChange={(e) => setFormulario(e.target.value)}>
                {FORMULARIOS_MODAL.map((f) => (
                  <option key={f.codigo} value={f.codigo}>
                    {f.label} ({f.ruta})
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Sede"
              required
              hint={
                sede ? 'Se muestra cuando el ciudadano elige esta sede en el formulario.' : 'Se muestra a todos al abrir el formulario.'
              }
            >
              <select className="tail-select-control" value={sede} onChange={(e) => setSede(e.target.value)}>
                <option value="" disabled={!general}>
                  {general ? 'Todas las sedes' : 'Seleccione la sede'}
                </option>
                {[...new Set([...sedes, ...(modal?.sede ? [modal.sede] : [])])].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Tamaño en la pantalla"
              hint="Porcentaje del ancho de la pantalla en computador. En celulares ocupa casi todo el ancho."
            >
              <SelectorTamano valor={ancho} onChange={setAncho} />
            </Field>

            {!editando && puedeHabilitar && (
              <label className="tail-checkbox">
                <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                <span>Habilitarlo de inmediato</span>
              </label>
            )}
            {otroHabilitado && (
              <p className="tail-field-hint">
                Si ya hay otro habilitado en este formulario para {sede || 'todas las sedes'}, ese se inhabilita (queda guardado y puede
                volver a habilitarlo).
              </p>
            )}
          </div>

          <div className="modales-editor-vista">
            <VistaPreviaFormulario formulario={formulario} imagen={src} anchoPorcentaje={ancho} />
          </div>
        </div>

        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={guardando}>
            {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Subir modal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ============================================================================
// VISTA PRINCIPAL
// ============================================================================

/**
 * Módulo de Modales: imágenes que se muestran al abrir los formularios públicos.
 * Habilitar / inhabilitar (borrado lógico) y eliminar definitivamente (solo inhabilitados).
 */
/** Valor del filtro para los modales que no son de una sede. */
const GENERAL = '__general__';

export default function ModalesView({ user, onNotificar }) {
  const [modales, setModales] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('TODOS');
  const [filtroSede, setFiltroSede] = useState('');
  const [editando, setEditando] = useState(null); // {} = subir nuevo
  const [vista, setVista] = useState(null);
  const [eliminando, setEliminando] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setModales((await api.listarModales()) || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const verVista = async (m, src) => setVista({ ...m, imagen: src, proporcion: await proporcionDe(src) });

  const cambiarEstado = async (m, activo) => {
    setOcupado(true);
    try {
      await api.cambiarEstadoModal(m.id, activo);
      onNotificar?.(
        'exito',
        activo
          ? `«${m.titulo}» quedó habilitado en ${formularioModal(m.formulario).label}.`
          : `«${m.titulo}» quedó inhabilitado. Sigue guardado por si lo quiere volver a usar.`
      );
      await cargar();
    } catch (e) {
      onNotificar?.('error', e.message);
    } finally {
      setOcupado(false);
    }
  };

  const eliminar = async () => {
    const m = eliminando;
    setEliminando(null);
    setOcupado(true);
    try {
      await api.eliminarModal(m.id);
      cacheImagenes.delete(m.id);
      onNotificar?.('exito', `«${m.titulo}» se eliminó definitivamente.`);
      await cargar();
    } catch (e) {
      onNotificar?.('error', e.message);
    } finally {
      setOcupado(false);
    }
  };

  const grupos = useMemo(
    () =>
      FORMULARIOS_MODAL.filter((f) => filtro === 'TODOS' || f.codigo === filtro).map((f) => ({
        ...f,
        lista: modales.filter((m) => m.formulario === f.codigo && (!filtroSede || (m.sede || GENERAL) === filtroSede))
      })),
    [modales, filtro, filtroSede]
  );

  const sedesConModal = [...new Set(modales.map((m) => m.sede).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const habilitados = modales.filter((m) => m.activo).length;
  const pesoTotal = modales.reduce((a, m) => a + (m.tamanoBytes || 0), 0);

  return (
    <>
      <div className="tail-table-card modales-resumen">
        <div className="tail-table-toolbar">
          <div className="tail-table-filter-group">
            <div>
              <div className="tail-card-title">Modales de los formularios</div>
              <div className="tail-card-sub">
                {modales.length} guardado{modales.length === 1 ? '' : 's'} · {habilitados} habilitado{habilitados === 1 ? '' : 's'} ·{' '}
                {formatearBytes(pesoTotal)} en la base de datos
              </div>
            </div>
          </div>
          <div className="tail-header-actions-group">
            <select
              className="tail-select-control"
              value={filtroSede}
              onChange={(e) => setFiltroSede(e.target.value)}
              aria-label="Filtrar por sede"
            >
              <option value="">Todos los modales</option>
              <option value={GENERAL}>Los de todas las sedes</option>
              {sedesConModal.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button type="button" className="tail-icon-action-btn" onClick={cargar} title="Recargar">
              <Icon name="refresh" size={16} />
            </button>
            {puede(user, 'CREAR_MODALES') && (
              <button type="button" className="tail-btn-primary" onClick={() => setEditando({})}>
                <Icon name="plus" size={16} /> Subir modal
              </button>
            )}
          </div>
        </div>
        <div className="tail-config-tabs modales-tabs" role="tablist">
          {[{ codigo: 'TODOS', label: 'Todos' }, ...FORMULARIOS_MODAL].map((f) => (
            <button
              key={f.codigo}
              type="button"
              role="tab"
              aria-selected={filtro === f.codigo}
              className={filtro === f.codigo ? 'active' : ''}
              onClick={() => setFiltro(f.codigo)}
            >
              {f.label}
              {f.codigo !== 'TODOS' && <span className="modales-tab-count">{modales.filter((m) => m.formulario === f.codigo).length}</span>}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert tipo="error">{error}</Alert>}

      {cargando && modales.length === 0 ? (
        <div className="tail-chart-card">
          <div className="tail-chart-empty tail-cargando">Cargando modales…</div>
        </div>
      ) : (
        grupos.map((g) => {
          const actuales = g.lista.filter((m) => m.activo);
          return (
            <section key={g.codigo} className="tail-chart-card modales-grupo">
              <header className="modales-grupo-head">
                <div>
                  <h3>{g.label}</h3>
                  <p>
                    {actuales.length ? (
                      <>
                        Se muestra:{' '}
                        {actuales.map((m, i) => (
                          <React.Fragment key={m.id}>
                            {i > 0 && ' · '}
                            <strong>{m.titulo}</strong> ({m.sede || 'todas las sedes'})
                          </React.Fragment>
                        ))}
                      </>
                    ) : filtroSede ? (
                      'Sin modal habilitado con ese filtro.'
                    ) : (
                      'Sin modal habilitado: el formulario abre directo en la autorización de datos.'
                    )}
                  </p>
                </div>
                <div className="tail-header-actions-group">
                  <a href={g.ruta} target="_blank" rel="noopener noreferrer" className="tail-icon-action-btn" title="Abrir el formulario">
                    <Icon name="external" size={16} />
                  </a>
                  {puede(user, 'CREAR_MODALES') && (
                    <button type="button" className="tail-btn-secondary sm" onClick={() => setEditando({ formulario: g.codigo })}>
                      <Icon name="plus" size={14} /> Subir aquí
                    </button>
                  )}
                </div>
              </header>

              {g.lista.length === 0 ? (
                <div className="tail-chart-empty">No hay modales para este formulario.</div>
              ) : (
                <TarjetasPaginadas
                  lista={g.lista}
                  user={user}
                  ocupado={ocupado}
                  onVista={verVista}
                  onEditar={setEditando}
                  onEstado={cambiarEstado}
                  onEliminar={setEliminando}
                />
              )}
            </section>
          );
        })
      )}

      {editando && (
        <FormularioModalDialog
          user={user}
          modal={editando.id ? editando : null}
          formularioInicial={editando.formulario}
          onClose={() => setEditando(null)}
          onGuardado={(m, edicion) => {
            setEditando(null);
            onNotificar?.(
              'exito',
              edicion ? `«${m.titulo}» se actualizó.` : `«${m.titulo}» se subió${m.activo ? ' y quedó habilitado' : ''}.`
            );
            cargar();
          }}
        />
      )}

      {vista && <ModalAnuncio modal={vista} onCerrar={() => setVista(null)} />}

      {eliminando && (
        <ConfirmarModal
          titulo="Eliminar modal definitivamente"
          confirmar="Eliminar"
          peligro
          onConfirmar={eliminar}
          onCancelar={() => setEliminando(null)}
        >
          Se borrará <strong>«{eliminando.titulo}»</strong> y su imagen de la base de datos. Esta acción no se puede deshacer.
          <br />
          Si solo quiere dejar de mostrarlo, ya está inhabilitado: no necesita eliminarlo.
        </ConfirmarModal>
      )}
    </>
  );
}
