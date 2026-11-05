import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

import { FormularioInicioSesion } from '../components/FormularioInicioSesion';

/** Ancho a partir del cual la pantalla muestra la composición en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Secciones que resume el panel, para dar contexto antes de entrar. */
const SECCIONES = ['Clases y horarios', 'Planes y cobros', 'Equipo de coaches'];

/**
 * Acceso de escritorio.
 *
 * Reutiliza el mismo formulario que la app móvil —con su validación, Google y recuperación de
 * contraseña— y cambia solo la composición: una columna de marca y otra con el formulario. La
 * pantalla móvil no se modifica; esta versión se resuelve únicamente en web.
 *
 * @returns La pantalla de inicio de sesión para el navegador.
 */
export function PantallaInicioSesionWeb() {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;

  return (
    <ScrollView contentContainerStyle={estilos.pagina} style={estilos.fondo}>
      <View style={[estilos.composicion, dosColumnas && estilos.composicionAncha]}>
        <View style={[estilos.marca, dosColumnas && estilos.marcaAncha]}>
          <Image
            accessibilityLabel="Innova Fitness Gym"
            resizeMode="contain"
            source={require('../../../../assets/images/innova-logo-56586a.png')}
            style={estilos.logo}
          />
          <View style={estilos.textoMarca}>
            <Text style={estilos.etiqueta}>Panel de gestión</Text>
            <Text accessibilityRole="header" style={estilos.titulo}>
              Administrá tu gimnasio desde el navegador.
            </Text>
            <Text style={estilos.entradilla}>
              Las cuentas de socio siguen usando la app. Este acceso es para el equipo que gestiona
              el gimnasio.
            </Text>
          </View>

          <View style={estilos.secciones}>
            {SECCIONES.map((seccion) => (
              <View key={seccion} style={estilos.seccion}>
                <View style={estilos.punto} />
                <Text style={estilos.textoSeccion}>{seccion}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[estilos.acceso, dosColumnas && estilos.accesoAncho]}>
          <View style={estilos.tarjeta}>
            <FormularioInicioSesion permiteRegistro={false} />
          </View>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  composicion: {
    alignSelf: 'center',
    gap: spacing.xl,
    maxWidth: 1080,
    width: '100%',
  },
  composicionAncha: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xxl,
  },
  marca: {
    gap: spacing.lg,
  },
  marcaAncha: {
    flex: 1,
    paddingRight: spacing.lg,
  },
  logo: {
    height: 72,
    width: 192,
  },
  textoMarca: {
    gap: spacing.sm,
    maxWidth: 460,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.8,
    textTransform: 'uppercase',
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    fontSize: 32,
    lineHeight: 38,
  },
  entradilla: {
    ...typography.body,
    color: colors.textMuted,
  },
  secciones: {
    gap: spacing.sm,
  },
  seccion: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  punto: {
    backgroundColor: colors.selection,
    borderRadius: radii.pill,
    height: 6,
    width: 6,
  },
  textoSeccion: {
    ...typography.body,
    color: colors.textSecondary,
  },
  acceso: {
    width: '100%',
  },
  accesoAncho: {
    flex: 1,
    maxWidth: 440,
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
});
