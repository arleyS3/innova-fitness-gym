import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { QueryClient } from '@tanstack/react-query';

const MUTACION = 'src/features/progreso/hooks/useRegistrarPeso.ts';
const CONSULTA = 'src/features/progreso/hooks/useProgresoPersonal.ts';
const INICIO = 'src/features/inicio/screens/PantallaInicio.tsx';
const FORMULARIO = 'src/features/progreso/components/FormularioPeso.tsx';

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

/** Clave de caché que declara la consulta que alimenta métricas y tarjeta de peso. */
function claveDeLaConsulta() {
  const declaracion = fuente(CONSULTA).match(
    /claveConsultaProgresoPersonal = (\[[^\]]*\]) as const/,
  );

  assert.ok(declaracion, 'useProgresoPersonal debe declarar claveConsultaProgresoPersonal');

  return literalesDeArreglo(declaracion[1]);
}

/**
 * Clave con la que la mutación de registrar peso invalida la caché.
 * Devuelve `null` cuando invalida sin filtro: eso no declara ninguna clave que comparar.
 */
function claveInvalidada() {
  const texto = fuente(MUTACION);
  const filtro = texto.match(/\.invalidateQueries\(\{ queryKey: (\[[^\]]*\]|[A-Za-z0-9_$.]+) \}\)/);

  if (!filtro) {
    return null;
  }

  if (filtro[1].startsWith('[')) {
    return literalesDeArreglo(filtro[1]);
  }

  assert.equal(
    filtro[1],
    'claveConsultaProgresoPersonal',
    'la mutación debe invalidar la clave exportada por la consulta de progreso',
  );

  return claveDeLaConsulta();
}

test('registrar peso invalida la clave exacta que consume la consulta de progreso', () => {
  const invalidada = claveInvalidada();

  assert.notEqual(
    invalidada,
    null,
    'registrar peso debe invalidar con queryKey la consulta de progreso, no toda la caché',
  );
  assert.deepEqual(invalidada, claveDeLaConsulta());
});

test('la clave invalidada es el prefijo con el que la consulta agrega el usuario', () => {
  const invalidada = claveInvalidada();

  assert.ok(invalidada, 'registrar peso debe declarar la clave invalidada');
  assert.match(
    fuente(CONSULTA),
    /queryKey: usuarioId \? \[\.\.\.claveConsultaProgresoPersonal, usuarioId\] : claveConsultaProgresoPersonal/,
  );
  assert.deepEqual(claveDeLaConsulta().slice(0, invalidada.length), invalidada);
});

test('Inicio muestra el peso actual con la misma clave de caché', () => {
  const texto = fuente(INICIO);

  assert.match(
    texto,
    /import \{ useProgresoPersonal \} from '@\/features\/progreso\/hooks\/useProgresoPersonal'/,
    'Inicio debe mostrar el peso con la consulta de progreso',
  );
  assert.match(texto, /progresoQuery\.data\?\.medicionesPeso/);
  assert.match(texto, /PESO ACTUAL/);
});

test('invalidar esa clave reejecuta la consulta aunque su staleTime sea de cinco minutos', async () => {
  const cliente = new QueryClient();
  const claveMetricas = [...claveDeLaConsulta(), 'usuario-1'];
  let llamadas = 0;
  const opciones = {
    queryKey: claveMetricas,
    queryFn: async () => {
      llamadas += 1;

      return { pesoKg: 70 + llamadas };
    },
    staleTime: CINCO_MINUTOS,
  };

  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 1);

  // Inicio y Progreso comparten la entrada: la segunda lectura sale de caché.
  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 1);

  const invalidada = claveInvalidada();

  assert.ok(invalidada, 'registrar peso debe declarar la clave invalidada');

  await cliente.invalidateQueries({ queryKey: invalidada });
  assert.equal(
    cliente.getQueryState(claveMetricas)?.isInvalidated,
    true,
    'la clave de la mutación debe marcar como inválida la consulta de progreso',
  );

  await cliente.fetchQuery(opciones);
  assert.equal(llamadas, 2, 'invalidar debe volver a pedir el peso, no esperar el staleTime');
});

test('la consulta conserva su staleTime y el formulario sigue limpiando al guardar', () => {
  assert.match(fuente(CONSULTA), /staleTime: 1000 \* 60 \* 5/);

  const formulario = fuente(FORMULARIO);

  assert.match(
    formulario,
    /registrar\.mutate\(resultado\.pesoKg, \{ onError: \(fallo\) => setError\(fallo\.message\), onSuccess: alCerrar,? \}\)/,
  );
  assert.match(formulario, /setError\(''\);/);
  assert.match(formulario, /editable=\{!registrar\.isPending\}/);
});
