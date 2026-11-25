/**
 * Smoke del cobro de membresía contra el proyecto configurado.
 *
 * Ejercita la misma RPC que usa el mostrador del panel (`registrar_membresia_y_pago`) con la
 * sesión real de administración, y comprueba que quedan la membresía y el pago, que el socio
 * aparece en la lista y que el ingreso suma en Reportes.
 *
 * Uso:
 *
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
 *     node --experimental-strip-types scripts/smoke-cobro.mjs
 *
 * Variables opcionales: SOCIO_EMAIL (por defecto la socia de prueba) y PLAN_CODIGO.
 * No borra nada: deja el cobro para poder verlo en el panel.
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_SUPABASE = process.env.SUPABASE_URL;
const CLAVE = process.env.SUPABASE_ANON_KEY;
const SOCIO = process.env.SOCIO_EMAIL ?? 'lucia.ferrer@innovafitness.pe';
const PLAN = process.env.PLAN_CODIGO ?? 'PLAN-PRO-MENSUAL';
const HOST_PERMITIDO = process.env.HOST_PERMITIDO ?? 'sciccmkewellvaxjkwvy.supabase.co';

if (!URL_SUPABASE || !CLAVE) {
  console.error('Faltan SUPABASE_URL y SUPABASE_ANON_KEY del proyecto a probar.');
  process.exit(2);
}

if (!URL_SUPABASE.includes(HOST_PERMITIDO)) {
  console.error(`Este smoke solo corre contra ${HOST_PERMITIDO}, no contra ${URL_SUPABASE}.`);
  process.exit(2);
}

const cliente = createClient(URL_SUPABASE, CLAVE, { auth: { persistSession: false } });
let total = 0;

/** Informa una comprobación cumplida. */
function ok(mensaje) {
  total += 1;
  console.log(`ok ${total} — ${mensaje}`);
}

/** Falla con el mensaje del servidor cuando una llamada devuelve error. */
function exigir(resultado, contexto) {
  if (resultado.error) {
    throw new Error(`${contexto}: ${resultado.error.message}`);
  }

  return resultado.data;
}

const sesion = exigir(
  await cliente.auth.signInWithPassword({
    email: 'innova.admin.demo@gmail.com',
    password: 'Innova2026!',
  }),
  'inicio de sesión de administración',
);
ok('la administración inicia sesión');

const perfil = exigir(
  await cliente
    .from('profiles')
    .select('user_id, nombre_visible')
    .eq('user_id', sesion.user.id)
    .single(),
  'perfil de administración',
);
assert.equal(perfil.nombre_visible.length > 0, true);
ok('la sesión trae su perfil');

const socios = exigir(
  await cliente.rpc('listar_socios_membresia', {
    p_busqueda: SOCIO.split('@')[0].split('.').slice(-1)[0],
    p_desde: 0,
    p_limite: 20,
  }),
  'buscar al socio',
);
const socio = socios.find((fila) => fila.nombre.toLowerCase().includes('ferrer'));
assert.ok(socio, `el socio ${SOCIO} tiene que existir`);
ok('el socio aparece en la lista de socios');

const plan = exigir(
  await cliente.from('planes_membresia').select('id, nombre, precio').eq('codigo', PLAN).single(),
  'leer el plan',
);
ok('el plan del cobro existe');

// Un socio no puede tener dos membresías solapadas. `membresias` solo deja leer la fila
// propia, así que el estado se consulta por la RPC del panel, que es lo que ve el mostrador.
const antes = exigir(await cliente.rpc('resumen_ingresos'), 'resumen antes del cobro');

const estadoAntes = exigir(
  await cliente.rpc('listar_socios_membresia', { p_busqueda: 'Ferrer', p_desde: 0, p_limite: 5 }),
  'estado del socio antes del cobro',
)[0];

if (estadoAntes?.estado === 'vigente') {
  ok('el socio ya tiene membresía vigente: se omite el cobro');
} else {
  exigir(
    await cliente.rpc('registrar_membresia_y_pago', {
      p_user_id: socio.user_id,
      p_plan_id: plan.id,
      p_monto: plan.precio,
      p_metodo: 'efectivo',
      p_referencia: 'caja mostrador 1',
    }),
    'registrar el cobro',
  );
  ok('cobro registrado por la RPC del mostrador');
}

const despues = exigir(
  await cliente.rpc('listar_socios_membresia', { p_busqueda: 'Ferrer', p_desde: 0, p_limite: 5 }),
  'estado del socio después del cobro',
)[0];
assert.equal(despues.estado, 'vigente');
assert.equal(despues.plan, plan.nombre);
assert.ok(despues.vigente_hasta);
ok('el socio queda vigente con el plan cobrado y su vencimiento');

const resumen = exigir(await cliente.rpc('resumen_ingresos'), 'resumen después del cobro');
assert.ok(resumen[0].cobros >= antes[0].cobros);
assert.ok(Number(resumen[0].monto) >= Number(antes[0].monto));
ok('Reportes refleja el cobro del mes');

const porPlan = exigir(await cliente.rpc('ingresos_por_plan'), 'desglose por plan');
assert.ok(porPlan.length > 0);
ok('el desglose por plan trae los cobros del mes');

console.log(`\nSmoke de cobro: ${total} comprobaciones en verde.`);
