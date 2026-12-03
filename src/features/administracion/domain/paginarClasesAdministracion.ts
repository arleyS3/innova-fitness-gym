/** Cantidad de clases que muestra cada página del catálogo del panel. */
export const TAMANO_PAGINA_CLASES = 10;

/** Página recortada de una lista ya ordenada, con sus vecinas. */
export type PaginaClases<T> = {
  /** Clases de esta página, en el orden de la lista original. */
  items: T[];
  /** Página vigente, ya acotada al rango de la lista. */
  pagina: number;
  /** Cantidad total de páginas; siempre al menos 1, también para una lista vacía. */
  totalPaginas: number;
  /** Cantidad total de clases de la lista. */
  total: number;
  /** Indica si existe una página anterior. */
  hayAnterior: boolean;
  /** Indica si existe una página siguiente. */
  haySiguiente: boolean;
};

/**
 * Recorta una página de la lista de clases.
 *
 * La paginación es local porque el catálogo se lee completo y se queda en decenas: no cambia la
 * consulta ni el orden que devuelve el repositorio. Una página fuera de rango se acota en vez de
 * mostrar una lista vacía, así una clase borrada o un catálogo que encoge no deja la pantalla en
 * una página que ya no existe.
 *
 * @param clases - Lista completa, en el orden en que se quiere mostrar.
 * @param pagina - Página pedida, contando desde 1.
 * @param tamano - Clases por página; por defecto, el tamaño del catálogo.
 * @returns La página recortada con su total y sus vecinas.
 */
export function paginarClases<T>(
  clases: readonly T[],
  pagina: number,
  tamano: number = TAMANO_PAGINA_CLASES,
): PaginaClases<T> {
  const tamanoPagina =
    Number.isFinite(tamano) && tamano >= 1 ? Math.floor(tamano) : TAMANO_PAGINA_CLASES;
  const total = clases.length;
  const totalPaginas = Math.max(1, Math.ceil(total / tamanoPagina));
  const pedida = Number.isFinite(pagina) ? Math.floor(pagina) : 1;
  const actual = Math.min(Math.max(pedida, 1), totalPaginas);
  const inicio = (actual - 1) * tamanoPagina;
  const items = clases.slice(inicio, inicio + tamanoPagina);

  return {
    items,
    pagina: actual,
    totalPaginas,
    total,
    hayAnterior: actual > 1,
    haySiguiente: actual < totalPaginas,
  };
}
