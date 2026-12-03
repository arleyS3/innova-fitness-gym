import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { transformSync } from 'esbuild';

/**
 * Confirmaciones de las acciones destructivas del panel (T1 y T2).
 *
 * Las dos pantallas de esta tanda dependen de React Native y no hay arnés de render, así que la
 * prueba lee el archivo y verifica la estructura con la convención de `tests/carga-panel.test.mjs`:
 * normaliza los espacios y busca las piezas. El hook compartido se ejecuta de verdad con los
 * dobles de `tests/ayudas`, igual que `tests/acciones-icono.test.mjs`.
 */
const urlReactDePrueba = new URL('./ayudas/reactDePrueba.mjs', import.meta.url).href;
const urlHook = new URL(
  '../src/features/administracion/hooks/useConfirmacionPanel.ts',
  import.meta.url,
).href;

registerHooks({
  resolve(especificador, contexto, siguiente) {
    // El hook usa `useState` y se invoca como una pasada de render, sin montar React.
    if (especificador === 'react' && contexto.parentURL?.endsWith(urlHook)) {
      return { shortCircuit: true, url: urlReactDePrueba };
    }

    return siguiente(especificador, contexto);
  },
  load(url, contexto, siguiente) {
    if (!url.endsWith('.ts') && !url.endsWith('.tsx')) {
      return siguiente(url, contexto);
    }

    const fuente = readFileSync(fileURLToPath(url), 'utf8');
    const { code } = transformSync(fuente, {
      format: 'esm',
      jsx: 'automatic',
      loader: url.endsWith('.tsx') ? 'tsx' : 'ts',
    });

    return { format: 'module', shortCircuit: true, source: code };
  },
});

const { reiniciarEstadoDePrueba, renderizar } = await import(urlReactDePrueba);

/** Módulo del hook, cargado una sola vez y recién cuando una prueba lo necesita. */
let moduloHook = null;

/**
 * Carga el hook compartido de confirmación.
 *
 * @returns El módulo con `useConfirmacionPanel`.
 */
async function cargarHook() {
  moduloHook ??= await import(urlHook);

  return moduloHook;
}

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Lee un archivo del repositorio.
 *
 * @param ruta - Ruta relativa a la raíz del repositorio.
 * @returns El contenido del archivo.
 */
function leer(ruta) {
  return readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
}

/** Pantalla de coaches: T1. */
const COACHES = sinEspacios(
  leer('src/features/administracion/screens/PantallaCoachesAdministracion.tsx'),
);

/** Pantalla del equipo: T2. */
const EQUIPO = sinEspacios(leer('src/features/administracion/screens/PantallaEquipo.tsx'));

/** Pantalla de agenda: T3. */
const AGENDA = sinEspacios(
  leer('src/features/administracion/screens/PantallaAgendaAdministracion.tsx'),
);

/** Alta de sesiones: es otra pantalla desde que el formulario salió de la agenda. */
const ALTA = sinEspacios(leer('src/features/administracion/screens/PantallaProgramarSesion.tsx'));

/** Tabla semanal de la agenda: dibuja la fila y su menú de acciones. */
const TABLA_AGENDA = sinEspacios(
  leer('src/features/administracion/components/AgendaSemanaTabla.tsx'),
);

/** Pantalla de roles y permisos: T4. */
const ROLES = sinEspacios(leer('src/features/administracion/screens/PantallaRolesPermisos.tsx'));

/**
 * Recorta el trozo de fuente que va de una marca a otra.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param desde - Marca inicial, incluida.
 * @param hasta - Marca final, excluida.
 * @returns El trozo de fuente.
 */
