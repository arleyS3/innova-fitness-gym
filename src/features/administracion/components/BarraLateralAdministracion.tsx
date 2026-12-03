import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

import { PieDeCuenta } from '@/components/organisms/PieDeCuenta';

import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { ICONOS_MODULO } from '@/features/administracion/components/iconosModulo';
import {
  modulosDelPanelConCapacidades,
  type ModuloPanel,
} from '@/features/administracion/domain/capacidades';
import { useCapacidadesPropias } from '@/features/administracion/hooks/useCapacidadesPropias';
import { colors, radii, spacing, typography } from '@/theme';

/** Ancho fijo de la barra lateral en escritorio. */
const ANCHO_BARRA = 232;

/** Fila de navegación de la barra lateral. */
type EnlaceBarraLateral = {
  /** Módulo del panel cuyo trazo dibuja la fila. */
  id: ModuloPanel;
  /** Etiqueta visible. */
  etiqueta: string;
  /** Ruta de expo-router a la que navega. */
  ruta: string;
};

/** Propiedades de la barra lateral. */
type PropiedadesBarraLateral = {
  /**
   * Enlaces que dibuja la barra. Sin esta prop se usan los módulos que habilitan las
   * capacidades de la cuenta, que es lo que ve el panel de gestión.
   */
  enlaces?: readonly EnlaceBarraLateral[];
  /** Título del grupo de navegación; por defecto, el del panel. */
  grupo?: string;
};

/**
 * Barra lateral del panel de administración.
 *
 * Agrupa la navegación del panel, la marca y la sesión del personal. Solo muestra los módulos
 * que el rol de la cuenta puede abrir, y solo aparece en pantallas anchas de web; en móvil el
 * panel usa la navegación de pila.
 *
 * El pie es la misma pieza compartida que la barra del socio (`PieDeCuenta`), pero sin perfil y
 * sin foto: el panel no tiene pantalla de perfil ni avatar de cuenta, así que solo lleva la
 * identidad del personal y el icono de salida.
 *
 * La barra también viste la pantalla de «Mi clase» del coach. Ahí recibe sus enlaces por props
 * —los módulos del panel que permitan sus capacidades y su clase— para que las dos superficies
 * compartan la misma navegación sin que el coach vea módulos que no puede abrir.
 *
 * @param props - Props de la barra.
 * @param props.enlaces - Enlaces a dibujar; por defecto, los módulos que habilitan las capacidades.
 * @param props.grupo - Título del grupo de navegación.
 * @returns La barra lateral del panel.
 */
export function BarraLateralAdministracion({
  enlaces,
  grupo = 'Administración',
}: PropiedadesBarraLateral = {}) {
  const rutaActual = usePathname();
  const navegacion = useRouter();
  const { data: usuario } = useUsuarioActual();
  const { capacidades } = useCapacidadesPropias();
  const cerrarSesion = useCerrarSesion();
  const modulos = enlaces ?? modulosDelPanelConCapacidades(capacidades);

  return (
    <View style={estilos.barra}>
      <View style={estilos.marca}>
        <View style={estilos.cajaLogo}>
          <Image
            accessibilityLabel="Innova Fitness"
            resizeMode="contain"
            source={require('../../../../assets/images/innova-logo-56586a.png')}
            style={estilos.logo}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={estilos.navegacion} style={estilos.desplazable}>
        <Text style={estilos.grupo}>{grupo}</Text>

        {modulos.map((enlace) => {
          const activo = rutaActual.startsWith(enlace.ruta);

          return (
            <Pressable
              accessibilityLabel={`Ir a ${enlace.etiqueta}`}
              accessibilityRole="link"
              accessibilityState={{ selected: activo }}
              key={enlace.ruta}
              onPress={() => navegacion.push(enlace.ruta as Href)}
              style={[estilos.enlace, activo && estilos.enlaceActivo]}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={estilos.cajaIcono}
              >
                <Svg
                  fill="none"
                  height={20}
                  stroke={activo ? colors.selection : colors.textMuted}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.6}
                  viewBox="0 0 24 24"
                  width={20}
                >
                  <Path d={ICONOS_MODULO[enlace.id]} />
                </Svg>
              </View>

              <Text style={[estilos.textoEnlace, activo && estilos.textoEnlaceActivo]}>
                {enlace.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={estilos.sesion}>
        <PieDeCuenta
          alSalir={() => cerrarSesion.mutate()}
          detalle={usuario?.correoElectronico ?? ''}
          nombre={usuario?.nombreVisible ?? 'Administración'}
          saliendo={cerrarSesion.isPending}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    borderRightColor: colors.divider,
    borderRightWidth: 1,
    gap: spacing.xxl,
    height: '100%',
    minHeight: 0,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    width: ANCHO_BARRA,
  },
  marca: {
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xxs,
  },
  cajaLogo: {
    height: 34,
    width: 91,
  },
  logo: {
    // Misma caja que la barra del socio.
    height: '100%',
    width: '100%',
  },
  desplazable: {
    flex: 1,
    minHeight: 0,
  },
  navegacion: {
    gap: spacing.xxs,
    paddingBottom: spacing.sm,
  },
  grupo: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.6,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.smPlus,
    textTransform: 'uppercase',
  },
  enlace: {
    alignItems: 'center',
    // El borde se reserva siempre para que la fila no se desplace al quedar activa.
    borderLeftColor: 'transparent',
    borderLeftWidth: 2,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.smPlus,
    marginBottom: spacing.xxs,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
  },
  enlaceActivo: {
    backgroundColor: colors.surfaceRaised,
    borderLeftColor: colors.selection,
  },
  cajaIcono: {
    alignItems: 'center',
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  textoEnlace: {
    ...typography.body,
    color: colors.textMuted,
  },
  textoEnlaceActivo: {
    color: colors.text,
    fontWeight: '600',
  },
  sesion: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    paddingTop: spacing.md,
  },
});
