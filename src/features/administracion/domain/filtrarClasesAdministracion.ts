import type { Clase } from './Clase';

/**
 * Prepara un texto para comparar búsquedas en español.
 *
 * El catálogo se escribe con acentos y mayúsculas, pero quien busca suele tipear sin ellos: se
 * quitan los acentos, se pasa a minúsculas y se recortan los espacios de los extremos.
 *
 * @param texto - Texto visible o consulta escrita.
 * @returns El texto comparable.
 */
function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Filtra el catálogo de clases por nombre o descripción.
 *
 * La búsqueda es local porque el catálogo ya se lee completo para paginarlo: no cambia la
 * consulta ni el orden que devuelve el repositorio. Una consulta en blanco devuelve una copia del
 * catálogo completo, y el filtro nunca modifica la lista original, que sigue siendo la fuente para
 * editar una clase.
 *
 * @param clases - Catálogo completo, en el orden en que se muestra.
 * @param consulta - Texto escrito en el buscador; se compara sin acentos ni mayúsculas.
 * @returns Las clases que coinciden, en el mismo orden del catálogo.
 */
export function filtrarClasesAdministracion(clases: readonly Clase[], consulta: string): Clase[] {
  const buscado = normalizarTexto(consulta);

  if (buscado.length === 0) {
    return [...clases];
  }

  return clases.filter((clase) =>
    normalizarTexto(`${clase.nombre} ${clase.descripcion}`).includes(buscado),
  );
}
