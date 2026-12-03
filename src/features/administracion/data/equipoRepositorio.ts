import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Persona del equipo con sus roles y, si corresponde, su ficha de coach. */
export type PersonaEquipo = {
  /** Cuenta de la persona. */
  userId: string;
  /** Nombre visible del perfil. */
  nombre: string;
  /** Correo de la cuenta. */
  email: string;
  /** Roles asignados en `roles_personal`. */
  roles: string[];
  /** Especialidad de la ficha de coach, o `null`. */
  especialidad: string | null;
  /** Teléfono de la ficha de coach, o `null`. */
  telefono: string | null;
  /** Indica si la ficha de coach está activa; `null` sin ficha. */
  coachActivo: boolean | null;
};

/** Fila cruda que devuelve `listar_personas`. */
type FilaPersona = {
  user_id: string;
  nombre: string | null;
  email: string | null;
  roles: string[] | null;
  especialidad: string | null;
  telefono: string | null;
  coach_activo: boolean | null;
};

/** Datos editables de la ficha de coach. */
export type FichaCoachEditable = {
  /** Especialidad declarada. */
  especialidad: string;
  /** Teléfono de contacto. */
  telefono: string;
  /** Indica si sigue dictando clases. */
  activo: boolean;
};

/**
 * Lista las personas del equipo con sus roles.
 *
 * La lectura la resuelve `listar_personas()` en la base, que exige `gestionar_equipo` y deja
 * afuera a los socios.
 *
 * @returns Las personas ordenadas por nombre.
 */
export async function listarEquipo(): Promise<PersonaEquipo[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('listar_personas');

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as FilaPersona[]).map((fila) => ({
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
    email: fila.email ?? '',
    roles: fila.roles ?? [],
    especialidad: fila.especialidad,
    telefono: fila.telefono,
    coachActivo: fila.coach_activo,
  }));
}

/**
 * Reemplaza los roles de equipo de una persona en una sola llamada.
 *
 * La base quita los roles que ya no están en la lista y da los nuevos en la misma transacción:
 * si un rol no existe, no tiene capacidades o se intenta dejar al gimnasio sin administración,
 * la persona queda como estaba. La marca de socio no se toca.
 *
 * @param userId - Cuenta de la persona.
 * @param roles - Roles de equipo que debe tener; al menos uno y sin el rol de socio.
 * @returns Los roles de equipo vigentes después del cambio.
 */
