import React, { useEffect, useRef, useState } from 'react';
import '../../../styles/hoja-buzon.css';
import CampoFirma from '../../form/fields/CampoFirma';
import { PAISES, POBLACIONES, REGIMENES, TIPOS_DOCUMENTO_PQRSF, hoyISO, sinNumeroDocumento } from '../../../constants/formulario';
import { TIPOS_SOLICITUD } from '../../../constants/pqrsf';
import { propsNombre, soloDigitos, validarEmail } from '../../../utils/validacion';
import { MAX_DIGITOS_TELEFONO, revisarTelefono } from '../../../utils/telefono';

const UNA_OPCION = '(Marque con una X una única opción)';
const NOMBRES = [
  ['PrimerApellido', 'Primer Apellido', true],
  ['SegundoApellido', 'Segundo Apellido'],
  ['PrimerNombre', 'Primer Nombre', true],
  ['SegundoNombre', 'Segundo Nombre']
];
// Como están escritos en el papel; el valor que se guarda es el del catálogo
const ROTULO_DOCUMENTO = {
  'Tarjeta de Identidad': 'Tarjeta identidad',
  'Cédula de Extranjería': 'Cédula Extranjería',
  'Número único de identificación personal': 'N° único de Id personal',
  'Permiso especial de permanencia': 'Per. especial de permanencia'
};
// La tutela no está en el papel
const TIPOS = TIPOS_SOLICITUD.filter((t) => !t.value.startsWith('(T)'));

/** En el papel nada viene marcado: así no se radica una opción que la persona no eligió. */
export const HOJA_EN_BLANCO = {
  fechaRecepcion: '',
  famTipoDocumento: '',
  pacTipoDocumento: '',
  pacRegimen: '',
  tipoPeticion: '',
  medioRespuesta: ''
};

/** Lo obligatorio que falta, en el orden de la hoja: [campo, cómo se llama]. */
export function faltantesDeLaHoja(d) {
  const persona = (p, quien) => [
    [`${p}PrimerApellido`, `Primer apellido ${quien}`],
    [`${p}PrimerNombre`, `Primer nombre ${quien}`],
    [`${p}TipoDocumento`, `Tipo de documento ${quien}`],
    ...(sinNumeroDocumento(d[`${p}TipoDocumento`]) ? [] : [[`${p}NumeroDocumento`, `N° de documento ${quien}`]]),
    [`${p}Direccion`, `Dirección ${quien}`],
    [`${p}Telefono`, `Teléfono ${quien}`]
  ];
  const respuesta = {
    A: [
      ['respDireccion', 'Dirección completa'],
      ['respBarrio', 'Barrio y/o vereda'],
      ['respMunicipio', 'Municipio']
    ],
    B: [['respCelular', 'N° celular']]
  };
  return [
    ['fechaRecepcion', 'Fecha de recepción'],
    ...persona('fam', 'del familiar'),
    ...persona('pac', 'del paciente'),
    ['pacEmail', 'E-mail del paciente'],
    ['pacRegimen', 'Régimen de afiliación'],
    ['pacEntidad', 'Entidad'],
    ['pacPoblacion', 'Tipo de población'],
    ['tipoPeticion', 'Petición, queja, reclamo, sugerencia o felicitación'],
    ['descripcionPeticion', 'Descripción'],
    ['medioRespuesta', 'Forma de recibir la respuesta'],
    ...(respuesta[d.medioRespuesta] || [])
  ].filter(([campo]) => !String(d[campo] || '').trim());
}

/** Lleva a la casilla de la hoja y la abre para escribir. */
export function irACasilla(campo) {
  const casilla = document.querySelector(`.papel [data-campo="${campo}"]`);
  casilla?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  casilla?.querySelector('input, textarea')?.focus({ preventScroll: true });
}

/** Una casilla del papel: en reposo es solo el recuadro; al darle clic (o llegar con Tab) crece y muestra la ayuda. */
function Casilla({ campo, rotulo, ayuda, error, falta, className = '', children }) {
  return (
    <div className={`papel-campo ${error || falta ? 'mal' : ''} ${className}`} data-campo={campo}>
      <label htmlFor={campo}>{rotulo}</label>
      <div className="papel-caja">
        {children}
        {(error || ayuda) && (
          <span className={`papel-ayuda ${error ? 'mal' : ''}`} id={`${campo}-ayuda`}>
            {error || ayuda}
          </span>
        )}
      </div>
    </div>
  );
}

