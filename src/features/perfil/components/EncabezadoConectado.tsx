import { EncabezadoPrincipal } from '@/components/organisms/EncabezadoPrincipal';
import { useUsuarioActual } from '@/features/autenticacion';
import { useNotificaciones } from '@/features/notificaciones';

import { useAvatarPerfil } from '../hooks/useAvatarPerfil';

/**
 * Encabezado común conectado a la sesión del socio.
 *
 * Reúne las consultas que alimentan el tope —usuario, foto y novedades sin
 * leer— para que todas las pestañas muestren el mismo estado sin repetirlas.
 */
export function EncabezadoConectado() {
  const usuarioQuery = useUsuarioActual();
  const avatarQuery = useAvatarPerfil(usuarioQuery.data?.identificador);
  const notificacionesQuery = useNotificaciones();

  return (
    <EncabezadoPrincipal
      avatarUrl={avatarQuery.data ?? null}
      cargandoPerfil={usuarioQuery.isPending}
      hayNotificacionesSinLeer={(notificacionesQuery.data ?? []).some(
        (notificacion) => !notificacion.leida,
      )}
      nombre={usuarioQuery.data?.nombreVisible?.trim()}
    />
  );
}
