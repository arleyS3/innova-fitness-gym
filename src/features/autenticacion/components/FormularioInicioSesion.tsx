import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

/** Presenta las opciones disponibles para iniciar sesión. */
export function FormularioInicioSesion() {
  return (
    <View style={estilos.contenedor}>
      <Boton titulo="Continuar con Google" deshabilitado />
      <Text style={estilos.nota}>
        El acceso con Google queda pendiente de configurar con las credenciales del proyecto.
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { width: '100%' },
  nota: {
    color: colors.textMuted,
    fontSize: typography.caption,
    lineHeight: 20,
    marginTop: spacing.md,
    textAlign: 'center',
  },
});
