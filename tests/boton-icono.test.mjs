import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * El átomo `Boton` recupera el icono que perdieron las acciones de `TarjetaReserva` al unificarse
 * en él: `CALENDARIO` perdió su dibujo y `CANCELAR` el que tenía. El átomo no se monta en Node
 * (React Native, `react-native-svg` y el estado de carga), así que la prueba lee la fuente: lo que
 * se verifica es el contrato que cada archivo declara.
 */
const leerFuente = (ruta) =>
  readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

/** El átomo de texto, que ahora dibuja un icono opcional a la izquierda del título. */
const BOTON = leerFuente('src/components/atoms/Boton.tsx');

/** El botón de icono, que presta su catálogo de trazos al átomo de texto. */
const BOTON_ICONO = leerFuente('src/components/atoms/BotonIcono.tsx');

/** La tarjeta de la reserva próxima, con sus tres acciones. */
const TARJETA = leerFuente('src/features/reservas/components/TarjetaReserva.tsx');

/** Inicio de cada `<Boton … />` de la tarjeta, para leer las props de cada acción por separado. */
const BOTONES_TARJETA = [...TARJETA.matchAll(/<Boton\b[\s\S]*?\/>/g)].map(([boton]) => boton);

/**
 * Devuelve el `<Boton … />` de la tarjeta que dibuja ese título.
 *
 * @param titulo - Título exacto de la acción.
 * @returns El bloque JSX del botón, o `undefined` si la tarjeta no lo dibuja.
 */
const botonConTitulo = (titulo) =>
  BOTONES_TARJETA.find((boton) => boton.includes(`titulo="${titulo}"`));

test('Boton declara un icono opcional y lo dibuja antes del texto', () => {
  assert.match(
    BOTON,
    /icono\?: IconoAccion/,
    'el átomo acepta un icono opcional, del mismo catálogo que BotonIcono',
  );
  assert.match(
    BOTON,
    /import \{[^}]*IconoAccion[^}]*\} from '\.\/BotonIcono'/,
    'el tipo del icono se importa de BotonIcono: un solo catálogo de trazos para los dos botones',
  );
  assert.match(
    BOTON,
    /d=\{TRAZOS\[icono\]\}/,
    'el trazo sale del catálogo compartido, no de un dibujo nuevo',
  );
  assert.match(BOTON, /flexDirection: 'row'/, 'el icono y el texto van en una fila');

  const trazo = BOTON.indexOf('<Path');

  assert.ok(trazo > 0, 'el átomo dibuja el trazo del icono');

  const trasElTrazo = BOTON.slice(trazo);
  const texto = trasElTrazo.indexOf('{titulo}');

  assert.ok(texto > 0, 'el icono acompaña al texto: nunca lo reemplaza');
  assert.doesNotMatch(
    trasElTrazo.slice(0, texto),
    /<ActivityIndicator/,
    'entre el icono y el texto no hay un indicador: son la misma fila',
  );
});

test('el icono del átomo usa el trazo, el tamaño y el color del texto', () => {
  for (const [nombre, fuente] of [
    ['Boton', BOTON],
    ['BotonIcono', BOTON_ICONO],
  ]) {
    assert.match(fuente, /viewBox="0 0 24 24"/, `${nombre} dibuja sobre el lienzo de 24×24`);
    assert.match(fuente, /height=\{18\}/, `${nombre} dibuja el icono a 18 px`);
    assert.match(fuente, /width=\{18\}/, `${nombre} dibuja el icono a 18 px`);
    assert.match(fuente, /strokeWidth=\{1\.8\}/, `${nombre} usa el trazo de 1.8`);
    assert.match(fuente, /strokeLinecap="round"/, `${nombre} redondea el trazo`);
    assert.match(fuente, /strokeLinejoin="round"/, `${nombre} redondea las uniones`);
  }

  assert.doesNotMatch(
    BOTON,
    /stroke=\{colors\.textSecondary\}/,
    'el trazo hereda el color del texto de la variante, no el gris de las filas',
  );
  assert.match(
    BOTON,
    /stroke=\{esPrimario \? colors\.onPrimary : colors\.text\}/,
    'primario y secundario pintan el icono con su propio color de texto',
  );
});

test('IconoAccion incluye el calendario con su propio trazo', () => {
  assert.match(
    BOTON_ICONO,
    /export type IconoAccion =[^;]*'calendario'/,
    'el catálogo suma el icono de calendario',
  );
  assert.match(
    BOTON_ICONO,
    /export const TRAZOS: Record<IconoAccion, string>/,
    'el catálogo de trazos se comparte con el átomo de texto',
  );

  const entrada = BOTON_ICONO.match(/calendario: '([^']+)'/);

  assert.ok(entrada, 'el calendario tiene su trazo');
  assert.ok(entrada[1].length > 0, 'el trazo del calendario no está vacío');
  assert.match(entrada[1], /^M/, 'el trazo del calendario empieza con un movimiento');
});

test('las acciones de la reserva pasan su icono al átomo', () => {
  assert.equal(BOTONES_TARJETA.length, 3, 'la tarjeta dibuja sus tres acciones');
  assert.match(
    botonConTitulo('CALENDARIO') ?? '',
    /icono="calendario"/,
    'CALENDARIO recupera el icono que perdió al unificar el botón',
  );
  assert.match(
    botonConTitulo('CANCELAR') ?? '',
    /icono="cerrar"/,
    'CANCELAR usa el trazo de cerrar, no el del calendario',
  );
  assert.doesNotMatch(
    botonConTitulo('VER DETALLE') ?? '',
    /icono=/,
    'VER DETALLE es la acción principal y pesa por relleno: va sin icono',
  );
});

test('con cargando el indicador sustituye al texto y el icono no queda solo', () => {
  const carga = BOTON.indexOf('{cargando ?');

  assert.ok(carga > 0, 'el átomo distingue el estado de carga');

  // La rama de carga termina en el `) :` que abre la siguiente: hasta ahí sólo puede haber
  // indicador, nunca el dibujo ni el título.
  const ramaCarga = BOTON.slice(carga, BOTON.indexOf(') :', carga));

  assert.match(ramaCarga, /<ActivityIndicator/, 'la carga muestra el indicador');
  assert.doesNotMatch(
    ramaCarga,
    /<Path|<Text/,
    'con cargando el indicador reemplaza la fila completa: el icono nunca se dibuja solo',
  );
});

test('sin la prop, Boton sigue siendo el texto solo', () => {
  const primerTexto = BOTON.indexOf('<Text');

  assert.ok(primerTexto > 0, 'el átomo dibuja su título');
  assert.doesNotMatch(
    BOTON.slice(0, primerTexto),
    /<Svg/,
    'sin icono no se dibuja ningún trazo antes del texto',
  );
  assert.match(BOTON, /disabled=\{noDisponible\}/, 'el botón conserva su estado deshabilitado');
  assert.match(
    BOTON,
    /accessibilityState=\{\{ busy: cargando, disabled: noDisponible \}\}/,
    'el botón conserva su estado accesible de carga y deshabilitado',
  );
});
