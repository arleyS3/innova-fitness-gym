import type { Usuario } from './Usuario';

/** Define las operaciones disponibles para autenticar al usuario. */
export interface AutenticacionRepository {
  /** Inicia una sesión mediante la cuenta de Google. */
  iniciarSesionConGoogle(): Promise<void>;

  /** Obtiene el usuario de la sesión actual, si existe. */
  obtenerUsuarioActual(): Promise<Usuario | null>;

  /** Cierra la sesión autenticada actualmente. */
  cerrarSesion(): Promise<void>;
}
