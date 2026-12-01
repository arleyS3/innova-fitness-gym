import { useMutation } from '@tanstack/react-query';

import { detalleCobrosMes } from '../data/reportesRepositorio';
import { cobrosACsv, nombreArchivoCobros } from '../domain/cobrosExportables';

/** Archivo de exportación listo para descargar o compartir. */
export type ExportacionCobros = {
  /** CSV con encabezado y una fila por cobro. */
  contenido: string;
  /** Nombre sugerido del archivo, con el mes en el nombre. */
  archivo: string;
  /** Cantidad de cobros incluidos. */
  filas: number;
};

/** Aviso cuando la migración de la exportación todavía no está aplicada en el proyecto. */
export const MENSAJE_MIGRACION_EXPORTACION =
  'La exportación todavía no está habilitada en este proyecto: falta aplicar la migración de la base.';

/** Aviso para un fallo que no trae ningún texto legible. */
const MENSAJE_EXPORTACION_GENERICO = 'No se pudo exportar el detalle de cobros.';

/** Código con el que PostgREST avisa que una función no existe en el proyecto. */
const CODIGO_FUNCION_AUSENTE = 'PGRST202';

/** Textos con los que PostgREST avisa que una función no está en el esquema. */
const AVISOS_FUNCION_AUSENTE = [/in the schema cache/i, /could not find the function/i];

/**
 * Lee el código de PostgREST que trae un fallo, si lo trae.
 *
 * El repositorio del detalle lo entrega en `codigo`; un error crudo del servidor lo trae en
 * `code`, así que se miran los dos.
 *
 * @param fallo - Fallo lanzado por la exportación.
 * @returns El código, o cadena vacía si el fallo no lo trae.
 */
function codigoDeFallo(fallo: unknown): string {
  if (typeof fallo !== 'object' || fallo === null) {
    return '';
  }

  const codigo =
    (fallo as { codigo?: unknown; code?: unknown }).codigo ?? (fallo as { code?: unknown }).code;

  return typeof codigo === 'string' ? codigo : '';
}

/**
 * Lee el mensaje que trae un fallo, sin importar si es un `Error` o un objeto del servidor.
 *
 * @param fallo - Fallo lanzado por la exportación.
 * @returns El mensaje, o cadena vacía si el fallo no trae ninguno.
 */
function mensajeDeFallo(fallo: unknown): string {
  if (fallo instanceof Error) {
    return fallo.message;
  }

  if (typeof fallo !== 'object' || fallo === null) {
    return '';
  }

  const mensaje = (fallo as { message?: unknown }).message;

  return typeof mensaje === 'string' ? mensaje : '';
}

/**
 * Traduce un fallo de la exportación a un mensaje para quien la está usando.
 *
 * Si la función de la migración todavía no existe en el proyecto de Supabase (PostgREST responde
 * `PGRST202` o avisa que no la encuentra en el esquema), la respuesta es una instrucción en
 * español: el texto crudo del servidor no le dice nada a la persona. Cualquier otro fallo conserva
 * el mensaje que dio el servidor.
 *
 * @param fallo - Error lanzado por la mutación de exportación.
 * @returns Mensaje listo para mostrar junto al botón «Exportar».
 */
export function mensajeErrorExportacion(fallo: unknown): string {
  const mensaje = mensajeDeFallo(fallo);
  const funcionAusente =
    codigoDeFallo(fallo) === CODIGO_FUNCION_AUSENTE ||
    AVISOS_FUNCION_AUSENTE.some((aviso) => aviso.test(mensaje));

  if (funcionAusente) {
    return MENSAJE_MIGRACION_EXPORTACION;
  }

  return mensaje || MENSAJE_EXPORTACION_GENERICO;
}

/**
 * Exporta el detalle de cobros del mes elegido.
 *
 * Lee el detalle con la capacidad `exportar_reportes` y arma el CSV en el cliente: el servidor
 * devuelve filas, no archivos. No reintenta, porque un rechazo de permiso no cambia al repetirlo.
 *
 * @returns La mutación que entrega el CSV listo para descargar o compartir.
 */
export function useExportarCobros() {
  return useMutation<ExportacionCobros, Error, string>({
    mutationFn: async (mes) => {
      const cobros = await detalleCobrosMes(mes);

      return {
        contenido: cobrosACsv(cobros),
        archivo: nombreArchivoCobros(mes),
        filas: cobros.length,
      };
    },
    retry: false,
  });
}
