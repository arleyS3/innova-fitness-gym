import { useQuery } from '@tanstack/react-query';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseReservaRepository } from '../data/SupabaseReservaRepository';
import type { Reserva } from '../domain/Reserva';

export const claveConsultaMisReservas = ['reservas', 'mis-reservas'] as const;

/** Obtiene únicamente las reservas del usuario activo; RLS permanece como defensa adicional. */
export function useMisReservas() {
  const usuarioQuery = useUsuarioActual();
  const usuarioId = usuarioQuery.data?.identificador;
  const reservasQuery = useQuery<Reserva[]>({
    queryKey: [...claveConsultaMisReservas, usuarioId ?? null],
    queryFn: () => {
      if (!usuarioId) {
        throw new Error('Inicia sesión para consultar tus reservas.');
      }

      return new SupabaseReservaRepository(obtenerClienteSupabase()).obtenerMisReservas(usuarioId);
    },
    enabled: usuarioId !== undefined && !usuarioQuery.isError && !usuarioQuery.isFetching,
  });

  return { reservasQuery, usuarioQuery };
}
