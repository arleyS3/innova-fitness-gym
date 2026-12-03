import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MODULOS,
  capacidadesDeRoles,
  moduloDeRuta,
  modulosDelPanel,
  modulosDelPanelConCapacidades,
} from '../src/features/administracion/domain/capacidades.ts';

/**
 * El escaneo de ingreso de recepción se abre desde el panel de gestión en web.
 *
 * La pantalla ya existía en `/recepcion/ingreso` y el servidor ya exigía `registrar_ingreso` para
 * registrar un acceso; lo que faltaba era una entrada desde el panel. La entrada se declara en el
 * modelo de módulos —nunca como un enlace escrito a mano— y la ruta nueva dibuja el mismo
 * componente de escaneo, sin cámara ni lector propios.
 *
 * Como las demás pruebas de pantallas del panel, el contrato se lee en la fuente: el módulo y sus
 * capacidades en el dominio, y la guarda y la navegación en la mesa de trabajo de Hoy.
 */
const RAIZ = new URL('../', import.meta.url);

/** Ruta del escaneo dentro del panel. */
const RUTA_PANEL = '/administracion/ingreso';

/** Ruta de recepción que ya existía y no cambia. */
const RUTA_RECEPCION = '/recepcion/ingreso';

/** Archivo de la ruta del panel. */
const ARCHIVO_PANEL = 'src/app/administracion/ingreso.tsx';

/** Archivo de la ruta de recepción. */
const ARCHIVO_RECEPCION = 'src/app/recepcion/ingreso.tsx';

/** Archivo de la pantalla de escaneo que ambas rutas dibujan. */
const ARCHIVO_ESCANEO = 'src/features/recepcion/screens/PantallaEscanearIngreso.tsx';

/**
 * Lee un archivo del repo con los espacios colapsados, para comparar sin depender del formato.
 *
 * @param ruta - Ruta relativa a la raíz del repo.
 * @returns El contenido del archivo en una sola línea lógica.
 */
function leer(ruta) {
  return readFileSync(new URL(ruta, RAIZ), 'utf8').replace(/\s+/g, ' ');
}

/** Fuente de la mesa de trabajo, donde vive la acción del mostrador. */
const PANTALLA_HOY = leer('src/features/administracion/screens/PantallaHoy.tsx');

/** Fuente de la barra lateral, que tiene que sacar el módulo del modelo. */
const BARRA_LATERAL = leer('src/features/administracion/components/BarraLateralAdministracion.tsx');

/** Fuente del armazón del panel, que resuelve el módulo de cada ruta. */
const ARMAZON = leer('src/app/administracion/_layout.tsx');

test('el escaneo de ingreso es un módulo del panel que abre solo «registrar_ingreso»', () => {
  const modulo = MODULOS.find((candidato) => candidato.id === 'ingreso');

  assert.ok(modulo, 'el modelo de módulos declara el escaneo de ingreso');
  assert.deepEqual(
    [...modulo.capacidades],
    ['registrar_ingreso'],
    'la única capacidad que abre el escaneo es la de registrar ingresos',
  );

  assert.ok(
    modulosDelPanelConCapacidades(['registrar_ingreso']).some(
      (enlace) => enlace.ruta === RUTA_PANEL,
    ),
    'con «registrar_ingreso» el módulo aparece en la navegación',
  );
});

test('sin «registrar_ingreso» el módulo no se ofrece, aunque estén todas las demás', () => {
  const sinIngreso = capacidadesDeRoles(['admin']).filter(
    (capacidad) => capacidad !== 'registrar_ingreso',
  );

  assert.ok(
    sinIngreso.length > 0,
    'la prueba necesita capacidades de administración sin la de registrar ingresos',
  );
  assert.equal(
    modulosDelPanelConCapacidades(sinIngreso).some((enlace) => enlace.ruta === RUTA_PANEL),
    false,
    'sin la capacidad, el escaneo no se lista',
  );
});

test('recepción y administración ven el escaneo en la barra lateral; el coach no', () => {
  for (const rol of ['staff', 'admin']) {
    const rutas = modulosDelPanel([rol]).map((enlace) => enlace.ruta);

    assert.ok(rutas.includes(RUTA_PANEL), `el rol ${rol} tiene el escaneo en su navegación`);
  }

  assert.equal(
    modulosDelPanel(['coach']).some((enlace) => enlace.ruta === RUTA_PANEL),
    false,
    'el coach trabaja en su clase y no ve el escaneo del mostrador',
  );
});

