import type { Coach, EntradaCoach } from './Coach';
import type { FichaCoach } from './fichaCoach';

/** Contrato de coaches para el panel de administración. */
export interface CoachRepository {
  /**
   * Devuelve los coaches con su ficha, los activos primero.
   *
   * @returns Coaches ordenados por estado y nombre.
   */
  listar(): Promise<Coach[]>;

  /**
   * Da de alta la cuenta del coach, su rol y su ficha en una sola operación del servidor.
   *
   * @param entrada - Datos ya validados del formulario.
   * @returns Identificador de la cuenta creada.
   */
  crear(entrada: EntradaCoach): Promise<string>;

  /**
   * Actualiza la ficha de un coach existente.
   *
   * @param userId - Cuenta del coach.
   * @param ficha - Especialidad, teléfono y estado.
   */
  actualizar(userId: string, ficha: FichaCoach): Promise<void>;
}
