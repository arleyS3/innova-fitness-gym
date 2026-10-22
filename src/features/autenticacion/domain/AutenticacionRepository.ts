import type { Usuario } from './Usuario';

export interface AutenticacionRepository {
  iniciarSesionConGoogle(): Promise<void>;
  obtenerUsuarioActual(): Promise<Usuario | null>;
  cerrarSesion(): Promise<void>;
}
