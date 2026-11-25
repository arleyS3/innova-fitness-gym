import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseClaseRepository } from '../data/SupabaseClaseRepository';
import type { Clase, EntradaClase } from '../domain/Clase';

/** Clave de la consulta que resuelve clasesadministracion del panel. */
export const claveClasesAdministracion = ['administracion', 'clases'] as const;

/** Lee el catálogo completo para el panel de administración. */
export function useClasesAdministracion() {
  return useQuery<Clase[]>({
    queryKey: claveClasesAdministracion,
    queryFn: () => new SupabaseClaseRepository(obtenerClienteSupabase()).listar(),
  });
}

/**
 * Guarda una clase y refresca el catálogo.
 *
 * No reintenta: un rechazo del servidor suele ser un código duplicado o una política
 * de permisos, y repetir la escritura no lo resuelve.
 */
export function useGuardarClase() {
  const clienteConsultas = useQueryClient();

  return useMutation<Clase, Error, EntradaClase>({
    mutationFn: (entrada) => new SupabaseClaseRepository(obtenerClienteSupabase()).guardar(entrada),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: claveClasesAdministracion }),
  });
}
