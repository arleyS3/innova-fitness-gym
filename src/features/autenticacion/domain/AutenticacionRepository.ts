import type { Usuario } from './Usuario';

/** Define las operaciones disponibles para autenticar al usuario. */
export interface AutenticacionRepository {
  /** Inicia una sesión con correo electrónico y contraseña. */
  iniciarSesionConCorreo(correo: string, contrasena: string): Promise<Usuario>;

  /** Inicia una sesión con Google; devuelve null si la persona cancela el flujo. */
  iniciarSesionConGoogle(): Promise<Usuario | null>;

  /** Obtiene el usuario de la sesión actual, si existe. */
  obtenerUsuarioActual(): Promise<Usuario | null>;

  /** Cierra la sesión autenticada actualmente. */
  cerrarSesion(): Promise<void>;
}
