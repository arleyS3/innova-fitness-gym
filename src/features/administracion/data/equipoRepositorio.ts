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
