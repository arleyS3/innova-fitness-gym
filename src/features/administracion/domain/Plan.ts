/** Plan de membresía del catálogo comercial. */
export type Plan = {
  /** Identificador del plan; se conserva al editar. */
  id: string;
  /** Código corto y único del plan. */
  codigo: string;
  /** Nombre visible para el socio. */
  nombre: string;
  /** Precio en soles. */
  precio: number;
  /** Cantidad de meses que cubre un pago. */
  periodoMeses: number;
  /** Beneficios mostrados en la app, en el orden en que se escribieron. */
  beneficios: string[];
  /** Indica si el plan se ofrece a los socios. */
  activo: boolean;
};

/** Datos normalizados que se escriben en el catálogo de planes. */
export type EntradaPlan = Omit<Plan, 'id'> & {
  /** Presente solo cuando se edita un plan existente. */
  id?: string;
};
