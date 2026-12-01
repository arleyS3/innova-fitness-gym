import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { obtenerPreferenciasAviso } from '../data/preferenciasAviso';
import type { PreferenciaAviso } from '../domain/preferenciasAviso';

/** Clave de caché de las preferencias de aviso del titular. */
export const claveConsultaPreferenciasAviso = ['perfil', 'preferencias-aviso'] as const;

/**
 * Consulta qué avisos internos quiere recibir el titular autenticado.
 *
 * No usa datos de relleno: la pantalla arma el borrador del formulario con las preferencias
 * reales, y un valor provisorio dejaría los interruptores encendidos por error.
 */
export function usePreferenciasAviso(usuarioId?: string) {
  return useQuery<PreferenciaAviso[]>({
    queryKey: [...claveConsultaPreferenciasAviso, usuarioId],
    enabled: Boolean(usuarioId),
    queryFn: () => obtenerPreferenciasAviso(obtenerClienteSupabase(), usuarioId as string),
    staleTime: 1000 * 60 * 10,
  });
}
