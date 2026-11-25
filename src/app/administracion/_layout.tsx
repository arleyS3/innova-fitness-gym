import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Redirect, Stack, usePathname, useRouter } from 'expo-router';

import { BarraLateralAdministracion } from '@/features/administracion/components/BarraLateralAdministracion';
import { useRolAdministracion } from '@/features/administracion';
import { modulosDelPanelConCapacidades } from '@/features/administracion/domain/capacidades';
import { useCapacidadesPropias } from '@/features/administracion/hooks/useCapacidadesPropias';
import { colors, radii, spacing, typography } from '@/theme';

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
  const { capacidades } = useCapacidadesPropias(esRecepcion);
  const { width } = useWindowDimensions();
  const conBarra = Platform.OS === 'web' && width >= ANCHO_ESCRITORIO;
  const modulos = modulosDelPanelConCapacidades(capacidades);
  const rutaActual = usePathname();
  const navegacion = useRouter();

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

  // Sin barra lateral, la navegación va arriba como pestañas: esconderla del todo dejaba al
  // panel sin forma de cambiar de módulo en pantallas angostas.
  if (!conBarra) {
    return (
      <View style={estilos.armazon}>
        <ScrollView
          contentContainerStyle={estilos.pestanas}
          horizontal
          showsHorizontalScrollIndicator={false}
        >
          {modulos.map((modulo) => {
            const activo = rutaActual.startsWith(modulo.ruta);

            return (
              <Pressable
                accessibilityLabel={`Ir a ${modulo.etiqueta}`}
                accessibilityRole="link"
                accessibilityState={{ selected: activo }}
                key={modulo.id}
                onPress={() => navegacion.push(modulo.ruta)}
                style={[estilos.pestana, activo && estilos.pestanaActiva]}
              >
                <Text style={[estilos.pestanaTexto, activo && estilos.pestanaTextoActivo]}>
                  {modulo.etiqueta}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={estilos.panel}>{pila}</View>
      </View>
    );
  }

  return (
    <View style={estilos.armazon}>
      <BarraLateralAdministracion />
      <View style={estilos.panel}>{pila}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pestanas: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  pestana: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  pestanaActiva: {
    backgroundColor: colors.selectionVeilStrong,
    borderColor: colors.selectionLine,
  },
  pestanaTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: 12,
  },
  pestanaTextoActivo: {
    color: colors.text,
  },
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
