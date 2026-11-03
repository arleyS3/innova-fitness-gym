import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';

import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { subirAvatar } from '../data/avatarPerfil';
import { claveConsultaAvatar } from './useAvatarPerfil';

/**
 * Hook que abre la galería y reemplaza la foto de perfil del titular.
 *
 * Devuelve `false` sin error cuando la persona cancela la selección.
 */
export function useCambiarAvatar(usuarioId?: string) {
  const clienteConsultas = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!usuarioId) {
        throw new Error('Necesitás una sesión activa para cambiar tu foto.');
      }

      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permiso.granted) {
        throw new Error('Necesitamos acceso a tus fotos para cambiar el avatar.');
      }

      const seleccion = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        mediaTypes: ['images'],
        quality: 0.7,
      });

      if (seleccion.canceled || !seleccion.assets[0]?.uri) {
        return false;
      }

      await subirAvatar(obtenerClienteSupabase(), usuarioId, seleccion.assets[0].uri);
      return true;
    },
    onSuccess: (cambio) => {
      if (cambio) {
        void clienteConsultas.invalidateQueries({ queryKey: claveConsultaAvatar });
      }
    },
  });
}
