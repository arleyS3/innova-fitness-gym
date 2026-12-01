import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

import {
  ANCHO_BARRA_LATERAL_SOCIO,
  ANCHO_RAIL_SOCIO,
  colors,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
} from '@/theme';

/**
 * Enlaces del socio agrupados como en el tablero `01-shell-lateral`.
 *
 * Las rutas son las canónicas, sin segmentos de grupo: las URLs no cambian con el shell y
 * `usePathname()` devuelve siempre esa forma.
 *
 * Perfil no es un destino de esta lista: lo abre el pie de la barra (`CuentaSidebar`), el bloque
 * de la cuenta que ya muestra la foto, el nombre y el plan. Repetirlo acá daba dos accesos al
 * mismo destino en la misma columna.
 */
const GRUPOS = [
  {
    etiqueta: 'Socio',
    enlaces: [
      { ruta: '/', etiqueta: 'Inicio', icono: require('../../../assets/icons/tab-inicio.png') },
      {
        ruta: '/clases',
        etiqueta: 'Clases',
        icono: require('../../../assets/icons/tab-clases.png'),
      },
      {
        ruta: '/progreso',
        etiqueta: 'Progreso',
        icono: require('../../../assets/icons/tab-progreso.png'),
      },
    ],
  },
  {
    etiqueta: 'Mi actividad',
    enlaces: [
      {
        ruta: '/reservas',
        etiqueta: 'Reservas',
        icono: require('../../../assets/icons/inicio/reserved-classes.png'),
      },
      {
        ruta: '/membresia',
        etiqueta: 'Membresía',
        icono: require('../../../assets/icons/perfil/credencial.png'),
      },
      {
        ruta: '/asistencias',
        etiqueta: 'Asistencias',
        icono: require('../../../assets/icons/inicio/attendance.png'),
      },
      {
        ruta: '/notificaciones',
        etiqueta: 'Notificaciones',
        icono: require('../../../assets/icons/inicio/notifications.png'),
      },
      {
        ruta: '/acceso-qr',
        etiqueta: 'Pase QR',
        icono: require('../../../assets/icons/inicio/qr.png'),
      },
    ],
  },
] as const;

/**
 * Rutas de detalle que pertenecen a un destino de la barra.
 *
 * El catálogo abre el detalle en `/clase/<id>` y la reserva confirmada en
 * `/reserva-confirmada`; sin este mapa la barra no marcaría ningún destino activo en esas
 * pantallas.
 */
const DESTINOS_SECUNDARIOS = [
  { prefijo: '/clase', destino: '/clases' },
  { prefijo: '/reserva-confirmada', destino: '/reservas' },
] as const;

/**
 * Decide si una ruta cae bajo un prefijo sin confundir segmentos.
 *
 * `/clase/abc` cae bajo `/clase`, pero `/clases` no.
 */
function bajoPrefijo(rutaActual: string, prefijo: string): boolean {
  return rutaActual === prefijo || rutaActual.startsWith(`${prefijo}/`);
}

/**
 * Decide si un enlace corresponde a la ruta activa.
 *
 * `usePathname()` no incluye los segmentos de grupo de Expo Router, por eso la comparación
 * usa la ruta canónica y sólo acepta el prefijo en un límite de segmento. El inicio se
 * compara exacto para que no quede activo en todas las rutas. Las rutas de detalle se
 * resuelven contra el destino que las contiene (`/clase/<id>` → Clases, `/reserva-confirmada`
 * → Reservas).
 *
 * @param rutaActual - Ruta que devuelve `usePathname()`.
 * @param ruta - Ruta canónica del enlace.
 * @returns `true` si el enlace representa la pantalla actual.
 */
function estaActivo(rutaActual: string, ruta: string): boolean {
  if (ruta === '/') {
    return rutaActual === '/';
  }

  if (bajoPrefijo(rutaActual, ruta)) {
    return true;
  }

  return DESTINOS_SECUNDARIOS.some(
    (destino) => destino.destino === ruta && bajoPrefijo(rutaActual, destino.prefijo),
  );
}

/** Props de la barra lateral del socio. */
type PropsBarraLateralSocio = {
  /** Contenido del pie —la cuenta conectada—. Sin pie, la barra sólo navega. */
  pie?: ReactNode;
};

