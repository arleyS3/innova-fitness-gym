import { useRouter } from 'expo-router';

import { PieDeCuenta } from '@/components/organisms/PieDeCuenta';

import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { useMembresiaActual } from '@/features/membresia';

import { useAvatarPerfil } from '../hooks/useAvatarPerfil';

/**
 * Pie de la barra lateral del socio en escritorio.
 *
 * Resuelve lo que sólo el socio tiene —la foto firmada, el plan y la ruta del Perfil— y delega
 * la pieza visual en `PieDeCuenta`, que es la misma que usa el panel de administración. En el
 * rail de tableta no se renderiza, porque ahí la barra sólo conserva los íconos de navegación.
 *
 * @returns La cuenta con su nombre, plan, el acceso al perfil y el botón de salida.
 */
export function CuentaSidebar() {
  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const cerrarSesion = useCerrarSesion();
  const navegacion = useRouter();
  const avatarQuery = useAvatarPerfil(usuarioQuery.data?.identificador);

  const nombre = usuarioQuery.data?.nombreVisible?.trim() ?? '';
  const membresia = membresiaQuery.data ?? null;
  const detalle = membresia
    ? `${membresia.condiciones.nombre} · ${membresia.diasRestantes} días`
    : 'Sin membresía activa';

  return (
    <PieDeCuenta
      alAbrirPerfil={() => navegacion.navigate('/perfil')}
      alSalir={() => cerrarSesion.mutate()}
      detalle={detalle}
      nombre={nombre}
      saliendo={cerrarSesion.isPending}
      urlAvatar={avatarQuery.data ?? null}
    />
  );
}
