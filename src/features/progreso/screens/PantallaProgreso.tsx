import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Boton } from '@/components/atoms/Boton';
import { EncabezadoConectado } from '@/features/perfil';
import {
  ANCHO_CONTENIDO_ESCRITORIO,
  ANCHO_CONTENIDO_TABLETA,
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
} from '@/theme';

import { EsqueletoProgreso } from '../components/EsqueletoProgreso';
import { GraficaPeso } from '../components/GraficaPeso';
import { PillTendencia } from '../components/PillTendencia';
import { TarjetaMetaSemanal } from '../components/TarjetaMetaSemanal';
import { TarjetaObjetivo } from '../components/TarjetaObjetivo';
import { TarjetaTiempoEntrenando } from '../components/TarjetaTiempoEntrenando';
import { ProgresoSinSesionError } from '../data/SupabaseProgresoRepository';
import type { ProgresoPersonal } from '../domain/ProgresoRepository';
import {
  calcularAntiguedad,
  calcularCumplimientoSemanal,
  calcularObjetivoPeso,
  calcularTendencia,
  combinarPuntosHistoricos,
  construirSeriePeso,
  evaluarAvance,
  mesesDeVentana,
  resumirSemana,
} from '../domain/progresoPersonal';
import { useProgresoPersonal } from '../hooks/useProgresoPersonal';

/**
 * Estilo del contenedor centrado del contenido según el ancho del armazón.
 *
 * En móvil devuelve `undefined`: la pantalla conserva exactamente los estilos de siempre y el
 * ancho completo de la tab bar.
 */
function estiloDeContenedor(esTableta: boolean, esEscritorio: boolean) {
  if (esTableta) {
    return estilos.contenidoTableta;
  }

  if (esEscritorio) {
    return estilos.contenidoEscritorio;
  }

  return undefined;
}

/** Leyenda del gráfico: punto relleno para lo real y guion para la meta. */
function Leyenda() {
  return (
    <View style={estilos.leyenda}>
      <View style={estilos.leyendaPar}>
        <View style={estilos.puntoLeyenda} />
        <Text style={estilos.textoLeyenda}>REAL</Text>
      </View>
      <View style={estilos.leyendaPar}>
        <View style={estilos.guionLeyenda} />
        <Text style={estilos.textoLeyenda}>META</Text>
      </View>
    </View>
  );
}

/** Contenido con datos reales del titular. */
function ContenidoProgreso({ progreso }: { progreso: ProgresoPersonal }) {
  const ahora = new Date();
  const serie = construirSeriePeso(progreso.medicionesPeso, progreso.metaPesoKg);
  const tendencia = calcularTendencia(serie.puntos);
  const primera = progreso.primeraMedicionPeso;
  const puntosBase = combinarPuntosHistoricos(
    primera === null ? null : { fecha: primera.medidoEn, pesoKg: primera.pesoKg },
    serie.puntos,
  );
  const avance = evaluarAvance({ puntos: puntosBase, metaPesoKg: progreso.metaPesoKg });
  const objetivo = calcularObjetivoPeso({
    puntos: puntosBase,
    metaPesoKg: progreso.metaPesoKg,
  });
  const antiguedad = calcularAntiguedad(progreso.perfilCreadoEn, ahora);
  const cumplimiento = calcularCumplimientoSemanal(
    resumirSemana(progreso.objetivoSemanal, progreso.sesionesSemana, ahora),
  );

  return (
    <View style={estilos.secciones}>
      <View style={estilos.cabecera}>
        <Text style={estilos.titular}>EVOLUCIÓN DE PESO</Text>
        <PillTendencia tendencia={tendencia} />
      </View>

      <View style={estilos.tarjeta}>
        <View style={estilos.cabeceraTarjeta}>
          <View style={estilos.tituloConIcono}>
            <Svg height={14} width={14}>
              <Path
                d="M1 10.5 5.5 6 8.5 8.5 13 3"
                fill="none"
                stroke={colors.supportBlue}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.6}
              />
            </Svg>
            <Text style={estilos.tituloTarjeta}>Historial Semestral</Text>
          </View>
          <Leyenda />
        </View>

        {serie.estado === 'con-evolucion' ? (
          <GraficaPeso
            metaPesoKg={serie.metaPesoKg}
            meses={mesesDeVentana(ahora)}
            puntos={serie.puntos}
          />
        ) : (
          <Text style={estilos.mensajeFaltante}>
            {serie.mensaje ?? 'Todavía no hay mediciones suficientes.'}
          </Text>
        )}

        <View style={estilos.divisor} />

        <View style={estilos.pieTarjeta}>
          <View style={estilos.avance}>
            <View
              style={[
                estilos.puntoEstado,
                avance.estado === 'a-revisar' ? estilos.puntoAviso : null,
              ]}
            />
            <Text style={estilos.textoAvance}>{avance.detalle}</Text>
          </View>
          {avance.etiqueta === null ? null : (
            <Text style={estilos.etiquetaAvance}>{avance.etiqueta}</Text>
          )}
        </View>
      </View>

      <View style={estilos.filaTarjetas}>
        <TarjetaObjetivo objetivo={objetivo} />
        <TarjetaTiempoEntrenando antiguedad={antiguedad} />
      </View>

      <TarjetaMetaSemanal cumplimiento={cumplimiento} />
    </View>
  );
}

/** Pantalla de progreso del socio, según el diseño de Figma. */
export function PantallaProgreso() {
  const progresoQuery = useProgresoPersonal();
  const { esTableta, esEscritorio } = useDispositivoSocio();
  const contenedor = estiloDeContenedor(esTableta, esEscritorio);

  return (
    <View style={estilos.areaSegura}>
      <EncabezadoConectado />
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

        {progresoQuery.data ? <ContenidoProgreso progreso={progresoQuery.data} /> : null}
      </ScrollView>
    </View>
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
    paddingBottom: spacing.xxl,
    // Frame 186:1023 (escala real): márgenes de 24 y título 16 px bajo el encabezado.
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  // Desde tableta el contenido se centra en el ancho del contrato; los márgenes de 24
  // quedan dentro de la caja, así que la composición móvil no cambia.
  contenidoEscritorio: {
    alignSelf: 'center',
    maxWidth: ANCHO_CONTENIDO_ESCRITORIO,
    width: '100%',
  },
  contenidoTableta: {
    alignSelf: 'center',
    maxWidth: ANCHO_CONTENIDO_TABLETA,
    width: '100%',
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
    gap: 20,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.smPlus,
    padding: 20,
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
