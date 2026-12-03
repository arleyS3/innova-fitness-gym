import type { ObjetivoPeso } from './credencialesRegistro';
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
    perfilInicial?: { objetivoPeso?: ObjetivoPeso; pesoKg?: number; tallaCm?: number },
  ): Promise<{ usuario: Usuario; requiereConfirmacion: boolean }>;

  /** Canjea el código PKCE del enlace de confirmación y devuelve el usuario autenticado. */
  confirmarCorreoConCodigo(codigo: string, flowId?: string): Promise<Usuario>;

  /** Envía un enlace de recuperación al correo indicado. */
  solicitarRecuperacionContrasena(correo: string, redirectTo: string): Promise<void>;

  /** Canjea el código PKCE del enlace de recuperación y devuelve el usuario autenticado. */
  confirmarRecuperacionConCodigo(codigo: string, flowId?: string): Promise<Usuario>;

  /** Actualiza la contraseña del usuario autenticado por el enlace de recuperación. */
  actualizarContrasena(contrasena: string): Promise<Usuario>;

  /** Inicia una sesión con Google; devuelve null si la persona cancela el flujo. */
  iniciarSesionConGoogle(): Promise<Usuario | null>;

  /** Canjea el código PKCE del retorno de Google y devuelve el usuario autenticado. */
  completarInicioSesionConCodigo(codigo: string): Promise<Usuario>;

  /** Obtiene el usuario de la sesión actual, si existe. */
  obtenerUsuarioActual(): Promise<Usuario | null>;

  /** Cierra la sesión autenticada actualmente. */
  cerrarSesion(): Promise<void>;
}
