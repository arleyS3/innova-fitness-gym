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
      const { data, error } = await obtenerClienteSupabase().from('roles_personal').select('rol');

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
