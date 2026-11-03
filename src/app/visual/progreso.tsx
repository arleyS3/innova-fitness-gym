import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Redirect } from 'expo-router';

import { PantallaProgreso } from '@/features/progreso';
import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { FIXTURE_PROGRESO } from '@/features/progreso/visual/fixtureProgreso';

/**
 * Ruta de desarrollo para la verificación visual contra Figma.
 *
 * Siembra la caché de react-query con el fixture del frame para que la pantalla
 * se renderice sin Supabase, sin sesión y con números deterministas. En un build
 * de producción redirige al inicio: acá no se sirven datos de producto.
 */
const clienteVisual = new QueryClient({
  defaultOptions: { queries: { gcTime: Infinity, retry: false, staleTime: Infinity } },
});

clienteVisual.setQueryData(claveConsultaProgresoPersonal, FIXTURE_PROGRESO);

export default function PantallaVisualProgreso() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return (
    <QueryClientProvider client={clienteVisual}>
      <PantallaProgreso />
    </QueryClientProvider>
  );
}
