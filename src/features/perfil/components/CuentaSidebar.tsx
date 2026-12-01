import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { useMembresiaActual } from '@/features/membresia';
import { colors, radii, spacing, typography } from '@/theme';

import { useAvatarPerfil } from '../hooks/useAvatarPerfil';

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

/**
 * Pie de la barra lateral del socio en escritorio.
 *
 * Muestra la cuenta activa y el cierre de sesión: las mismas dos cosas que ya ofrece el
 * Perfil (`PantallaPerfil`), sin agregar acciones nuevas. En el rail de tableta no se
 * renderiza, porque ahí la barra sólo conserva los íconos de navegación.
 *
 * El avatar muestra la foto de perfil cuando la consulta ya devolvió su URL firmada y cae a
 * las iniciales mientras carga, cuando la cuenta no tiene foto, cuando la carga de la imagen
 * falla o cuando no hay sesión.
 *
 * @returns La cuenta con su nombre, plan y botón de salida.
 */
export function CuentaSidebar() {
  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const cerrarSesion = useCerrarSesion();
  const avatarQuery = useAvatarPerfil(usuarioQuery.data?.identificador);
  const [urlFallida, setUrlFallida] = useState<string | null>(null);

  const nombre = usuarioQuery.data?.nombreVisible?.trim() ?? '';
  const membresia = membresiaQuery.data ?? null;
  const detalle = membresia
    ? `${membresia.condiciones.nombre} · ${membresia.diasRestantes} días`
    : 'Sin membresía activa';

  // Sólo se descarta la URL que falló: si la firma se renueva, la foto vuelve sola.
  const avatarUrl = avatarQuery.data ?? null;
  const fotoVigente = avatarUrl !== null && avatarUrl !== urlFallida ? avatarUrl : null;

  return (
    <View style={estilos.cuenta}>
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
        <Text numberOfLines={1} style={estilos.detalle}>
          {detalle}
        </Text>
      </View>

      <Pressable
        accessibilityLabel="Cerrar sesión"
        accessibilityRole="button"
        accessibilityState={{ disabled: cerrarSesion.isPending }}
        disabled={cerrarSesion.isPending}
        onPress={() => cerrarSesion.mutate()}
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
    gap: spacing.smPlus,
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
