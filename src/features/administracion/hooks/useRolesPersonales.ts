import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Clave de la consulta que resuelve los roles de la cuenta autenticada. */
export const claveRolesPersonales = ['administracion', 'roles'] as const;

type FilaRol = { rol: string };

/**
 * Devuelve los roles de la cuenta autenticada.
 *
 * La consulta se acota a la cuenta actual porque la política de `roles_personal` deja leer
 * todas las filas a cualquier persona del personal: sin ese filtro, una cuenta `staff` vería
 * el rol de otra persona. El servidor vuelve a comprobar los permisos en cada operación, así
 * que esto decide qué se muestra, nunca qué se permite.
 *
 * @param habilitado - Permite posponer la consulta hasta tener sesión.
 * @returns Los roles y si la cuenta administra o atiende recepción.
 */
export function useRolesPersonales(habilitado = true) {
  const consulta = useQuery<string[]>({
    queryKey: claveRolesPersonales,
    enabled: habilitado,
    queryFn: async () => {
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
    staleTime: 60_000,
  });

  const roles = consulta.data ?? [];

  return {
    cargando: habilitado && consulta.isPending,
    roles,
    esAdministrador: roles.includes('admin'),
    esRecepcion: roles.includes('admin') || roles.includes('staff'),
  };
}
