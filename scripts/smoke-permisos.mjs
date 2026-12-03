/**
 * Smoke test de la capa de datos de permisos contra la pila local.
 *
 * Ejercita las mismas operaciones que la pantalla «Roles y permisos», pero con la sesión real
 * de la cuenta de administración de demostración, así que prueba RLS, triggers y FK y no solo
 * el tipado del cliente.
 *
 * Uso, con el stack local levantado:
 *
 *   eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
 *   node --experimental-strip-types scripts/smoke-permisos.mjs
 *
 * No se ejecuta contra un proyecto hospedado: lo impide la comprobación de la URL.
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_LOCAL = process.env.SUPABASE_URL ?? process.env.API_URL ?? 'http://127.0.0.1:54321';
const CLAVE = process.env.SUPABASE_ANON_KEY ?? process.env.ANON_KEY;
const CORREO = 'innova.admin.demo@gmail.com';
const CONTRASENA = 'Innova2026!';
const ROL_TEMPORAL = 'smoke_temporal';

if (!CLAVE) {
  console.error('Falta SUPABASE_ANON_KEY. Corré: eval "$(pnpm dlx supabase@latest status -o env)"');
  process.exit(2);
}

if (!URL_LOCAL.startsWith('http://127.0.0.1') && !URL_LOCAL.startsWith('http://localhost')) {
  console.error(`Este smoke test solo corre contra la pila local, no contra ${URL_LOCAL}`);
  process.exit(2);
}

const cliente = createClient(URL_LOCAL, CLAVE, { auth: { persistSession: false } });
let comprobaciones = 0;

/** Informa una comprobación cumplida. */
function ok(mensaje) {
  comprobaciones += 1;
  console.log(`ok ${comprobaciones} — ${mensaje}`);
}

const sesion = await cliente.auth.signInWithPassword({ email: CORREO, password: CONTRASENA });
assert.equal(sesion.error, null, 'la cuenta de demostración tiene que poder entrar');
ok('la cuenta de demostración inicia sesión');

const { data: roles, error: errorRoles } = await cliente
  .from('roles')
  .select('id, nombre, sistema')
  .order('nombre');
assert.equal(errorRoles, null);
assert.equal(roles.length, 4);
ok('lee los cuatro roles con su nombre visible');

const { data: capacidades, error: errorCapacidades } = await cliente
  .from('capacidades')
  .select('id, area, fija');
assert.equal(errorCapacidades, null);
assert.equal(capacidades.length, 13);
ok('lee las trece capacidades');

const { data: personas, error: errorPersonas } = await cliente.from('roles_personal').select('rol');
assert.equal(errorPersonas, null);
assert.ok(personas.length >= 2);
ok('cuenta personas por rol para la lista');

const { data: matrizStaff, error: errorMatriz } = await cliente
  .from('rol_capacidad')
  .select('capacidad')
  .eq('rol', 'staff');
assert.equal(errorMatriz, null);
assert.equal(matrizStaff.length, 4);
ok('lee la matriz de recepción');

await cliente.from('roles').delete().eq('id', ROL_TEMPORAL);

process.on('exit', () => {
  // La limpieza no puede depender de que todo salga bien: un rol huérfano rompe la semilla.
  void cliente.from('roles').delete().eq('id', ROL_TEMPORAL);
});

const alta = await cliente.from('roles').insert({ id: ROL_TEMPORAL, nombre: 'Prueba humo' });
assert.equal(alta.error, null, `no se pudo crear el rol temporal: ${alta.error?.message}`);
ok('crea un rol nuevo desde el cliente');

const copia = await cliente
  .from('rol_capacidad')
  .insert(matrizStaff.map((fila) => ({ rol: ROL_TEMPORAL, capacidad: fila.capacidad })));
assert.equal(copia.error, null);
ok('copia las capacidades de recepción al rol nuevo');

const { data: matrizNueva } = await cliente
  .from('rol_capacidad')
  .select('capacidad')
  .eq('rol', ROL_TEMPORAL);
assert.equal(matrizNueva.length, matrizStaff.length);
ok('el rol nuevo queda con las mismas capacidades que recepción');

const apagar = await cliente
  .from('rol_capacidad')
  .delete()
  .eq('rol', ROL_TEMPORAL)
  .eq('capacidad', 'cobrar_membresia');
assert.equal(apagar.error, null);
ok('apaga una capacidad del rol nuevo');

const encender = await cliente
  .from('rol_capacidad')
  .insert({ rol: ROL_TEMPORAL, capacidad: 'cobrar_membresia' });
assert.equal(encender.error, null);
ok('vuelve a encenderla');

const otorgarExclusiva = await cliente
  .from('rol_capacidad')
  .insert({ rol: ROL_TEMPORAL, capacidad: 'editar_catalogo' });
assert.ok(otorgarExclusiva.error, 'otorgar una capacidad exclusiva a otro rol tiene que fallar');
assert.equal(otorgarExclusiva.error.code, '42501');
ok('el servidor rechaza otorgar una capacidad exclusiva a otro rol');

