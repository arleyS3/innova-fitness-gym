import 'react-native-url-polyfill/auto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { almacenamientoSesionSupabase } from '@/storage/sesionSupabaseStorage';

let cliente: SupabaseClient | undefined;

/** Crea y reutiliza el cliente de Supabase configurado para la aplicación.
 *
 * @throws {Error} Si falta la URL o la clave pública del proyecto.
 */
export function obtenerClienteSupabase(): SupabaseClient {
  if (cliente) return cliente;

  const direccionProyecto = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const claveAnonima = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!direccionProyecto || !claveAnonima) {
    throw new Error('Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY.');
  }

  cliente = createClient(direccionProyecto, claveAnonima, {
    auth: {
      storage: almacenamientoSesionSupabase,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });

  return cliente;
}
