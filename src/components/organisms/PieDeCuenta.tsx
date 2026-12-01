import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radii, spacing, typography } from '@/theme';

/** Diámetro del avatar del pie, compartido por el círculo y la foto para evitar saltos. */
const DIAMETRO_AVATAR = 36;

/**
 * Iniciales del nombre visible para el avatar del pie de la barra.
 *
 * Toma la primera letra de las dos primeras palabras y devuelve un punto medio cuando la
 * cuenta todavía no cargó, para que el avatar nunca quede vacío.
 *
 * @param nombre - Nombre visible de la sesión.
 * @returns Las iniciales en mayúscula.
 */
function obtenerIniciales(nombre: string): string {
  const partes = nombre.split(/\s+/).filter(Boolean).slice(0, 2);

  if (partes.length === 0) {
    return '·';
  }

  return partes.map((parte) => parte.charAt(0).toUpperCase()).join('');
}

type PropiedadesPieDeCuenta = {
  /** Nombre visible de la cuenta. */
  nombre: string;
  /** Línea secundaria del pie: el plan del socio o el rol de quien administra. */
  detalle?: string;
  /** URL firmada de la foto de perfil; sin ella el avatar cae a las iniciales. */
  urlAvatar?: string | null;
  /** Abre el perfil. Sin este callback el bloque de la cuenta no es presionable. */
  alAbrirPerfil?: () => void;
  /** Cierra la sesión. */
  alSalir: () => void;
  /** Indica que el cierre de sesión está en curso, para deshabilitar el botón. */
  saliendo?: boolean;
};

/**
 * Pie de cuenta de una barra lateral: avatar, nombre, detalle y salida.
 *
 * Es la pieza compartida por la barra del socio y la del panel de administración, y por eso no
 * conoce la autenticación ni la navegación: todo lo que hace llega por props. Tiene dos acciones
 * y no una sola: el bloque de la cuenta y el botón de salir. Son dos `Pressable` hermanos, nunca
 * anidados, así el toque de salir no se lleva también la navegación. Cuando no llega
 * `alAbrirPerfil` —el panel no tiene pantalla de perfil— ese bloque se dibuja como `View` y deja
 * de ser presionable.
 *
 * El avatar muestra la foto cuando llega su URL firmada y cae a las iniciales cuando no hay
 * foto, cuando la carga de la imagen falla o cuando la cuenta todavía no cargó.
 *
 * @param props - Props del pie.
 * @param props.nombre - Nombre visible de la cuenta.
 * @param props.detalle - Línea secundaria opcional, como el plan o el rol.
 * @param props.urlAvatar - URL firmada de la foto de perfil, si existe.
 * @param props.alAbrirPerfil - Callback que abre el perfil; sin él el bloque no es accionable.
 * @param props.alSalir - Callback que cierra la sesión.
 * @param props.saliendo - Indica que el cierre de sesión está en curso.
 * @returns La cuenta con su nombre, detalle, el acceso al perfil opcional y el botón de salida.
 */
export function PieDeCuenta({
  nombre,
  detalle,
  urlAvatar = null,
  alAbrirPerfil,
  alSalir,
  saliendo = false,
}: PropiedadesPieDeCuenta) {
  const [urlFallida, setUrlFallida] = useState<string | null>(null);

  // Sólo se descarta la URL que falló: si la firma se renueva, la foto vuelve sola.
  const avatarUrl = urlAvatar ?? null;
  const fotoVigente = avatarUrl !== null && avatarUrl !== urlFallida ? avatarUrl : null;

  // Un solo bloque de contenido: el mismo se dibuja presionable o no según llegue el callback.
  const contenidoCuenta = (
    <>
      <View
        accessibilityElementsHidden={fotoVigente === null}
        importantForAccessibility={fotoVigente === null ? 'no' : 'auto'}
        style={estilos.avatar}
      >
        {fotoVigente ? (
          <Image
            accessibilityLabel={nombre ? `Foto de perfil de ${nombre}` : 'Foto de perfil'}
            onError={() => setUrlFallida(fotoVigente)}
            source={{ uri: fotoVigente }}
            style={estilos.foto}
          />
        ) : (
          <Text style={estilos.iniciales}>{obtenerIniciales(nombre)}</Text>
        )}
      </View>

      <View style={estilos.texto}>
        <Text numberOfLines={1} style={estilos.nombre}>
          {nombre || 'Tu cuenta'}
        </Text>
        {detalle ? (
          <Text numberOfLines={1} style={estilos.detalle}>
            {detalle}
          </Text>
        ) : null}
      </View>
    </>
  );

  return (
    <View style={estilos.cuenta}>
      {alAbrirPerfil ? (
        <Pressable
          accessibilityLabel="Abrir mi perfil"
          accessibilityRole="link"
          onPress={alAbrirPerfil}
          style={({ pressed }) => [estilos.perfil, pressed && estilos.presionado]}
        >
          {contenidoCuenta}
        </Pressable>
      ) : (
        <View style={estilos.perfil}>{contenidoCuenta}</View>
      )}

      <Pressable
        accessibilityLabel="Cerrar sesión"
        accessibilityRole="button"
        accessibilityState={{ disabled: saliendo }}
        disabled={saliendo}
        onPress={alSalir}
        style={({ pressed }) => [estilos.salir, pressed && estilos.presionado]}
      >
        <Svg
          fill="none"
          height={16}
          stroke={colors.textMuted}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.6}
          viewBox="0 0 24 24"
          width={16}
        >
          <Path d="M14 4H6v16h8M11 12h10M17 8l4 4-4 4" />
        </Svg>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cuenta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  perfil: {
    alignItems: 'center',
    borderRadius: radii.md,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    minWidth: 0,
    paddingHorizontal: spacing.xxs,
    paddingVertical: spacing.xxs,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.pill,
    flexShrink: 0,
    height: DIAMETRO_AVATAR,
    justifyContent: 'center',
    overflow: 'hidden',
    width: DIAMETRO_AVATAR,
  },
  foto: {
    borderRadius: radii.pill,
    height: DIAMETRO_AVATAR,
    width: DIAMETRO_AVATAR,
  },
  iniciales: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  texto: {
    flex: 1,
    minWidth: 0,
  },
  nombre: {
    ...typography.label,
    color: colors.text,
    fontWeight: '600',
  },
  detalle: {
    ...typography.label,
    color: colors.gold,
  },
  salir: {
    alignItems: 'center',
    borderRadius: radii.sm,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  presionado: {
    backgroundColor: colors.surfaceOverlay,
  },
});