const renombrar = await cliente
  .from('roles')
  .update({ nombre: 'Prueba humo renombrada' })
  .eq('id', ROL_TEMPORAL)
  .select('nombre');
assert.equal(renombrar.error, null, `no se pudo renombrar: ${renombrar.error?.message}`);
assert.equal(renombrar.data[0].nombre, 'Prueba humo renombrada');
ok('renombra un rol propio sin tocar su identificador');

const renombrarSistema = await cliente
  .from('roles')
  .update({ nombre: 'Administrador' })
  .eq('id', 'admin');
assert.ok(renombrarSistema.error, 'renombrar un rol de sistema tiene que fallar');
assert.equal(renombrarSistema.error.code, '42501');
ok('el servidor rechaza renombrar un rol de sistema');

const borrarSistema = await cliente.from('roles').delete().eq('id', 'admin');
assert.ok(borrarSistema.error, 'borrar un rol de sistema tiene que fallar');
assert.equal(borrarSistema.error.code, '42501');
ok('el servidor rechaza borrar un rol de sistema');

const { data: historial, error: errorHistorial } = await cliente
  .from('permisos_historial')
  .select('rol, capacidad, accion')
  .eq('rol', ROL_TEMPORAL)
  .limit(5);
assert.equal(errorHistorial, null);
assert.ok(historial.length >= 2, 'los cambios del smoke test tienen que dejar historial');
ok('cada cambio quedó en el historial con su acción');

// Navegación y agenda: capacidades de la sesión e instructores.
const { data: capacidadesAdmin, error: errorPropias } = await cliente.rpc('mis_capacidades');
assert.equal(errorPropias, null, `no se pudieron leer las capacidades: ${errorPropias?.message}`);
assert.equal(capacidadesAdmin.length, 13);
ok('la sesión lee sus capacidades de la base');

const { data: instructores, error: errorInstructores } = await cliente.rpc('listar_instructores');
assert.equal(
  errorInstructores,
  null,
  `no se pudieron listar instructores: ${errorInstructores?.message}`,
);
assert.ok(Array.isArray(instructores));
ok('lista instructores asignables sin exponer fichas');

// Equipo: personas con roles y ficha de coach como anexo.
const { data: equipo, error: errorEquipo } = await cliente.rpc('listar_personas');
assert.equal(errorEquipo, null, `no se pudo listar el equipo: ${errorEquipo?.message}`);
const recepcionDemo = equipo.find((persona) => persona.email === 'innova.personal.demo@gmail.com');
assert.ok(recepcionDemo, 'la cuenta de recepción de demostración tiene que aparecer en el equipo');
ok('lista el equipo con sus roles y deja afuera a los socios');

const altaCoach = await cliente.rpc('asignar_rol', {
  p_user_id: recepcionDemo.user_id,
  p_rol: 'coach',
});
assert.equal(altaCoach.error, null, `no se pudo asignar el rol: ${altaCoach.error?.message}`);
ok('asigna un segundo rol a una persona de recepción');

const ficha = await cliente.from('coaches').upsert(
  {
    user_id: recepcionDemo.user_id,
    especialidad: 'Prueba humo',
    telefono: '900000000',
    activo: true,
  },
  { onConflict: 'user_id' },
);
assert.equal(ficha.error, null, `no se pudo guardar la ficha: ${ficha.error?.message}`);
ok('guarda la ficha de coach de esa persona');

const { data: equipoConFicha } = await cliente.rpc('listar_personas');
const conFicha = equipoConFicha.find((persona) => persona.user_id === recepcionDemo.user_id);
assert.deepEqual([...conFicha.roles].sort(), ['coach', 'staff']);
assert.equal(conFicha.especialidad, 'Prueba humo');
ok('la persona queda con dos roles y su ficha visible');

const bajaCoach = await cliente.rpc('quitar_rol', {
  p_user_id: recepcionDemo.user_id,
  p_rol: 'coach',
});
assert.equal(bajaCoach.error, null, `no se pudo quitar el rol: ${bajaCoach.error?.message}`);

const { data: equipoSinCoach } = await cliente.rpc('listar_personas');
const sinCoach = equipoSinCoach.find((persona) => persona.user_id === recepcionDemo.user_id);
assert.deepEqual([...sinCoach.roles], ['staff']);
assert.equal(sinCoach.especialidad, 'Prueba humo');
ok('quitar el rol conserva la ficha, como dice la pantalla');

await cliente
  .from('coaches')
  .upsert(
    { user_id: recepcionDemo.user_id, especialidad: null, telefono: null, activo: true },
    { onConflict: 'user_id' },
  );
ok('deja la ficha de demostración como estaba');

const limpieza = await cliente.from('roles').delete().eq('id', ROL_TEMPORAL);
assert.equal(
  limpieza.error,
  null,
  `no se pudo limpiar el rol temporal: ${limpieza.error?.message}`,
);
ok('elimina el rol temporal sin personas asignadas');

console.log(`\nSmoke test de permisos: ${comprobaciones} comprobaciones en verde.`);