export async function reemplazarRolesEquipo(userId: string, roles: string[]): Promise<string[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('reemplazar_roles_equipo', {
    p_user_id: userId,
    p_roles: roles,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Array.isArray(data) ? (data as string[]) : [];
}

/**
 * Quita a una persona del equipo.
 *
 * Borra sus roles de equipo y nada más: la cuenta, el perfil, la ficha de coach y el historial
 * quedan intactos, y la marca de socio se conserva. Repetir la baja no falla.
 *
 * @param userId - Cuenta de la persona.
 * @returns Los roles de equipo que le quedaron; vacío cuando ya no estaba.
 */
export async function quitarDelEquipo(userId: string): Promise<string[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('quitar_del_equipo', {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return Array.isArray(data) ? (data as string[]) : [];
}

/** Asigna un rol a una persona. */
export async function asignarRolPersona(userId: string, rol: string): Promise<void> {
  const { error } = await obtenerClienteSupabase().rpc('asignar_rol', {
    p_user_id: userId,
    p_rol: rol,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/** Quita un rol a una persona. */
export async function quitarRolPersona(userId: string, rol: string): Promise<void> {
  const { error } = await obtenerClienteSupabase().rpc('quitar_rol', {
    p_user_id: userId,
    p_rol: rol,
  });

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Guarda la ficha de coach de una persona.
 *
 * La ficha se crea o actualiza en la misma operación: el rol de coach puede asignarse antes de
 * tener ficha, y la ficha queda incompleta hasta que se llena.
 *
 * @param userId - Cuenta de la persona.
 * @param ficha - Especialidad, teléfono y estado.
 */
export async function guardarFichaCoach(userId: string, ficha: FichaCoachEditable): Promise<void> {
  const { error } = await obtenerClienteSupabase()
    .from('coaches')
    .upsert(
      {
        user_id: userId,
        especialidad: ficha.especialidad.trim() === '' ? null : ficha.especialidad.trim(),
        telefono: ficha.telefono.trim() === '' ? null : ficha.telefono.trim(),
        activo: ficha.activo,
      },
      { onConflict: 'user_id' },
    );

  if (error) {
    throw new Error(error.message);
  }
}

/** Instructor asignable a una sesión: cuenta y nombre, sin datos de contacto. */
export type InstructorPanel = {
  /** Cuenta del coach. */
  userId: string;
  /** Nombre visible. */
  nombre: string;
};

/**
 * Lista los instructores asignables a una sesión.
 *
 * La resuelve `listar_instructores()`, que pide `programar_sesiones` y devuelve solo nombre y
 * cuenta: programar una sesión no necesita el teléfono de nadie.
 *
 * @returns Los coaches activos ordenados por nombre.
 */
export async function listarInstructores(): Promise<InstructorPanel[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('listar_instructores');

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as { user_id: string; nombre: string | null }[]).map((fila) => ({
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
  }));
}

/**
 * Devuelve las capacidades de la cuenta autenticada.
 *
 * Es la fuente de verdad de la navegación: la barra lateral se dibuja con esto y no con un mapa
 * del cliente, para que apagar un interruptor cambie lo que la cuenta ve en el acto.
 *
 * @returns Los identificadores de las capacidades vigentes.
 */
export async function listarMisCapacidades(): Promise<string[]> {
  const { data, error } = await obtenerClienteSupabase().rpc('mis_capacidades');

  if (error) {
    throw new Error(error.message);
  }

  return Array.isArray(data) ? (data as string[]) : [];
}

/** Datos para crear una cuenta del equipo. */
export type EntradaCuentaEquipo = {
  /** Nombre visible de la persona. */
  nombre: string;
  /** Correo de acceso. */
  email: string;
  /** Contraseña temporal que se le entrega. */
  password: string;
  /** Roles a asignar; al menos uno. */
  roles: string[];
  /** Especialidad, solo si se crea con rol de coach. */
  especialidad?: string;
  /** Teléfono, solo si se crea con rol de coach. */
  telefono?: string;
};

/**
 * Crea una cuenta del equipo con sus roles y, si corresponde, su ficha de coach.
 *
 * La operación la resuelve la Edge Function `crear-cuenta`, que comprueba el permiso con el
 * token de quien llama y usa privilegios elevados del lado del servidor: el panel nunca ve la
 * clave de servicio.
 *
 * @param entrada - Nombre, correo, contraseña temporal y roles.
 * @returns La cuenta creada.
 */
export async function crearCuentaEquipo(entrada: EntradaCuentaEquipo): Promise<{ id: string }> {
  const cliente = obtenerClienteSupabase();
  const { data: sesion } = await cliente.auth.getSession();
  const token = sesion.session?.access_token;

  if (!token) {
    throw new Error('Necesitás iniciar sesión para crear cuentas');
  }

  // El token va explícito: la función valida el permiso con la sesión de quien llama y, si el
  // cliente mandara la clave anónima, respondería 401.
  const invocar = (acceso: string) =>
    cliente.functions.invoke('crear-cuenta', {
      body: entrada,
      headers: { Authorization: `Bearer ${acceso}` },
    });

  let { data, error } = await invocar(token);
  const estado = (error as { context?: { status?: number } } | null)?.context?.status;

  // Un token vencido devuelve 401 igual que una sesión ausente: se refresca una vez y se
  // reintenta, que es lo que hace cualquier otro pedido del cliente.
  if (estado === 401) {
    const { data: refrescada } = await cliente.auth.refreshSession();
    const nuevoToken = refrescada.session?.access_token;

    if (nuevoToken) {
      ({ data, error } = await invocar(nuevoToken));
    }
  }

  if (error) {
    throw new Error(error.message);
  }

  const respuesta = (data ?? null) as { id?: string; error?: string } | null;

  if (respuesta?.error) {
    throw new Error(respuesta.error);
  }

  if (!respuesta?.id) {
    throw new Error('La cuenta se creó pero el servidor no devolvió su identificador');
  }

  return { id: respuesta.id };
}
