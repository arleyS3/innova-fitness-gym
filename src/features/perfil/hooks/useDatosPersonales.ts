import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { obtenerDatosPersonales } from '../data/datosPersonales';
import type { DatosPersonales } from '../domain/datosPersonales';

/** Clave de caché de los datos personales del titular. */
export const claveConsultaDatosPersonales = ['perfil', 'datos-personales'] as const;

/** Consulta los datos personales editables del titular autenticado. */
export function useDatosPersonales(usuarioId?: string) {
  return useQuery<DatosPersonales>({
    queryKey: [...claveConsultaDatosPersonales, usuarioId],
    enabled: Boolean(usuarioId),
    queryFn: () => obtenerDatosPersonales(obtenerClienteSupabase(), usuarioId as string),
    staleTime: 1000 * 60 * 10,
  });
}
