import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import { api } from '../../../services/api';

/** Saca de la sala de espera lo que no se debe radicar. No se le escribe a nadie. */
export default function CancelarTutelaModal({ tutela: t, onClose, onCancelada }) {
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    if (motivo.trim().length < 5) return setError('Escriba por qué se cancela (al menos 5 caracteres).');
    setGuardando(true);
    setError('');
    try {
      onCancelada(await api.cancelarTutela(t.id, motivo.trim()));
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  };

  return (
    <Modal title="Cancelar" subtitle={t.asunto || t.entidad} onClose={guardando ? undefined : onClose} width={520}>
      <form onSubmit={enviar} noValidate>
        <div className="tail-modal-body tail-form-grid">
          {error && <Alert tipo="error">{error}</Alert>}
          <Field
            label="Por qué se cancela"
            required
            hint="No se le envía correo a nadie. Queda en «Canceladas» y se puede devolver a la sala de espera."
          >
            <textarea rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
          </Field>
        </div>
        <div className="tail-modal-footer">
          <button type="button" className="tail-btn-secondary" onClick={onClose} disabled={guardando}>
            Volver
          </button>
          <button type="submit" className="tail-btn-danger" disabled={guardando}>
            {guardando ? 'Cancelando…' : 'Cancelar solicitud'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
