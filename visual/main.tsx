import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PantallaProgreso } from '@/features/progreso';
import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { FIXTURE_PROGRESO } from '@/features/progreso/visual/fixtureProgreso';

/**
 * Harness client-only para la verificación visual contra Figma.
 *
 * Monta la pantalla con react-native-web, sin Expo Router y sin SSR: no hay
 * servidor que renderice, así que el reloj fijado por la captura manda siempre.
 * Las tipografías se declaran por CSS en `visual/index.html` con los mismos
 * nombres que usa el tema, sin cargar `expo-font` ni módulos nativos.
 */
const cliente = new QueryClient({
  defaultOptions: { queries: { gcTime: Infinity, retry: false, staleTime: Infinity } },
});

cliente.setQueryData(claveConsultaProgresoPersonal, FIXTURE_PROGRESO);

const raiz = document.getElementById('root');

if (raiz) {
  createRoot(raiz).render(
    <SafeAreaProvider>
      <QueryClientProvider client={cliente}>
        <PantallaProgreso />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}
