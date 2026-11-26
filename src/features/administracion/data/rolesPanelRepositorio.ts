import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Rol del panel con la cantidad de personas que lo tienen asignado. */
export type RolPanel = {
  /** Identificador del rol. */
  id: string;
  /** Nombre visible. */
  nombre: string;
  /** Indica si existe por código y no se edita desde el panel. */
  sistema: boolean;
  /** Personas con ese rol en `roles_personal`. */
  personas: number;
};

/** Capacidad tal como la guarda la base. */
export type CapacidadPanel = {
  /** Identificador de la capacidad. */
  id: string;
  /** Área de la matriz. */
  area: string;
  /** Nombre visible. */
  nombre: string;
  /** Qué habilita. */
  detalle: string;
  /** Indica si se cambia con una migración. */
  fija: boolean;
};

/** Entrada para crear un rol. */
export type EntradaRolPanel = {
  /** Identificador derivado del nombre. */
  id: string;
  /** Nombre visible. */
  nombre: string;
  /** Rol del que copiar capacidades, o `null` para arrancar vacío. */
  copiarDe: string | null;
};

/** Fila cruda de `roles_personal` usada para contar personas por rol. */
type FilaAsignacion = { rol: string };

/** Fila cruda de `roles`. */
type FilaRol = { id: string; nombre: string; sistema: boolean };

/**
 * Lista los roles con la cantidad de personas asignadas.
 *
 * El conteo se hace en el cliente sobre `roles_personal` porque la política deja leer todas las
 * filas al personal; el servidor vuelve a comprobar cada escritura, así que esto es solo para
 * mostrar y para bloquear la eliminación de un rol en uso.
 *
 * @returns Los roles ordenados con los de sistema primero.
 */
export async function listarRolesPanel(): Promise<RolPanel[]> {
  const cliente = obtenerClienteSupabase();

  const [roles, asignaciones] = await Promise.all([
    cliente.from('roles').select('id, nombre, sistema').order('nombre'),
    cliente.from('roles_personal').select('rol'),
  ]);

  if (roles.error) {
    throw new Error(roles.error.message);
  }
  if (asignaciones.error) {
    throw new Error(asignaciones.error.message);
  }

  const conteo = new Map<string, number>();

  for (const fila of (asignaciones.data ?? []) as FilaAsignacion[]) {
    conteo.set(fila.rol, (conteo.get(fila.rol) ?? 0) + 1);
  }

  return ((roles.data ?? []) as FilaRol[])
    .map((rol) => ({ ...rol, personas: conteo.get(rol.id) ?? 0 }))
    .sort((a, b) => Number(b.sistema) - Number(a.sistema));
}

/**
 * Lista las capacidades de la matriz.
 *
 * @returns Las capacidades ordenadas por área y nombre.
 */
export async function listarCapacidadesPanel(): Promise<CapacidadPanel[]> {
  const { data, error } = await obtenerClienteSupabase()
    .from('capacidades')
    .select('id, area, nombre, detalle, fija')
    .order('area')
    .order('nombre');

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as CapacidadPanel[];
}

/**
 * Devuelve las capacidades encendidas de un rol.
 *
 * @param rol - Identificador del rol.
 * @returns Identificadores de las capacidades otorgadas.
 */
export async function listarCapacidadesDelRol(rol: string): Promise<string[]> {
  const { data, error } = await obtenerClienteSupabase()
    .from('rol_capacidad')
    .select('capacidad')
    .eq('rol', rol);

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as { capacidad: string }[]).map((fila) => fila.capacidad);
}

/**
 * Crea un rol y, si corresponde, le copia las capacidades de otro.
 *
 * Si la copia falla, se deshace el alta para no dejar un rol que no habilita nada.
 *
 * @param entrada - Identificador, nombre y rol de origen.
 */
export async function crearRolPanel(entrada: EntradaRolPanel): Promise<void> {
  const cliente = obtenerClienteSupabase();

  const alta = await cliente.from('roles').insert({ id: entrada.id, nombre: entrada.nombre });

  if (alta.error) {
    throw new Error(alta.error.message);
  }

  if (!entrada.copiarDe) {
    return;
  }

  const origen = await cliente
    .from('rol_capacidad')
    .select('capacidad')
    .eq('rol', entrada.copiarDe);

  if (origen.error) {
    await cliente.from('roles').delete().eq('id', entrada.id);
    throw new Error(origen.error.message);
  }

  const capacidades = (origen.data ?? []) as { capacidad: string }[];

  if (capacidades.length === 0) {
    return;
  }

  const copia = await cliente
    .from('rol_capacidad')
    .insert(capacidades.map((fila) => ({ rol: entrada.id, capacidad: fila.capacidad })));

  if (copia.error) {
    await cliente.from('roles').delete().eq('id', entrada.id);
    throw new Error(copia.error.message);
  }
}

/**
 * Enciende o apaga una capacidad de un rol.
 *
 * @param rol - Rol que se edita.
 * @param capacidad - Capacidad que cambia.
 * @param activo - `true` para otorgarla, `false` para quitarla.
 */
export async function alternarCapacidadRol(
  rol: string,
  capacidad: string,
  activo: boolean,
): Promise<void> {
  const cliente = obtenerClienteSupabase();

  if (activo) {
    const { error } = await cliente
      .from('rol_capacidad')
      .upsert({ rol, capacidad }, { onConflict: 'rol,capacidad' });

    if (error) {
      throw new Error(error.message);
    }

    return;
  }

  const { error } = await cliente
    .from('rol_capacidad')
    .delete()
    .eq('rol', rol)
    .eq('capacidad', capacidad);

  if (error) {
    throw new Error(error.message);
  }
}

/** Cambia el nombre visible de un rol propio. */
export async function renombrarRolPanel(rol: string, nombre: string): Promise<void> {
  const { error } = await obtenerClienteSupabase().from('roles').update({ nombre }).eq('id', rol);

  if (error) {
    throw new Error(error.message);
  }
}

/** Elimina un rol propio sin personas asignadas. */
export async function eliminarRolPanel(rol: string): Promise<void> {
  const { error } = await obtenerClienteSupabase().from('roles').delete().eq('id', rol);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Cuenta los socios del gimnasio con el filtro de búsqueda.
 *
 * Es el total que muestra la cabecera de Membresías sin traer las filas.
 *
 * @param busqueda - Texto a buscar en nombre o correo.
 * @returns La cantidad de socios.
 */
export async function contarSocios(busqueda = ''): Promise<number> {
  const { data, error } = await obtenerClienteSupabase().rpc('contar_socios_membresia', {
    p_busqueda: busqueda.trim() === '' ? null : busqueda.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }

  return typeof data === 'number' ? data : 0;
}
