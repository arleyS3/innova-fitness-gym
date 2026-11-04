import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { claveConsultaUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { claveConsultaHistorialAsistencias } from '@/features/asistencia/hooks/useHistorialAsistencias';
import { PantallaInicio } from '@/features/inicio';
import { claveConsultaDetalleSesion } from '@/features/inicio/hooks/useResumenInicio';
import { FIXTURE_INICIO } from '@/features/inicio/visual/fixtureInicio';
import { claveConsultaMembresiaActual } from '@/features/membresia/hooks/useMembresiaActual';
import { claveConsultaNotificaciones } from '@/features/notificaciones/hooks/useNotificaciones';
import { claveConsultaAvatar } from '@/features/perfil/hooks/useAvatarPerfil';
import { PantallaProgreso } from '@/features/progreso';
import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { FIXTURE_PROGRESO } from '@/features/progreso/visual/fixtureProgreso';
import { claveConsultaMisReservas } from '@/features/reservas/hooks/useMisReservas';

/**
 * Harness client-only para la verificación visual contra Figma.
 *
 * Monta la pantalla elegida con `?pantalla=<nombre>` (por omisión, progreso) con
 * react-native-web, sin Expo Router y sin SSR: no hay servidor que renderice,
 * así que el reloj fijado por la captura manda siempre. Las tipografías se
 * declaran por CSS en `visual/index.html` con los mismos nombres que usa el
 * tema, sin cargar `expo-font` ni módulos nativos.
 */
const cliente = new QueryClient({
  defaultOptions: { queries: { gcTime: Infinity, retry: false, staleTime: Infinity } },
});

cliente.setQueryData(claveConsultaProgresoPersonal, FIXTURE_PROGRESO);

function sembrarInicio() {
  const { usuario, avatar, membresia, asistencias, reservas, notificaciones, detalle } =
    FIXTURE_INICIO;

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], avatar);
  cliente.setQueryData(claveConsultaMembresiaActual, membresia);
  cliente.setQueryData(claveConsultaNotificaciones, notificaciones);
  cliente.setQueryData([...claveConsultaHistorialAsistencias, usuario.identificador], asistencias);
  cliente.setQueryData([...claveConsultaMisReservas, usuario.identificador], reservas);
  cliente.setQueryData(
    [...claveConsultaDetalleSesion, FIXTURE_INICIO.reservas[0].sesionId],
    detalle,
  );
}

const nombrePantalla = new URLSearchParams(window.location.search).get('pantalla') ?? 'progreso';
const pantalla =
  nombrePantalla === 'inicio' ? (sembrarInicio(), (<PantallaInicio />)) : <PantallaProgreso />;

const raiz = document.getElementById('root');

if (raiz) {
  createRoot(raiz).render(
    <SafeAreaProvider>
      <QueryClientProvider client={cliente}>{pantalla}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}
