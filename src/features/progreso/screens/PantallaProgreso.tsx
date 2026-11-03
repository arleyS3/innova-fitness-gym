import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Boton } from '@/components/atoms/Boton';
import { colors, fontFamily, spacing, typography } from '@/theme';

import { GraficaPeso } from '../components/GraficaPeso';
import { TarjetaResumenSemanal } from '../components/TarjetaResumenSemanal';
import { ProgresoSinSesionError } from '../data/SupabaseProgresoRepository';
import type { ProgresoPersonal } from '../domain/ProgresoRepository';
import {
  calcularCumplimientoSemanal,
  calcularTiempoEntrenando,
  construirSeriePeso,
  formatearFechaCorta,
  formatearPesoKg,
  resumirSemana,
  sesionesCompletadas,
  type SeriePeso,
} from '../domain/progresoPersonal';
import { useProgresoPersonal } from '../hooks/useProgresoPersonal';

/**
 * Describe la variación en palabras para no depender del color ni del signo.
 * Nombra la fecha de la medición base: la serie puede estar acotada y la primera
 * medición disponible no siempre es la primera de la historia de la persona.
 */
function describirVariacion(variacion: number | null, fechaBase: string): string | null {
  if (variacion === null) {
    return null;
  }

  const desde = formatearFechaCorta(fechaBase);

  if (variacion === 0) {
    return `Te mantuviste en el mismo peso desde el ${desde}.`;
  }

  const magnitud = formatearPesoKg(Math.abs(variacion));

  return variacion < 0
    ? `Bajaste ${magnitud} desde el ${desde}.`
    : `Subiste ${magnitud} desde el ${desde}.`;
}

/** Tarjeta de peso con la serie, la meta o el dato faltante explícito. */
function TarjetaPeso({ serie }: { serie: SeriePeso }) {
  const primeraMedicion = serie.puntos[0];
  const variacion =
    serie.variacionKg === null || primeraMedicion === undefined
      ? null
      : describirVariacion(serie.variacionKg, primeraMedicion.fecha);

  return (
    <View style={estilos.tarjeta}>
      <Text style={estilos.etiqueta}>PESO</Text>

      {serie.pesoActualKg === null ? (
        <>
          <Text style={estilos.mensajeFaltante}>{serie.mensaje}</Text>
          {serie.mensajeMeta === null ? null : (
            <Text style={estilos.mensajeFaltante}>{serie.mensajeMeta}</Text>
          )}
        </>
      ) : (
        <>
          <View style={estilos.filaPeso}>
            <Text style={estilos.pesoActual}>{formatearPesoKg(serie.pesoActualKg)}</Text>
            <Text style={estilos.pesoMeta}>
              {serie.metaPesoKg === null ? '' : `Meta ${formatearPesoKg(serie.metaPesoKg)}`}
            </Text>
          </View>

          {serie.estado === 'con-evolucion' ? (
            <GraficaPeso metaPesoKg={serie.metaPesoKg} puntos={serie.puntos} />
          ) : null}

          {variacion === null ? null : <Text style={estilos.variacion}>{variacion}</Text>}
          {serie.mensaje === null ? null : (
            <Text style={estilos.mensajeFaltante}>{serie.mensaje}</Text>
          )}
          {serie.mensajeMeta === null ? null : (
            <Text style={estilos.mensajeFaltante}>{serie.mensajeMeta}</Text>
          )}
        </>
      )}
    </View>
  );
}

/** Contenido con datos reales del titular. */
function ContenidoProgreso({ progreso }: { progreso: ProgresoPersonal }) {
  const serie = construirSeriePeso(progreso.medicionesPeso, progreso.metaPesoKg);
  const cumplimiento = calcularCumplimientoSemanal(
    resumirSemana(progreso.objetivoSemanal, progreso.sesionesSemana),
  );
  const tiempo = calcularTiempoEntrenando(sesionesCompletadas(progreso.sesionesSemana));

  return (
    <View style={estilos.secciones}>
      <TarjetaPeso serie={serie} />
      <TarjetaResumenSemanal cumplimiento={cumplimiento} tiempo={tiempo} />
    </View>
  );
}

/** Pantalla de progreso del socio: peso, meta semanal y tiempo entrenando. */
export function PantallaProgreso() {
  const progresoQuery = useProgresoPersonal();

  return (
    <SafeAreaView edges={['top']} style={estilos.areaSegura}>
      <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
        <Text style={estilos.etiqueta}>INNOVA FITNESS</Text>
        <Text style={estilos.titulo}>Tu progreso</Text>
        <Text style={estilos.descripcion}>
          Evolución de tu peso, tu meta semanal de sesiones y el tiempo que entrenaste.
        </Text>

        {progresoQuery.isPending ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityState={{ busy: true }}
            style={estilos.estado}
          >
            <ActivityIndicator color={colors.action} size="large" />
            <Text style={estilos.textoEstado}>Cargando tu progreso…</Text>
          </View>
        ) : null}

        {progresoQuery.isError ? (
          <View accessibilityLiveRegion="polite" style={estilos.estado}>
            <Text style={estilos.tituloEstado}>
              {progresoQuery.error instanceof ProgresoSinSesionError
                ? 'Iniciá sesión para ver tu progreso'
                : 'No pudimos cargar tu progreso'}
            </Text>
            <Text style={estilos.textoEstado}>
              {progresoQuery.error instanceof ProgresoSinSesionError
                ? 'Tu sesión no está iniciada o venció. Volvé a entrar para consultar tus datos.'
                : 'Revisá tu conexión y volvé a intentarlo. No mostramos datos estimados.'}
            </Text>
            <Boton
              alPresionar={() => {
                void progresoQuery.refetch();
              }}
              estilo={estilos.accionError}
              titulo="Reintentar"
              variante="secundario"
            />
          </View>
        ) : null}

        {progresoQuery.data ? <ContenidoProgreso progreso={progresoQuery.data} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  accionError: {
    marginTop: spacing.md,
    width: '100%',
  },
  areaSegura: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    paddingBottom: spacing.xxl,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  descripcion: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  etiqueta: {
    ...typography.label,
    color: colors.supportViolet,
    letterSpacing: 1.5,
  },
  filaPeso: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  mensajeFaltante: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  pesoActual: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 32,
  },
  pesoMeta: {
    color: colors.supportViolet,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  secciones: {
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 20,
    borderWidth: 1,
    padding: spacing.md,
  },
  textoEstado: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    marginTop: spacing.xs,
  },
  tituloEstado: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    textAlign: 'center',
  },
  variacion: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
    marginTop: spacing.sm,
  },
});
