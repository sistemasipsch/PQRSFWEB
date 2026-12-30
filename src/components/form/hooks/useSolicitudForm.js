import { useCallback, useRef, useState } from 'react';
import { crearFormularioInicial, sinNumeroDocumento } from '../../../constants/formulario';
import { soloDigitos, validarEmail } from '../../../utils/validacion';
import { errorTelefonoAlEnviar } from '../../../utils/telefono';
import { NO_INFORMADO, sinInformar } from '../../../utils/format';

const CAMPOS_EMAIL = ['pacEmail', 'respCorreo'];
const PAIS_DE = { famTelefono: 'famPaisTel', pacTelefono: 'pacPaisTel', respCelular: 'respPaisCel' };

/** Datos leídos por el servidor → campos del formulario: el indicativo va aparte y lo que falta no se incluye. */
const aCampos = (leidos, vacio) => {
  const campos = {};
  Object.entries(leidos).forEach(([campo, valor]) => {
    if (!(campo in vacio) || !valor || sinInformar(valor)) return;
    const tel = PAIS_DE[campo] && /^(\+\d{1,4}) (\d+)$/.exec(valor);
    campos[campo] = tel ? tel[2] : valor;
    if (tel) campos[PAIS_DE[campo]] = tel[1];
  });
  return campos;
};

