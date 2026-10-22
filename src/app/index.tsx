import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { colors } from '@/theme';

export default function RutaInicial() {
  const { data: usuario, isPending } = useUsuarioActual();

  if (isPending) {
    return (
      <View style={estilos.cargando}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  return <Redirect href={usuario ? '/(tabs)' : '/iniciar-sesion'} />;
}

const estilos = StyleSheet.create({
  cargando: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});
