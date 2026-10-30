/** Representa un plan de membresía de Innova Fitness Gym según el catálogo oficial. */
export type PlanMembresia = {
  id: string;
  codigo: string;
  nombre: string;
  precio: number;
  moneda: string;
  periodoMeses: number;
  beneficios: string[];
  activo: boolean;
  destacado?: boolean;
};
