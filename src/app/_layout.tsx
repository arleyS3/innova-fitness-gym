import 'react-native-reanimated';

import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as WebBrowser from 'expo-web-browser';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppProviders } from '@/providers/AppProviders';
import { colors } from '@/theme';

WebBrowser.maybeCompleteAuthSession();

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  // En Android 15 la barra del sistema es transparente y muestra el fondo de la
  // ventana; sin esto, Expo Go deja ver su blanco detrás de la barra.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.background);
  }, []);

  if (fontError) throw fontError;
  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={{ backgroundColor: colors.background, flex: 1 }}>
      <SafeAreaProvider style={{ backgroundColor: colors.background }}>
        <AppProviders>
          <StatusBar style="light" />
          <NavigationBar style="dark" />
          <Stack
            screenOptions={{
              contentStyle: { backgroundColor: colors.background },
              headerStyle: { backgroundColor: colors.background },
              headerTintColor: colors.text,
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="clase/[sesionId]" options={{ headerShown: false }} />
            <Stack.Screen name="reservas" options={{ title: 'Reservas' }} />
            <Stack.Screen name="membresia" options={{ title: 'Membresía' }} />
            <Stack.Screen name="acceso-qr" options={{ headerShown: false }} />
            <Stack.Screen name="recepcion/ingreso" options={{ headerShown: false }} />
            <Stack.Screen name="recepcion/index" options={{ headerShown: false }} />
            <Stack.Screen name="mi-clase" options={{ headerShown: false }} />
            <Stack.Screen name="administracion" options={{ headerShown: false }} />
            <Stack.Screen name="notificaciones" options={{ title: 'Notificaciones' }} />
            <Stack.Screen name="reserva-confirmada" options={{ headerShown: false }} />
          </Stack>
        </AppProviders>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
