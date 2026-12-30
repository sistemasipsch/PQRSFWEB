import React, { useState } from 'react';
import Modal from '../common/Modal';
import { Alert } from '../common/Field';
import CamposTutela from '../radicacion/CamposTutela';
import { api } from '../../../services/api';
import { useTiposTutela } from '../../../hooks/useTutelas';
import useCatalogos from '../../../hooks/useCatalogos';
import useResponsables from '../../../hooks/useResponsables';
import { EN_ESPERA, aDatos, aFormulario, errorTutela, faltantesTutela } from '../../../constants/tutelas';

/** Completa o corrige los datos y el término. La sede y el responsable solo en la sala de espera: después se cambian en la bandeja. */
export default function EditarTutelaModal({ tutela: t, user, onClose, onGuardada }) {
  const espera = t.estado === EN_ESPERA;
  const [f, setF] = useState(() =>
    aFormulario({ ...t, responsableAsignado: t.responsableAsignado === 'Sin asignar' ? '' : t.responsableAsignado })
  );
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { tipos, error: errorTipos } = useTiposTutela();
  const { sedes } = useCatalogos();
  const { responsables } = useResponsables();

  const guardar = async (e) => {
    e.preventDefault();
    const faltan = faltantesTutela(f, tipos.find((x) => String(x.id) === f.tipoId)?.clase);
    if (!espera && faltan.length) return setError(`Ya está radicada: no puede quedar sin ${faltan.map(([, n]) => n).join(', ')}.`);
    const mal = errorTutela(f);
    if (mal) return setError(mal);
    setGuardando(true);
    setError('');
    try {
      // Los segundos de la notificación no se ven en el campo: si no se cambió, se conserva como estaba
      const datos = aDatos(f);
      if (t.fechaRecepcion?.slice(0, 16) === f.fechaRecepcion) datos.fechaRecepcion = t.fechaRecepcion;
      if (datos.fechaLimite && t.fechaLimite?.slice(0, 16) === f.fechaLimite) datos.fechaLimite = t.fechaLimite;
      onGuardada(await api.editarTutela(t.id, datos));
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal
      title={espera ? 'Completar los datos' : 'Corregir los datos'}
      subtitle={t.consecutivo || t.asunto || 'En la sala de espera'}
      onClose={guardando ? undefined : onClose}
      width={860}
    >
      <form onSubmit={guardar} noValidate>
        <div className="tail-modal-body">
          {(error || errorTipos) && <Alert tipo="error">{error || errorTipos}</Alert>}
          <CamposTutela
            f={f}
            onCambio={(c) => {
              setError('');
              setF((antes) => ({ ...antes, ...c }));
            }}
            tipos={tipos}
            asignacion={espera ? { user, sedes, permiso: 'ACEPTAR_TUTELAS', responsables } : null}
          />
        </div>
        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="tail-btn-primary" disabled={guardando || !tipos.length}>
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
