import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Redirect, Stack } from 'expo-router';

import { BarraLateralAdministracion } from '@/features/administracion/components/BarraLateralAdministracion';
import { useRolAdministracion } from '@/features/administracion';
import { colors, spacing, typography } from '@/theme';

/** Ancho a partir del cual el panel usa la barra lateral de escritorio. */
const ANCHO_ESCRITORIO = 900;

/**
 * Protege el panel de gestión y le da su propio armazón.
 *
 * El panel es el armazón del personal en el navegador: entran administración y recepción, y las
 * pantallas filtran sus módulos por rol. En web ancha muestra la barra lateral de gestión; en
 * pantallas angostas y en móvil usa una pila sin barra. La comprobación de rol decide qué se
 * muestra, pero el servidor vuelve a exigir el rol en cada escritura: esta guarda no es la
 * frontera de seguridad.
 *
 * @returns El panel con su navegación, o una redirección si la cuenta no es del personal.
 */
export default function LayoutAdministracion() {
  const { cargando, esRecepcion } = useRolAdministracion();
  const { width } = useWindowDimensions();
  const conBarra = Platform.OS === 'web' && width >= ANCHO_ESCRITORIO;

  if (cargando) {
    return (
      <View style={estilos.centro}>
        <ActivityIndicator accessibilityLabel="Comprobando permisos" color={colors.text} />
      </View>
    );
  }

  if (!esRecepcion) {
    return (
      <View style={estilos.centro}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Acceso restringido
        </Text>
        <Text style={estilos.texto}>
          El panel de gestión requiere una cuenta de administración o recepción.
        </Text>
        <Redirect href="/" />
      </View>
    );
  }

  const pila = (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerShown: false,
      }}
    />
  );

  if (!conBarra) {
    return pila;
  }

  return (
    <View style={estilos.armazon}>
      <BarraLateralAdministracion />
      <View style={estilos.panel}>{pila}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  armazon: {
    backgroundColor: colors.background,
    flex: 1,
    flexDirection: 'row',
  },
  panel: {
    flex: 1,
    minWidth: 0,
  },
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
