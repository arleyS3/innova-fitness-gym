// @ts-nocheck -- código Deno: vive fuera del proyecto TypeScript de Expo (ver tsconfig.json).
// Alta de cuentas del equipo desde el panel.
//
// Generaliza `crear-coach`: crear una cuenta exige la clave `service_role`, que nunca puede
// estar en el cliente. Esta función recibe el JWT de quien llama, comprueba con ese mismo token
// que tenga permiso para gestionar el equipo y solo entonces usa privilegios elevados. Hace
// todo en una operación: cuenta, perfil, roles y ficha de coach si corresponde.
//
// Despliegue: `supabase functions deploy crear-cuenta` o por MCP.

import { createClient } from 'npm:@supabase/supabase-js@2';

const LARGO_MINIMO_NOMBRE = 3;
const LARGO_MAXIMO_NOMBRE = 80;
const LARGO_MINIMO_CLAVE = 8;
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAXIMO_ROLES = 4;

/** Roles que no se crean desde el panel: el socio se registra desde la app. */
const ROLES_RESERVADOS = ['socio'];

/** Orígenes autorizados; sin la variable se refleja el origen de la petición (desarrollo). */
const ORIGENES_PERMITIDOS = (Deno.env.get('ORIGENES_PERMITIDOS') ?? '')
  .split(',')
  .map((origen) => origen.trim())
  .filter((origen) => origen.length > 0);

type CuerpoAlta = {
  nombre?: unknown;
  email?: unknown;
  password?: unknown;
  roles?: unknown;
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

  // El preflight responde 204 y un 204 no puede llevar cuerpo: armarlo con JSON lanzaba 500 y
  // el navegador bloqueaba la llamada por CORS.
  const sinCuerpo = estado === 204 || estado === 205 || estado === 304;

  return new Response(sinCuerpo ? null : JSON.stringify(cuerpo), {
    headers: cabeceras,
    status: estado,
  });
}

/** Recorta un valor desconocido y lo devuelve como texto, o cadena vacía. */
function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

/** Normaliza la lista de roles: sin repetidos, sin vacíos. */
function rolesDe(valor: unknown): string[] {
  if (!Array.isArray(valor)) {
    return [];
  }

  const limpios = valor.map((rol) => texto(rol)).filter((rol) => rol.length > 0);

  return Array.from(new Set(limpios));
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

  if (!autorizacion.toLowerCase().startsWith('bearer ')) {
    return responder(solicitud, { error: 'Falta la sesión' }, 401);
  }

  // Con el token de quien llama: la base decide si puede gestionar el equipo.
  const clienteLlamante = createClient(url, claveAnonima, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });

  // Una sola llamada a la base con el JWT de quien llama: devuelve su cuenta y sus
  // capacidades. Así no depende del endpoint de autenticación ni de la clave anónima.
  const { data: identidad, error: errorIdentidad } = await clienteLlamante
    .rpc('quien_soy')
    .maybeSingle();

  if (errorIdentidad || !identidad?.user_id) {
    return responder(solicitud, { error: 'Sesión inválida' }, 401);
  }

  const capacidades: string[] = Array.isArray(identidad.capacidades) ? identidad.capacidades : [];
  const puedeEquipo = capacidades.includes('gestionar_equipo');
  const puedePermisos = capacidades.includes('gestionar_permisos');
  const sesion = { user: { id: identidad.user_id } };

  if (!puedeEquipo) {
    return responder(solicitud, { error: 'Permiso para gestionar el equipo requerido' }, 403);
  }

  let cuerpo: CuerpoAlta;

  try {
    cuerpo = await solicitud.json();
  } catch {
    return responder(solicitud, { error: 'Cuerpo inválido' }, 400);
  }

  const nombre = texto(cuerpo.nombre);
  const email = texto(cuerpo.email).toLowerCase();
  const password = typeof cuerpo.password === 'string' ? cuerpo.password : '';
  const roles = rolesDe(cuerpo.roles);
  const especialidad = texto(cuerpo.especialidad);
  const telefono = texto(cuerpo.telefono);

  if (nombre.length < LARGO_MINIMO_NOMBRE || nombre.length > LARGO_MAXIMO_NOMBRE) {
    return responder(solicitud, { error: 'El nombre debe tener entre 3 y 80 caracteres' }, 400);
  }

  if (!CORREO_VALIDO.test(email)) {
    return responder(solicitud, { error: 'El correo no es válido' }, 400);
  }

  if (password.length < LARGO_MINIMO_CLAVE) {
    return responder(solicitud, { error: 'La contraseña necesita al menos 8 caracteres' }, 400);
  }

  if (roles.length === 0 || roles.length > MAXIMO_ROLES) {
    return responder(solicitud, { error: 'Elegí entre uno y cuatro roles' }, 400);
  }

  if (roles.some((rol) => ROLES_RESERVADOS.includes(rol))) {
    return responder(solicitud, { error: 'Las cuentas de socio se crean desde la app' }, 400);
  }

  const clienteAdministrador = createClient(url, claveServicio, {
    auth: { persistSession: false },
  });

  const { data: existentes, error: errorRoles } = await clienteAdministrador
    .from('roles')
    .select('id')
    .in('id', roles);

  if (errorRoles) {
    return responder(solicitud, { error: 'No se pudieron leer los roles' }, 500);
  }

  const idsValidos = new Set((existentes ?? []).map((fila: { id: string }) => fila.id));
  const desconocido = roles.find((rol) => !idsValidos.has(rol));

  if (desconocido) {
    return responder(solicitud, { error: `El rol ${desconocido} no existe` }, 400);
  }

  // Crear otra administración es una operación de permisos, no de equipo.
  if (roles.includes('admin')) {
    if (!puedePermisos) {
      return responder(
        solicitud,
        { error: 'Solo quien gestiona permisos puede crear otra administración' },
        403,
      );
    }
  }

  const creacion = await clienteAdministrador.auth.admin.createUser({
    email,
    email_confirm: true,
    password,
    user_metadata: { full_name: nombre },
  });

  if (creacion.error || !creacion.data.user) {
    const mensaje = creacion.error?.message ?? 'No se pudo crear la cuenta';
    const estado = mensaje.toLowerCase().includes('already') ? 409 : 400;

    return responder(solicitud, { error: mensaje }, estado);
  }

  const userId = creacion.data.user.id;

  /** Deshace la cuenta recién creada para no dejar cuentas sin acceso. */
  const deshacer = async (): Promise<void> => {
    await clienteAdministrador.auth.admin.deleteUser(userId);
  };

  const asignacion = await clienteAdministrador
    .from('roles_personal')
    .insert(roles.map((rol) => ({ user_id: userId, rol, asignado_por: sesion.user.id })));

  if (asignacion.error) {
    await deshacer();
    return responder(solicitud, { error: asignacion.error.message }, 400);
  }

  if (roles.includes('coach') && (especialidad.length > 0 || telefono.length > 0)) {
    const ficha = await clienteAdministrador.from('coaches').upsert(
      {
        activo: true,
        especialidad: especialidad.length > 0 ? especialidad : null,
        telefono: telefono.length > 0 ? telefono : null,
        user_id: userId,
      },
      { onConflict: 'user_id' },
    );

    if (ficha.error) {
      await deshacer();
      return responder(solicitud, { error: ficha.error.message }, 400);
    }
  }

  return responder(solicitud, { id: userId, roles }, 201);
});
