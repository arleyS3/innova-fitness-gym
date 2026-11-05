import type { Clase, EntradaClase } from './Clase';

/** Contrato del catálogo de clases para el panel de administración. */
export interface ClaseRepository {
  /**
   * Devuelve el catálogo completo, incluidas las clases inactivas.
   *
   * @returns Clases ordenadas por nombre.
   */
  listar(): Promise<Clase[]>;

  /**
   * Crea una clase nueva o actualiza la existente si la entrada trae identificador.
   *
   * @param entrada - Datos ya validados y normalizados.
   * @returns La clase guardada tal como quedó en el servidor.
   */
  guardar(entrada: EntradaClase): Promise<Clase>;
}
