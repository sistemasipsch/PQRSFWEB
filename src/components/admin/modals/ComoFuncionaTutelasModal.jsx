import React, { useState } from 'react';
import Modal from '../common/Modal';
import { textoTermino } from '../../../constants/tutelas';
import { useTiposTutela } from '../../../hooks/useTutelas';

/** [paso, qué pasa, quién, qué debe hacer]: igual a lo que hacen RadicacionTutelas, TutelaService y AlertasTutelasService. */
const PASOS = [
  [
    'Llega',
    'El sistema lee el correo y sus adjuntos, y entiende si es una tutela, la envíe el juzgado u otra persona. Saca el tipo, el juzgado, el número del proceso, el accionante y el término.',
    'Sistema',
    'Nada. Si llegó en papel o por otro medio, use «Agregar tutela».'
  ],
  [
    'Solo la mencionan',
    'Si alguien dice que va a poner una tutela, pregunta cómo hacerlo o cita la ley, no es una tutela: se revisa como PQRSF.',
    'Sistema',
    'Nada. Si es una queja o un reclamo, aparece en Gestión de PQRSF.'
  ],
  [
    'Se radica sola',
    'Si trae el tipo, el juzgado, el proceso y el accionante, toma número TUT-CH y le avisa por correo al Jefe SIAU.',
    'Sistema',
    'Abrirla y confirmar los datos y la fecha límite.'
  ],
  [
    'Sala de espera',
    'Queda aquí si falta un dato, si se leyó de un escaneado o si parece repetida. El término ya está corriendo.',
    'SIAU',
    'Completar los datos y «Aceptar y radicar», o cancelarla con el motivo.'
  ],
  ['Asignación', 'A la persona encargada le llega un correo.', 'SIAU', 'Elegir la sede y el responsable en la tabla.'],
  [
    'Alertas',
    'Sale un correo al responsable y al Jefe SIAU cuando faltan 10 horas, cuando faltan 7 y cuando se vence. En términos cortos sale antes.',
    'Sistema',
    'Responder antes de la fecha límite.'
  ],
  [
    'Respuesta',
    'Toma su consecutivo de respuesta y queda solucionada. Después ya no se puede cambiar.',
    'Responsable',
    'Botón «Responder»: enviarla por correo, o dejar constancia si se respondió en la plataforma del juzgado.'
  ],
  [
    'Fallo o desacato',
    'Es una tutela nueva, con su propio término. En el detalle aparecen juntas las del mismo proceso.',
    'Sistema',
    'Revisar la anterior antes de responder.'
  ]
];

/** Explica el módulo de Tutelas: el paso a paso y el término de cada tipo (el que esté en Configuración). */
export default function ComoFuncionaTutelasModal({ onClose }) {
  const [tab, setTab] = useState('pasos');
  const { tipos } = useTiposTutela();
  return (
    <Modal title="Cómo funciona Tutelas" subtitle="Desde que llega del juzgado hasta que se responde" onClose={onClose} width={1000}>
      <div className="tail-tabs">
        <button type="button" className={tab === 'pasos' ? 'active' : ''} onClick={() => setTab('pasos')}>
          Paso a paso
        </button>
        <button type="button" className={tab === 'terminos' ? 'active' : ''} onClick={() => setTab('terminos')}>
          Términos por tipo
        </button>
      </div>
      <div className="tail-modal-body">
        <div className="tail-table-wrapper">
          {tab === 'pasos' ? (
            <table className="tail-modern-table">
              <thead>
                <tr>
                  <th>Paso</th>
                  <th>Qué pasa</th>
                  <th>Quién</th>
                  <th>Qué debe hacer usted</th>
                </tr>
              </thead>
              <tbody>
                {PASOS.map(([paso, pasa, quien, hacer], i) => (
                  <tr key={paso}>
                    <td className="tail-cell-strong">
                      {i + 1}. {paso}
                    </td>
                    <td>{pasa}</td>
                    <td>{quien}</td>
                    <td>{hacer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="tail-modern-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Qué es</th>
                  <th>Término</th>
                </tr>
              </thead>
              <tbody>
                {tipos
                  .filter((t) => t.clase === 'TUTELA')
                  .map((t) => (
                    <tr key={t.id}>
                      <td className="tail-cell-strong">{t.nombre}</td>
                      <td>{t.descripcion || '—'}</td>
                      <td>{textoTermino(t.plazo, t.unidad)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
        {tab === 'terminos' && (
          <p className="tail-cell-sub">
            Si el documento del juez da otro término, vale el del documento. Estos se usan cuando no dice ninguno y se cambian en
            Configuración → Tipos de tutela. El día en que se notifica no cuenta en los días hábiles.
          </p>
        )}
      </div>
    </Modal>
  );
}
