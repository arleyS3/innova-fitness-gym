/** Separador de campos del CSV: punto y coma, que es lo que espera Excel en español. */
export const SEPARADOR_CSV = ';';

/** Fin de línea del CSV: el salto de Windows es el que Excel reconoce sin preguntar. */
const FIN_DE_LINEA = '\r\n';

/**
 * Envuelve un campo entre comillas cuando su contenido rompería las columnas.
 *
 * Un punto y coma, una comilla o un salto de línea dentro del texto se leerían como separador o
 * como fin de fila; las comillas internas se duplican, que es como el formato las escapa.
 *
 * @param valor - Texto del campo.
 * @returns El campo listo para escribirse en la fila.
 */
export function escaparCampoCsv(valor: string): string {
  if (!/[;"\r\n]/.test(valor)) {
    return valor;
  }

  return `"${valor.replace(/"/g, '""')}"`;
}

/**
 * Une los campos de una fila con el separador del formato.
 *
 * @param campos - Campos de la fila, en el orden de las columnas.
 * @returns La fila sin salto de línea.
 */
export function filaCsv(campos: readonly string[]): string {
  return campos.map(escaparCampoCsv).join(SEPARADOR_CSV);
}

/**
 * Arma el documento completo: una fila por línea y salto final.
 *
 * El salto final no es decorativo: sin él, algunos lectores se comen la última fila.
 *
 * @param filas - Filas del documento, encabezado incluido.
 * @returns El CSV listo para descargar.
 */
export function documentoCsv(filas: readonly (readonly string[])[]): string {
  return filas.map(filaCsv).join(FIN_DE_LINEA) + FIN_DE_LINEA;
}

/**
 * Escribe un monto con coma decimal y dos decimales, como lo lee Excel en español.
 *
 * @param valor - Monto a escribir.
 * @returns El monto sin separador de miles.
 */
export function numeroCsv(valor: number): string {
  return valor.toFixed(2).replace('.', ',');
}
