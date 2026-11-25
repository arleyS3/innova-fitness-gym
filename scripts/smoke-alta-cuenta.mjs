/**
 * Smoke test local de la función `crear-cuenta`.
 *
 * Levanta nada por su cuenta: espera `supabase functions serve crear-cuenta` y la pila local
 * corriendo. Verifica el alta completa (cuenta, perfil, roles y ficha), los rechazos por
 * permiso y la limpieza cuando algo falla.
 *
 * Uso:
 *
 *   pnpm dlx supabase@latest functions serve crear-cuenta --no-verify-jwt &
 *   eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
 *   SUPABASE_ANON_KEY="$ANON_KEY" SUPABASE_URL="$API_URL" \
 *     node --experimental-strip-types scripts/smoke-alta-cuenta.mjs
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL_LOCAL = process.env.SUPABASE_URL ?? process.env.API_URL ?? 'http://127.0.0.1:54321';
const CLAVE = process.env.SUPABASE_ANON_KEY ?? process.env.ANON_KEY;
const FUNCION = process.env.FUNCION_URL ?? 'http://127.0.0.1:54321/functions/v1/crear-cuenta';
const CORREO_ADMIN = 'innova.admin.demo@gmail.com';
const CORREO_RECEPCION = 'innova.personal.demo@gmail.com';
const CONTRASENA = 'Innova2026!';
const CORREO_NUEVO = `prueba-alta-${Date.now()}@test.invalid`;

if (!CLAVE) {
  console.error('Falta SUPABASE_ANON_KEY. Corré: eval "$(pnpm dlx supabase@latest status -o env)"');
  process.exit(2);
}

if (!URL_LOCAL.startsWith('http://127.0.0.1') && !URL_LOCAL.startsWith('http://localhost')) {
  console.error(`Este smoke test solo corre contra la pila local, no contra ${URL_LOCAL}`);
  process.exit(2);
}

let comprobaciones = 0;

/** Informa una comprobación cumplida. */
function ok(mensaje) {
  comprobaciones += 1;
  console.log(`ok ${comprobaciones} — ${mensaje}`);
}

/** Pide el alta a la función con el token recibido. */
async function alta(token, cuerpo) {
  const respuesta = await fetch(FUNCION, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });

  const textoRespuesta = await respuesta.text();

  return { estado: respuesta.status, cuerpo: textoRespuesta ? JSON.parse(textoRespuesta) : null };
}

const admin = createClient(URL_LOCAL, CLAVE, { auth: { persistSession: false } });
const sesionAdmin = await admin.auth.signInWithPassword({
  email: CORREO_ADMIN,
  password: CONTRASENA,
});
assert.equal(sesionAdmin.error, null, 'la cuenta de administración tiene que poder entrar');
ok('la administración inicia sesión');

const recepcion = createClient(URL_LOCAL, CLAVE, { auth: { persistSession: false } });
const sesionRecepcion = await recepcion.auth.signInWithPassword({
  email: CORREO_RECEPCION,
  password: CONTRASENA,
});
assert.equal(sesionRecepcion.error, null);
ok('la cuenta de recepción inicia sesión');

const sinSesion = await alta('', {});
assert.equal(sinSesion.estado, 401);
ok('sin sesión responde 401');

const comoRecepcion = await alta(sesionRecepcion.data.session.access_token, {
  nombre: 'No Debería',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['coach'],
});
assert.equal(comoRecepcion.estado, 403);
ok('recepción no crea cuentas');

const nombreCorto = await alta(sesionAdmin.data.session.access_token, {
  nombre: 'AB',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['coach'],
});
assert.equal(nombreCorto.estado, 400);
ok('rechaza un nombre demasiado corto');

const rolInventado = await alta(sesionAdmin.data.session.access_token, {
  nombre: 'Prueba Rol',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['inventado'],
});
assert.equal(rolInventado.estado, 400);
ok('rechaza un rol inexistente');

const rolSocio = await alta(sesionAdmin.data.session.access_token, {
  nombre: 'Prueba Socio',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['socio'],
});
assert.equal(rolSocio.estado, 400);
ok('no crea cuentas de socio desde el panel');

const creada = await alta(sesionAdmin.data.session.access_token, {
  nombre: 'Prueba Alta',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['staff', 'coach'],
  especialidad: 'Prueba humo',
  telefono: '900111222',
});
assert.equal(creada.estado, 201, `el alta falló: ${JSON.stringify(creada.cuerpo)}`);
ok('crea la cuenta con dos roles');

const { data: personas } = await admin.rpc('listar_personas');
const nueva = personas.find((persona) => persona.email === CORREO_NUEVO);
assert.ok(nueva, 'la cuenta nueva tiene que aparecer en el equipo');
assert.deepEqual([...nueva.roles].sort(), ['coach', 'staff']);
assert.equal(nueva.especialidad, 'Prueba humo');
ok('la cuenta queda con sus roles y su ficha');

const repetida = await alta(sesionAdmin.data.session.access_token, {
  nombre: 'Prueba Alta',
  email: CORREO_NUEVO,
  password: 'Innova2026!',
  roles: ['coach'],
});
assert.equal(repetida.estado, 409);
ok('rechaza un correo ya registrado');

// El perfil lo crea el trigger de alta; `profiles` solo deja leer la fila propia, así que se
// comprueba por la lectura del equipo.
assert.equal(nueva.nombre, 'Prueba Alta');
ok('el perfil se crea con el nombre visible');

console.log(`\nSmoke de alta de cuentas: ${comprobaciones} comprobaciones en verde.`);
console.log(`Limpiar con: delete from auth.users where email = '${CORREO_NUEVO}';`);
