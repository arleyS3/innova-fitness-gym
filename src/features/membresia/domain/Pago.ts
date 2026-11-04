/** Métodos de pago aceptados para las membresías del gimnasio. */
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';

/** Estados posibles de un registro de pago de membresía. */
export type EstadoPago = 'confirmado' | 'pendiente' | 'fallido' | 'reembolsado';

/** Representa un pago vinculado a un período de membresía. */
export type Pago = {
  id: string;
  membresiaId: string;
  monto: number;
  moneda: string;
  metodo: MetodoPago;
  referencia: string | null;
  confirmadoEn: string;
  concepto: string;
  estado: EstadoPago;
};

/** Etiqueta y categoría visual asociadas al estado de un pago. */
export type PresentacionEstadoPago = {
  etiqueta: 'CONFIRMADO' | 'PENDIENTE' | 'FALLIDO' | 'REEMBOLSADO';
  estado: EstadoPago;
};

/**
 * Obtiene la etiqueta legible y el estado normalizado para mostrar en la tarjeta de pago.
 *
 * @param estado - Estado del pago registrado.
 * @returns Etiqueta en mayúsculas y estado asociado.
 */
export function obtenerPresentacionEstadoPago(estado: EstadoPago): PresentacionEstadoPago {
  switch (estado) {
    case 'pendiente':
      return { etiqueta: 'PENDIENTE', estado: 'pendiente' };
    case 'fallido':
      return { etiqueta: 'FALLIDO', estado: 'fallido' };
    case 'reembolsado':
      return { etiqueta: 'REEMBOLSADO', estado: 'reembolsado' };
    case 'confirmado':
    default:
      return { etiqueta: 'CONFIRMADO', estado: 'confirmado' };
  }
}
