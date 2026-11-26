import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabasePlanRepository } from '../data/SupabasePlanRepository';
import type { EntradaPlan, Plan } from '../domain/Plan';

/** Clave de la consulta que resuelve planesadministracion del panel. */
export const clavePlanesAdministracion = ['administracion', 'planes'] as const;

/** Lee el catálogo de planes para el panel. */
export function usePlanesAdministracion() {
  return useQuery<Plan[]>({
    queryKey: clavePlanesAdministracion,
    queryFn: () => new SupabasePlanRepository(obtenerClienteSupabase()).listar(),
  });
}

/** Guarda un plan y refresca el catálogo. */
export function useGuardarPlan() {
  const clienteConsultas = useQueryClient();

  return useMutation<Plan, Error, EntradaPlan>({
    mutationFn: (entrada) => new SupabasePlanRepository(obtenerClienteSupabase()).guardar(entrada),
    retry: false,
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: clavePlanesAdministracion }),
  });
}
