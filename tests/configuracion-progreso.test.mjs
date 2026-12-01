import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';

const MUTACION = 'src/features/perfil/hooks/useGuardarConfiguracionCuenta.ts';
const CONSULTA = 'src/features/progreso/hooks/useProgresoPersonal.ts';

/** Cinco minutos: el `staleTime` con el que se cachea la consulta de progreso. */
const CINCO_MINUTOS = 1000 * 60 * 5;

/** Lee una fuente y colapsa los espacios para comparar sin depender del formato. */
function fuente(ruta) {
  return readFileSync(ruta, 'utf8').replace(/\s+/g, ' ');
}

/** Convierte `['a', "b"]` en `['a', 'b']` para comparar literales de clave. */
function literalesDeArreglo(arreglo) {
  const literales = [...arreglo.matchAll(/'([^']*)'|"([^"]*)"/g)].map(
    (coincidencia) => coincidencia[1] ?? coincidencia[2],
  );

  assert.ok(literales.length > 0, `la clave debe declarar literales, no ${arreglo}`);

  return literales;
}

/** Clave de caché que declara la consulta que alimenta Progreso. */
function claveDeLaConsulta() {
  const declaracion = fuente(CONSULTA).match(
    /claveConsultaProgresoPersonal = (\[[^\]]*\]) as const/,
  );

  assert.ok(declaracion, 'useProgresoPersonal debe declarar claveConsultaProgresoPersonal');

  return literalesDeArreglo(declaracion[1]);
}

/** Todas las invalidaciones con `queryKey` que hace el hook de configuración. */
function invalidaciones() {
  return [
    ...fuente(MUTACION).matchAll(
      /invalidateQueries\(\{ queryKey: (\[[^\]]*\]|[A-Za-z0-9_$.]+) \}\)/g,
    ),
  ].map((coincidencia) => coincidencia[1]);
}

/**
 * Resuelve la clave de una invalidación: un literal, la clave importada de progreso o una
 * constante local del propio hook (`const CLAVE = [...] as const`).
 */
function claveDe(expresion) {
  if (expresion.startsWith('[')) {
    return literalesDeArreglo(expresion);
  }

  if (expresion === 'claveConsultaProgresoPersonal') {
    return claveDeLaConsulta();
  }

  const nombre = expresion.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const declaracion = fuente(MUTACION).match(
    new RegExp(`const ${nombre} = (\\[[^\\]]*\\])( as const)?;`),
  );

  assert.ok(declaracion, `el hook debe declarar la clave ${expresion} que invalida`);

  return literalesDeArreglo(declaracion[1]);
}

/** Clave de progreso declarada por el propio hook de configuración, si la declara. */
function claveProgresoInvalidada() {
  return (
    invalidaciones().find((expresion) => {
      const clave = claveDe(expresion);

      return clave[0] === claveDeLaConsulta()[0] && clave[1] === claveDeLaConsulta()[1];
    }) ?? null
  );
}

test('guardar la configuración invalida la clave de progreso', () => {
  assert.notEqual(
    claveProgresoInvalidada(),
    null,
    'guardar talla u objetivo debe invalidar la consulta de progreso, no sólo perfil y avisos',
  );
});

test('la clave de progreso se importa del hook de progreso en lugar de repetir el literal', () => {
  const texto = fuente(MUTACION);

  assert.match(
    texto,
    /import \{ claveConsultaProgresoPersonal \} from '@\/features\/progreso\/hooks\/useProgresoPersonal';/,
    'el hook debe importar la clave desde useProgresoPersonal',
  );
  assert.equal(
    claveProgresoInvalidada(),
    'claveConsultaProgresoPersonal',
    'la invalidación debe usar la clave importada, no un arreglo escrito a mano',
  );
  assert.doesNotMatch(
    texto,
    /'progreso'/,
    'el literal de la clave de progreso no debe duplicarse en este hook',
  );
});

test('la clave importada es la misma que usa la consulta de progreso', () => {
  const invalidada = claveProgresoInvalidada();

  assert.notEqual(invalidada, null, 'guardar la configuración debe invalidar la clave de progreso');
  assert.deepEqual(claveDe(invalidada), claveDeLaConsulta());
  assert.match(
    fuente(CONSULTA),
    /queryKey: usuarioId \? \[\.\.\.claveConsultaProgresoPersonal, usuarioId\] : claveConsultaProgresoPersonal/,
  );
});

test('se conservan las invalidaciones de perfil y de la lista de avisos', () => {
  const claves = invalidaciones().map((expresion) => claveDe(expresion));

  assert.deepEqual(claves[0], ['perfil'], 'el nombre visible sigue refrescando Perfil');
  assert.ok(
    claves.some((clave) => clave.length === 1 && clave[0] === 'notificaciones'),
    'las preferencias siguen refrescando la lista de avisos',
  );
});

test('invalidar la clave de progreso reejecuta la consulta aunque su staleTime sea de cinco minutos', async () => {
  const cliente = new QueryClient();
  const claveProgreso = [...claveDeLaConsulta(), 'usuario-1'];
  let llamadas = 0;
  const opciones = {
    queryKey: claveProgreso,
    queryFn: async () => {
      llamadas += 1;

      return { tallaCm: 160 + llamadas };
    },
    staleTime: CINCO_MINUTOS,
  };

  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 1);

  // Cambiar la talla no debe esperar a que venza el staleTime.
  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 1);

  const invalidada = claveProgresoInvalidada();

  assert.notEqual(invalidada, null, 'guardar la configuración debe declarar la clave invalidada');

  await cliente.invalidateQueries({ queryKey: claveDe(invalidada) });
  assert.equal(cliente.getQueryState(claveProgreso)?.isInvalidated, true);

  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 2, 'invalidar debe volver a pedir la talla y el objetivo');
});
