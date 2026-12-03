/** Formato que aceptan la base y el catálogo para el código derivado. */
const LARGO_MAXIMO_CODIGO = 24;

/**
 * Genera un código a partir de un nombre.
 *
 * Quita los acentos, pasa a mayúsculas y reemplaza cualquier separador por un guion, que es el
 * formato que acepta la base. El código no se escribe a mano: el catálogo queda consistente y
 * no depende de lo que tipee cada persona.
 *
 * Vive aparte de la validación de planes porque también lo usan las clases y la portada.
 *
 * @param nombre - Nombre visible.
 * @returns El código derivado, sin guiones al inicio ni al final, de hasta 24 caracteres.
 */
export function codigoDesdeNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, LARGO_MAXIMO_CODIGO)
    .replace(/-+$/, '');
}
