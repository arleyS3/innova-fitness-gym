import { documentoCsv, numeroCsv } from './csv.ts';

/** Zona horaria con la que el gimnasio lee sus fechas. */
const ZONA_HORARIA_GIMNASIO = 'America/Lima';

/** Un cobro del mes tal como lo devuelve `detalle_cobros_mes`. */
export type CobroExportable = {
  /** Nombre visible del socio, su correo si no tiene nombre. */
  socio: string;
  /** Plan cobrado. */
  plan: string;
  /** Monto cobrado, en soles. */
  monto: number;
  /** Forma de pago con la que se cobró. */
  metodo: string;
  /** Momento del cobro, en ISO. */
  fecha: string;
  /** Estado del pago. */
  estado: string;
};

/** Encabezado del CSV, en el orden de las columnas del detalle. */
export const COLUMNAS_COBROS = ['Socio', 'Plan', 'Monto', 'Método', 'Fecha', 'Estado'] as const;

/**
 * Pone en mayúscula inicial la etiqueta que llega en minúsculas desde la base.
 *
 * @param valor - Forma de pago o estado del pago.
 * @returns La etiqueta legible; «Sin dato» si viene vacía.
 */
export function etiquetaCobro(valor: string): string {
  const limpio = valor.trim();

  if (limpio === '') {
    return 'Sin dato';
  }

  return limpio.charAt(0).toLocaleUpperCase('es-PE') + limpio.slice(1);
}

/**
 * Formatea el momento de un cobro como `dd/mm/aaaa hh:mm` en la hora del gimnasio.
 *
 * La zona se fija acá y no en la pantalla: el archivo tiene que decir la misma hora para
 * cualquiera que lo descargue, sin depender de dónde esté la persona.
 *
 * @param fechaIso - Momento del cobro, en ISO.
 * @returns La fecha legible, o el texto original si no es una fecha válida.
 */
export function fechaCobroCsv(fechaIso: string): string {
  const fecha = new Date(fechaIso);

  if (!Number.isFinite(fecha.getTime())) {
    return fechaIso;
  }

  const partes = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    month: '2-digit',
    timeZone: ZONA_HORARIA_GIMNASIO,
    year: 'numeric',
  }).formatToParts(fecha);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((candidata) => candidata.type === tipo)?.value ?? '';

  return `${parte('day')}/${parte('month')}/${parte('year')} ${parte('hour')}:${parte('minute')}`;
}

/**
 * Arma el CSV del detalle de cobros del mes.
 *
 * @param cobros - Cobros a exportar; sin cobros queda solo el encabezado.
 * @returns El documento con encabezado y una fila por cobro.
 */
export function cobrosACsv(cobros: readonly CobroExportable[]): string {
  const filas = cobros.map((cobro) => [
    cobro.socio,
    cobro.plan,
    numeroCsv(cobro.monto),
    etiquetaCobro(cobro.metodo),
    fechaCobroCsv(cobro.fecha),
    etiquetaCobro(cobro.estado),
  ]);

  return documentoCsv([[...COLUMNAS_COBROS], ...filas]);
}

/**
 * Nombre del archivo para el mes elegido.
 *
 * @param mesIso - Primer día del mes, en ISO corto (`aaaa-mm-01`).
 * @returns El nombre del archivo, con el mes en el nombre.
 */
export function nombreArchivoCobros(mesIso: string): string {
  const [anio = '', mes = ''] = mesIso.split('-');

  return `cobros-${anio}-${mes}.csv`;
}
