/** Intensidades aceptadas por el catálogo y por la restricción de la base. */
export type IntensidadClase = 'baja' | 'media' | 'alta';

/** Clase del catálogo administrada desde el panel web. */
export type Clase = {
  /** Identificador del catálogo; se conserva al editar. */
  id: string;
  /** Código corto y único que la app usa para agrupar clases iguales. */
  codigo: string;
  /** Nombre visible para el socio. */
  nombre: string;
  /** Descripción breve; puede quedar vacía. */
  descripcion: string;
  /** Intensidad declarada, o `null` si todavía no se definió. */
  intensidad: IntensidadClase | null;
  /** Calorías estimadas por sesión, o `null` si no aplica. */
  kcalEstimadas: number | null;
  /** Indica si la clase se ofrece a los socios. */
  activa: boolean;
  /** URL pública de la portada ya subida, o `null` cuando la app usa su imagen propia. */
  imagenUrl: string | null;
};

/** Datos normalizados que se escriben en el catálogo. */
export type EntradaClase = Omit<Clase, 'id'> & {
  /** Presente solo cuando se edita una clase existente. */
  id?: string;
};
