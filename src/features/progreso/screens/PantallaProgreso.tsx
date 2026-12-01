import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';
import { FormularioPeso } from '../components/FormularioPeso';
import { FormularioMetaPeso } from '../components/FormularioMetaPeso';
import { EncabezadoConectado } from '@/features/perfil';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { EsqueletoProgreso } from '../components/EsqueletoProgreso';
import { GraficaPeso } from '../components/GraficaPeso';
import { HistorialPesajes } from '../components/HistorialPesajes';
import { PillTendencia } from '../components/PillTendencia';
import { TarjetaMetaSemanal } from '../components/TarjetaMetaSemanal';
import { TarjetaObjetivo } from '../components/TarjetaObjetivo';
import { TarjetaTiempoEntrenando } from '../components/TarjetaTiempoEntrenando';
import { ProgresoSinSesionError } from '../data/SupabaseProgresoRepository';
import type { ProgresoPersonal } from '../domain/ProgresoRepository';
import type { MedicionPeso } from '../domain/progresoPersonal';
import {
  calcularAntiguedad,
  calcularCumplimientoSemanal,
  calcularObjetivoPeso,
  calcularTendencia,
  combinarPuntosHistoricos,
  construirSeriePeso,
  mesesDeVentana,
  resumirSemana,
} from '../domain/progresoPersonal';
import { useProgresoPersonal } from '../hooks/useProgresoPersonal';

/**
 * Decide si la pantalla dibuja la acción inferior «Registrar peso».
 *
 * En escritorio la acción vive en la barra superior y el contenido es una grilla de dos
 * columnas, así que un botón hermano del `ScrollView` cruzaría el rail de 340 px. En móvil la
 * columna es única y la acción cierra el contenido.
 *
 * @param esEscritorio - Indica que el dispositivo usa la barra superior de escritorio.
 * @returns `true` sólo cuando la acción inferior debe mostrarse.
 */
export function debeMostrarAccionInferior(esEscritorio: boolean): boolean {
  return !esEscritorio;
}

/** Contenido con datos reales del titular. */
function ContenidoProgreso({
  alEditarMeta,
  progreso,
}: {
  alEditarMeta: () => void;
  progreso: ProgresoPersonal;
}) {
  const ahora = new Date();
  const serie = construirSeriePeso(progreso.medicionesPeso, progreso.metaPesoKg);
  const tendencia = calcularTendencia(serie.puntos);
  const primera = progreso.primeraMedicionPeso;
  const puntosBase = combinarPuntosHistoricos(
    primera === null ? null : { fecha: primera.medidoEn, pesoKg: primera.pesoKg },
    serie.puntos,
  );
  const objetivo = calcularObjetivoPeso({
    puntos: puntosBase,
    metaPesoKg: progreso.metaPesoKg,
  });
  const antiguedad = calcularAntiguedad(progreso.perfilCreadoEn, ahora);
  const cumplimiento = calcularCumplimientoSemanal(
    resumirSemana(progreso.objetivoSemanal, progreso.sesionesSemana, ahora),
  );

  const { esEscritorio } = useDispositivoSocio();

  const evolucion = (
    <BloqueEvolucion
      ahora={ahora}
      alEditarMeta={alEditarMeta}
      objetivoPeso={progreso.objetivoPeso}
      pesajes={progreso.medicionesPeso}
      serie={serie}
      tallaCm={progreso.tallaCm}
      tendencia={tendencia}
    />
  );

  if (esEscritorio) {
    return (
      <View style={estilosEscritorio.grilla}>
        <View style={estilosEscritorio.principal}>
          {evolucion}
          <TarjetaMetaSemanal cumplimiento={cumplimiento} />
        </View>

        <View style={estilosEscritorio.lateral}>
          <TarjetaObjetivo objetivo={objetivo} />
          <TarjetaTiempoEntrenando antiguedad={antiguedad} />
        </View>
      </View>
    );
  }

  return (
    <View style={estilos.secciones}>
      {evolucion}

      <View style={estilos.filaTarjetas}>
        <TarjetaObjetivo objetivo={objetivo} />
        <TarjetaTiempoEntrenando antiguedad={antiguedad} />
      </View>

      <TarjetaMetaSemanal cumplimiento={cumplimiento} />
    </View>
  );
}

/** Props del bloque de evolución de peso. */
type BloqueEvolucionProps = {
  ahora: Date;
  alEditarMeta: () => void;
  objetivoPeso: 'bajar' | 'subir' | 'mantener' | null;
  pesajes: MedicionPeso[];
  tallaCm: number | null;
  serie: ReturnType<typeof construirSeriePeso>;
  tendencia: ReturnType<typeof calcularTendencia>;
};

/**
 * Cabecera y tarjeta del historial de peso.
 *
 * Vive aparte porque escritorio y móvil comparten el mismo bloque y sólo cambia dónde se
 * coloca: a la izquierda en la grilla de escritorio, arriba en la columna móvil.
 */
