// @ts-nocheck -- código Deno: vive fuera del proyecto TypeScript de Expo (ver tsconfig.json).
// Alta de coaches desde el panel de administración.
//
// Crear una cuenta exige la clave `service_role`, que nunca puede estar en el cliente. Esta
// función recibe el JWT de quien llama, comprueba con ese mismo token que sea administrador y
// solo entonces usa privilegios elevados. Así el panel no necesita secretos y el permiso se
// valida en el servidor.
//
// Despliegue: `supabase functions deploy crear-coach` o por MCP.

import { createClient } from 'npm:@supabase/supabase-js@2';

const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const LARGO_MINIMO_CLAVE = 8;
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Orígenes autorizados; sin la variable se refleja el origen de la petición (desarrollo). */
const ORIGENES_PERMITIDOS = (Deno.env.get('ORIGENES_PERMITIDOS') ?? '')
  .split(',')
  .map((origen) => origen.trim())
  .filter((origen) => origen.length > 0);

type CuerpoAlta = {
  nombre?: unknown;
  email?: unknown;
  password?: unknown;
  especialidad?: unknown;
  telefono?: unknown;
};

/** Devuelve el origen que se puede reflejar en CORS, o cadena vacía. */
function origenPermitido(origen: string | null): string {
  if (!origen) {
    return '';
  }

  return ORIGENES_PERMITIDOS.length === 0 || ORIGENES_PERMITIDOS.includes(origen) ? origen : '';
}

/** Responde JSON reflejando solo el origen autorizado. */
function responder(solicitud: Request, cuerpo: unknown, estado: number): Response {
  const origen = origenPermitido(solicitud.headers.get('Origin'));
  const cabeceras: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };

  if (origen) {
    cabeceras['Access-Control-Allow-Origin'] = origen;
  }

  return new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
}

/** Recorta un valor desconocido y lo devuelve como texto, o cadena vacía. */
function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

Deno.serve(async (solicitud: Request) => {
  if (solicitud.method === 'OPTIONS') {
    return responder(solicitud, null, 204);
  }

  if (solicitud.method !== 'POST') {
    return responder(solicitud, { error: 'Método no permitido' }, 405);
  }

  const url = Deno.env.get('SUPABASE_URL');
  const claveAnonima = Deno.env.get('SUPABASE_ANON_KEY');
  const claveServicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !claveAnonima || !claveServicio) {
    return responder(solicitud, { error: 'Falta configuración del proyecto' }, 500);
  }

  const autorizacion = solicitud.headers.get('Authorization') ?? '';
  const clienteDeQuienLlama = createClient(url, claveAnonima, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });

  // El permiso se comprueba con el token de la persona, no con el de servicio.
  const { data: esAdministrador, error: errorRol } =
    await clienteDeQuienLlama.rpc('es_administrador');

  // Si el rol no se puede resolver, se niega: un error de permisos no es una autorización.
  if (errorRol) {
    console.error('No se pudo comprobar el rol', errorRol.message);
    return responder(solicitud, { error: 'Administración requerida' }, 403);
  }

  if (esAdministrador !== true) {
    return responder(solicitud, { error: 'Administración requerida' }, 403);
  }

  const cuerpo = (await solicitud.json().catch(() => null)) as CuerpoAlta | null;

  if (!cuerpo) {
    return responder(solicitud, { error: 'Cuerpo inválido' }, 400);
  }

  const nombre = texto(cuerpo.nombre);
  const email = texto(cuerpo.email).toLowerCase();
  const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';
  const especialidad = texto(cuerpo.especialidad) || null;
  const telefono = texto(cuerpo.telefono) || null;

  if (nombre.length < LARGO_MINIMO_NOMBRE || nombre.length > LARGO_MAXIMO_NOMBRE) {
    return responder(solicitud, { error: 'El nombre debe tener entre 3 y 80 caracteres' }, 400);
  }

  if (!CORREO_VALIDO.test(email)) {
    return responder(solicitud, { error: 'El correo no es válido' }, 400);
  }

  if (password.length < LARGO_MINIMO_CLAVE) {
    return responder(solicitud, { error: 'La contraseña debe tener al menos 8 caracteres' }, 400);
  }

  const administracion = createClient(url, claveServicio, { auth: { persistSession: false } });

  const { data: creado, error: errorAlta } = await administracion.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: nombre },
  });

  if (errorAlta || !creado.user) {
    return responder(solicitud, { error: errorAlta?.message ?? 'No se pudo crear la cuenta' }, 400);
  }

  const userId = creado.user.id;

  const { error: errorRolNuevo } = await administracion
    .from('roles_personal')
    .insert({ user_id: userId, rol: 'coach' });

  const { error: errorFicha } = await administracion
    .from('coaches')
    .insert({ user_id: userId, especialidad, telefono });

  // Una cuenta sin rol ni ficha no sirve para nada: se deshace el alta completa.
  if (errorRolNuevo || errorFicha) {
    await administracion.auth.admin.deleteUser(userId);
    const detalle = errorRolNuevo?.message ?? errorFicha?.message ?? 'No se pudo guardar la ficha';
    return responder(solicitud, { error: detalle }, 400);
  }

  return responder(solicitud, { userId }, 201);
});
