import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { useRolesPersonales } from '@/features/administracion/hooks/useRolesPersonales';
import { colors, spacing, typography } from '@/theme';

import { resolverAccesoMiClase } from '../domain/accesoMiClase';
import { MarcoMiClaseWeb } from './MarcoMiClaseWeb';

/**
 * Entrada a «Mi clase» con la guarda de rol del coach.
 *
 * Los roles salen del mismo hook que usa la ruta inicial, así que la pantalla y el destino
 * posterior a iniciar sesión no pueden discrepar. Hasta que los roles se conocen no se monta
 * nada que importe: ni la lista de sesiones ni la cámara. Una cuenta sin el rol `coach` vuelve
 * a su propio inicio mediante `calcularDestinoInicial`, y la base sigue siendo la que rechaza
 * la asistencia, porque esta guarda decide qué se muestra, no qué se permite.
 *
 * Con el acceso permitido, el coach ve su pantalla dentro del mismo armazón del panel: en web
 * ancha lleva la barra lateral, y en móvil y pantallas angostas conserva su cabecera.
 *
 * @returns La pantalla del coach, o una redirección si la cuenta no es coach.
 */
export function RutaMiClase() {
  const { data: usuario, isPending } = useUsuarioActual();
  const { cargando: cargandoRoles, roles } = useRolesPersonales(Boolean(usuario));

  if (isPending || cargandoRoles) {
    return <Espera />;
  }

  if (!usuario) {
    return <Redirect href="/iniciar-sesion" />;
  }

  const acceso = resolverAccesoMiClase(Platform.OS, roles);

  if (acceso.tipo === 'redirigir') {
    return (
      <View style={estilos.centro}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Acceso restringido
        </Text>
        <Text style={estilos.texto}>
          Mi clase es para cuentas de coach. Te llevamos a tu inicio.
        </Text>
        <Redirect href={acceso.destino} />
      </View>
    );
  }

  return <MarcoMiClaseWeb roles={roles} />;
}

/** Estado de espera mientras se resuelven la sesión y los roles. */
function Espera() {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator accessibilityLabel="Comprobando tu acceso" color={colors.text} />
    </View>
  );
}

const estilos = StyleSheet.create({
  centro: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    gap: spacing.sm,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  texto: {
    ...typography.body,
    color: colors.textMuted,
    maxWidth: 420,
    textAlign: 'center',
  },
});