/**
 * Navegación persistente de la app del socio en web.
 *
 * Repite la receta de `BarraLateralAdministracion` —filas presionables con pastilla activa
 * sobre `surfaceRaised` y borde izquierdo de selección— con los anchos del contrato
 * responsive: 248 px con etiquetas en escritorio y un rail de 76 px desde el corte de
 * tableta. En escritorio suma la marca arriba y el pie que recibe por prop; el rail conserva
 * sólo los íconos, así la navegación de tableta no gana ruido.
 *
 * @param props - Props de la barra lateral.
 * @param props.pie - El pie opcional de la barra.
 * @returns La barra lateral o el rail, según el ancho de la ventana.
 */
export function BarraLateralSocio({ pie }: PropsBarraLateralSocio = {}) {
  const rutaActual = usePathname();
  const navegacion = useRouter();
  const { esEscritorio } = useDispositivoSocio();
  const enRail = !esEscritorio;

  return (
    <View
      style={[
        estilos.barra,
        { width: enRail ? ANCHO_RAIL_SOCIO : ANCHO_BARRA_LATERAL_SOCIO },
        enRail && estilos.barraRail,
      ]}
    >
      {enRail ? null : (
        <View style={estilos.marca}>
          <View style={estilos.cajaLogo}>
            <Image
              accessibilityIgnoresInvertColors
              accessibilityLabel="Innova Fitness"
              resizeMode="contain"
              source={require('../../../assets/images/innova-logo-56586a.png')}
              style={estilos.logo}
            />
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={estilos.navegacion}
        showsVerticalScrollIndicator={enRail === false}
        style={estilos.desplazable}
      >
        {GRUPOS.map((grupo) => (
          <View key={grupo.etiqueta} style={estilos.grupo}>
            {enRail ? null : <Text style={estilos.tituloGrupo}>{grupo.etiqueta}</Text>}

            {grupo.enlaces.map((enlace) => {
              const activo = estaActivo(rutaActual, enlace.ruta);

              return (
                <Pressable
                  accessibilityLabel={`Ir a ${enlace.etiqueta}`}
                  accessibilityRole="link"
                  accessibilityState={{ selected: activo }}
                  key={enlace.ruta}
                  onPress={() => navegacion.navigate(enlace.ruta)}
                  style={[
                    estilos.enlace,
                    enRail && estilos.enlaceRail,
                    activo && estilos.enlaceActivo,
                  ]}
                >
                  <View style={estilos.cajaIcono}>
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={enlace.icono}
                      style={[
                        estilos.icono,
                        { tintColor: activo ? colors.selection : colors.textMuted },
                      ]}
                    />
                  </View>

                  {enRail ? null : (
                    <Text style={[estilos.textoEnlace, activo && estilos.textoEnlaceActivo]}>
                      {enlace.etiqueta}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {pie ? <View style={estilos.pie}>{pie}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    height: '100%',
    minHeight: 0,
    backgroundColor: colors.surface,
    borderRightColor: colors.divider,
    borderRightWidth: 1,
    gap: spacing.lg,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.lg,
  },
  barraRail: {
    alignItems: 'center',
  },
  desplazable: {
    flex: 1,
    minHeight: 0,
  },
  navegacion: {
    gap: spacing.lg,
    paddingBottom: spacing.sm,
  },
  marca: {
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xxs,
  },
  cajaLogo: {
    height: 34,
    width: 91,
  },
  logo: {
    // La caja mide 91×34 y la imagen la llena: tamaño explícito, sin depender de `aspectRatio`.
    height: '100%',
    width: '100%',
  },
  pie: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: 'auto',
    paddingTop: spacing.md,
  },
  grupo: {
    gap: 2,
  },
  tituloGrupo: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.6,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.smPlus,
    textTransform: 'uppercase',
  },
  enlace: {
    alignItems: 'center',
    // El borde se reserva siempre para que la fila no se desplace al quedar activa.
    borderLeftColor: 'transparent',
    borderLeftWidth: 2,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.smPlus,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
  },
  enlaceRail: {
    justifyContent: 'center',
    paddingHorizontal: 0,
    width: 44,
  },
  enlaceActivo: {
    backgroundColor: colors.surfaceRaised,
    borderLeftColor: colors.selection,
  },
  cajaIcono: {
    alignItems: 'center',
    height: 20,
    justifyContent: 'center',
    width: 20,
  },
  icono: {
    height: 20,
    width: 20,
  },
  textoEnlace: {
    ...typography.body,
    color: colors.textMuted,
  },
  textoEnlaceActivo: {
    color: colors.text,
    fontWeight: '600',
  },
});
