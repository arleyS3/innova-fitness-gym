/** Métodos de pago aceptados para las membresías del gimnasio. */
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';

/** Representa un pago confirmado vinculado a un período de membresía. */
export type Pago = {
  id: string;
  membresiaId: string;
  monto: number;
  moneda: string;
  metodo: MetodoPago;
  referencia: string | null;
  confirmadoEn: string;
  concepto: string;
};
