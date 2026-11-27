import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { QueryClient } from '@tanstack/react-query';

import { contarConsultasDeRoles, definirRoles, simularCuenta } from './ayudas/supabaseDePrueba.mjs';

/**
 * Los hooks viven en `.ts` con el alias `@/` y con imports sin extensión, así que Node necesita
 * resolverlos como lo hace el empaquetador. Además se cambian los dos módulos que no se pueden
 * interpretar fuera de la aplicación: el cliente de Supabase (red) y `expo-router` (React Native).
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlSupabaseDePrueba = new URL('./ayudas/supabaseDePrueba.mjs', import.meta.url).href;
const urlRouterDePrueba = new URL('./ayudas/expoRouterDePrueba.mjs', import.meta.url).href;

/** Módulos que se sustituyen por un doble en las pruebas. */
const dobles = new Map([
  ['@/services/supabaseClient', urlSupabaseDePrueba],
  ['expo-router', urlRouterDePrueba],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param {string} base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')];

  return candidatos.find((candidato) => existsSync(candidato)) ?? null;
}

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const doble = dobles.get(especificador);

    if (doble) {
      return { shortCircuit: true, url: doble };
    }

    const base = especificador.startsWith('@/')
      ? path.join(raizFuentes, especificador.slice(2))
      : especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
        ? path.resolve(path.dirname(fileURLToPath(contexto.parentURL)), especificador)
        : null;
    const archivo = base ? archivoDeModulo(base) : null;

    return archivo
      ? siguiente(pathToFileURL(archivo).href, contexto)
      : siguiente(especificador, contexto);
  },
});

const { claveRolesDeCuenta, opcionesRolesPersonales } =
  await import('../src/features/administracion/hooks/useRolesPersonales.ts');
const { cerrarSesionLocal } =
  await import('../src/features/autenticacion/hooks/useCerrarSesion.ts');

const CUENTA_COACH = 'cuenta-del-coach';
const CUENTA_STAFF = 'cuenta-de-recepcion';

/** Cliente de consultas nuevo, igual al de la aplicación pero sin reintentos. */
function crearClienteDeConsultas() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

/**
 * Router de mentira que anota a dónde se pidió ir.
 *
 * @returns El router y la lista de destinos visitados.
 */
function crearRouterDePrueba() {
  const destinos = [];

  return { destinos, router: { replace: (destino) => destinos.push(destino) } };
}

test('los roles del coach no sobreviven a un cambio de cuenta en el mismo dispositivo', async () => {
  definirRoles(CUENTA_COACH, ['coach']);
  definirRoles(CUENTA_STAFF, ['staff']);

  const clienteConsultas = crearClienteDeConsultas();
  const consultasPrevias = contarConsultasDeRoles();

  // Primero entra el coach y su consulta de roles queda fresca en la caché.
  simularCuenta(CUENTA_COACH);
  const rolesDelCoach = await clienteConsultas.fetchQuery(
    opcionesRolesPersonales(CUENTA_COACH, true),
  );

  assert.deepEqual(rolesDelCoach, ['coach']);
  assert.equal(contarConsultasDeRoles(), consultasPrevias + 1);

  // Cerrar sesión se lleva todo lo de la cuenta que se fue y vuelve al inicio de sesión.
  const { destinos, router } = crearRouterDePrueba();
  cerrarSesionLocal(clienteConsultas, router);

  assert.deepEqual(destinos, ['/iniciar-sesion'], 'el cierre de sesión sigue navegando igual');

  assert.deepEqual(
    clienteConsultas.getQueryCache().getAll(),
    [],
    'cerrar sesión no puede dejar consultas de la cuenta anterior',
  );

  // Recepción entra en el mismo teléfono dentro del minuto de `staleTime`.
  simularCuenta(CUENTA_STAFF);
  const rolesDelStaff = await clienteConsultas.fetchQuery(
    opcionesRolesPersonales(CUENTA_STAFF, true),
  );

  assert.deepEqual(rolesDelStaff, ['staff']);
  assert.equal(
    contarConsultasDeRoles(),
    consultasPrevias + 2,
    'los roles de la cuenta nueva se vuelven a preguntar en vez de reusar los del coach',
  );
});

test('dos cuentas nunca comparten la entrada de roles aunque nadie vacíe la caché', async () => {
  definirRoles(CUENTA_COACH, ['coach']);
  definirRoles(CUENTA_STAFF, ['staff']);

  const clienteConsultas = crearClienteDeConsultas();

  simularCuenta(CUENTA_COACH);
  await clienteConsultas.prefetchQuery(opcionesRolesPersonales(CUENTA_COACH, true));

  simularCuenta(CUENTA_STAFF);
  const rolesDelStaff = await clienteConsultas.fetchQuery(
    opcionesRolesPersonales(CUENTA_STAFF, true),
  );

  assert.notDeepEqual(claveRolesDeCuenta(CUENTA_COACH), claveRolesDeCuenta(CUENTA_STAFF));
  assert.deepEqual(rolesDelStaff, ['staff']);
  assert.deepEqual(clienteConsultas.getQueryData(claveRolesDeCuenta(CUENTA_COACH)), ['coach']);
});

test('la consulta de roles conserva lo que ya hacía sin sesión', async () => {
  const clienteConsultas = crearClienteDeConsultas();
  const consultasPrevias = contarConsultasDeRoles();

  simularCuenta(null);
  const rolesSinSesion = await clienteConsultas.fetchQuery(opcionesRolesPersonales(null, true));

  assert.deepEqual(rolesSinSesion, []);
  assert.equal(contarConsultasDeRoles(), consultasPrevias, 'sin sesión no se consulta la tabla');
  assert.equal(opcionesRolesPersonales(null, false).enabled, false);
  assert.equal(opcionesRolesPersonales(null, true).staleTime, 60_000);
});
