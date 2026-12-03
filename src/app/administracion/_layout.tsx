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
import {
  moduloDeRuta,
  modulosDelPanelConCapacidades,
  type RutaModulo,
} from '@/features/administracion/domain/capacidades';
import { useCapacidadesPropias } from '@/features/administracion/hooks/useCapacidadesPropias';
import { colors, radii, spacing, typography } from '@/theme';

/** Ancho a partir del cual el panel usa la barra lateral de escritorio. */
const ANCHO_ESCRITORIO = 900;

/**
 * Pantallas del panel que cuelgan de un módulo sin ser un módulo propio.
 *
 * La guarda de la ruta pregunta a `moduloDeRuta`, que conoce solo las rutas que ofrece la barra
 * lateral. Sin este mapa, una pantalla de detalle quedaría sin módulo y se abriría por URL aunque
 * el rol no habilite el módulo del que cuelga. Las rutas que no están acá se resuelven como antes.
 */
const MODULO_DE_PANTALLA_SECUNDARIA: Record<string, RutaModulo> = {
  '/administracion/agenda-nueva': '/administracion/agenda',
};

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
  const { capacidades, cargando: cargandoCapacidades } = useCapacidadesPropias(esRecepcion);
  const { width } = useWindowDimensions();
  const conBarra = Platform.OS === 'web' && width >= ANCHO_ESCRITORIO;
  const modulos = modulosDelPanelConCapacidades(capacidades);
  const rutaActual = usePathname();
  const navegacion = useRouter();

  // Se espera también a las capacidades: decidir el módulo antes de que lleguen bloqueaba
  // pantallas que el rol sí puede abrir.
  if (cargando || (esRecepcion && cargandoCapacidades)) {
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

  // La barra lateral no ofrece lo que el rol no habilita, pero la ruta existe igual: entrar por
  // URL a Equipo, Roles o Reportes tiene que quedar bloqueado también en el cliente, y no solo
  // por el rechazo de la base.
  const moduloActual = moduloDeRuta(MODULO_DE_PANTALLA_SECUNDARIA[rutaActual] ?? rutaActual);
  const moduloPermitido =
    moduloActual === null || modulos.some((modulo) => modulo.id === moduloActual);

  if (!moduloPermitido) {
    return (
      <View style={estilos.centro}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Acceso restringido
        </Text>
        <Text style={estilos.texto}>
          Tu rol no habilita este módulo. Si lo necesitás, pedile a administración que lo active en
          Roles y permisos.
        </Text>
        <Redirect href={modulos[0]?.ruta ?? '/'} />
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
      <View style={[estilos.armazon, estilos.armazonApilado]}>
        <View style={estilos.barraSuperiorCompacta}>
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
        </View>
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
  armazonApilado: {
    flexDirection: 'column',
  },
  barraSuperiorCompacta: {
    backgroundColor: colors.surfaceBar,
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexShrink: 0,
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
