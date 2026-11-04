import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { useUsuarioActual } from '@/features/autenticacion';
import { obtenerClienteSupabase } from '@/services/supabaseClient';
import { colors, spacing, typography } from '@/theme';

/** Muestra la pantalla de perfil con opción de cierre de sesión. */
export function PantallaPerfil() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const usuarioQuery = useUsuarioActual();
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  const usuario = usuarioQuery.data;

  async function manejarCerrarSesion() {
    try {
      setCerrandoSesion(true);
      await obtenerClienteSupabase().auth.signOut();
      queryClient.clear();
      router.replace('/iniciar-sesion');
    } finally {
      setCerrandoSesion(false);
    }
  }

  return (
    <SafeAreaView style={estilos.areaSegura}>
      <View style={estilos.contenido}>
        <Text style={estilos.etiqueta}>INNOVA FITNESS</Text>
        <Text style={estilos.titulo}>{usuario?.nombreVisible || 'Perfil'}</Text>
        <Text style={estilos.descripcion}>
          {usuario?.correoElectronico || 'Sesión activa en Innova Fitness Gym'}
        </Text>

        <View style={estilos.contenedorBoton}>
          <Boton
            titulo="Cerrar sesión"
            alPresionar={() => {
              void manejarCerrarSesion();
            }}
            cargando={cerrandoSesion}
            variante="secundario"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  areaSegura: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenedorBoton: {
    marginTop: spacing.xl,
    maxWidth: 280,
    width: '100%',
  },
  contenido: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  etiqueta: {
    ...typography.label,
    color: colors.supportViolet,
    letterSpacing: 1.5,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    marginTop: spacing.md,
    textAlign: 'center',
  },
});
