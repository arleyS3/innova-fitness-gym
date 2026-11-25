/** Estado de la membresía más reciente de un socio. */
export type EstadoMembresia = 'vigente' | 'vencida' | 'sin membresía';

/** Socio con el resumen de su membresía, tal como lo muestra el panel. */
export type SocioMembresia = {
  /** Cuenta del socio. */
  userId: string;
  /** Nombre visible; cae al correo cuando el perfil no lo tiene. */
  nombre: string;
  /** Plan de la membresía más reciente, o `null` si nunca tuvo una. */
  plan: string | null;
  /** Estado calculado por el servidor con la fecha de Lima. */
  estado: EstadoMembresia;
  /** Último día cubierto, en formato ISO corto, o `null` sin membresía. */
  vigenteHasta: string | null;
};

/** Métodos de pago aceptados por la base. */
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'otro';

/** Datos necesarios para cobrar una membresía en mostrador. */
export type CobroMembresia = {
  /** Cuenta que recibe la membresía. */
  socioId: string;
  /** Plan cobrado; define precio y duración. */
  planId: string;
  /** Monto cobrado; el servidor exige que cubra el precio del plan. */
  precio: number;
  /** Forma de pago. */
  metodo: MetodoPago;
  /** Referencia del comprobante, o `null` cuando no se registra. */
  referencia: string | null;
};
