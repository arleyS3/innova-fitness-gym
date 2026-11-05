import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import type { AntiguedadEntrenando } from '../domain/progresoPersonal';

type TarjetaTiempoEntrenandoProps = {
  antiguedad: AntiguedadEntrenando;
};

/** Mancuerna mínima dibujada con vistas, sin depender de iconografía externa. */
function IconoMancuerna() {
  return (
    <View style={estilos.mancuerna}>
      <View style={estilos.peso} />
      <View style={estilos.barra} />
      <View style={estilos.peso} />
    </View>
  );
}

/**
 * Antigüedad del socio y su nivel de constancia derivado.
 * Sin fecha de alta se informa la ausencia de registro.
 */
export function TarjetaTiempoEntrenando({ antiguedad }: TarjetaTiempoEntrenandoProps) {
  const tieneRegistro = antiguedad.tieneRegistro;
  const [cantidad, ...resto] = tieneRegistro ? antiguedad.etiqueta.split(' ') : [];

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.cabecera}>
        <View style={estilos.icono}>
          <IconoMancuerna />
        </View>
        <View style={estilos.insignia} />
      </View>

      <View style={estilos.metrica}>
        {tieneRegistro ? (
          <>
            <Text style={estilos.cifra}>{cantidad}</Text>
            <Text style={estilos.unidad}>{resto.join(' ')}</Text>
          </>
        ) : (
          <Text style={estilos.sinDato}>Sin registro</Text>
        )}
      </View>

      <Text style={estilos.subtitulo}>ENTRENANDO</Text>
      <Text style={estilos.nivel}>{antiguedad.nivelEtiqueta}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    backgroundColor: colors.textSecondary,
    borderRadius: 1,
    height: 2,
    width: 8,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cifra: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 34,
  },
  icono: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.smPlus,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  insignia: {
    backgroundColor: colors.action,
    borderRadius: radii.md,
    height: 24,
    width: 24,
  },
  mancuerna: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  metrica: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  nivel: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    marginTop: 2,
  },
  peso: {
    backgroundColor: colors.textSecondary,
    borderRadius: 1.5,
    height: 8,
    width: 3,
  },
  sinDato: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  subtitulo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    marginTop: spacing.md,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flex: 1,
    padding: spacing.md,
  },
  unidad: {
    color: colors.textSecondary,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
  },
});
