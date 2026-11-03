import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { claveConsultaUsuarioActual } from './useUsuarioActual';

/** Hook que cierra la sesión y devuelve al inicio de sesión. */
export function useCerrarSesion() {
  const clienteConsultas = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => new SupabaseAutenticacionRepository(obtenerClienteSupabase()).cerrarSesion(),
    onSuccess: () => {
      clienteConsultas.removeQueries({ queryKey: claveConsultaUsuarioActual });
      router.replace('/iniciar-sesion');
    },
  });
}
