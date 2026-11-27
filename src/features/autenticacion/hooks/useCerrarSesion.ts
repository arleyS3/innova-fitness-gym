import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';

/** Lo que el cierre de sesión necesita del router: solo llevar a otra pantalla. */
type NavegacionDeCierre = Pick<ReturnType<typeof useRouter>, 'replace'>;

/**
 * Cierra la sesión en el cliente: vacía la caché y vuelve al inicio de sesión.
 *
 * Se borra toda la caché de consultas y no una clave suelta, porque todas sus entradas están
 * acotadas a la cuenta que se va: sus roles, su usuario y cualquier lista que haya abierto.
 * Dejarlas vivas alcanzaba para que la siguiente persona del mismo dispositivo reusara datos
 * ajenos, porque varias consultas se declaran frescas por un minuto. Vaciar todo también cubre
 * cualquier consulta que se agregue en el futuro sin acordarse de esta lista.
 *
 * @param clienteConsultas - Cliente de consultas de la aplicación o de una prueba.
 * @param router - Router con el que se vuelve al inicio de sesión.
 */
export function cerrarSesionLocal(clienteConsultas: QueryClient, router: NavegacionDeCierre): void {
  clienteConsultas.clear();
  router.replace('/iniciar-sesion');
}

/** Hook que cierra la sesión y devuelve al inicio de sesión. */
export function useCerrarSesion() {
  const clienteConsultas = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => new SupabaseAutenticacionRepository(obtenerClienteSupabase()).cerrarSesion(),
    onSuccess: () => {
      cerrarSesionLocal(clienteConsultas, router);
    },
  });
}
