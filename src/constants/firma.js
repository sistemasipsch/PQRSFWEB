// Firma de los correos. La institucional (la misma de backend/mail/Firma.java) cierra los correos
// automáticos; la respuesta al ciudadano sale con la firma del funcionario que la envía.
export const FIRMA_CORREO = {
  nombre: 'Andrea Silva',
  cargo: 'Coordinadora de servicio de la información y Atención al Usuario (SIAU) IPS CLINICAL HOUSE',
  direccion: 'Dirección: Av. 1E # 11-152 Quinta Vélez',
  telefono: 'Tel PBX: 3168343174',
  lema: '"Una experiencia de atención"'
};

export const FIRMA_VACIA = { nombre: '', cargo: '', direccion: '', telefono: '' };

/**
 * Firma con que salen las respuestas de un usuario: lo que configuró y, en lo vacío, su nombre y cargo
 * y la dirección y teléfono institucionales (mismas reglas que Firma.de en el backend).
 */
export const firmaEfectiva = (usuario, firma = usuario?.firma) => {
  const f = firma || {};
  const o = (v, pred) => (v && v.trim() ? v.trim() : pred);
  return {
    nombre: o(f.nombre, o(usuario?.nombre, FIRMA_CORREO.nombre)),
    cargo: o(f.cargo, o(usuario?.cargo, 'IPS CLINICAL HOUSE')),
    direccion: o(f.direccion, FIRMA_CORREO.direccion),
    telefono: o(f.telefono, FIRMA_CORREO.telefono),
    lema: FIRMA_CORREO.lema
  };
};

/** Firma guardada de un usuario de la lista de Usuarios (campos firmaNombre…). */
export const firmaDeUsuario = (u) => ({
  nombre: u?.firmaNombre || '',
  cargo: u?.firmaCargo || '',
  direccion: u?.firmaDireccion || '',
  telefono: u?.firmaTelefono || ''
});
