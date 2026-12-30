import React, { useState } from 'react';
import Modal from '../common/Modal';
import Field, { Alert } from '../common/Field';
import PasswordField from '../common/PasswordField';
import { api } from '../../../services/api';
import { propsNombre } from '../../../utils/validacion';
import useCatalogos from '../../../hooks/useCatalogos';
import { enTodas, esSuperAdmin, rolesAsignables, sedesAsignables } from '../../../utils/permisos';
import FirmaCampos from '../common/FirmaCampos';
import { FIRMA_VACIA } from '../../../constants/firma';
import SelectorSedes from '../common/SelectorSedes';
import { areaEnSedes, areasDeSedes } from '../../../utils/areas';

const VACIO = {
  nombre: '',
  correo: '',
  cargo: '',
  area: '',
  sedes: [],
  rol: 'JEFE_SIAU',
  password: '',
  confirmPassword: '',
  firma: FIRMA_VACIA
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Alta de usuario. Un coordinador de sede solo asigna sus sedes y no crea Super Administradores
 * (el servidor también lo valida, junto con que el cargo no tenga más permisos que los suyos).
 */
export default function NuevoUsuarioModal({ user, onClose, onCreado }) {
  const admin = esSuperAdmin(user);
  const todas = enTodas(user, 'CREAR_USUARIOS');
  const [d, setD] = useState(() =>
    admin ? VACIO : { ...VACIO, rol: 'FUNCIONARIO_SIAU', sedes: user?.sedes?.length === 1 ? [...user.sedes] : [] }
  );
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const { cargos, areas, sedes, roles } = useCatalogos();

  /** El área debe existir en alguna de las sedes del usuario: si deja de estar, se quita. */
  const cambiarSedes = (nuevas) => {
    const actual = areas.find((a) => a.nombre === d.area);
    setD({ ...d, sedes: nuevas, area: actual && !areaEnSedes(actual, nuevas) ? '' : d.area });
  };

  const set = (campo) => (e) => setD({ ...d, [campo]: e.target.value });

  const crear = async (e) => {
    e.preventDefault();
    const errs = {};
    if (d.nombre.trim().length < 3) errs.nombre = 'Mínimo 3 caracteres.';
    if (!EMAIL.test(d.correo.trim())) errs.correo = 'Correo no válido.';
    if (d.password.length < 8) errs.password = 'Mínimo 8 caracteres.';
    if (d.password !== d.confirmPassword) errs.confirmPassword = 'Las contraseñas no coinciden.';
    if (!todas && !d.sedes.length) errs.sedes = 'Elija al menos una de sus sedes.';
    setErrores(errs);
    if (Object.keys(errs).length) return;

    setGuardando(true);
    setError('');
    try {
      const nuevo = await api.crearUsuario({
        nombre: d.nombre.trim(),
        correo: d.correo.trim().toLowerCase(),
        cargo: d.cargo || null,
        area: d.area || null,
        sedes: d.sedes,
        rol: d.rol,
        password: d.password,
        firma: d.firma
      });
      onCreado(nuevo);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Modal title="Nuevo usuario" subtitle="Datos de la cuenta" onClose={onClose} width={540}>
      <form onSubmit={crear} noValidate>
        <div className="tail-modal-body tail-form-grid">
          {error && (
            <Alert tipo="error" onClose={() => setError('')}>
              {error}
            </Alert>
          )}
          <Field label="Nombre completo" required error={errores.nombre}>
            <input
              type="text"
              value={d.nombre}
              {...propsNombre((nombre) => setD((actual) => ({ ...actual, nombre })))}
              placeholder="Escribe el nombre completo"
              autoFocus
            />
          </Field>
          <Field label="Correo institucional" required error={errores.correo}>
            <input type="email" value={d.correo} onChange={set('correo')} placeholder="Ej. nombre@clinicalhouse.co" />
          </Field>
          <div className="tail-form-row">
            <Field label="Cargo" hint="Se administran en Configuración → Cargos">
              <select value={d.cargo} onChange={set('cargo')}>
                <option value="">Funcionario SIAU (predeterminado)</option>
                {cargos
                  .filter((c) => c.activo)
                  .map((c) => (
                    <option key={c.id} value={c.nombre}>
                      {c.nombre}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Área" hint={d.sedes.length ? 'Áreas de las sedes elegidas' : undefined}>
              <select value={d.area} onChange={set('area')}>
                <option value="">Sin área</option>
                {areasDeSedes(areas, d.sedes).map((a) => (
                  <option key={a.id} value={a.nombre}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field
            label="Sedes"
            required={!todas}
            error={errores.sedes}
            hint={
              todas
                ? 'Puede elegir varias (p. ej. coordinadores). Verá solo las solicitudes de estas sedes y las que llegan sin sede, salvo en los permisos que su rol tenga en todas las sedes.'
                : 'Solo puede asignar sus sedes. El usuario verá únicamente las solicitudes de estas sedes.'
            }
          >
            <SelectorSedes sedes={sedesAsignables(user, sedes, 'CREAR_USUARIOS')} valor={d.sedes} onChange={cambiarSedes} />
          </Field>
          <Field label="Rol" required hint="Las funcionalidades de cada rol se definen en Configuración → Permisos">
            <select value={d.rol} onChange={set('rol')}>
              {rolesAsignables(user, roles).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </Field>
          <details>
            <summary className="tail-cell-sub" style={{ cursor: 'pointer' }}>
              Firma de correo (opcional: lo vacío usa el nombre y cargo de la cuenta)
            </summary>
            <FirmaCampos
              usuario={{ nombre: d.nombre, cargo: d.cargo || 'Funcionario SIAU' }}
              valor={d.firma}
              onChange={(firma) => setD({ ...d, firma })}
            />
          </details>
          <div className="tail-form-row">
            <Field label="Contraseña inicial" required error={errores.password} hint="Mínimo 8 caracteres">
              <PasswordField value={d.password} onChange={set('password')} placeholder="Escribe una contraseña" />
            </Field>
            <Field label="Confirmar contraseña" required error={errores.confirmPassword}>
              <PasswordField value={d.confirmPassword} onChange={set('confirmPassword')} placeholder="Repite la contraseña" />
            </Field>
          </div>
        </div>
        <div className="tail-modal-footer">
          <button type="button" onClick={onClose} className="tail-btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className="tail-btn-primary">
            {guardando ? 'Creando…' : 'Crear usuario'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
