import type { SupabaseClient, User } from '@supabase/supabase-js';

import type { AutenticacionRepository } from '../domain/AutenticacionRepository';
import type { ObjetivoPeso } from '../domain/credencialesRegistro';
import type { Usuario } from '../domain/Usuario';

/**
 * Origen del documento cuando el código corre en un navegador.
 *
 * Se decide por la presencia de `document` y no por `Platform` para no arrastrar
 * `react-native` a este módulo: los tests lo importan en Node y el paquete no se puede
 * interpretar ahí.
 *
 * @returns El origen con protocolo, o una cadena vacía fuera de la web.
 */
function obtenerOrigenWeb(): string {
  const navegador = globalThis as { document?: unknown; location?: { origin?: string } };

  if (typeof navegador.document === 'undefined') {
    return '';
  }

  return navegador.location?.origin ?? '';
}

/** Implementa la autenticación de Innova Fitness mediante Supabase Auth. */
export class SupabaseAutenticacionRepository implements AutenticacionRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async iniciarSesionConCorreo(correo: string, contrasena: string): Promise<Usuario> {
    const { data, error } = await this.cliente.auth.signInWithPassword({
      email: correo.trim(),
      password: contrasena,
    });

    if (error) throw error;

    return mapearUsuario(data.user);
  }

  async registrarConCorreo(
    nombre: string,
    correo: string,
    contrasena: string,
    emailRedirectTo: string,
    perfilInicial?: { objetivoPeso?: ObjetivoPeso; pesoKg?: number; tallaCm?: number },
  ): Promise<{ usuario: Usuario; requiereConfirmacion: boolean }> {
    const { data, error } = await this.cliente.auth.signUp({
      email: correo.trim().toLowerCase(),
      password: contrasena,
      options: {
        data: {
          full_name: nombre.trim(),
          ...(perfilInicial?.objetivoPeso ? { objetivo_peso: perfilInicial.objetivoPeso } : {}),
          ...(perfilInicial?.pesoKg === undefined ? {} : { peso_kg: perfilInicial.pesoKg }),
          ...(perfilInicial?.tallaCm === undefined ? {} : { talla_cm: perfilInicial.tallaCm }),
        },
        emailRedirectTo,
      },
    });
    if (error) throw error;
    if (!data.user) throw new Error('Supabase no devolvió el usuario registrado.');
    return { usuario: mapearUsuario(data.user), requiereConfirmacion: !data.session };
  }

  async confirmarCorreoConCodigo(codigo: string, flowId?: string): Promise<Usuario> {
    const { data, error } = await this.cliente.auth.exchangeCodeForSession(
      codigo,
      flowId ? { flowId } : undefined,
    );
    if (error) throw error;
    if (!data.user) throw new Error('Supabase no devolvió el usuario confirmado.');
    return mapearUsuario(data.user);
  }

  async solicitarRecuperacionContrasena(correo: string, redirectTo: string): Promise<void> {
    const { error } = await this.cliente.auth.resetPasswordForEmail(correo.trim().toLowerCase(), {
      redirectTo,
    });
    if (error) throw error;
  }

  async confirmarRecuperacionConCodigo(codigo: string, flowId?: string): Promise<Usuario> {
    const { data, error } = await this.cliente.auth.exchangeCodeForSession(
      codigo,
      flowId ? { flowId } : undefined,
    );
    if (error) throw error;
    if (!data.user) throw new Error('Supabase no devolvió el usuario de recuperación.');
    return mapearUsuario(data.user);
  }

  async actualizarContrasena(contrasena: string): Promise<Usuario> {
    const { data, error } = await this.cliente.auth.updateUser({ password: contrasena });
    if (error) throw error;
    if (!data.user) throw new Error('Supabase no devolvió el usuario actualizado.');
    return mapearUsuario(data.user);
  }

  async iniciarSesionConGoogle(): Promise<Usuario | null> {
    const origenWeb = obtenerOrigenWeb();

    if (origenWeb) {
      return this.iniciarSesionConGoogleEnWeb(origenWeb);
    }

    const Linking = await import('expo-linking');
    const WebBrowser = await import('expo-web-browser');
    const urlRedireccion = Linking.createURL('auth/callback');
    const { data, error } = await this.cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: urlRedireccion, skipBrowserRedirect: true },
    });

    if (error) throw error;
    if (!data.url) throw new Error('Supabase no devolvió la URL de autenticación.');

    const resultadoNavegador = await WebBrowser.openAuthSessionAsync(data.url, urlRedireccion);
    if (resultadoNavegador.type !== 'success') return null;

    const codigo = Linking.parse(resultadoNavegador.url).queryParams?.code;
    if (typeof codigo !== 'string') {
      throw new Error('No se recibió el código de autorización de Google.');
    }

    return this.completarInicioSesionConCodigo(codigo);
  }

  /**
   * Pide la autorización de Google con una redirección del documento completo.
   *
   * En el navegador no hay una sesión de navegador que abrir ni una app a la que volver: el
   * código PKCE regresa a `/auth/callback`, que lo canjea con `completarInicioSesionConCodigo`.
   * Por eso este camino no devuelve usuario: el documento ya está navegando a Google.
   *
   * @returns `null`, porque la página se va antes de tener una sesión.
   */
  private async iniciarSesionConGoogleEnWeb(origen: string): Promise<null> {
    const { error } = await this.cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${origen}/auth/callback` },
    });

    if (error) throw error;

    return null;
  }

  async completarInicioSesionConCodigo(codigo: string): Promise<Usuario> {
    const { data, error } = await this.cliente.auth.exchangeCodeForSession(codigo);

    if (error) throw error;
    if (!data.user) throw new Error('Supabase no devolvió el usuario autenticado.');

    return mapearUsuario(data.user);
  }

  async obtenerUsuarioActual(): Promise<Usuario | null> {
    const { data, error } = await this.cliente.auth.getSession();

    if (error) throw error;

    return data.session ? mapearUsuario(data.session.user) : null;
  }

  async cerrarSesion(): Promise<void> {
    const { error } = await this.cliente.auth.signOut();

    if (error) throw error;
  }
}

function mapearUsuario(usuario: User): Usuario {
  const metadatos = usuario.user_metadata;
  const nombre = [metadatos['full_name'], metadatos['name']].find(
    (valor): valor is string => typeof valor === 'string',
  );

  return {
    identificador: usuario.id,
    correoElectronico: usuario.email ?? null,
    nombreVisible: nombre ?? null,
  };
}
