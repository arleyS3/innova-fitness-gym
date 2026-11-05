import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseClasesRepository } from '../data/SupabaseClasesRepository';

export const claveConsultaDetalleSesion = ['clases', 'sesion'] as const;

const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Comprueba que el identificador de sesión sea una cadena con formato UUID. */
export function esSesionIdValido(sesionId: string | undefined): sesionId is string {
  return typeof sesionId === 'string' && FORMATO_UUID.test(sesionId);
}

/** Consulta el detalle de una sesión futura identificada por su ruta. */
export function useDetalleSesion(sesionId: string | undefined) {
  return useQuery({
    queryKey: [...claveConsultaDetalleSesion, sesionId],
    queryFn: () => {
      if (!esSesionIdValido(sesionId)) {
        throw new Error('El identificador de la sesión no es válido.');
      }

      return new SupabaseClasesRepository(obtenerClienteSupabase()).obtenerSesionFuturaPorId(
        sesionId,
        new Date(),
      );
    },
    enabled: esSesionIdValido(sesionId),
    staleTime: 1000 * 60,
  });
}
