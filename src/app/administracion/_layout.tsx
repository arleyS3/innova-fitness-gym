import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useRolAdministracion } from '@/features/administracion';
import { colors, spacing, typography } from '@/theme';

/**
 * Protege el panel de administración.
 *
 * La comprobación de rol decide qué se muestra; el servidor vuelve a exigir el rol
 * `admin` en cada escritura, así que esta guarda no es la frontera de seguridad.
 *
 * @returns El stack del panel, o una redirección si la cuenta no administra el gimnasio.
 */
export default function LayoutAdministracion() {
  const { cargando, esAdministrador } = useRolAdministracion();

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator accessibilityLabel="Comprobando permisos" color={colors.text} />
      </View>
    );
  }

  if (!esAdministrador) {
    return (
      <View style={estilos.centro}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Acceso restringido
        </Text>
        <Text style={estilos.texto}>
          El panel de gestión requiere una cuenta con rol de administración.
        </Text>
        <Redirect href="/" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerShown: false,
      }}
    />
  );
}

const estilos = StyleSheet.create({
  centro: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  texto: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 420,
    textAlign: 'center',
  },
});
