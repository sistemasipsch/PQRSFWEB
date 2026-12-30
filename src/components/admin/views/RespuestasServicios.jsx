import React, { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import Modal from '../common/Modal';
import Paginacion from '../common/Paginacion';
import { EmptyRow, FilasCargando } from '../common/Field';
import SearchBar from '../layout/SearchBar';
import { PREGUNTAS_SERVICIOS, etiquetaOpcion } from '../../../constants/encuesta';
import { TAMANO_PAGINA } from '../../../constants/paginacion';
import { TONOS, tonoDe } from '../../../constants/tonos';
import useDebounce from '../../../hooks/useDebounce';
import { api } from '../../../services/api';
import { formatearFecha, formatearFechaHora } from '../../../utils/format';

/** El servidor las nombra por la columna; las preguntas, por el campo de los reportes. */
const RESPUESTA = { canalesServicio: 'canales', experienciaGlobal: 'experiencia' };
const respuestaDe = (e, campo) => e[RESPUESTA[campo] || campo];

function Opinion({ valor }) {
  if (!valor) return '—';
  const tono = TONOS[tonoDe(valor)] || TONOS.gris;
  return (
    <span className="srv-opinion" style={{ background: `#${tono.fondo}`, color: `#${tono.letra}` }}>
      {etiquetaOpcion(valor)}
    </span>
  );
}

function Detalle({ e, onClose }) {
  const datos = (titulo, lista) => (
    <div className="tail-detail-section">
      <h4>{titulo}</h4>
      <dl>
        {lista.map(([nombre, valor]) => (
          <React.Fragment key={nombre}>
            <dt>{nombre}</dt>
            <dd>{valor || '—'}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
  return (
    <Modal title={e.paciente || 'Respuesta'} subtitle={`Respondida el ${formatearFechaHora(e.fecha)}`} onClose={onClose} width={820}>
      <div className="tail-modal-body">
        <div className="tail-detail-grid">
          {datos('Paciente', [
            ['Documento', e.documento],
            ['Teléfono', e.telefono],
            ['Aseguradora', e.aseguradora]
          ])}
          {datos('Atención', [
            ['Sede', e.sede],
            ['Servicio', e.servicio],
            ['Profesional', e.profesional],
            ['Responsable', e.responsable]
          ])}
        </div>
        <div className="tail-detail-section">
          <h4>Calificaciones</h4>
          {PREGUNTAS_SERVICIOS.map((p) => (
            <div key={p.campo} className="tail-list-row">
              <span>{p.texto}</span>
              <Opinion valor={respuestaDe(e, p.campo)} />
            </div>
          ))}
        </div>
        <div className="tail-detail-section">
          <h4>¿Qué servicio le gustaría que mejoremos? ¿Por qué?</h4>
          <div className="tail-detail-text">{e.mejorar || 'Sin respuesta'}</div>
        </div>
        <div className="tail-detail-section">
          <h4>¿Qué espera encontrar y qué más le gusta?</h4>
          <div className="tail-detail-text">{e.gusta || 'Sin respuesta'}</div>
        </div>
      </div>
    </Modal>
  );
}

/** Las respuestas una por una, con los mismos filtros del tablero. `filtros`: ya como los recibe el servidor. */
export default function RespuestasServicios({ filtros, recargarToken }) {
  const [termino, setTermino] = useState('');
  const [comentarios, setComentarios] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [detalle, setDetalle] = useState(null);
  const buscado = useDebounce(termino.trim(), 350);
  const clave = useDebounce(JSON.stringify({ ...filtros, termino: buscado, comentarios }), 200);

  useEffect(() => setPagina(0), [clave]);
  useEffect(() => {
    let vivo = true;
    setCargando(true);
    api
      .respuestasServicios({ ...JSON.parse(clave), page: pagina, size: TAMANO_PAGINA })
      .then((r) => {
        if (!vivo) return;
        setDatos(r);
        setError('');
      })
      .catch((e) => vivo && setError(e.message))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [clave, pagina, recargarToken]);

  const lista = datos?.content || [];
  return (
    <div className="tail-table-card">
      <div className="tail-table-toolbar srv-buscar">
        <SearchBar
          value={termino}
          onChange={setTermino}
          buscando={cargando && Boolean(termino)}
          resultados={buscado ? datos?.totalElements : null}
          placeholder="Buscar paciente, documento, profesional o comentario…"
          ariaLabel="Buscar respuestas"
        />
        <label className="srv-casilla">
          <input type="checkbox" checked={comentarios} onChange={(e) => setComentarios(e.target.checked)} />
          <span>Solo con comentarios</span>
        </label>
      </div>
      <div className="tail-table-wrapper">
        <table className="tail-modern-table">
          <thead>
            <tr>
              {['Fecha', 'Paciente', 'Sede / servicio', 'Profesional', 'Experiencia global', 'Recomendaría', 'Qué mejorar', 'Ver'].map(
                (c) => (
                  <th key={c}>{c}</th>
                )
              )}
            </tr>
          </thead>
          <tbody className={cargando ? 'tail-loading-fade' : ''}>
            {error ? (
              <EmptyRow colSpan={8}>
                <span className="tail-text-danger">{error}</span>
              </EmptyRow>
            ) : !datos ? (
              <FilasCargando columnas={8} texto="Cargando respuestas…" />
            ) : !lista.length ? (
              <EmptyRow colSpan={8}>No hay respuestas con esos filtros.</EmptyRow>
            ) : (
              lista.map((e) => (
                <tr key={e.id}>
                  <td className="tail-cell-muted">{formatearFecha(e.fecha)}</td>
                  <td>
                    <div className="tail-cell-strong">{e.paciente || '—'}</div>
                    <div className="tail-cell-sub">{[e.documento, e.aseguradora].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td>
                    <div className="tail-cell-strong">{e.sede}</div>
                    <div className="tail-cell-sub">{e.servicio}</div>
                  </td>
                  <td className="srv-recorte" title={e.profesional}>
                    <span>{e.profesional || '—'}</span>
                  </td>
                  <td>
                    <Opinion valor={e.experiencia} />
                  </td>
                  <td>
                    <Opinion valor={e.recomendaria} />
                  </td>
                  <td className="srv-recorte" title={e.mejorar}>
                    <span>{e.mejorar || '—'}</span>
                  </td>
                  <td>
                    <button type="button" className="tail-icon-action-btn" onClick={() => setDetalle(e)} title="Ver la respuesta completa">
                      <Icon name="eye" size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Paginacion pagina={pagina} totalPaginas={datos?.totalPages || 1} total={datos?.totalElements || 0} onPagina={setPagina} />
      {detalle && <Detalle e={detalle} onClose={() => setDetalle(null)} />}
    </div>
  );
}
