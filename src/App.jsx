import React, { Suspense, lazy, useState } from 'react';
import PublicFooter from './components/layout/PublicFooter';
import PqrsfForm from './components/form/PqrsfForm';
import ReintegroForm from './components/reintegro/ReintegroForm';
import EncuestaForm from './components/encuesta/EncuestaForm';
import AdminLoginPage from './components/auth/AdminLoginPage';
import useSession from './hooks/useSession';
import useRuta from './hooks/useRuta';

// El panel (con las gráficas) se descarga solo al entrar a /gestion: los formularios públicos cargan más rápido.
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));

/** Mientras se descarga el panel: su mismo color de fondo (evita el destello blanco al entrar a /gestion). */
const FondoPanel = () => (
  <div className="panel-cargando" role="status" aria-label="Cargando el panel">
    <img src="/assets/logo-clinical-house.png" alt="" />
    <span />
  </div>
);

const FORMULARIOS = {
  pqrsf: PqrsfForm,
  reintegros: ReintegroForm,
  satisfaccion: EncuestaForm
};

/**
 * Raíz de la aplicación:
 *  - /pqrsf         → formulario público de PQRSF
 *  - /reintegros    → formulario público de solicitud de reintegro
 *  - /satisfaccion  → encuesta pública de satisfacción
 *  - /gestion       → acceso (si no hay sesión) o panel administrativo SIAU
 */
export default function App() {
  const { ruta, irA } = useRuta();
  const { usuario, guardar, cerrar } = useSession();
  const [avisoLogin, setAvisoLogin] = useState('');

  const Formulario = FORMULARIOS[ruta];
  if (Formulario) {
    return (
      <div className="app-container">
        <Formulario />
        <PublicFooter />
      </div>
    );
  }

  if (!usuario) {
    return (
      <AdminLoginPage
        key={avisoLogin}
        aviso={avisoLogin}
        onLoginSuccess={(sesion) => {
          setAvisoLogin('');
          guardar(sesion);
        }}
      />
    );
  }

  const cerrarSesion = (aviso = '') => {
    cerrar();
    setAvisoLogin(typeof aviso === 'string' ? aviso : '');
    irA('gestion');
  };

  return (
    <Suspense fallback={<FondoPanel />}>
      <AdminDashboard user={usuario} onUserUpdate={guardar} onLogout={cerrarSesion} />
    </Suspense>
  );
}
