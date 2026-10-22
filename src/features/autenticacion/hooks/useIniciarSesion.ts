import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import type { CredencialesInicioSesion } from '../domain/credencialesInicioSesion';
import type { Usuario } from '../domain/Usuario';
import { SupabaseAutenticacionRepository } from '../data/SupabaseAutenticacionRepository';
import { claveConsultaUsuarioActual } from './useUsuarioActual';

type AccionInicioSesion =
  { tipo: 'correo'; credenciales: CredencialesInicioSesion } | { tipo: 'google' };

/** Ejecuta el inicio de sesión y actualiza la caché de autenticación. */
export function useIniciarSesion() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const mutacion = useMutation({
    mutationFn: async (accion: AccionInicioSesion): Promise<Usuario | null> => {
      const repositorio = new SupabaseAutenticacionRepository(obtenerClienteSupabase());

      if (accion.tipo === 'google') return repositorio.iniciarSesionConGoogle();

      return repositorio.iniciarSesionConCorreo(
        accion.credenciales.correo,
        accion.credenciales.contrasena,
      );
    },
    onSuccess: async (usuario) => {
      if (!usuario) return;

      queryClient.setQueryData(claveConsultaUsuarioActual, usuario);
      router.replace('/(tabs)');
    },
  });

  return {
    error: mutacion.error,
    estaEnProceso: mutacion.isPending,
    iniciarConCorreo: (credenciales: CredencialesInicioSesion) =>
      mutacion.mutate({ tipo: 'correo', credenciales }),
    iniciarConGoogle: () => mutacion.mutate({ tipo: 'google' }),
    reiniciar: mutacion.reset,
  };
}