function seccion(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);
  assert.notEqual(inicio, -1, `no se encontró «${desde}» en la pantalla`);

  const fin = fuente.indexOf(hasta, inicio + desde.length);
  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}» en la pantalla`);

  return fuente.slice(inicio, fin);
}

/**
 * Cuenta cuántas veces aparece un patrón.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param patron - Expresión regular con la bandera global.
 * @returns La cantidad de apariciones.
 */
function contar(fuente, patron) {
  return [...fuente.matchAll(patron)].length;
}

/**
 * Extrae el único `<ModalDialogo … />` de una pantalla.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @returns La etiqueta completa del diálogo.
 */
function dialogo(fuente) {
  const etiqueta = fuente.match(/<ModalDialogo[\s\S]*?\/>/)?.[0] ?? '';

  assert.ok(etiqueta, 'la pantalla no dibuja el diálogo del sistema');

  return etiqueta;
}

/**
 * Exige que la pantalla consuma el hook compartido de confirmación.
 *
 * @param fuente - Archivo con los espacios colapsados.
 */
function exigirHookDeConfirmacion(fuente) {
  assert.match(
    fuente,
    /from '\.\.\/hooks\/useConfirmacionPanel'/,
    'la confirmación se resuelve con el hook compartido del panel',
  );
}

/**
 * Exige que la pantalla consuma `ModalDialogo` del design system.
 *
 * @param fuente - Archivo con los espacios colapsados.
 */
function exigirModalDialogoImportado(fuente) {
  assert.match(
    fuente,
    /import \{ ModalDialogo \} from '@\/components\/organisms\/ModalDialogo';/,
    'la pantalla tiene que usar el diálogo del design system, no un modal nuevo',
  );
}

/** Monta el hook como una pasada de render y devuelve la vista de cada pasada. */
async function montarHook(ejecutar) {
  const { useConfirmacionPanel } = await cargarHook();

  reiniciarEstadoDePrueba();

  return {
    dibujar: () => renderizar(() => useConfirmacionPanel(ejecutar), {}),
  };
}

test('T1: la fila de coaches ya no desactiva de un toque', () => {
  exigirModalDialogoImportado(COACHES);
  exigirHookDeConfirmacion(COACHES);

  // Un solo diálogo, en la raíz de la pantalla y después de la lista: nunca uno por fila.
  assert.equal(contar(COACHES, /<ModalDialogo\b/g), 1, 'la pantalla dibuja un único diálogo');
  assert.ok(
    COACHES.indexOf('<ModalDialogo') > COACHES.indexOf('{coaches.data?.map('),
    'el diálogo vive en la raíz de la pantalla, no adentro de la fila',
  );

  const botonDeFila =
    COACHES.match(
      /<Pressable accessibilityLabel=\{`\$\{coach\.activo \? 'Desactivar' : 'Activar'\} a \$\{coach\.nombre\}`\}[\s\S]*?<\/Pressable>/,
    )?.[0] ?? '';

  assert.ok(botonDeFila, 'la fila del coach conserva su botón de activar o desactivar');
  assert.match(
    botonDeFila,
    /onPress=\{\(\) => confirmacion\.pedir\(coach\)\}/,
    'el botón de la fila abre el diálogo en vez de mutar',
  );
  assert.doesNotMatch(
    botonDeFila,
    /actualizarFicha\.mutate/,
    'el botón de la fila no puede disparar la mutación destructiva de un toque',
  );
  assert.doesNotMatch(
    botonDeFila,
    /BotonIcono/,
    'la acción destructiva conserva texto: nunca un ícono suelto',
  );
});

test('T1: el diálogo de coaches espera la mutación, usa el tono neutro y cierra sin mutar', () => {
  const etiqueta = dialogo(COACHES);

  assert.match(etiqueta, /tono="neutral"/, 'activar o desactivar es reversible: tono neutro');
  assert.match(
    etiqueta,
    /cargando: actualizarFicha\.isPending/,
    'la acción primaria muestra la carga mientras la mutación corre',
  );
  assert.match(
    etiqueta,
    /alPresionar: confirmacion\.confirmar/,
    'la acción primaria confirma la acción pendiente',
  );
  assert.match(etiqueta, /alCerrar=\{confirmacion\.cerrar\}/, 'cerrar con fondo o atrás no muta');
  assert.match(etiqueta, /titulo: 'VOLVER', variante: 'secundario'/, 'la salida es secundaria');
  assert.match(
    etiqueta,
    /visible=\{confirmacion\.pendiente !== null\}/,
    'el diálogo sigue al estado',
  );
  assert.match(etiqueta, /'SÍ, ACTIVAR'/, 'la acción destructiva conserva su texto');
  assert.match(etiqueta, /'SÍ, DESACTIVAR'/, 'la acción destructiva conserva su texto');
});

test('T1: el estado pendiente de coaches se limpia cuando la mutación tiene éxito', () => {
  const bloque = seccion(
    COACHES,
    'const confirmacion = useConfirmacionPanel',
    'const abrirEdicion',
  );

  assert.match(
    bloque,
    /onSuccess: \(\) => \{.*?completar\(\);/,
    'el éxito de la mutación descarta la acción pendiente',
  );
});

test('T2: quitar del equipo pasa por el diálogo y editar abre su modal', () => {
  exigirModalDialogoImportado(EQUIPO);
  exigirHookDeConfirmacion(EQUIPO);

  assert.equal(contar(EQUIPO, /<ModalDialogo\b/g), 1, 'la pantalla dibuja un único diálogo');

  const bloque = seccion(EQUIPO, 'const quitarEquipo = useConfirmacionPanel', 'const accionesDe');

  // Quitar del equipo corre solo desde la acción confirmada.
  assert.equal(
    contar(EQUIPO, /baja\.mutate\(/g),
    1,
    'la mutación que quita del equipo se llama una sola vez',
  );
  assert.match(
    bloque,
    /baja\.mutate\(/,
    'la mutación que quita del equipo vive en la acción confirmada',
  );
  assert.match(
    EQUIPO,
    /alPresionar: \(\) => quitarEquipo\.pedir\(persona\)/,
    'quitar del equipo abre el diálogo con la persona de la fila',
  );

  // Editar no toca la base desde la fila: abre el modal, que guarda al confirmar.
  assert.match(
    EQUIPO,
    /\{ etiqueta: 'Editar', icono: 'editar', alPresionar: \(\) => abrirEdicion\(persona\) \}/,
    'editar abre el modal de esa persona',
  );
  assert.match(EQUIPO, /<EquipoEdicionModal/, 'la edición vive en su modal');
  assert.equal(
    contar(EQUIPO, /reemplazar\.mutate\(/g),
    1,
    'los roles se guardan una sola vez, desde el modal',
  );
});

test('T2: el diálogo del equipo espera la mutación, usa el tono neutro y cierra sin mutar', () => {
  const etiqueta = dialogo(EQUIPO);

  assert.match(etiqueta, /tono="neutral"/, 'quitar del equipo es reversible: tono neutro');
  assert.match(
    etiqueta,
    /cargando: baja\.isPending/,
    'la acción primaria muestra la carga mientras la mutación corre',
  );
  assert.match(
    etiqueta,
    /alPresionar: quitarEquipo\.confirmar/,
    'la acción primaria confirma la acción pendiente',
  );
  assert.match(etiqueta, /alCerrar=\{quitarEquipo\.cerrar\}/, 'cerrar con fondo o atrás no muta');
  assert.match(etiqueta, /titulo: 'VOLVER', variante: 'secundario'/, 'la salida es secundaria');
  assert.match(
    etiqueta,
    /visible=\{quitarEquipo\.pendiente !== null\}/,
    'el diálogo sigue al estado',
  );
  assert.match(etiqueta, /'SÍ, QUITAR DEL EQUIPO'/, 'la acción destructiva conserva su texto');
  assert.doesNotMatch(etiqueta, /BotonIcono/, 'la acción destructiva nunca es un ícono suelto');
});

test('T2: el estado pendiente del equipo se limpia cuando la mutación tiene éxito', () => {
  const bloque = seccion(EQUIPO, 'const quitarEquipo = useConfirmacionPanel', 'const accionesDe');

  assert.match(
    bloque,
    /onSuccess: \(\) => \{.*?completar\(\);/,
    'el éxito de la mutación descarta la acción pendiente',
  );
});

test('T3: cancelar una sesión de la agenda pasa por el diálogo y no por la fila', () => {
  exigirModalDialogoImportado(AGENDA);

  assert.equal(contar(AGENDA, /<ModalDialogo\b/g), 1, 'la pantalla dibuja un único diálogo');
  assert.ok(
    AGENDA.indexOf('<ModalDialogo') > AGENDA.indexOf('<AgendaSemanaTabla'),
    'el diálogo vive en la raíz de la pantalla, no adentro de la tabla',
  );
  assert.match(
    AGENDA,
    /const \[sesionACancelar, setSesionACancelar\] = useState<SesionAgenda \| null>\(null\);/,
    'el diálogo guarda la sesión entera: el mensaje nombra clase, día y hora',
  );

  // La confirmación inline de la fila desaparece: ni estado `confirmando` ni «Confirmar»/«Volver».
  assert.doesNotMatch(AGENDA, /confirmando/, 'el estado de la confirmación inline ya no existe');
  assert.doesNotMatch(AGENDA, />Confirmar</, 'la fila ya no dibuja su propio «Confirmar»');

  const accionDeFila = TABLA_AGENDA.match(/etiqueta: 'Cancelar sesión',[\s\S]{0,240}?\}\)/)?.[0];

  assert.ok(accionDeFila, 'la fila de la sesión conserva su acción de cancelar, con texto');
  assert.match(
    accionDeFila,
    /etiquetaAccesible: `Cancelar la sesión de \$\{sesion\.claseNombre\}`/,
    'la acción conserva el nombre accesible que dice qué sesión elimina',
  );
  assert.match(
    accionDeFila,
    /alPresionar: \(\) => alCancelar\(sesion\)/,
    'la acción de la fila pide el diálogo en vez de mutar',
  );
  assert.doesNotMatch(
    accionDeFila,
    /cancelarSesion\.mutate/,
    'la fila no puede cancelar la sesión de un toque',
  );
  assert.equal(
    contar(AGENDA, /cancelarSesion\.mutate\(/g),
    1,
    'la cancelación de la sesión se llama una sola vez, desde la acción confirmada',
  );
});

test('T3: el diálogo de la agenda espera la mutación, usa el tono de error y cierra sin mutar', () => {
  const etiqueta = dialogo(AGENDA);

  assert.match(
    etiqueta,
    /tono="error"/,
    'cancelar una sesión con reservas tomadas es irreversible: tono de error',
  );
  assert.match(
    etiqueta,
    /cargando: cancelarSesion\.isPending/,
    'la acción primaria muestra la carga mientras la mutación corre',
  );
  assert.match(
    etiqueta,
    /alPresionar: confirmarCancelacion/,
    'la acción primaria confirma la cancelación pendiente',
  );
  assert.match(etiqueta, /alCerrar=\{cerrarCancelacion\}/, 'cerrar con fondo o atrás no muta');
  assert.match(etiqueta, /titulo: 'VOLVER', variante: 'secundario'/, 'la salida es secundaria');
  assert.match(etiqueta, /visible=\{sesionACancelar !== null\}/, 'el diálogo sigue al estado');
  assert.match(
    etiqueta,
    /titulo: 'SÍ, CANCELAR SESIÓN'/,
    'la acción destructiva conserva su texto',
  );
  assert.doesNotMatch(etiqueta, /BotonIcono/, 'la acción destructiva nunca es un ícono suelto');

  // El mensaje nombra la clase, el día y la hora de la sesión elegida.
  assert.match(etiqueta, /sesionACancelar\.claseNombre/, 'el mensaje nombra la clase');
  assert.match(
    etiqueta,
    /FORMATO_DIA\.format\(new Date\(sesionACancelar\.inicio\)\)/,
    'el mensaje nombra el día de la sesión',
  );
  assert.match(
    etiqueta,
    /FORMATO_HORA\.format\(new Date\(sesionACancelar\.inicio\)\)/,
    'el mensaje nombra la hora de la sesión',
  );
});

test('T3: el estado de la cancelación de la agenda se limpia al tener éxito', () => {
  const bloque = seccion(AGENDA, 'const confirmarCancelacion', 'return (');

  assert.match(bloque, /cancelarSesion\.mutate\(/, 'confirmar dispara la mutación');
  assert.match(
    bloque,
    /onSuccess: \(\) => \{.*?setSesionACancelar\(null\);/,
    'el éxito de la mutación descarta la sesión pendiente',
  );
  assert.match(
    bloque,
    /if \(sesionACancelar === null \|\| cancelarSesion\.isPending\)/,
    'la acción primaria no se puede repetir mientras corre la mutación',
  );
});

test('T3: cerrar el diálogo de la agenda no muta nada', () => {
  const bloque = seccion(AGENDA, 'const cerrarCancelacion', 'const confirmarCancelacion');

  assert.match(bloque, /setSesionACancelar\(null\)/, 'cerrar limpia la sesión pendiente');
  assert.doesNotMatch(bloque, /mutate\(/, 'cerrar no dispara ninguna mutación');
});

test('T3: PRESERVE: la agenda sigue editando, abriendo cupos y programando sesiones', () => {
  assert.match(
    TABLA_AGENDA,
    /etiquetaAccesible: `Editar la sesión de \$\{sesion\.claseNombre\}`/,
    'editar la sesión sigue en el menú de su fila',
  );
  assert.match(
    TABLA_AGENDA,
    /etiquetaAccesible: `Abrir cupos de la sesión de \$\{sesion\.claseNombre\}`/,
    'abrir cupos sigue en el menú de su fila',
  );
  assert.match(ALTA, /crear\.mutate\(validacion\.valor/, 'programar sigue creando la sesión');
  assert.match(AGENDA, /actualizarSesion\.mutate\(/, 'editar sigue guardando la sesión');
  assert.match(
    seccion(AGENDA, 'const confirmarCancelacion', 'return ('),
    /mensaje: 'No se pudo cancelar la sesión', detalle: error\.message/,
    'el error de la cancelación sigue visible, ahora en el aviso del panel',
  );
});

test('T4: eliminar un rol pasa por el diálogo y no se dispara de un toque', () => {
  exigirModalDialogoImportado(ROLES);

  assert.equal(contar(ROLES, /<ModalDialogo\b/g), 1, 'la pantalla dibuja un único diálogo');
  assert.ok(
    ROLES.indexOf('<ModalDialogo') > ROLES.indexOf('roles.map((rol) => {'),
    'el diálogo vive en la raíz de la pantalla, no adentro de la fila',
  );
  assert.match(
    ROLES,
    /const \[rolAEliminar, setRolAEliminar\] = useState<RolPanel \| null>\(null\);/,
    'el diálogo guarda el rol entero: el mensaje lo nombra y cuenta sus personas',
  );

  const botonDeEliminar = ROLES.match(
    /<Pressable accessibilityLabel=\{`Eliminar \$\{elegido\.nombre\}`\}[\s\S]*?<\/Pressable>/,
  )?.[0];

  assert.ok(botonDeEliminar, 'el detalle del rol conserva su botón de eliminar, con texto');
  assert.match(
    botonDeEliminar,
    /<Text style=\{estilos\.botonSecundarioTexto\}>Eliminar<\/Text>/,
    '«Eliminar» conserva su texto: es la acción destructiva de la fila y ahora abre el diálogo',
  );
  assert.match(
    botonDeEliminar,
    /onPress=\{abrirEliminar\}/,
    'el botón del detalle abre el diálogo en vez de mutar',
  );
  assert.doesNotMatch(
    botonDeEliminar,
    /eliminar\.mutate/,
    'el botón no puede borrar el rol de un toque',
  );
  assert.equal(
    contar(ROLES, /eliminar\.mutate\(/g),
    1,
    'la eliminación del rol se llama una sola vez, desde la acción confirmada',
  );
});

test('T4: el diálogo de roles espera la mutación, usa el tono de error y cierra sin mutar', () => {
  const etiqueta = dialogo(ROLES);

  assert.match(etiqueta, /tono="error"/, 'borrar un rol es irreversible: tono de error');
  assert.match(
    etiqueta,
    /cargando: eliminar\.isPending/,
    'la acción primaria muestra la carga mientras la mutación corre',
  );
  assert.match(
    etiqueta,
    /alPresionar: confirmarEliminacion/,
    'la acción primaria confirma la eliminación pendiente',
  );
  assert.match(etiqueta, /alCerrar=\{cerrarEliminacion\}/, 'cerrar con fondo o atrás no muta');
  assert.match(etiqueta, /titulo: 'VOLVER', variante: 'secundario'/, 'la salida es secundaria');
  assert.match(etiqueta, /visible=\{rolAEliminar !== null\}/, 'el diálogo sigue al estado');
  assert.match(etiqueta, /titulo: 'ELIMINAR ROL'/, 'la acción destructiva conserva su texto');
  assert.doesNotMatch(etiqueta, /BotonIcono/, 'la acción destructiva nunca es un ícono suelto');

  // El mensaje nombra el rol elegido y cuántas personas lo tienen asignado.
  assert.match(etiqueta, /rolAEliminar\.nombre/, 'el mensaje nombra el rol');
  assert.match(etiqueta, /rolAEliminar\.personas/, 'el mensaje cuenta las personas asignadas');
});

test('T4: el estado de la eliminación del rol se limpia al tener éxito', () => {
  const bloque = seccion(ROLES, 'const confirmarEliminacion', 'const abrirRenombrar');

  assert.match(bloque, /eliminar\.mutate\(/, 'confirmar dispara la mutación');
  assert.match(
    bloque,
    /onSuccess: \(\) => \{.*?setRolAEliminar\(null\);/,
    'el éxito de la mutación descarta el rol pendiente',
  );
  assert.match(
    bloque,
    /if \(rolAEliminar === null \|\| eliminar\.isPending\)/,
    'la acción primaria no se puede repetir mientras corre la mutación',
  );
});

test('T4: cerrar el diálogo de roles no muta nada', () => {
  const bloque = seccion(ROLES, 'const cerrarEliminacion', 'const confirmarEliminacion');

  assert.match(bloque, /setRolAEliminar\(null\)/, 'cerrar limpia el rol pendiente');
  assert.doesNotMatch(bloque, /mutate\(/, 'cerrar no dispara ninguna mutación');
});

test('T4: S3: el error de la eliminación del rol se ve en la pantalla', () => {
  assert.match(
    ROLES,
    /const errorVisible = error\?\.message \?\? null;/,
    'el bloque de error de la pantalla muestra el error de carga y no repite el de la mutación',
  );
  assert.match(
    seccion(ROLES, 'const confirmarEliminacion', 'const abrirRenombrar'),
    /mensaje: 'No se pudo eliminar el rol', detalle: fallo\.message/,
    'el rechazo del servidor al borrar se avisa en el aviso del panel',
  );
  assert.match(
    ROLES,
    /<Text style=\{estilos\.textoError\}>\{errorVisible\}<\/Text>/,
    'el bloque de error de la pantalla sigue mostrando su mensaje y su reintento',
  );
  assert.match(ROLES, /onPress=\{\(\) => void recargar\(\)\}/, 'el reintento del bloque sigue ahí');
});

test('T4: PRESERVE: roles sigue creando, renombrando y alternando capacidades', () => {
  assert.match(ROLES, /onPress=\{abrirAlta\}/, 'el alta sigue abriendo su modal');
  assert.match(ROLES, /crear\.mutate\(validacion\.valor/, 'el alta sigue creando el rol');
  assert.match(ROLES, /renombrar\.mutate\(/, 'renombrar sigue guardando el nombre');
  assert.match(ROLES, /alternar\.mutate\(/, 'los interruptores siguen cambiando capacidades');
  assert.match(
    ROLES,
    /disabled=\{\s*!puedeEliminarRol\(\{/,
    'el botón de eliminar sigue bloqueado para roles de sistema o con personas',
  );
});

test('el hook arranca cerrado y se abre con la acción elegida', async () => {
  const { dibujar } = await montarHook(() => {});

  assert.equal(dibujar().pendiente, null, 'sin acción elegida no hay diálogo');

  dibujar().pedir('coach-1');

  assert.equal(dibujar().pendiente, 'coach-1', 'pedir abre el diálogo con la acción elegida');
});

test('confirmar ejecuta la acción pendiente una sola vez', async () => {
  const registro = [];
  const { dibujar } = await montarHook((pendiente, completar) =>
    registro.push({ completar, pendiente }),
  );

  dibujar().confirmar();
  assert.deepEqual(registro, [], 'sin nada pendiente no se ejecuta nada');

  dibujar().pedir('rol:coach');
  dibujar().confirmar();

  assert.deepEqual(
    registro.map((llamada) => llamada.pendiente),
    ['rol:coach'],
    'confirmar corre la acción elegida',
  );
});

test('cerrar descarta la acción pendiente sin mutar', async () => {
  const registro = [];
  const { dibujar } = await montarHook((pendiente) => registro.push(pendiente));

  dibujar().pedir('coach-1');
  dibujar().cerrar();

  assert.equal(dibujar().pendiente, null, 'cerrar limpia el estado pendiente');
  assert.deepEqual(registro, [], 'cerrar no ejecuta la acción');
});

test('completar descarta la acción cuando la mutación termina', async () => {
  const registro = [];
  const { dibujar } = await montarHook((pendiente, completar) =>
    registro.push({ completar, pendiente }),
  );

  dibujar().pedir('coach-1');
  dibujar().confirmar();

  assert.equal(
    dibujar().pendiente,
    'coach-1',
    'mientras corre la mutación el diálogo sigue abierto',
  );

  registro[0].completar();

  assert.equal(dibujar().pendiente, null, 'al terminar, el estado pendiente se limpia');
});

test('S3: si la mutación falla, el mensaje del servidor se ve en el aviso del panel', () => {
  // Coaches: el rechazo del servidor se avisa arriba a la derecha, con su mensaje como detalle.
  assert.match(
    COACHES,
    /mensaje: 'No se pudo cambiar el estado del coach', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor se anuncia con su mensaje como detalle del aviso',
  );
  assert.doesNotMatch(
    COACHES,
    /actualizarFicha\.error/,
    'el mismo error no se repite inline debajo de la cabecera',
  );

  // Equipo: el bloque de error de la pantalla queda para la lectura y no repite las mutaciones.
  assert.match(
    EQUIPO,
    /const errorVisible = error\?\.message \?\? null;/,
    'el bloque de error del equipo muestra el error de lectura y no el de las mutaciones',
  );
  assert.match(
    EQUIPO,
    /mensaje: 'No se pudo quitar del equipo', detalle: fallo\.message,? \}\);/,
    'el rechazo al quitar del equipo se ve en el aviso del panel',
  );
});

test('PRESERVE: el formulario de coaches sigue guardando la ficha y creando cuentas', () => {
  assert.equal(
    contar(COACHES, /actualizarFicha\.mutate\(/g),
    2,
    'la ficha se actualiza desde el formulario y desde la confirmación',
  );

  const edicion = seccion(
    COACHES,
    'if (editando !== null) {',
    'const validacion = validarCoach(formulario);',
  );

  assert.match(edicion, /validarFichaCoach\(formulario\)/, 'la edición sigue validando la ficha');
  assert.match(edicion, /actualizarFicha\.mutate\(/, 'la edición sigue guardando la ficha');
  assert.match(COACHES, /crear\.mutate\(validacion\.valor/, 'el alta sigue creando la cuenta');
  assert.match(
    COACHES,
    /cargando=\{crear\.isPending \|\| actualizarFicha\.isPending\}/,
    'el botón del formulario sigue mostrando la carga',
  );
});

test('PRESERVE: el equipo conserva el alta, la ficha y el guardado de roles', () => {
  assert.match(EQUIPO, /alPresionar=\{abrirAlta\}/, 'el alta sigue abriendo su modal');
  assert.match(EQUIPO, /alta\.mutate\(/, 'el alta sigue creando la cuenta');
  assert.match(EQUIPO, /ficha\.mutate\(/, 'la ficha del coach se sigue guardando');
  assert.match(EQUIPO, /reemplazar\.mutate\(/, 'los roles se siguen guardando desde la pantalla');
  assert.match(
    EQUIPO,
    /guardando=\{reemplazar\.isPending \|\| ficha\.isPending\}/,
    'el modal sigue bloqueado mientras la mutación corre',
  );
});
