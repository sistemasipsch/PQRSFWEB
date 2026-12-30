import React, { useEffect } from 'react';
import Icon from '../common/Icon';
import { GRUPOS_MENU } from '../../../constants/menu';
import { tonoPendientes } from '../../../constants/pqrsf';
import { iniciales } from '../../../utils/format';
import { rolLabel } from '../../../utils/permisos';
import useBloquearScroll from '../../../hooks/useBloquearScroll';
import useLocalStorage from '../../../hooks/useLocalStorage';

const LOGO = '/assets/logo-clinical-house.png';

/** Navegación lateral por grupos que se abren y cierran con su flecha. `collapsed` la reduce a íconos; en móvil se muestra como panel deslizable. */
export default function Sidebar({ user, activeTab, onNavigate, collapsed, mobileOpen, onCloseMobile, contadores, permitidas = {} }) {
  useBloquearScroll(Boolean(mobileOpen));
  const esSuperAdmin = user?.rol === 'SUPER_ADMIN';
  const [cerrados, setCerrados] = useLocalStorage('siau_menu_cerrados', []);

  // Pendientes: se mantiene (también dentro del módulo) hasta que se solucionen
  const pendientes = (n, texto, conteo) => ({
    badge: n ? (n > 99 ? '99+' : n) : null,
    badgeClass: `pendiente tono-${tonoPendientes(conteo)}`,
    badgeTitle: `${n} ${texto}`
  });

  const insignias = {
    pqrsf: pendientes(contadores?.pendientes, 'PQRSF pendientes por solucionar', contadores?.semaforoPqrsf),
    reintegros: pendientes(contadores?.reintegros, 'reintegros pendientes por solucionar', contadores?.semaforoReintegros),
    tutelas: pendientes(
      (contadores?.tutelas || 0) + (contadores?.tutelasEspera || 0),
      `tutelas o requerimientos sin responder${contadores?.tutelasEspera ? ` (${contadores.tutelasEspera} en la sala de espera)` : ''}`,
      contadores?.tutelasEspera && !contadores?.semaforoTutelas?.rojo ? { amarillo: 1 } : contadores?.semaforoTutelas
    ),
    encuestas: {
      badge: contadores?.encuestas ? (contadores.encuestas > 99 ? '99+' : contadores.encuestas) : null,
      badgeClass: 'nuevo',
      badgeTitle: 'Encuestas nuevas desde su última revisión'
    },
    usuarios: { badge: esSuperAdmin ? 'Admin' : 'Mi sede', badgeClass: 'brand' }
  };

  // Solo los grupos con alguna sección permitida para el usuario
  const grupos = GRUPOS_MENU.map((g) => ({
    ...g,
    secciones: g.secciones.filter((s) => permitidas[s.id] !== false).map((s) => ({ ...s, ...insignias[s.id] }))
  })).filter((g) => g.secciones.length);

  // Al entrar a una sección se abre su grupo
  const grupoActivo = grupos.find((g) => g.secciones.some((s) => s.id === activeTab))?.id;
  useEffect(() => {
    setCerrados((lista) => (lista.includes(grupoActivo) ? lista.filter((id) => id !== grupoActivo) : lista));
  }, [grupoActivo, activeTab, setCerrados]);

  const alternar = (id) => setCerrados((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));

  return (
    <>
      {mobileOpen && <div className="tail-sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`tail-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="tail-sidebar-header">
          <a href="/gestion" className="tail-sidebar-brand" title="IPS Clinical House · Panel SIAU">
            <img src={LOGO} alt="IPS Clinical House" className="tail-brand-logo" />
          </a>
        </div>

        <nav className="tail-sidebar-nav">
          {grupos.map((g) => {
            const abierto = !cerrados.includes(g.id);
            return (
              <div key={g.id} className={`tail-nav-grupo ${abierto ? '' : 'cerrado'}`}>
                <button
                  type="button"
                  className="tail-nav-section-title"
                  onClick={() => alternar(g.id)}
                  aria-expanded={abierto}
                  aria-controls={`menu-${g.id}`}
                >
                  <span>{g.label}</span>
                  <Icon name="chevronRight" size={16} />
                </button>
                <div id={`menu-${g.id}`} className="tail-nav-grupo-items">
                  {g.secciones.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`tail-nav-item ${activeTab === item.id ? 'active' : ''}`}
                      onClick={() => onNavigate(item.id)}
                      title={collapsed ? item.label : undefined}
                    >
                      <span className="tail-nav-item-content">
                        <Icon name={item.icon} size={22} />
                        <span className="tail-nav-label">{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className={`tail-nav-badge ${item.badgeClass || ''}`} title={item.badgeTitle}>
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="tail-sidebar-footer">
          <button type="button" className="tail-user-summary-card" onClick={() => onNavigate('perfil')} title="Mi perfil">
            <span className="tail-user-avatar">{iniciales(user?.nombre)}</span>
            <span className="tail-user-meta">
              <span className="tail-user-name">{user?.nombre || 'Funcionario SIAU'}</span>
              <span className="tail-user-role-badge">
                {user?.rol === 'SUPER_ADMIN' ? 'Super administrador' : user?.cargo || rolLabel(user?.rol)}
              </span>
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
