/**
 * Smoke de escritura del panel de administración contra el proyecto hospedado.
 *
 * Ejercita las mismas llamadas que hacen los repositorios del panel (PostgREST y RPC) con la
 * sesión real de administración, y borra todo lo que crea. Sirve para responder «¿los CRUD del
 * panel funcionan?» con salida observable, no abriendo formularios.
 *
 * Uso:
 *
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... \
 *     node --experimental-strip-types scripts/smoke-crud-admin.mjs
 *
 * El script se niega a correr contra cualquier URL que no sea el proyecto declarado en
 * HOST_PERMITIDO, para que no se dispare por accidente en otro entorno.
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_SUPABASE = process.env.SUPABASE_URL;
const CLAVE = process.env.SUPABASE_ANON_KEY;
const HOST_PERMITIDO = process.env.HOST_PERMITIDO ?? 'sciccmkewellvaxjkwvy.supabase.co';
const ADMIN = { email: 'innova.admin.demo@gmail.com', password: 'Innova2026!' };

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
const creados = { clases: [], planes: [], sesiones: [], roles: [] };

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

const sesion = await cliente.auth.signInWithPassword(ADMIN);
assert.equal(sesion.error, null, 'la cuenta de administración tiene que poder entrar');
ok('la administración inicia sesión');

try {
  // Clases: alta, lectura, edición y baja.
  const clase = exigir(
    await cliente
      .from('clases')
      .insert({
        activa: true,
        codigo: 'SMOKE-CRUD',
        descripcion: 'Fila del smoke de escritura',
        intensidad: 'media',
        kcal_estimadas: 300,
        nombre: 'Smoke CRUD',
      })
      .select('id')
      .single(),
    'alta de clase',
  );
  creados.clases.push(clase.id);
  ok('clase creada');

  const leidas = exigir(
    await cliente.from('clases').select('id, nombre').eq('codigo', 'SMOKE-CRUD'),
    'lectura de clases',
  );
  assert.equal(leidas.length, 1);
  ok('clase leída');

  exigir(
    await cliente.from('clases').update({ nombre: 'Smoke CRUD editado' }).eq('id', clase.id),
    'edición de clase',
  );
  const editada = exigir(
    await cliente.from('clases').select('nombre').eq('id', clase.id).single(),
    'relectura de clase',
  );
  assert.equal(editada.nombre, 'Smoke CRUD editado');
  ok('clase editada');

  // Planes: alta con beneficios, edición de precio, baja.
  const plan = exigir(
    await cliente
      .from('planes_membresia')
      .insert({
        activo: true,
        beneficios: ['Beneficio del smoke'],
        codigo: 'SMOKE-PLAN',
        nombre: 'Smoke Plan',
        periodo_meses: 1,
        precio: 50,
      })
      .select('id')
      .single(),
    'alta de plan',
  );
  creados.planes.push(plan.id);
  ok('plan creado');

  exigir(
    await cliente.from('planes_membresia').update({ precio: 55 }).eq('id', plan.id),
    'edición de plan',
  );
  const planEditado = exigir(
    await cliente.from('planes_membresia').select('precio').eq('id', plan.id).single(),
    'relectura de plan',
  );
  assert.equal(Number(planEditado.precio), 55);
  ok('plan editado');

  // Sesiones: programar, cambiar cupo y cancelar.
  const inicio = new Date();
  inicio.setDate(inicio.getDate() + 3);
  inicio.setHours(9, 0, 0, 0);
  const fin = new Date(inicio.getTime() + 60 * 60 * 1000);
  const instructor = exigir(
    await cliente.rpc('listar_instructores'),
    'listar instructores',
  );
  assert.ok(instructor.length > 0, 'tiene que haber instructores para programar');

  const sesionClase = exigir(
    await cliente
      .from('sesiones_clase')
      .insert({
        clase_id: clase.id,
        cupo: 10,
        fin: fin.toISOString(),
        inicio: inicio.toISOString(),
        instructor_id: instructor[0].user_id,
        sala: 'Sala Smoke',
      })
      .select('id')
      .single(),
    'programar sesión',
  );
  creados.sesiones.push(sesionClase.id);
  ok('sesión programada');

  exigir(
    await cliente.from('sesiones_clase').update({ cupo: 14 }).eq('id', sesionClase.id),
    'edición de sesión',
  );
  const sesionEditada = exigir(
    await cliente.from('sesiones_clase').select('cupo').eq('id', sesionClase.id).single(),
    'relectura de sesión',
  );
  assert.equal(sesionEditada.cupo, 14);
  ok('sesión editada (cupo)');

  // Roles: alta copiando capacidades, encendido y apagado, baja.
  exigir(
    await cliente.from('roles').insert({ id: 'smoke_rol', nombre: 'Smoke Rol' }),
    'alta de rol',
  );
  creados.roles.push('smoke_rol');
  ok('rol creado');

  const deStaff = exigir(
    await cliente.from('rol_capacidad').select('capacidad').eq('rol', 'staff'),
    'leer capacidades de recepción',
  );
  exigir(
    await cliente
      .from('rol_capacidad')
      .insert(deStaff.map((fila) => ({ capacidad: fila.capacidad, rol: 'smoke_rol' }))),
    'copiar capacidades',
  );
  ok('capacidades copiadas al rol nuevo');

  exigir(
    await cliente
      .from('rol_capacidad')
      .delete()
      .eq('rol', 'smoke_rol')
      .eq('capacidad', 'programar_sesiones'),
    'apagar capacidad',
  );
  const restantes = exigir(
    await cliente.from('rol_capacidad').select('capacidad').eq('rol', 'smoke_rol'),
    'releer matriz',
  );
  assert.equal(restantes.length, deStaff.length - 1);
  ok('capacidad apagada sin borrar el resto');

  // Consultas de lectura del panel que dependen de permisos.
  const personas = exigir(await cliente.rpc('listar_personas'), 'listar personas');
  assert.ok(personas.length >= 3);
  ok('lista de personas');

  const socios = exigir(
    await cliente.rpc('listar_socios_membresia', { p_desde: 0, p_limite: 5 }),
    'listar socios',
  );
  assert.ok(Array.isArray(socios));
  ok('socios paginados');

  const resumen = exigir(await cliente.rpc('resumen_ingresos'), 'resumen de ingresos');
  assert.ok(Array.isArray(resumen));
  ok('resumen de ingresos');

  const misCapacidades = exigir(await cliente.rpc('mis_capacidades'), 'capacidades propias');
  assert.equal(misCapacidades.length, 13);
  ok('la sesión lee sus trece capacidades');
} finally {
  // La limpieza no depende de que todo haya salido bien.
  await cliente.from('sesiones_clase').delete().in('id', creados.sesiones);
  await cliente.from('clases').delete().in('id', creados.clases);
  await cliente.from('planes_membresia').delete().in('id', creados.planes);
  await cliente.from('roles').delete().in('id', creados.roles);
  console.log('ok — limpieza ejecutada');
}

console.log(`\nSmoke de CRUD del panel: ${total} comprobaciones en verde.`);
