import { useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Link, useRouter } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { FiltroTemporal } from '@/components/atoms/FiltroTemporal';
import { EncabezadoConectado } from '@/features/perfil';
import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { mensajeErrorReserva } from '@/features/reservas/domain/mensajeErrorReserva';
import { useReservarSesion } from '@/features/reservas/hooks/useReservarSesion';
import { colors, fontFamily, spacing, useDispositivoSocio, useEstiloContenidoSocio } from '@/theme';

import { TarjetaSesionClase } from '../components/TarjetaSesionClase';
import type { FiltroFechaClases, SesionClase } from '../domain/Clase';
import { filtrarSesionesPorFecha } from '../domain/filtrarSesionesPorFecha';
import { useCatalogoClases } from '../hooks/useCatalogoClases';

const FILTROS: { etiqueta: string; valor: FiltroFechaClases }[] = [
  { etiqueta: 'HOY', valor: 'hoy' },
  { etiqueta: 'MAÑANA', valor: 'manana' },
  { etiqueta: 'SEMANA', valor: 'semana' },
];

/**
 * Catálogo de clases grupales del frame `28:843`.
 *
 * Cada tarjeta abre el detalle de la sesión y reserva en el lugar, sin navegar.
 */
export function PantallaClases() {
  const { esTableta, esEscritorio } = useDispositivoSocio();
  const enWebAmplia = esTableta || esEscritorio;
  const estiloContenedor = useEstiloContenidoSocio();
  const estiloTarjeta = esTableta
    ? estilos.tarjetaTableta
    : esEscritorio
      ? estilos.tarjetaEscritorio
      : undefined;
  const router = useRouter();
  const [filtro, setFiltro] = useState<FiltroFechaClases>('hoy');
  const [reservandoId, setReservandoId] = useState<string | null>(null);
  const reservaEnCurso = useRef(false);
  const usuarioQuery = useUsuarioActual();
  const reservarMutation = useReservarSesion();
  const aviso = useMensajeModal();
  const { tarjetas, cargando, error, reintentar } = useCatalogoClases();

  const tarjetasPorId = new Map(tarjetas.map((tarjeta) => [tarjeta.sesion.id, tarjeta] as const));
  const tarjetasFiltradas = filtrarSesionesPorFecha(
    tarjetas.map((tarjeta) => tarjeta.sesion),
    filtro,
  ).flatMap((sesion) => {
    const tarjeta = tarjetasPorId.get(sesion.id);

    return tarjeta ? [tarjeta] : [];
  });

  function reservarSesion(sesion: SesionClase) {
    if (reservaEnCurso.current || usuarioQuery.isPending || usuarioQuery.isFetching) {
      return;
    }

    if (!usuarioQuery.data) {
      aviso.mostrar({
        mensaje: 'Inicia sesión para reservar esta clase.',
        titulo: 'Inicia sesión',
      });
      return;
    }

    reservaEnCurso.current = true;
    setReservandoId(sesion.id);
    void reservarMutation
      .mutateAsync(sesion.id)
      .then(() => {
        router.push({ pathname: '/reserva-confirmada', params: { sesionId: sesion.id } });
      })
      .catch((errorReserva: unknown) => {
        const detalle = errorReserva instanceof Error ? errorReserva.message : '';
        aviso.mostrar({
          mensaje: mensajeErrorReserva(detalle),
          titulo: 'No se pudo reservar',
          tono: 'error',
        });
      })
      .finally(() => {
        reservaEnCurso.current = false;
        setReservandoId(null);
      });
  }

  return (
    <View style={estilos.pantalla}>
      {esEscritorio ? (
        <BarraSuperiorSocio
          acciones={
            <Link href="/reservas" asChild>
              <Pressable
                accessibilityRole="link"
                style={({ pressed }) => [estilos.accionBarra, pressed && estilos.presionado]}
              >
                <Text style={estilos.textoAccionBarra}>Mis reservas</Text>
              </Pressable>
            </Link>
          }
          subtitulo="Elegí un día para ver las sesiones disponibles"
          titulo="Clases"
        />
      ) : (
        <EncabezadoConectado />
      )}
      <ScrollView
        contentContainerStyle={enWebAmplia ? estilos.contenidoWeb : estilos.contenido}
        showsVerticalScrollIndicator={false}
      >
        <ContenedorContenido esAmplia={enWebAmplia} estilo={estiloContenedor}>
          {esEscritorio ? null : (
            <Text accessibilityRole="header" style={estilos.titulo}>
              CLASES GRUPALES
            </Text>
          )}

          <View accessibilityLabel="Filtrar clases por fecha" style={estilos.filtros}>
            {FILTROS.map((opcion) => (
              <FiltroTemporal
                key={opcion.valor}
                alPresionar={() => setFiltro(opcion.valor)}
                etiqueta={opcion.etiqueta}
                seleccionado={filtro === opcion.valor}
              />
            ))}
          </View>

          {cargando ? (
            <View
              accessibilityLabel="Cargando clases"
              accessibilityLiveRegion="polite"
              accessibilityRole="progressbar"
              style={estilos.estado}
            >
              <Esqueleto altoFila={88} etiqueta="Cargando clases" filas={3} />
            </View>
          ) : error ? (
            <View accessibilityRole="alert" style={estilos.estado}>
              <Text style={estilos.tituloEstado}>No pudimos cargar las clases</Text>
              <Text style={estilos.textoEstado}>Revisa tu conexión e inténtalo nuevamente.</Text>
              <Boton
                alPresionar={reintentar}
                estilo={estilos.reintentar}
                titulo="Reintentar"
                variante="secundario"
              />
            </View>
          ) : tarjetas.length === 0 ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>No hay clases programadas</Text>
              <Text style={estilos.textoEstado}>
                Cuando haya nuevas sesiones disponibles, aparecerán aquí.
              </Text>
            </View>
          ) : tarjetasFiltradas.length === 0 ? (
            <View style={estilos.estado}>
              <Text style={estilos.tituloEstado}>No hay clases para este periodo</Text>
              <Text style={estilos.textoEstado}>
                Prueba con otro filtro para ver las próximas sesiones.
              </Text>
            </View>
          ) : (
            <View style={[estilos.lista, enWebAmplia && estilos.listaAmplia]}>
              {tarjetasFiltradas.map((tarjeta) => (
                <TarjetaSesionClase
                  key={tarjeta.sesion.id}
                  estilo={estiloTarjeta}
                  alAbrir={() =>
                    router.push({
                      pathname: '/clase/[sesionId]',
                      params: { sesionId: tarjeta.sesion.id },
                    })
                  }
                  alReservar={() => reservarSesion(tarjeta.sesion)}
                  presentacion={tarjeta.presentacion}
                  reservando={reservandoId === tarjeta.sesion.id}
                  sesion={tarjeta.sesion}
                />
              ))}
            </View>
          )}
        </ContenedorContenido>
      </ScrollView>
      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
}

