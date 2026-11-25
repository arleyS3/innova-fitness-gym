import { StyleSheet, Text } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import { FormularioInicioSesion } from '../components/FormularioInicioSesion';
import { VitrinaAccesoWeb } from '../components/VitrinaAccesoWeb';

/**
 * Acceso de escritorio.
 *
 * Compone la vitrina editorial (`design/login-web/03-vitrina-editorial.html`) con el formulario
 * que comparte con la app móvil —validación, Google y recuperación incluidas— y muestra el alta
 * para socios: las cuentas de coach, administración y personal las crea el gimnasio.
 *
 * La pantalla móvil no se modifica; esta versión se resuelve únicamente en web.
 *
 * @returns La pantalla de inicio de sesión para el navegador.
 */
export function PantallaInicioSesionWeb() {
  return (
    <VitrinaAccesoWeb
      acento="en una sola"
      antetitulo="Acceso de socios, coaches y equipo"
      cola="cuenta."
      entradilla="Entrás con el correo que te dio el gimnasio y el sistema te lleva a lo tuyo: tus reservas, tus clases o el panel del equipo."
      titulo="Tu gimnasio,"
    >
      <Text accessibilityRole="header" style={estilos.tituloTarjeta}>
        Bienvenido de vuelta
      </Text>
      <Text style={estilos.subtituloTarjeta}>Ingresá con la cuenta que te dio el gimnasio.</Text>
      <FormularioInicioSesion />
    </VitrinaAccesoWeb>
  );
}

const estilos = StyleSheet.create({
  tituloTarjeta: {
    ...typography.subtitle,
    color: colors.text,
  },
  subtituloTarjeta: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
});
