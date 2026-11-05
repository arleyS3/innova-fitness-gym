import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

/** Clave de la consulta que resuelve el rol de la cuenta autenticada. */
export const claveRolAdministracion = ['administracion', 'rol'] as const;

type FilaRol = { rol: string };

/**
 * Indica si la cuenta autenticada tiene el rol `admin`.
 *
 * La política de `roles_personal` deja leer la fila propia, así que la consulta no
 * necesita permisos especiales. El servidor vuelve a comprobar el rol en cada escritura:
 * este resultado solo decide qué se muestra, nunca qué se permite.
 *
 * @returns Estado de carga y si la cuenta administra el gimnasio.
 */
export function useRolAdministracion() {
  const consulta = useQuery<FilaRol[]>({
    queryKey: claveRolAdministracion,
    queryFn: async () => {
      const cliente = obtenerClienteSupabase();
      // La política de `roles_personal` deja leer todas las filas a cualquier persona del
      // personal, así que la consulta se acota a la cuenta actual: sin este filtro, una cuenta
      // `staff` vería el rol `admin` de otra persona y abriría el panel.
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
    cargando: consulta.isPending,
    esAdministrador: (consulta.data ?? []).some((fila) => fila.rol === 'admin'),
  };
}
