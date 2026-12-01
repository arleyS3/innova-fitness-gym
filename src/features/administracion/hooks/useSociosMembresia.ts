import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseSocioRepository } from '../data/SupabaseSocioRepository';
import type { CobroMembresia, SocioMembresia } from '../domain/SocioMembresia';
import { claveSociosPaginados } from './useSociosPaginados';

/** Clave de la consulta que resuelve sociosmembresia del panel. */
export const claveSociosMembresia = ['administracion', 'socios'] as const;

/** Lee los socios con el estado de su membresía. */
export function useSociosMembresia() {
  return useQuery<SocioMembresia[]>({
    queryKey: claveSociosMembresia,
    queryFn: () => new SupabaseSocioRepository(obtenerClienteSupabase()).listar(),
  });
}

/**
 * Cobra una membresía y refresca las listas de socios del panel.
 *
 * La pantalla de membresías lee la lista paginada, así que el cobro invalida esa clave —con
 * cualquier búsqueda— además de la lista sin paginar que usan los demás consumidores. No invalida
 * todo `administracion`: planes y roles no cambian con un cobro.
 *
 * No reintenta: el servidor rechaza un monto distinto al precio del plan y repetir la
 * escritura no cambia ese resultado.
 */
export function useCobrarMembresia() {
  const clienteConsultas = useQueryClient();

  return useMutation<string, Error, CobroMembresia>({
    mutationFn: (cobro) => new SupabaseSocioRepository(obtenerClienteSupabase()).cobrar(cobro),
    retry: false,
    onSuccess: () =>
      Promise.all([
        clienteConsultas.invalidateQueries({ queryKey: claveSociosPaginados }),
        clienteConsultas.invalidateQueries({ queryKey: claveSociosMembresia }),
      ]),
  });
}