function BloqueEvolucion({
  ahora,
  alEditarMeta,
  objetivoPeso,
  pesajes,
  serie,
  tallaCm,
  tendencia,
}: BloqueEvolucionProps) {
  return (
    <>
      <View style={estilos.cabecera}>
        <Text style={estilos.titular}>EVOLUCIÓN DE PESO</Text>
        <PillTendencia tendencia={tendencia} />
      </View>

      <View style={estilos.tarjeta}>
        {serie.estado === 'con-evolucion' ? (
          <GraficaPeso
            alEditarMeta={alEditarMeta}
            metaPesoKg={serie.metaPesoKg}
            meses={mesesDeVentana(ahora)}
            objetivoPeso={objetivoPeso}
            puntos={serie.puntos}
            tallaCm={tallaCm}
          />
        ) : (
          <>
            <Text style={estilos.mensajeFaltante}>
              {serie.mensaje ?? 'Todavía no hay mediciones suficientes.'}
            </Text>
            {/* Sin gráfica todavía, la meta se define igual: es lo que la tarjeta OBJETIVO
                necesita para dejar de decir «Sin meta de peso definida». */}
            <Pressable
              accessibilityRole="button"
              onPress={alEditarMeta}
              style={({ pressed }) => [estilos.accionMeta, pressed && estilos.presionado]}
            >
              <Text style={estilos.textoAccionMeta}>
                {serie.metaPesoKg === null ? 'Definir meta' : 'Editar meta'}
              </Text>
            </Pressable>
          </>
        )}
      </View>

      {/* Los pesajes se corrigen o se borran acá; la gráfica, el IMC, el anillo OBJETIVO y la
          línea de meta se refrescan solos por la misma clave de caché. */}
      <HistorialPesajes pesajes={pesajes} />
    </>
  );
}

/** Pantalla de progreso del socio, según el diseño de Figma. */
export function PantallaProgreso() {
  const progresoQuery = useProgresoPersonal();
  const contenedor = useEstiloContenidoSocio();
  const { esEscritorio } = useDispositivoSocio();
  const [registrandoPeso, setRegistrandoPeso] = useState(false);
  const [editandoMeta, setEditandoMeta] = useState(false);

  return (
    <View style={estilos.areaSegura}>
      {esEscritorio ? (
        <BarraSuperiorSocio
          acciones={
            <Pressable
              accessibilityRole="button"
              onPress={() => setRegistrandoPeso((abierto) => !abierto)}
              style={({ pressed }) => [estilos.accionBarra, pressed && estilos.presionado]}
            >
              <Text style={estilos.textoAccionBarra}>Registrar peso</Text>
            </Pressable>
          }
          subtitulo="Tu peso, tu objetivo y cómo venís"
          titulo="Progreso"
        />
      ) : (
        <EncabezadoConectado />
      )}
      <ScrollView
        contentContainerStyle={[estilos.contenido, contenedor]}
        showsVerticalScrollIndicator={false}
      >
        {progresoQuery.isPending ? <EsqueletoProgreso /> : null}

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
            {__DEV__ ? (
              <Text selectable style={estilos.detalleError}>
                {progresoQuery.error.message}
              </Text>
            ) : null}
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

        {registrandoPeso ? <FormularioPeso alCerrar={() => setRegistrandoPeso(false)} /> : null}

        {editandoMeta ? (
          <FormularioMetaPeso
            alCerrar={() => setEditandoMeta(false)}
            metaActualKg={progresoQuery.data?.metaPesoKg ?? null}
          />
        ) : null}

        {progresoQuery.data ? (
          <ContenidoProgreso
            alEditarMeta={() => setEditandoMeta(true)}
            progreso={progresoQuery.data}
          />
        ) : null}

        {debeMostrarAccionInferior(esEscritorio) &&
        !registrandoPeso &&
        progresoQuery.data !== undefined ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setRegistrandoPeso(true)}
            style={({ pressed }) => [estilos.accionMovil, pressed && estilos.presionado]}
          >
            <Text style={estilos.textoAccionMovil}>Registrar peso</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  accionError: {
    marginTop: spacing.md,
    width: '100%',
  },
  presionado: {
    opacity: 0.7,
  },
  accionBarra: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  textoAccionBarra: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 13,
  },
  accionMovil: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  accionMeta: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 32,
    marginTop: spacing.xxs,
  },
  textoAccionMeta: {
    color: colors.supportBlue,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 12,
  },
  textoAccionMovil: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 14,
  },
  areaSegura: {
    backgroundColor: colors.background,
    flex: 1,
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  tituloConIcono: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  cabeceraTarjeta: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  contenido: {
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
    // Frame 186:1023 (escala real): márgenes de 24 y título 16 px bajo el encabezado.
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  detalleError: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  divisor: {
    backgroundColor: colors.divider,
    height: 1,
  },
  estado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  etiquetaAvance: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  filaTarjetas: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  guionLeyenda: {
    borderTopColor: colors.textMuted,
    borderTopWidth: 1.5,
    height: 1,
    width: 12,
  },
  leyenda: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.smPlus,
  },
  leyendaPar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  mensajeFaltante: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.md,
  },
  pieTarjeta: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  puntoAviso: {
    backgroundColor: colors.danger,
  },
  puntoEstado: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  puntoLeyenda: {
    backgroundColor: colors.supportViolet,
    borderRadius: radii.xs,
    height: 8,
    width: 8,
  },
  avance: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    flexShrink: 1,
  },
  secciones: {
    gap: spacing.lg,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  textoEstado: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  textoLeyenda: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  textoAvance: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    flexShrink: 1,
  },
  tituloEstado: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    textAlign: 'center',
  },
  tituloTarjeta: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 15,
  },
  titular: {
    ...typography.title,
    color: colors.text,
    flexShrink: 1,
    fontSize: 28,
    letterSpacing: 0.8,
    lineHeight: 34,
    textTransform: 'uppercase',
  },
});

/** Estilos exclusivos del Progreso de escritorio. */
const estilosEscritorio = StyleSheet.create({
  grilla: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.lg,
  },
  principal: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
  lateral: {
    gap: spacing.lg,
    width: 340,
  },
});
