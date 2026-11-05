import type { AsistenciaRegistrada, SesionDelCoach } from './MiClase';

/** Contrato de la pantalla «Mi clase» del coach. */
export interface MiClaseRepository {
  /**
   * Devuelve las sesiones de hoy que dicta el coach autenticado.
   *
   * @returns Sesiones del día ordenadas por inicio.
   */
  listarHoy(): Promise<SesionDelCoach[]>;

  /**
   * Marca la asistencia del pase escaneado en la sesión elegida.
   *
   * @param sesionId - Sesión que se está dictando.
   * @param token - Token leído del código QR del socio.
   * @returns El socio y si llegó con reserva.
   */
  registrar(sesionId: string, token: string): Promise<AsistenciaRegistrada>;
}