test('la ruta del panel resuelve su módulo y la navegación sale del modelo', () => {
  assert.equal(
    moduloDeRuta(RUTA_PANEL),
    'ingreso',
    'el armazón del panel tiene que reconocer el módulo de la ruta',
  );
  assert.ok(existsSync(new URL(ARCHIVO_PANEL, RAIZ)), 'la ruta del escaneo tiene que existir');
  assert.match(
    ARMAZON,
    /modulosDelPanelConCapacidades\(capacidades\)/,
    'el armazón arma la navegación con el modelo de módulos',
  );
  assert.doesNotMatch(
    ARMAZON,
    new RegExp(RUTA_PANEL),
    'el armazón no escribe el enlace del escaneo a mano',
  );
  assert.doesNotMatch(
    BARRA_LATERAL,
    new RegExp(RUTA_PANEL),
    'la barra lateral no escribe el enlace del escaneo a mano: lo saca del modelo',
  );
});

test('la ruta del panel dibuja el escáner que ya existe y no uno nuevo', () => {
  const panel = leer(ARCHIVO_PANEL);

  assert.ok(existsSync(new URL(ARCHIVO_ESCANEO, RAIZ)), 'la pantalla de escaneo sigue existiendo');
  assert.match(
    panel,
    /import \{ PantallaEscanearIngreso \} from '@\/features\/recepcion';/,
    'la ruta del panel importa la pantalla de escaneo que ya existe',
  );
  assert.match(
    panel,
    /export default PantallaEscanearIngreso;/,
    'la ruta del panel exporta esa misma pantalla',
  );
  assert.doesNotMatch(
    panel,
    /CameraView|useCameraPermissions|useRegistrarAcceso/,
    'la ruta del panel no trae cámara ni lector propios',
  );
});

test('la ruta de recepción sigue apuntando a la misma pantalla de escaneo', () => {
  const recepcion = leer(ARCHIVO_RECEPCION);

  assert.equal(
    recepcion,
    leer(ARCHIVO_PANEL),
    'las dos rutas dibujan el mismo componente: el escaneo no se duplica',
  );
  assert.match(
    recepcion,
    /import \{ PantallaEscanearIngreso \} from '@\/features\/recepcion';/,
    'la ruta de recepción conserva su import',
  );
  assert.match(
    recepcion,
    /export default PantallaEscanearIngreso;/,
    'la ruta de recepción conserva su export',
  );
  assert.equal(
    moduloDeRuta(RUTA_RECEPCION),
    null,
    'el escaneo de recepción no es un módulo del panel: su ruta no cambia de dueño',
  );
});

test('Hoy ofrece la acción de escanear a quien puede registrar ingresos', () => {
  assert.match(
    PANTALLA_HOY,
    /const puedeEscanear = puede\(capacidades, 'registrar_ingreso'\);/,
    'la acción de Hoy se deriva de la capacidad, no de un enlace fijo',
  );
  assert.match(
    PANTALLA_HOY,
    /\{puedeEscanear \? \(/,
    'la acción de Hoy se dibuja solo con «registrar_ingreso»',
  );
  assert.match(
    PANTALLA_HOY,
    /navegacion\.push\('\/administracion\/ingreso'\)/,
    'la acción de Hoy lleva a la ruta del escaneo en el panel',
  );
  assert.match(PANTALLA_HOY, /Registrar ingreso/, 'la acción está rotulada para el mostrador');
  assert.match(
    PANTALLA_HOY,
    /useCapacidadesPropias/,
    'Hoy lee las capacidades vigentes de la cuenta',
  );
});

test('la acción de Hoy suma el escaneo sin tocar la mesa de trabajo', () => {
  assert.match(PANTALLA_HOY, /Cola de hoy/, 'la cola del mostrador sigue en su bloque');
  assert.match(PANTALLA_HOY, /Clases de hoy/, 'las clases del día siguen en su bloque');
  assert.match(PANTALLA_HOY, /Abrir agenda/, 'el pie de las clases conserva su enlace');
  assert.deepEqual(
    PANTALLA_HOY.match(/<Link asChild href="[^"]*">/g) ?? [],
    ['<Link asChild href="/administracion/agenda">'],
    'la acción nueva no anida otro `Link`: navega con el enrutador',
  );
});
