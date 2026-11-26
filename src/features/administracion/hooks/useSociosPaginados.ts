import { useInfiniteQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';
import type { SocioMembresia } from '../domain/SocioMembresia';

/** Tamaño de página de la lista de socios. */
export const TAMANO_PAGINA_SOCIOS = 50;

/** Clave de la consulta paginada de socios. */
export const claveSociosPaginados = ['administracion', 'socios-paginados'] as const;

/** Fila cruda que devuelve `listar_socios_membresia`. */
type FilaSocio = {
  user_id: string;
  nombre: string | null;
  plan: string | null;
  estado: string;
  vigente_hasta: string | null;
};

/** Página de socios. */
export type PaginaSocios = {
  /** Socios de la página. */
  socios: SocioMembresia[];
  /** Desplazamiento de la página siguiente. */
  siguiente: number | null;
};

/**
 * Trae una página de socios con su total.
 *
 * La paginación va en la base porque esta lista es la única que crece con el gimnasio: cien o
 * mil socios es normal, mientras clases, planes, roles y equipo se quedan en decenas.
 *
 * @param busqueda - Texto a buscar en nombre o correo.
 * @returns La página pedida y el desplazamiento siguiente, o `null` si no hay más.
 */
async function traerPagina(busqueda: string, desde: number): Promise<PaginaSocios> {
  const { data, error } = await obtenerClienteSupabase().rpc('listar_socios_membresia', {
    p_busqueda: busqueda.trim() === '' ? null : busqueda.trim(),
    p_desde: desde,
    p_limite: TAMANO_PAGINA_SOCIOS + 1,
  });

  if (error) {
    throw new Error(error.message);
  }

  const filas = ((data ?? []) as FilaSocio[]).map((fila) => ({
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
    plan: fila.plan,
    estado: fila.estado as SocioMembresia['estado'],
    vigenteHasta: fila.vigente_hasta,
  }));

  const hayMas = filas.length > TAMANO_PAGINA_SOCIOS;

  return {
    socios: hayMas ? filas.slice(0, TAMANO_PAGINA_SOCIOS) : filas,
    siguiente: hayMas ? desde + TAMANO_PAGINA_SOCIOS : null,
  };
}

/**
 * Devuelve los socios por páginas, con búsqueda.
 *
 * @param busqueda - Texto a buscar; la primera página se recarga al cambiarlo.
 * @returns Páginas cargadas, funciones de avance y estado de carga.
 */
export function useSociosPaginados(busqueda: string) {
  const consulta = useInfiniteQuery({
    queryKey: [...claveSociosPaginados, busqueda],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => traerPagina(busqueda, pageParam as number),
    getNextPageParam: (ultimaPagina) => ultimaPagina.siguiente ?? undefined,
  });

  return {
    socios: consulta.data?.pages.flatMap((pagina) => pagina.socios) ?? [],
    cargando: consulta.isPending,
    cargandoMas: consulta.isFetchingNextPage,
    hayMas: consulta.hasNextPage,
    error: consulta.error,
    recargar: consulta.refetch,
    siguiente: () => void consulta.fetchNextPage(),
  };
}
