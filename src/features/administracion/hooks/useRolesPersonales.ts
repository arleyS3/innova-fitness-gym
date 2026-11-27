import { useQuery } from '@tanstack/react-query';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

/**
 * Prefijo de la consulta que resuelve los roles de la cuenta autenticada.
 *
 * Sirve para invalidar los roles de todas las cuentas a la vez, porque la clave real de cada
 * cuenta le agrega su identificador con `claveRolesDeCuenta`.
 */
export const claveRolesPersonales = ['administracion', 'roles'] as const;

type FilaRol = { rol: string };

/**
 * Clave de la consulta de roles de una cuenta concreta.
 *
 * Lleva el identificador de la cuenta para que dos cuentas nunca resuelvan a la misma entrada
 * de caché, aunque alguna ruta se olvide de vaciarla al cerrar sesión. Sin ese dato, los roles
 * del coach seguían respondiendo después de que entrara una cuenta `staff` en el mismo
 * dispositivo dentro del `staleTime`, y la guarda de `/mi-clase` los daba por buenos.
 *
 * @param identificador - Cuenta autenticada, o `null` mientras todavía no se conoce.
 * @returns La clave de la consulta.
 */
export function claveRolesDeCuenta(identificador: string | null) {
  return [...claveRolesPersonales, identificador ?? null];
}

/**
 * Opciones de la consulta de roles de una cuenta.
 *
 * La consulta se acota a la cuenta actual porque la política de `roles_personal` deja leer
 * todas las filas a cualquier persona del personal: sin ese filtro, una cuenta `staff` vería
 * el rol de otra persona. El servidor vuelve a comprobar los permisos en cada operación, así
 * que esto decide qué se muestra, nunca qué se permite.
 *
 * @param identificador - Cuenta autenticada, o `null` mientras todavía no se conoce.
 * @param habilitado - Permite posponer la consulta hasta tener sesión.
 * @returns Las opciones que consume `useQuery`.
 */
export function opcionesRolesPersonales(identificador: string | null, habilitado: boolean) {
  return {
    enabled: habilitado,
    queryFn: async (): Promise<string[]> => {
      const cliente = obtenerClienteSupabase();
      const { data: sesion } = await cliente.auth.getSession();
      const userId = sesion.session?.user.id;

      if (!userId) {
        return [];
      }

      const { data, error } = await cliente
        .from('roles_personal')
        .select('rol')
        .eq('user_id', userId);

      if (error) {
        throw new Error(error.message);
      }

      return ((data ?? []) as FilaRol[]).map((fila) => fila.rol);
    },
    queryKey: claveRolesDeCuenta(identificador),
    staleTime: 60_000,
  };
}

/**
 * Devuelve los roles de la cuenta autenticada.
 *
 * La cuenta sale del mismo hook que resuelve la sesión, así que la clave de la consulta no
 * puede quedar apuntando a otra persona: dos cuentas en el mismo dispositivo son dos entradas
 * distintas de caché.
 *
 * @param habilitado - Permite posponer la consulta hasta tener sesión.
 * @returns Los roles y si la cuenta administra o atiende recepción.
 */
export function useRolesPersonales(habilitado = true) {
  const { data: usuario } = useUsuarioActual();
  const consulta = useQuery<string[]>(
    opcionesRolesPersonales(usuario?.identificador ?? null, habilitado),
  );

  const roles = consulta.data ?? [];

  return {
    cargando: habilitado && consulta.isPending,
    roles,
    esAdministrador: roles.includes('admin'),
    esRecepcion: roles.includes('admin') || roles.includes('staff'),
  };
}