function Telefono({ campo, pais, rotulo, tipo, form, falta, alEscribir }) {
  const [salio, setSalio] = useState(false);
  const { datos, setCampo } = form;
  const valor = datos[campo];
  const { error, aviso } = revisarTelefono(valor, { indicativo: pais ? datos[pais] : '+57', tipo, completo: salio });
  return (
    <Casilla campo={campo} rotulo={rotulo} error={error} falta={falta} ayuda={aviso || 'Solo números'} className="papel-tel">
      {pais && (
        <select aria-label={`Indicativo de ${rotulo}`} value={datos[pais]} onChange={(e) => setCampo(pais, e.target.value)}>
          {PAISES.map((p) => (
            <option key={p.codigo} value={p.codigo} label={p.codigo}>
              {p.nombre}
            </option>
          ))}
        </select>
      )}
      <input
        id={campo}
        type="tel"
        inputMode="numeric"
        autoComplete="off"
        value={valor}
        maxLength={MAX_DIGITOS_TELEFONO}
        aria-describedby={`${campo}-ayuda`}
        onFocus={() => setSalio(false)}
        onBlur={() => setSalio(true)}
        onChange={(e) => {
          setCampo(campo, soloDigitos(e.target.value));
          alEscribir?.();
        }}
      />
    </Casilla>
  );
}