/** Estado, validación y armado del envío del formulario PQRSF. `inicial`: valores de arranque distintos a los habituales. */
export default function useSolicitudForm(inicial) {
  const [datos, setDatos] = useState(() => ({ ...crearFormularioInicial(), ...inicial }));
  const [erroresEmail, setErroresEmail] = useState({ pacEmail: false, respCorreo: false });

  const setCampo = useCallback((nombre, valor) => {
    setDatos((prev) => {
      const nuevo = { ...prev, [nombre]: valor };
      // «Adulto/Menor sin identificación»: no lleva número
      if (nombre.endsWith('TipoDocumento') && sinNumeroDocumento(valor)) nuevo[nombre.replace('Tipo', 'Numero')] = '';
      return nuevo;
    });
    if (CAMPOS_EMAIL.includes(nombre)) {
      setErroresEmail((prev) => ({ ...prev, [nombre]: valor.length > 0 && !validarEmail(valor) }));
    }
  }, []);

  /** Llena los campos con lo que se leyó de un formato escaneado. Devuelve cuántos llenó. */
  const llenar = useCallback(
    (leidos) => {
      const nuevos = aCampos(leidos, datos);
      if (nuevos.descripcionPeticion === 'Ver los documentos adjuntos.') delete nuevos.descripcionPeticion;
      setDatos((prev) => ({ ...prev, ...nuevos }));
      setErroresEmail({ pacEmail: false, respCorreo: false });
      return Object.keys(nuevos).filter((c) => !/Pais|^(medioRespuesta|tipoPeticion|fechaRecepcion)$/.test(c)).length;
    },
    [datos]
  );

  const lectura = useRef(null); // lo último que llenó `dibujar`

  /** Reemplaza todo por una lectura nueva (el correo cambió), menos lo que la persona ya corrigió a mano. */
  const dibujar = useCallback(
    (leidos) => {
      const vacio = { ...crearFormularioInicial(), ...inicial };
      const antes = lectura.current || vacio;
      const nuevos = { ...vacio, ...aCampos(leidos, vacio) };
      lectura.current = nuevos;
      setDatos((prev) => Object.fromEntries(Object.keys(vacio).map((c) => [c, prev[c] !== antes[c] ? prev[c] : nuevos[c]])));
    },
    [inicial]
  );

  /** Lo que la persona cambió después de la última lectura, como lo recibe el servidor. */
  const corregidos = useCallback(() => {
    const base = lectura.current || {};
    const cambios = {};
    Object.keys(datos).forEach((c) => {
      const pais = PAIS_DE[c];
      if (datos[c] === base[c] && (!pais || datos[pais] === base[pais])) return;
      // Una casilla de una persona que se borró queda como dato que falta
      cambios[c] = !datos[c] && /^(fam|pac)/.test(c) ? NO_INFORMADO : pais && datos[c] ? `${datos[pais]} ${datos[c]}` : datos[c];
    });
    return cambios;
  }, [datos]);

  /** onChange genérico para inputs con atributo name. */
  const onChange = useCallback((e) => setCampo(e.target.name, e.target.value), [setCampo]);

  /** onChange para teléfonos y números de documento: solo dígitos (también al pegar). */
  const onTelefono = useCallback((nombre) => (e) => setCampo(nombre, soloDigitos(e.target.value)), [setCampo]);

  /** Devuelve el mensaje de error de la primera regla incumplida, o null. */
  const validar = useCallback(() => {
    if (!sinNumeroDocumento(datos.famTipoDocumento) && !/^[0-9]{3,15}$/.test(datos.famNumeroDocumento)) {
      return 'El número de documento del familiar solo puede contener números (entre 3 y 15 dígitos).';
    }
    if (!sinNumeroDocumento(datos.pacTipoDocumento) && !/^[0-9]{3,15}$/.test(datos.pacNumeroDocumento)) {
      return 'El número de documento del paciente solo puede contener números (entre 3 y 15 dígitos).';
    }
    // REGLA: teléfonos solo con números (el indicativo se elige en el selector de país, no se escribe).
    // Las mismas reglas se muestran debajo de cada campo mientras se escribe (utils/telefono.js).
    if (!datos.famTelefono) return 'Ingrese el teléfono del familiar.';
    if (!datos.pacTelefono) return 'Ingrese el teléfono del paciente.';
    const telefonoMal =
      errorTelefonoAlEnviar(datos.famTelefono, 'Teléfono del familiar', { indicativo: datos.famPaisTel }) ||
      errorTelefonoAlEnviar(datos.pacTelefono, 'Teléfono del paciente', { indicativo: datos.pacPaisTel }) ||
      (datos.medioRespuesta === 'B' &&
        (errorTelefonoAlEnviar(datos.respCelular, 'Celular', { indicativo: datos.respPaisCel, tipo: 'celular' }) ||
          errorTelefonoAlEnviar(datos.respTelefono, 'Teléfono fijo', { tipo: 'fijo' })));
    if (telefonoMal) return telefonoMal;
    if (!validarEmail(datos.pacEmail)) {
      return 'El correo electrónico del paciente no es válido. Debe contener @ y un dominio.';
    }
    if (!datos.pacPoblacion) return 'Seleccione el tipo de población del paciente (si no aplica, elija «Ninguno»).';
    if (datos.medioRespuesta === 'A' && (!datos.respDireccion || !datos.respBarrio || !datos.respMunicipio)) {
      return 'Para la opción A (Domicilio), complete la Dirección, Barrio y Municipio.';
    }
    if (datos.medioRespuesta === 'B' && !datos.respCelular) {
      return 'Para la opción B (Personalmente), ingrese el número de celular.';
    }
    if (datos.medioRespuesta === 'C' && !validarEmail(datos.respCorreo || datos.pacEmail)) {
      return 'Para la opción C (Correo Electrónico), ingrese un correo válido con @.';
    }
    if (datos.firmaDocumento && !/^[0-9]{3,15}$/.test(datos.firmaDocumento)) {
      return 'La C.C. de quien firma solo puede contener números (entre 3 y 15 dígitos).';
    }
    return null;
  }, [datos]);

  /** FormData listo para POST /api/pqrsf. */
  const construirPayload = useCallback(
    (archivos = []) => {
      const payload = new FormData();
      Object.entries(datos).forEach(([clave, valor]) => {
        if (clave === 'famTelefono') payload.append(clave, `${datos.famPaisTel} ${valor}`);
        else if (clave === 'pacTelefono') payload.append(clave, `${datos.pacPaisTel} ${valor}`);
        else if (clave === 'respCelular' && valor) payload.append(clave, `${datos.respPaisCel} ${valor}`);
        else if (clave === 'respCorreo' && !valor) payload.append(clave, datos.pacEmail);
        else payload.append(clave, valor || '');
      });
      archivos.forEach((f) => payload.append('archivos', f));
      return payload;
    },
    [datos]
  );

  const reiniciar = useCallback(() => {
    setDatos({ ...crearFormularioInicial(), ...inicial });
    setErroresEmail({ pacEmail: false, respCorreo: false });
  }, [inicial]);

  return { datos, erroresEmail, setCampo, llenar, dibujar, corregidos, onChange, onTelefono, validar, construirPayload, reiniciar };
}
