import { useQuery } from '@tanstack/react-query';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { obtenerUrlAvatar } from '../data/avatarPerfil';

/** Clave de caché de la foto de perfil del titular. */
export const claveConsultaAvatar = ['perfil', 'avatar'] as const;

/** Consulta la URL firmada de la foto de perfil del titular autenticado. */
export function useAvatarPerfil(usuarioId?: string) {
  return useQuery<string | null>({
    queryKey: [...claveConsultaAvatar, usuarioId],
    enabled: Boolean(usuarioId),
    queryFn: () => obtenerUrlAvatar(obtenerClienteSupabase(), usuarioId as string),
    staleTime: 1000 * 60 * 10,
  });
}
