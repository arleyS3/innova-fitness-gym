import { useMutation } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import type { ArchivoPortada } from '../data/portadasClases';
import { subirPortadaClase } from '../data/portadasClases';

/** Sube la portada de una clase y devuelve su URL pública. */
export function useSubirPortadaClase() {
  return useMutation<string, Error, { archivo: ArchivoPortada; codigo: string }>({
    mutationFn: ({ archivo, codigo }) =>
      subirPortadaClase(obtenerClienteSupabase(), archivo, codigo),
    retry: false,
  });
}
