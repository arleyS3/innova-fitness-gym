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