type ContenedorContenidoProps = {
  children: ReactNode;
  esAmplia: boolean;
  estilo?: StyleProp<ViewStyle>;
};

/** Centra el contenido en web amplia y deja el árbol móvil sin envoltorios. */
function ContenedorContenido({ children, esAmplia, estilo }: ContenedorContenidoProps) {
  if (!esAmplia) {
    return <>{children}</>;
  }

  return <View style={[estilos.contenedorContenido, estilo]}>{children}</View>;
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  presionado: {
    opacity: 0.7,
  },
  accionBarra: {
    justifyContent: 'center',
    minHeight: 44,
  },
  textoAccionBarra: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  contenido: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  contenidoWeb: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.lg,
  },
  contenedorContenido: {
    gap: spacing.lg,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 22,
    letterSpacing: 0.55,
    lineHeight: 30,
  },
  filtros: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  lista: {
    gap: spacing.smPlus,
  },
  listaAmplia: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  tarjetaTableta: {
    flexBasis: '48%',
    flexGrow: 1,
    maxWidth: 520,
  },
  // Columnas por ancho real, como en la rejilla de Reservas: con 320 px entran tres columnas en
  // los 1080 px de la caja de contenido a 1440 px y sólo dos a 1200 px, donde el panel mide 904.
  // Los 520 px de tope evitan que una o dos sesiones estiren la tarjeta a todo el panel.
  tarjetaEscritorio: {
    flexBasis: 320,
    flexGrow: 1,
    maxWidth: 520,
    minWidth: 320,
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  tituloEstado: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  textoEstado: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
  reintentar: {
    marginTop: spacing.xs,
    minWidth: 160,
  },
});
