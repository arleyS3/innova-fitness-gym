import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { colors, fontFamily, radii, spacing, typography } from '@/theme';

/** Ancho a partir del cual la vitrina muestra las dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Capacidades que sostiene la cuenta, sin revelar el rol ni su destino. */
const CAPACIDADES = ['Reservas', 'Progreso', 'Acceso QR'] as const;

type PropiedadesVitrinaAccesoWeb = {
  /** Etiqueta en cápsula sobre el titular. */
  antetitulo: string;
  /** Palabras iniciales del titular. */
  titulo: string;
  /** Palabras del titular que llevan el acento azul del sistema. */
  acento: string;
  /** Resto del titular, después del acento. */
  cola?: string;
  /** Párrafo de apoyo bajo el titular. */
  entradilla: string;
  /** Contenido de la columna de la derecha. */
  children: ReactNode;
};

/**
 * Vitrina editorial compartida por las pantallas web del acceso.
 *
 * Reproduce `design/login-web/03-vitrina-editorial.html`: columna de marca con el degradado de
 * acción, la firma INNOVA en contorno y las capacidades de la cuenta, más una columna de contenido
 * sobre superficie elevada. Las pantallas móviles no se tocan: esto vive solo en web.
 *
 * Recibe la declaración de marca y el contenido de la columna derecha.
 */
export function VitrinaAccesoWeb({
  antetitulo,
  titulo,
  acento,
  cola,
  entradilla,
  children,
}: PropiedadesVitrinaAccesoWeb) {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;

  return (
    <ScrollView contentContainerStyle={estilos.pagina} style={estilos.fondo}>
      <View style={[estilos.composicion, dosColumnas && estilos.composicionAncha]}>
        <View
          style={[estilos.vitrina, dosColumnas ? estilos.vitrinaAncha : estilos.vitrinaApilada]}
          testID="vitrina-marca"
        >
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg height="100%" width="100%">
              <Defs>
                <LinearGradient id="degradadoAccion" x1="0" x2="0.45" y1="0" y2="1">
                  <Stop offset="0" stopColor={colors.surface} />
                  <Stop offset="0.34" stopColor="#1B0F4A" />
                  <Stop offset="0.72" stopColor={colors.actionGradientMid} />
                  <Stop offset="1" stopColor={colors.action} />
                </LinearGradient>
              </Defs>
              <Rect fill="url(#degradadoAccion)" height="100%" width="100%" x="0" y="0" />
            </Svg>
          </View>

          <View pointerEvents="none" style={estilos.firma}>
            <Svg
              height="100%"
              preserveAspectRatio="xMinYMax meet"
              viewBox="0 0 1000 210"
              width="100%"
            >
              <SvgText
                fill="none"
                fontFamily={fontFamily.outfit.bold}
                fontSize={200}
                lengthAdjust="spacingAndGlyphs"
                stroke="rgba(255, 255, 255, 0.19)"
                strokeWidth={1.1}
                textLength={1000}
                x={0}
                y={172}
              >
                INNOVA
              </SvgText>
            </Svg>
          </View>

          <Image
            accessibilityLabel="Innova Fitness Gym"
            resizeMode="contain"
            source={require('../../../../assets/images/innova-logo-56586a.png')}
            style={estilos.logo}
          />

          <View style={estilos.declaracion}>
            <View style={estilos.antetitulo}>
              <View style={estilos.puntoAntetitulo} />
              <Text style={estilos.textoAntetitulo}>{antetitulo}</Text>
            </View>

            <Text
              accessibilityRole="header"
              style={[estilos.titulo, !dosColumnas && estilos.tituloApilado]}
            >
              {titulo} <Text style={estilos.tituloAcento}>{acento}</Text>
              {cola ? ` ${cola}` : null}
            </Text>

            <Text style={[estilos.entradilla, !dosColumnas && estilos.entradillaApilada]}>
              {entradilla}
            </Text>

            <View style={[estilos.capacidades, !dosColumnas && estilos.capacidadesApiladas]}>
              {CAPACIDADES.map((capacidad, indice) => (
                <View
                  key={capacidad}
                  style={[estilos.capacidad, indice > 0 && estilos.capacidadSeparada]}
                >
                  <Text style={estilos.textoCapacidad}>{capacidad}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <View style={[estilos.acceso, dosColumnas && estilos.accesoAncho]}>
          <View style={estilos.tarjeta}>{children}</View>
        </View>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  fondo: {
    backgroundColor: colors.background,
    flex: 1,
  },
  pagina: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  composicion: {
    alignSelf: 'center',
    gap: spacing.lg,
    maxWidth: 1180,
    width: '100%',
  },
  composicionAncha: {
    alignItems: 'stretch',
    flexDirection: 'row',
    gap: spacing.xl,
    minHeight: 720,
  },
  vitrina: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    justifyContent: 'space-between',
    overflow: 'hidden',
    padding: spacing.xl,
    position: 'relative',
  },
  vitrinaAncha: {
    flex: 1.15,
    paddingBottom: 72,
    paddingTop: 40,
  },
  vitrinaApilada: {
    padding: spacing.lg,
    paddingBottom: 64,
  },
  firma: {
    bottom: -26,
    height: 132,
    left: spacing.xl,
    overflow: 'hidden',
    position: 'absolute',
    right: spacing.xl,
  },
  logo: {
    height: 52,
    width: 140,
  },
  declaracion: {
    gap: spacing.md,
    maxWidth: 520,
  },
  antetitulo: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(8, 10, 26, 0.5)',
    borderColor: 'rgba(215, 164, 255, 0.34)',
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: 6,
  },
  puntoAntetitulo: {
    backgroundColor: colors.supportVioletSoft,
    borderRadius: radii.pill,
    height: 6,
    width: 6,
  },
  textoAntetitulo: {
    ...typography.label,
    color: colors.supportVioletSoft,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
  },
  titulo: {
    color: colors.surfaceLight,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 54,
    letterSpacing: -1.5,
    lineHeight: 58,
  },
  tituloApilado: {
    fontSize: 34,
    letterSpacing: -0.8,
    lineHeight: 39,
  },
  tituloAcento: {
    color: colors.supportBlue,
  },
  entradilla: {
    ...typography.body,
    color: colors.surfaceLight,
    fontSize: 15,
    lineHeight: 24,
    maxWidth: 440,
  },
  entradillaApilada: {
    fontSize: 14,
    lineHeight: 21,
  },
  capacidadesApiladas: {
    flexWrap: 'wrap',
    gap: spacing.sm,
    rowGap: spacing.sm,
  },
  capacidades: {
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
    borderTopWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.sm,
    paddingTop: spacing.md,
  },
  capacidad: {
    paddingRight: spacing.md,
  },
  capacidadSeparada: {
    borderLeftColor: 'rgba(255, 255, 255, 0.22)',
    borderLeftWidth: 1,
    paddingLeft: spacing.md,
  },
  textoCapacidad: {
    ...typography.label,
    color: colors.surfaceLight,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
  },
  acceso: {
    justifyContent: 'center',
    width: '100%',
  },
  accesoAncho: {
    flex: 0.85,
    maxWidth: 460,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
});
