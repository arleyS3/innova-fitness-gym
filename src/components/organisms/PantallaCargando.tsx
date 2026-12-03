import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import * as ReactNative from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

/**
 * APIs de animación de la caída nativa.
 *
 * Se leen del módulo en vez de importarlas por nombre porque la rama web no las usa: así este
 * archivo se puede recorrer —en las pruebas del arranque, por ejemplo— sin que el módulo de
 * react-native tenga que declararlas.
 */
const { AccessibilityInfo, Animated, Easing } = ReactNative;

/** Texto visible por defecto de la espera. */
const MENSAJE_ESPERA = 'Cargando';

/**
 * Marca que react-native-web traduce al atributo `data-indicador-carga`.
 *
 * La hoja inyectada por `@/theme/loaderWeb` la usa como selector para animar los lóbulos; el
 * nombre tiene que coincidir con el de ese archivo. `ViewProps` no declara `dataSet`: el tipo lo
 * amplía `src/theme/focoWeb.ts`, que es donde nació la marca para los campos.
 */
const MARCA_WEB = { indicadorCarga: 'true' };

/** Lado del indicador, en píxeles: el mismo que ocupa en la hoja web. */
const LADO_INDICADOR = 40;

/** Grosor de la pista atenuada del indicador. */
const GROSOR_PISTA = 2;

/** Diámetro de cada lóbulo: el mismo tamaño relativo que el de la hoja web. */
const DIAMETRO_LOBULO = 14;

/** Radio de la órbita que recorren los lóbulos nativos. */
const RADIO_ORBITA = 13;

/** Duración de una vuelta completa; la hoja web declara los mismos 2 s. */
const DURACION_GIRO = 2000;

/** Lado libre que queda adentro de la pista. */
const LADO_INTERNO = LADO_INDICADOR - 2 * GROSOR_PISTA;

/** Lóbulos repartidos a 120° uno del otro, como la figura de la hoja web. */
const LOBULOS = [0, 1, 2].map((indice) => {
  const angulo = (indice * 2 * Math.PI) / 3 - Math.PI / 2;
  const centro = (LADO_INTERNO - DIAMETRO_LOBULO) / 2;

  return {
    left: centro + RADIO_ORBITA * Math.cos(angulo),
    top: centro + RADIO_ORBITA * Math.sin(angulo),
  };
});

/**
 * Indicador animado que usa la app fuera del navegador.
 *
 * Gira el grupo de lóbulos una vuelta cada 2 s, en línea recta como la hoja web. Si el sistema pide
 * menos movimiento, los lóbulos se quedan quietos: la espera sigue a la vista, pero nada gira.
 *
 * @returns El anillo con sus tres lóbulos.
 */
function IndicadorNativo() {
  const [giro] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let animacion: ReactNative.Animated.CompositeAnimation | null = null;
    let vigente = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((reducido) => {
      if (!vigente || reducido) {
        return;
      }

      animacion = Animated.loop(
        Animated.timing(giro, {
          duration: DURACION_GIRO,
          easing: Easing.linear,
          toValue: 1,
          useNativeDriver: true,
        }),
      );
      animacion.start();
    });

    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [giro]);

  const rotacion = giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View accessible={false} style={estilos.indicador}>
      <Animated.View style={[estilos.lobulos, { transform: [{ rotate: rotacion }] }]}>
        {LOBULOS.map((lobulo, indice) => (
          <View key={indice} style={[estilos.lobulo, lobulo]} />
        ))}
      </Animated.View>
    </View>
  );
}

/** Opciones de la pantalla de espera. */
type Props = {
  /** Texto visible de la espera; por defecto, «Cargando». */
  mensaje?: string;
};

/**
 * Pantalla de espera con el texto que necesita decir la ruta que espera.
 *
 * Se muestra en la primera pintura, mientras cargan las fuentes, y en la ruta inicial mientras se
 * resuelven la sesión y los roles. Existe una sola definición: si se duplicara, la espera del
 * arranque y la de la ruta podrían mostrar cosas distintas. El nombre accesible se conserva en
 * «Verificando tu sesión» —es lo que anuncia el lector de pantalla mientras la app resuelve la
 * sesión— y el texto visible puede ser más específico para la persona que mira.
 *
 * El indicador es el mismo en todas las plataformas: tres lóbulos de acento sobre la pista
 * atenuada. En web la animación la corre la hoja inyectada al arrancar y la vista solo lleva la
 * marca, porque los fondos animados no se pueden expresar con estilos de react-native; en nativo
 * la misma figura se dibuja con tres vistas y gira con el driver nativo, a la misma duración.
 *
 * @param props - Opciones de la espera.
 * @param props.mensaje - Texto visible; por defecto, «Cargando».
 * @returns La pantalla con el logo, el indicador animado y el texto de espera.
 */
export function PantallaEspera({ mensaje = MENSAJE_ESPERA }: Props) {
  return (
    <View style={estilos.pantallaCarga}>
      <Image
        accessible={false}
        resizeMode="contain"
        source={require('../../../assets/images/innova-logo-56586a.png')}
        style={estilos.logo}
      />
      <View
        accessibilityLabel="Verificando tu sesión"
        accessibilityLiveRegion="polite"
        accessibilityRole="progressbar"
        accessibilityState={{ busy: true }}
        style={estilos.estadoCarga}
      >
        {Platform.OS === 'web' ? (
          <View accessible={false} dataSet={MARCA_WEB} style={estilos.indicador} />
        ) : (
          <IndicadorNativo />
        )}
        <Text accessible={false} style={estilos.etiquetaCarga}>
          {mensaje}
        </Text>
      </View>
    </View>
  );
}

/**
 * La espera por defecto de la app, con «Cargando».
 *
 * Es el nombre que usan el arranque y la ruta inicial. Las rutas que necesitan decir qué esperan
 * usan `PantallaEspera` con su propio `mensaje`.
 *
 * @returns La pantalla de espera con el texto por defecto.
 */
export function PantallaCargando() {
  return <PantallaEspera />;
}

const estilos = StyleSheet.create({
  pantallaCarga: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  logo: {
    aspectRatio: 8 / 3,
    marginBottom: 36,
    maxWidth: 320,
    width: '100%',
  },
  estadoCarga: {
    alignItems: 'center',
    gap: spacing.smPlus,
  },
  // La pista atenuada queda en el anillo; los lóbulos de acento viajan adentro, recortados por el
  // radio de la pista igual que en la hoja web.
  indicador: {
    borderColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    borderWidth: GROSOR_PISTA,
    height: LADO_INDICADOR,
    overflow: 'hidden',
    width: LADO_INDICADOR,
  },
  lobulos: {
    height: LADO_INTERNO,
    width: LADO_INTERNO,
  },
  lobulo: {
    backgroundColor: colors.accent,
    borderRadius: radii.pill,
    height: DIAMETRO_LOBULO,
    position: 'absolute',
    width: DIAMETRO_LOBULO,
  },
  etiquetaCarga: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    lineHeight: 18,
  },
});
