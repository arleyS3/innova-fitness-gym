import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';

import { BarraLateralSocio } from '@/components/organisms/BarraLateralSocio';
import { CuentaSidebar } from '@/features/perfil';
import { ANCHO_CORTE_TABLETA, colors, useDispositivoSocio } from '@/theme';

/**
 * Armazón de la app del socio.
 *
 * Usa la misma pila en móvil y en web: por debajo del corte de tableta devuelve el navegador
 * intacto, y desde 768 px lo acompaña con la navegación lateral del socio. Es el patrón de
 * `administracion/_layout.tsx`, para que el cambio de armazón viva en un único lugar.
 *
 * @returns La pila sola, o la pila dentro del armazón con barra lateral.
 */
export default function LayoutSocio() {
  const { esWeb, esEscritorio, ancho } = useDispositivoSocio();
  const conShell = esWeb && ancho >= ANCHO_CORTE_TABLETA;

  // Estas opciones repiten las del Stack raíz: las pantallas que se movieron a este grupo
  // conservan su header y su fondo tal como estaban. «Asistencias» queda fuera de la lista
  // porque sigue heredando el header por defecto y define su título desde la pantalla.
  const pila = (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="clase/[sesionId]" options={{ headerShown: false }} />
      <Stack.Screen name="reservas" options={{ title: 'Reservas' }} />
      <Stack.Screen name="membresia" options={{ title: 'Membresía' }} />
      <Stack.Screen name="acceso-qr" options={{ headerShown: false }} />
      <Stack.Screen name="notificaciones" options={{ title: 'Notificaciones' }} />
      <Stack.Screen name="configuracion-cuenta" options={{ title: 'Configuración de cuenta' }} />
      <Stack.Screen name="reserva-confirmada" options={{ headerShown: false }} />
    </Stack>
  );

  if (!conShell) {
    return pila;
  }

  return (
    <View style={estilos.armazon}>
      <BarraLateralSocio pie={esEscritorio ? <CuentaSidebar /> : null} />
      <View style={estilos.panel}>{pila}</View>
    </View>
  );
}

const estilos = StyleSheet.create({
  armazon: {
    backgroundColor: colors.background,
    flex: 1,
    flexDirection: 'row',
  },
  panel: {
    flex: 1,
    minWidth: 0,
  },
});
