/** Estados posibles para el período de una membresía de socio. */
export type EstadoMembresia = 'activa' | 'vencida' | 'proxima';

/** Condiciones inmutables registradas al momento de adquirir la membresía. */
export type CondicionesMembresia = {
  nombre: string;
  beneficios: string[];
  periodoMeses: number;
};

/** Representa el período de membresía de una persona titular. */
export type Membresia = {
  id: string;
  userId: string;
  planId: string;
  fechaInicio: string;
  fechaFin: string;
  precio: number;
  moneda: string;
  condiciones: CondicionesMembresia;
  estado: EstadoMembresia;
  diasRestantes: number;
};
