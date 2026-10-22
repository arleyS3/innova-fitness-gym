import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';

/** Clave de caché del usuario autenticado. */
export const claveConsultaUsuarioActual = ['autenticacion', 'usuario-actual'] as const;

/** Consulta la sesión persistida de Supabase para decidir el destino inicial. */
export function useUsuarioActual() {
  return useQuery({
    queryKey: claveConsultaUsuarioActual,
    queryFn: () =>
      new SupabaseAutenticacionRepository(obtenerClienteSupabase()).obtenerUsuarioActual(),
    retry: false,
    staleTime: 60_000,
  });
}
