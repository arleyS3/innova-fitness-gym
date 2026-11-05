import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Clave de la consulta que resuelve el rol de la cuenta autenticada. */
export const claveRolAdministracion = ['administracion', 'rol'] as const;

type FilaRol = { rol: string };

/**
 * Indica si la cuenta autenticada tiene el rol `admin`.
 *
 * La consulta se acota a la cuenta actual porque la política de `roles_personal` deja leer
 * todas las filas a cualquier persona del personal: sin ese filtro, una cuenta `staff` vería
 * el rol de otra persona. El servidor vuelve a comprobar el rol en cada escritura, así que
 * este resultado decide qué se muestra, nunca qué se permite.
 *
 * @param habilitado - Permite evitar la consulta en plataformas que no usan el panel.
 * @returns Estado de carga y si la cuenta administra el gimnasio.
 */
export function useRolAdministracion(habilitado = true) {
  const consulta = useQuery<FilaRol[]>({
    queryKey: claveRolAdministracion,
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

      return (data ?? []) as FilaRol[];
    },
    staleTime: 60_000,
  });

  return {
    cargando: habilitado && consulta.isPending,
    esAdministrador: (consulta.data ?? []).some((fila) => fila.rol === 'admin'),
  };
}
