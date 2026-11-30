import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { colors, radii, spacing, typography } from '@/theme';

/**
 * Inicio de recepción en el teléfono.
 *
 * Es la pantalla que ve el personal de recepción al entrar desde el móvil: una sola acción
 * principal, el escaneo del pase, y una salida a la app del socio.
 *
 * @returns La pantalla de inicio de recepción.
 */
export default function InicioRecepcion() {
  const margenes = useSafeAreaInsets();
  const navegacion = useRouter();
  const { data: usuario } = useUsuarioActual();
  const cerrarSesion = useCerrarSesion();
  const nombre = usuario?.nombreVisible ?? 'Recepción';

  return (
    <ScrollView
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: margenes.top + spacing.lg, paddingBottom: margenes.bottom + spacing.xl },
      ]}
      style={estilos.pantalla}
    >
      <View style={estilos.cabecera}>
        <Text style={estilos.etiqueta}>Recepción</Text>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {nombre}
        </Text>
        <Text style={estilos.entradilla}>Registrá el ingreso de un socio escaneando su pase.</Text>
      </View>

      <Pressable
        accessibilityLabel="Registrar ingreso al gimnasio"
        accessibilityRole="button"
        onPress={() => navegacion.push('/recepcion/ingreso')}
        style={({ pressed }) => [estilos.accionPrincipal, pressed && estilos.presionado]}
      >
        <Text style={estilos.tituloAccion}>Registrar ingreso</Text>
        <Text style={estilos.textoAccion}>Escaneá el pase del socio</Text>
      </Pressable>

      <View style={estilos.accionesSecundarias}>
        <Pressable
          accessibilityLabel="Ver la app del socio"
          accessibilityRole="button"
          onPress={() => navegacion.push('/(socio)/(tabs)')}
          style={({ pressed }) => [estilos.accionSecundaria, pressed && estilos.presionado]}
        >
          <Text style={estilos.textoSecundario}>Ver la app del socio</Text>
        </Pressable>

        {Platform.OS === 'web' ? (
          <Pressable
            accessibilityLabel="Abrir el panel de administración"
            accessibilityRole="button"
            onPress={() => navegacion.push('/administracion/clases')}
            style={({ pressed }) => [estilos.accionSecundaria, pressed && estilos.presionado]}
          >
            <Text style={estilos.textoSecundario}>Panel de administración</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityLabel="Cerrar sesión"
          accessibilityRole="button"
          disabled={cerrarSesion.isPending}
          onPress={() => cerrarSesion.mutate()}
          style={({ pressed }) => [estilos.accionSecundaria, pressed && estilos.presionado]}
        >
          <Text style={estilos.textoSecundario}>
            {cerrarSesion.isPending ? 'Saliendo…' : 'Cerrar sesión'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: 640,
    paddingHorizontal: spacing.lg,
    width: '100%',
  },
  cabecera: {
    gap: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  titulo: {
    ...typography.title,
    color: colors.text,
  },
  entradilla: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 420,
  },
  accionPrincipal: {
    backgroundColor: colors.primary,
    borderRadius: radii.xl,
    gap: 4,
    justifyContent: 'center',
    minHeight: 120,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  presionado: {
    opacity: 0.85,
  },
  tituloAccion: {
    ...typography.subtitle,
    color: colors.text,
    fontSize: 20,
  },
  textoAccion: {
    ...typography.body,
    color: colors.supportViolet,
  },
  accionesSecundarias: {
    gap: spacing.sm,
  },
  accionSecundaria: {
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  textoSecundario: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
