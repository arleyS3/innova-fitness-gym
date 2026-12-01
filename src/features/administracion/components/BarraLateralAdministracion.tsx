import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { ICONOS_MODULO } from '@/features/administracion/components/iconosModulo';
import { modulosDelPanelConCapacidades } from '@/features/administracion/domain/capacidades';
import { useCapacidadesPropias } from '@/features/administracion/hooks/useCapacidadesPropias';
import { colors, radii, spacing, typography } from '@/theme';

/** Ancho fijo de la barra lateral en escritorio. */
const ANCHO_BARRA = 232;

/** Calcula hasta dos iniciales del nombre visible. */
function inicialesDe(nombre: string | null, correo: string | null): string {
  const base = nombre ?? correo ?? '';
  const palabras = base.split(/\s+/).filter(Boolean);

  if (palabras.length === 0) {
    return '·';
  }

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toLocaleUpperCase())
    .join('');
}

/**
 * Barra lateral del panel de administración.
 *
 * Agrupa la navegación del panel, la marca y la sesión del personal. Solo muestra los módulos
 * que el rol de la cuenta puede abrir, y solo aparece en pantallas anchas de web; en móvil el
 * panel usa la navegación de pila.
 *
 * @returns La barra lateral del panel.
 */
export function BarraLateralAdministracion() {
  const rutaActual = usePathname();
  const navegacion = useRouter();
  const { data: usuario } = useUsuarioActual();
  const { capacidades } = useCapacidadesPropias();
  const cerrarSesion = useCerrarSesion();
  const iniciales = inicialesDe(usuario?.nombreVisible ?? null, usuario?.correoElectronico ?? null);
  const modulos = modulosDelPanelConCapacidades(capacidades);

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
        <Text style={estilos.grupo}>Administración</Text>

        {modulos.map((enlace) => {
          const activo = rutaActual.startsWith(enlace.ruta);

          return (
            <Pressable
              accessibilityLabel={`Ir a ${enlace.etiqueta}`}
              accessibilityRole="link"
              accessibilityState={{ selected: activo }}
              key={enlace.ruta}
              onPress={() => navegacion.push(enlace.ruta)}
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
        <View style={estilos.identidad}>
          <View style={estilos.avatar}>
            <Text style={estilos.iniciales}>{iniciales}</Text>
          </View>
          <View style={estilos.datosSesion}>
            <Text numberOfLines={1} style={estilos.nombreSesion}>
              {usuario?.nombreVisible ?? 'Administración'}
            </Text>
            <Text numberOfLines={1} style={estilos.correoSesion}>
              {usuario?.correoElectronico ?? ''}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityLabel="Cerrar sesión"
          accessibilityRole="button"
          disabled={cerrarSesion.isPending}
          onPress={() => cerrarSesion.mutate()}
          style={({ pressed }) => [estilos.salir, pressed && estilos.salirPresionado]}
        >
          <Text style={estilos.textoSalir}>
            {cerrarSesion.isPending ? 'Saliendo…' : 'Cerrar sesión'}
          </Text>
        </Pressable>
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
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  identidad: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.pill,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  iniciales: {
    ...typography.label,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  datosSesion: {
    flexShrink: 1,
  },
  nombreSesion: {
    ...typography.label,
    color: colors.text,
  },
  correoSesion: {
    ...typography.label,
    color: colors.textMuted,
    fontSize: 11,
  },
  salir: {
    borderRadius: radii.sm,
    paddingVertical: spacing.xs,
  },
  salirPresionado: {
    opacity: 0.7,
  },
  textoSalir: {
    ...typography.label,
    color: colors.textMuted,
  },
});