const separar = (iso) => (iso ? iso.split('-').reverse() : ['', '', '']);
const unir = ([d, m, a]) => {
  const iso = `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const fecha = new Date(`${iso}T00:00:00Z`);
  return a.length === 4 && !Number.isNaN(fecha.getTime()) && fecha.toISOString().startsWith(iso) ? iso : '';
};

/** DD / MM / AAAA en tres casillas, como en el papel; al completar una pasa a la siguiente. */
function Fecha({ valor, onValor, falta, fija }) {
  const [partes, setPartes] = useState(() => separar(valor));
  useEffect(() => {
    // La fecha llegó del formato escaneado
    if (valor) setPartes((p) => (unir(p) === valor ? p : separar(valor)));
  }, [valor]);

  const iso = unir(partes);
  const completa = partes[0] && partes[1] && partes[2].length === 4;
  const error = completa && !iso ? 'Esa fecha no existe' : iso > hoyISO() ? 'La fecha no puede ser futura' : '';
  const escribir = (i) => (e) => {
    const texto = soloDigitos(e.target.value).slice(0, i === 2 ? 4 : 2);
    const nuevas = partes.map((p, j) => (j === i ? texto : p));
    setPartes(nuevas);
    const nueva = unir(nuevas);
    onValor(nueva > hoyISO() ? '' : nueva);
    if (i < 2 && texto.length === 2 && texto.length > partes[i].length) document.getElementById(`fecha-${i + 1}`)?.focus();
  };
  return (
    <div className={`papel-fecha ${falta || error ? 'mal' : ''}`} data-campo="fechaRecepcion" role="group" aria-label="Fecha de Recepción">
      <span>Fecha de Recepción</span>
      <div>
        {['DD', 'MM', 'AAAA'].map((r, i) => (
          <label key={r}>
            {r}
            <input id={`fecha-${i}`} inputMode="numeric" autoComplete="off" value={partes[i]} onChange={escribir(i)} disabled={fija} />
          </label>
        ))}
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

/**
 * El formato PSIAU-FO-05 tal como es en papel. Cada casilla se escribe dándole clic.
 * `faltantes`: campos que se marcan en rojo. `delCorreo`: la hoja se armó con un correo (sin firma, y la fecha es la del correo).
 */
export default function HojaBuzon({ form, faltantes = [], delCorreo = false }) {
  const { datos, setCampo, erroresEmail } = form;
  // La C.C. de la firma es la de quien llena la hoja; si se escribe otra a mano, se respeta
  const ccFirma = useRef('');
  const ccFamiliar = datos.famNumeroDocumento;
  useEffect(() => {
    if (datos.firmaDocumento === ccFirma.current) setCampo('firmaDocumento', ccFamiliar);
    ccFirma.current = ccFamiliar;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambia el documento del familiar
  }, [ccFamiliar]);

  const faltan = new Set(faltantes.map(([c]) => c));

  const texto = (campo, rotulo, { ayuda, alEscribir, ...props } = {}) => (
    <Casilla campo={campo} rotulo={rotulo} ayuda={ayuda} falta={faltan.has(campo)}>
      <input
        id={campo}
        type="text"
        autoComplete="off"
        value={datos[campo]}
        onChange={(e) => {
          setCampo(campo, e.target.value);
          alEscribir?.();
        }}
        {...props}
      />
    </Casilla>
  );

  const correo = (campo, rotulo, { alEscribir, ayuda = 'Ej. nombre@correo.com', placeholder } = {}) => (
    <Casilla
      campo={campo}
      rotulo={rotulo}
      ayuda={ayuda}
      falta={faltan.has(campo)}
      error={erroresEmail[campo] && !validarEmail(datos[campo]) ? 'Le falta el @ o el dominio' : ''}
    >
      <input
        id={campo}
        type="email"
        autoComplete="off"
        placeholder={placeholder}
        value={datos[campo]}
        onChange={(e) => {
          setCampo(campo, e.target.value);
          alEscribir?.();
        }}
      />
    </Casilla>
  );

  const marca = (campo, valor, rotulo = valor) => (
    <label key={valor} className={`papel-marca ${datos[campo] === valor ? 'marcada' : ''}`}>
      <input type="radio" name={campo} value={valor} checked={datos[campo] === valor} onChange={() => setCampo(campo, valor)} />
      <span>{rotulo}</span>
      <i aria-hidden="true">{datos[campo] === valor && 'X'}</i>
    </label>
  );

  const grupo = (campo, titulo, contenido, clase) => (
    <div className={`${clase} ${faltan.has(campo) ? 'mal' : ''}`} data-campo={campo} role="radiogroup" aria-label={titulo}>
      {contenido}
    </div>
  );

  const persona = (p) => {
    const sinNumero = sinNumeroDocumento(datos[`${p}TipoDocumento`]);
    return (
      <>
        <div className="papel-nombres">
          {NOMBRES.map(([sufijo, rotulo, obligatorio]) => {
            const campo = `${p}${sufijo}`;
            return (
              <Casilla
                key={campo}
                campo={campo}
                rotulo={rotulo}
                falta={faltan.has(campo)}
                ayuda={obligatorio ? '' : 'Si no lo escribió, déjelo vacío'}
              >
                <input id={campo} type="text" autoComplete="off" value={datos[campo]} {...propsNombre((v) => setCampo(campo, v))} />
              </Casilla>
            );
          })}
        </div>
        <p className="papel-nota centro">{UNA_OPCION}</p>
        {grupo(
          `${p}TipoDocumento`,
          'Tipo de documento',
          <>
            <b>Tipo de documento T.D</b>
            {TIPOS_DOCUMENTO_PQRSF.map((t) => marca(`${p}TipoDocumento`, t, ROTULO_DOCUMENTO[t]))}
            <div className="papel-numero">
              {texto(`${p}NumeroDocumento`, <b>N° T.D</b>, {
                ayuda: 'Solo números, sin puntos',
                inputMode: 'numeric',
                maxLength: 15,
                disabled: sinNumero,
                placeholder: sinNumero ? 'No aplica' : undefined,
                onChange: form.onTelefono(`${p}NumeroDocumento`)
              })}
            </div>
          </>,
          'papel-documentos'
        )}
        <div className="papel-fila direccion">
          {texto(`${p}Direccion`, 'Dirección Domicilio')}
          <Telefono campo={`${p}Telefono`} pais={`${p}PaisTel`} rotulo="Teléfono" form={form} falta={faltan.has(`${p}Telefono`)} />
        </div>
      </>
    );
  };

  // Al escribir en la fila de una opción, si no hay ninguna marcada, se marca esa
  const elegir = (medio) => () => !datos.medioRespuesta && setCampo('medioRespuesta', medio);

  return (
    <section className="papel" aria-label="Formato PSIAU-FO-05">
      <header className="papel-cabecera">
        <img src="/assets/logo-clinical-house.png" alt="IPS Clinical House" />
        <div>
          <strong>FORMATO PETICIÓN, QUEJA, RECLAMO, SUGERENCIA O FELICITACIÓN</strong>
          <strong>PROCESO: SIAU</strong>
        </div>
        <div>
          <strong>Código: PSIAU-FO-05</strong>
          <strong>Fecha de Aprobación: 06/09/2023</strong>
          <strong>Versión: 05</strong>
        </div>
      </header>

      <p className="papel-saludo">
        <b>Apreciado usuario:</b> Para Ips Clinical House es muy importante su opinión acerca de nuestros servicios. Si tienes una petición
        (P), queja (Q), reclamo (R), sugerencia (S) o felicitación (F), te invitamos a diligenciar la siguiente información, que permitirá
        la mejora continua de los procesos y la prestación de los servicios con alta calidad. Para hacer seguimiento a su mensaje y
        responderlo oportunamente, le solicitamos llenar todos los campos del formato con la mayor claridad.
      </p>

      <Fecha
        valor={datos.fechaRecepcion}
        onValor={(v) => setCampo('fechaRecepcion', v)}
        falta={faltan.has('fechaRecepcion')}
        fija={delCorreo}
      />

      <h2>1. DATOS BÁSICOS</h2>
      <h3>DATOS PERSONALES DEL FAMILIAR, CUIDADOR Y/O ACOMPAÑANTE:</h3>
      {persona('fam')}

      <h3>DATOS DEL PACIENTE:</h3>
      {persona('pac')}
      <div className="papel-fila correo">{correo('pacEmail', 'E-Mail')}</div>

      <p className="papel-nota linea">{UNA_OPCION}</p>
      <div className="papel-fila regimen">
        {grupo(
          'pacRegimen',
          'Régimen de afiliación al SGSSS',
          <>
            <b>Régimen de afiliación al SGSSS</b>
            {REGIMENES.map((r) => marca('pacRegimen', r, r.replace('Régimen ', '')))}
          </>,
          'papel-opciones'
        )}
        {texto('pacEntidad', <b>ENTIDAD:</b>, { ayuda: 'Ej. Sanitas, Nueva EPS, Sura' })}
      </div>

      <p className="papel-nota linea">{UNA_OPCION}</p>
      {grupo(
        'pacPoblacion',
        'Tipo de población',
        <>
          <b>Tipo de población:</b>
          {POBLACIONES.slice(0, 13).map((t) => marca('pacPoblacion', t))}
          <div>{POBLACIONES.slice(13).map((t) => marca('pacPoblacion', t))}</div>
        </>,
        'papel-poblacion'
      )}

      <p className="papel-nota linea">{UNA_OPCION}</p>
      {grupo(
        'tipoPeticion',
        'Tipo de solicitud',
        <>
          <b>Seleccione:</b>
          {TIPOS.map((t) => marca('tipoPeticion', t.value))}
        </>,
        'papel-opciones papel-tipos'
      )}

      <h2>2. DESCRIPCIÓN DE LA PETICIÓN, QUEJA, RECLAMO, SUGERENCIA O FELICITACIÓN</h2>
      <div className={`papel-renglones ${faltan.has('descripcionPeticion') ? 'mal' : ''}`} data-campo="descripcionPeticion">
        <textarea
          id="descripcionPeticion"
          aria-label="Descripción"
          rows={8}
          placeholder="Clic aquí para escribir lo que dice la hoja"
          value={datos.descripcionPeticion}
          onChange={form.onChange}
          name="descripcionPeticion"
        />
      </div>

      {grupo(
        'medioRespuesta',
        'Forma en la que desea recibir la respuesta',
        <>
          <p className="papel-nota linea">Forma en la que desea recibir la respuesta a su petición. {UNA_OPCION}</p>
          <div className={`papel-medio domicilio ${datos.medioRespuesta === 'A' ? 'elegido' : ''}`}>
            {marca('medioRespuesta', 'A', <b>A- Domicilio</b>)}
            {texto('respDireccion', <b>Dirección Completa</b>, { alEscribir: elegir('A') })}
            {texto('respBarrio', <b>Barrio y/o vereda</b>, { alEscribir: elegir('A') })}
            {texto('respMunicipio', <b>Municipio</b>, { alEscribir: elegir('A') })}
          </div>
          <div className={`papel-medio ${datos.medioRespuesta === 'B' ? 'elegido' : ''}`}>
            {marca('medioRespuesta', 'B', <b>B- Personalmente</b>)}
            <Telefono campo="respTelefono" rotulo="Teléfono" tipo="fijo" form={form} alEscribir={elegir('B')} />
            <Telefono
              campo="respCelular"
              pais="respPaisCel"
              rotulo="N° celular"
              tipo="celular"
              form={form}
              falta={faltan.has('respCelular')}
              alEscribir={elegir('B')}
            />
          </div>
          <div className={`papel-medio uno ${datos.medioRespuesta === 'C' ? 'elegido' : ''}`}>
            {marca('medioRespuesta', 'C', <b>C- Correo Electrónico</b>)}
            {correo('respCorreo', <b>Dirección correo</b>, {
              alEscribir: elegir('C'),
              ayuda: 'Vacío: se usa el e-mail del paciente',
              placeholder: datos.medioRespuesta === 'C' ? datos.pacEmail : undefined
            })}
          </div>
        </>,
        'papel-respuesta'
      )}

      <div className="papel-renglones observaciones">
        <label htmlFor="observaciones">Observaciones</label>
        <textarea id="observaciones" name="observaciones" rows={3} maxLength={2000} value={datos.observaciones} onChange={form.onChange} />
      </div>

      {!delCorreo && (
        <footer className="papel-firma">
          <CampoFirma id="firma" label="FIRMA" valor={datos.firma} onValor={(v) => setCampo('firma', v)} />
          {texto('firmaDocumento', <b>C.C.</b>, {
            ayuda: 'Se toma del N° T.D del familiar; puede cambiarla',
            inputMode: 'numeric',
            maxLength: 15,
            onChange: form.onTelefono('firmaDocumento')
          })}
        </footer>
      )}
    </section>
  );
}
