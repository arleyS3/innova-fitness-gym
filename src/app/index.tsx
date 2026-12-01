import { Platform } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { calcularDestinoInicial } from '@/features/administracion/domain/destinoInicial';
import { useRolesPersonales } from '@/features/administracion/hooks/useRolesPersonales';
import { PantallaCargando } from '@/components/organisms/PantallaCargando';

/**
 * Ruta inicial: decide entre el panel, la recepción y la app del socio.
 *
 * Es el único punto que conoce la regla completa, así que el inicio de sesión también vuelve
 * acá en lugar de saltar directo a las pestañas.
 *
 * @returns La pantalla de carga, o una redirección al destino que corresponde.
 */
export default function RutaInicial() {
  const { data: usuario, isPending } = useUsuarioActual();
  const { cargando: cargandoRoles, roles } = useRolesPersonales(Boolean(usuario));

  if (isPending || cargandoRoles) {
    return <PantallaCargando />;
  }

  if (!usuario) {
    return <Redirect href="/iniciar-sesion" />;
  }

  return <Redirect href={calcularDestinoInicial(Platform.OS, roles)} />;
}
