import { useQuery } from '@tanstack/react-query';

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
  /** Indica si quedan socios después de esta página. */
  haySiguiente: boolean;
};

/**
 * Traduce una fila cruda del servidor al socio del panel.
 *
 * @param fila - Fila de `listar_socios_membresia`.
 * @returns El socio con su estado de membresía.
 */
function aSocio(fila: FilaSocio): SocioMembresia {
  return {
    userId: fila.user_id,
    nombre: fila.nombre ?? 'Sin nombre',
    plan: fila.plan,
    estado: fila.estado as SocioMembresia['estado'],
    vigenteHasta: fila.vigente_hasta,
  };
}

/**
 * Trae una página de socios con el desplazamiento que pide `listar_socios_membresia`.
 *
 * La paginación va en la base porque esta lista es la única que crece con el gimnasio: cien o
 * mil socios es normal, mientras clases, planes, roles y equipo se quedan en decenas. Se pide
 * una fila de más para saber si queda página siguiente sin traer el total.
 *
 * @param busqueda - Texto a buscar en nombre o correo; vacío pide la lista completa.
 * @param pagina - Página pedida, desde cero.
 * @returns La página pedida y si quedan socios después.
 * @throws {Error} Cuando el servidor rechaza la lectura, con su mensaje.
 */
export async function traerPaginaSocios(busqueda: string, pagina: number): Promise<PaginaSocios> {
  const texto = busqueda.trim();
  const { data, error } = await obtenerClienteSupabase().rpc('listar_socios_membresia', {
    p_busqueda: texto === '' ? null : texto,
    p_desde: pagina * TAMANO_PAGINA_SOCIOS,
    p_limite: TAMANO_PAGINA_SOCIOS + 1,
  });

  if (error) {
    throw new Error(error.message);
  }

  const filas = ((data ?? []) as FilaSocio[]).map(aSocio);
  const haySiguiente = filas.length > TAMANO_PAGINA_SOCIOS;

  return {
    socios: haySiguiente ? filas.slice(0, TAMANO_PAGINA_SOCIOS) : filas,
    haySiguiente,
  };
}

/**
 * Devuelve una página de socios, con búsqueda.
 *
 * Cada página es su propia consulta: así la pantalla puede ofrecer «Anterior» y «Siguiente» sin
 * acumular filas y el cobro refresca la página que el mostrador está mirando. La clave conserva
 * la búsqueda y el número de página, y la invalidación por `claveSociosPaginados` alcanza a todas.
 *
 * @param busqueda - Texto a buscar en nombre o correo.
 * @param pagina - Página pedida, desde cero.
 * @returns La página pedida y las funciones de recarga.
 */
export function useSociosPaginados(busqueda: string, pagina: number) {
  const texto = busqueda.trim();
  const consulta = useQuery({
    queryKey: [...claveSociosPaginados, texto, pagina],
    queryFn: () => traerPaginaSocios(texto, pagina),
  });

  return {
    socios: consulta.data?.socios ?? [],
    cargando: consulta.isPending,
    hayPaginaAnterior: pagina > 0,
    hayPaginaSiguiente: consulta.data?.haySiguiente ?? false,
    pagina,
    error: consulta.error,
    recargar: consulta.refetch,
  };
}
