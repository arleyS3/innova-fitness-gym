import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

export default function PantallaNoEncontrada() {
  return (
    <>
      <Stack.Screen options={{ title: 'Página no encontrada' }} />
      <View style={estilos.contenedor}>
        <Text style={estilos.titulo}>No encontramos esta pantalla.</Text>
        <Link href="/" style={estilos.enlace}>
          <Text style={estilos.textoEnlace}>Volver al inicio de sesión</Text>
        </Link>
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.md,
  },
  titulo: { color: colors.text, fontSize: typography.heading, fontWeight: '700' },
  enlace: { marginTop: spacing.md, paddingVertical: spacing.md },
  textoEnlace: { color: colors.primary, fontSize: typography.body },
});
