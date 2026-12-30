/** Grupos del menú lateral del panel y sus secciones. */
export const GRUPOS_MENU = [
  { id: 'inicio', label: 'Inicio', secciones: [{ id: 'analytics', label: 'Reportes', icon: 'chart' }] },
  {
    id: 'solicitudes',
    label: 'Solicitudes',
    secciones: [
      { id: 'pqrsf', label: 'Gestión de PQRSF', icon: 'file' },
      { id: 'tutelas', label: 'Tutelas', icon: 'scale' },
      { id: 'reintegros', label: 'Reintegros', icon: 'cash' },
      { id: 'encuestas', label: 'Satisfacción', icon: 'star' },
      { id: 'servicios', label: 'Satisfacción de servicios', icon: 'qr' },
      { id: 'internas', label: 'Solicitud interna', icon: 'send' },
      { id: 'radicar', label: 'Radicación manual', icon: 'edit' }
    ]
  },
  {
    id: 'administracion',
    label: 'Administración',
    secciones: [
      { id: 'usuarios', label: 'Usuarios', icon: 'users' },
      { id: 'configuracion', label: 'Configuración', icon: 'sliders' },
      { id: 'modales', label: 'Modales', icon: 'image' },
      { id: 'auditoria', label: 'Auditoría', icon: 'shield' }
    ]
  },
  { id: 'cuenta', label: 'Cuenta', secciones: [{ id: 'perfil', label: 'Mi perfil', icon: 'user' }] }
];
