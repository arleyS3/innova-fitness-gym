import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRoot } from 'react-dom/client';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { claveConsultaUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { PantallaClases, PantallaDetalleSesion } from '@/features/clases';
import { claveConsultaDetalleSesion as claveConsultaSesionClase } from '@/features/clases/hooks/useDetalleSesion';
import {
  FIXTURE_CLASE_DETALLE,
  SESION_VISUAL_DETALLE,
} from '@/features/clases/visual/fixtureClaseDetalle';
import { claveConsultaDetallesSesiones } from '@/features/clases/hooks/useCatalogoClases';
import { claveConsultaSesionesClases } from '@/features/clases/hooks/useSesionesClases';
import { FIXTURE_CLASES } from '@/features/clases/visual/fixtureClases';
import { claveConsultaHistorialAsistencias } from '@/features/asistencia/hooks/useHistorialAsistencias';
import { PantallaInicio } from '@/features/inicio';
import { claveConsultaDetalleSesion as claveDetalleSesionInicio } from '@/features/inicio/hooks/useResumenInicio';
import { FIXTURE_INICIO } from '@/features/inicio/visual/fixtureInicio';
import { claveConsultaMembresiaActual } from '@/features/membresia/hooks/useMembresiaActual';
import { PantallaReservaConfirmada, PantallaReservas } from '@/features/reservas';
import { FIXTURE_MIS_CLASES } from '@/features/reservas/visual/fixtureMisClases';
import { claveConsultaPoliticaCancelacion } from '@/features/reservas/hooks/usePoliticaCancelacion';
import {
  FIXTURE_RESERVA_CONFIRMADA,
  SESION_VISUAL_CONFIRMADA,
} from '@/features/reservas/visual/fixtureReservaConfirmada';
import { claveConsultaNotificaciones } from '@/features/notificaciones/hooks/useNotificaciones';
import { PantallaPerfil } from '@/features/perfil';
import { claveConsultaAvatar } from '@/features/perfil/hooks/useAvatarPerfil';
import { FIXTURE_PERFIL } from '@/features/perfil/visual/fixturePerfil';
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
  cliente.setQueryData([...claveDetalleSesionInicio, FIXTURE_INICIO.reservas[0].sesionId], detalle);
}

function sembrarClases() {
  const { usuario, avatar, sesiones, detalles, reservas } = FIXTURE_CLASES;

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], avatar);
  cliente.setQueryData(claveConsultaNotificaciones, []);
  cliente.setQueryData(claveConsultaSesionesClases, sesiones);
  cliente.setQueryData(
    [...claveConsultaDetallesSesiones, sesiones.map((sesion) => sesion.id)],
    detalles,
  );
  cliente.setQueryData([...claveConsultaMisReservas, usuario.identificador], reservas);
}

const nombrePantalla = new URLSearchParams(window.location.search).get('pantalla') ?? 'progreso';

function sembrarClaseDetalle() {
  const { usuario, avatar, sesion, detalle, reservas } = FIXTURE_CLASE_DETALLE;

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], avatar);
  cliente.setQueryData([...claveConsultaSesionClase, sesion.id], sesion);
  cliente.setQueryData([...claveConsultaDetallesSesiones, [sesion.id]], detalle);
  cliente.setQueryData([...claveConsultaMisReservas, usuario.identificador], reservas);
  Object.assign(globalThis, { __parametrosRuta: { sesionId: SESION_VISUAL_DETALLE } });
}

function sembrarReservaConfirmada() {
  const { usuario, avatar, sesion, detalle, horasCancelacion } = FIXTURE_RESERVA_CONFIRMADA;

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], avatar);
  cliente.setQueryData([...claveConsultaSesionClase, sesion.id], sesion);
  cliente.setQueryData([...claveConsultaDetallesSesiones, [sesion.id]], detalle);
  cliente.setQueryData(claveConsultaPoliticaCancelacion, horasCancelacion);
  Object.assign(globalThis, { __parametrosRuta: { sesionId: SESION_VISUAL_CONFIRMADA } });
}

function sembrarPerfil() {
  const { usuario, avatar, membresia, asistencias, reservas, notificaciones } = FIXTURE_PERFIL;

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], avatar);
  cliente.setQueryData(claveConsultaMembresiaActual, membresia);
  cliente.setQueryData(claveConsultaNotificaciones, notificaciones);
  cliente.setQueryData([...claveConsultaHistorialAsistencias, usuario.identificador], asistencias);
  cliente.setQueryData([...claveConsultaMisReservas, usuario.identificador], reservas);
}

function sembrarMisClases() {
  const { usuario, reservas, sesiones, detalles, politicaCancelacion } = FIXTURE_MIS_CLASES;
  const sesionIds = Array.from(new Set(reservas.map((reserva) => reserva.sesionId))).sort();

  cliente.setQueryData(claveConsultaUsuarioActual, usuario);
  cliente.setQueryData([...claveConsultaAvatar, usuario.identificador], null);
  cliente.setQueryData(claveConsultaSesionesClases, sesiones);
  cliente.setQueryData([...claveConsultaMisReservas, usuario.identificador], reservas);
  cliente.setQueryData([...claveConsultaDetallesSesiones, sesionIds], detalles);
  cliente.setQueryData(claveConsultaPoliticaCancelacion, politicaCancelacion);
}

function elegirPantalla() {
  if (nombrePantalla === 'inicio') {
    sembrarInicio();
    return <PantallaInicio />;
  }

  if (nombrePantalla === 'clases') {
    sembrarClases();
    return <PantallaClases />;
  }

  if (nombrePantalla === 'clase-detalle') {
    sembrarClaseDetalle();
    return <PantallaDetalleSesion />;
  }

  if (nombrePantalla === 'mis-clases') {
    sembrarMisClases();
    return <PantallaReservas />;
  }

  if (nombrePantalla === 'perfil') {
    sembrarPerfil();
    return <PantallaPerfil />;
  }

  if (nombrePantalla === 'reserva-confirmada') {
    sembrarReservaConfirmada();
    return <PantallaReservaConfirmada />;
  }

  return <PantallaProgreso />;
}

const pantalla = elegirPantalla();

const raiz = document.getElementById('root');

if (raiz) {
  createRoot(raiz).render(
    <SafeAreaProvider>
      <QueryClientProvider client={cliente}>{pantalla}</QueryClientProvider>
    </SafeAreaProvider>,
  );
}
