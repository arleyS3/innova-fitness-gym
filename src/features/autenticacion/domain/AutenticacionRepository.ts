import type { Usuario } from './Usuario';

/** Define las operaciones disponibles para autenticar al usuario. */
export interface AutenticacionRepository {
  /** Inicia una sesión con correo electrónico y contraseña. */
  iniciarSesionConCorreo(correo: string, contrasena: string): Promise<Usuario>;

  /** Registra una cuenta; informa si Supabase requiere confirmar el correo. */
  registrarConCorreo(
    nombre: string,
    correo: string,
    contrasena: string,
    emailRedirectTo: string,
  ): Promise<{ usuario: Usuario; requiereConfirmacion: boolean }>;

  /** Canjea el código PKCE del enlace de confirmación y devuelve el usuario autenticado. */
  confirmarCorreoConCodigo(codigo: string, flowId?: string): Promise<Usuario>;

  /** Inicia una sesión con Google; devuelve null si la persona cancela el flujo. */
  iniciarSesionConGoogle(): Promise<Usuario | null>;

  /** Obtiene el usuario de la sesión actual, si existe. */
  obtenerUsuarioActual(): Promise<Usuario | null>;

  /** Cierra la sesión autenticada actualmente. */
  cerrarSesion(): Promise<void>;
}
