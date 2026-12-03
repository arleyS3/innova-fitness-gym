import { Link, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing, typography } from '@/theme';

import { puede } from '../domain/capacidades';
import { fechaDeHoy, type FilaColaHoy } from '../domain/hoy';
import { useCapacidadesPropias } from '../hooks/useCapacidadesPropias';
import { useHoy } from '../hooks/useHoy';

/** Ancho a partir del cual la mesa de trabajo muestra la cola y las clases en dos columnas. */
const ANCHO_DOS_COLUMNAS = 900;

/** Alto de la fila del esqueleto de la cola. */
const ALTO_FILA_ESQUELETO = 64;

/** Etiqueta accesible del botón que resuelve una fila de la cola. */
function etiquetaAccion(fila: FilaColaHoy): string {
  return `${fila.tipo === 'cobro' ? 'Cobrar' : 'Renovar'} la membresía de ${fila.nombre}`;
}

/**
 * Mesa de trabajo del panel: lo que necesita el mostrador hoy y las clases del día.
 *
 * Sigue el artboard «Hoy en Innova»: una banda de cifras del día y dos bloques, la cola de
 * mostrador —cobros y renovaciones— y las clases de hoy. Las cifras salen de las lecturas que
 * el panel ya tiene; lo que no tiene lectura no se muestra.
 *
 * Arriba de la mesa va la acción del mostrador que faltaba en web: el escaneo del pase, que abre
 * la pantalla de recepción dentro del panel. Solo la ve quien puede registrar ingresos, porque la
 * capacidad es la que habilita el módulo, y la acción no cambia nada de lo que ya estaba abajo.
 *
 * @returns La pantalla de Hoy.
 */
export function PantallaHoy() {
  const { width } = useWindowDimensions();
  const dosColumnas = width >= ANCHO_DOS_COLUMNAS;
  const navegacion = useRouter();
  const { capacidades } = useCapacidadesPropias();
  const puedeEscanear = puede(capacidades, 'registrar_ingreso');
  const { tablero, cargando, error, recargar } = useHoy();
  const fecha = tablero?.fecha ?? fechaDeHoy(new Date());
  const pendientes = tablero?.cola.length ?? 0;
  const sesiones = tablero?.clases.length ?? 0;

  return (
    <ScrollView contentContainerStyle={estilos.pagina} style={estilos.pantalla}>
      <View style={estilos.cabecera}>
        <Text style={estilos.etiqueta}>Administración</Text>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Hoy en Innova
        </Text>
        <Text style={estilos.entradilla}>
          {fecha} · Lo que necesita el mostrador y las clases del día.
        </Text>
      </View>

      {puedeEscanear ? (
        <View style={estilos.accionIngreso}>
          <View style={estilos.textoAccionIngreso}>
            <Text style={estilos.subtitulo}>Registrar ingreso</Text>
            <Text style={estilos.nota}>
              Escanea el pase del socio: el servidor valida la membresía y deja el acceso
              registrado.
            </Text>
          </View>
          <Boton
            alPresionar={() => navegacion.push('/administracion/ingreso')}
            estilo={estilos.botonIngreso}
            etiquetaAccesible="Abrir el escáner de pases"
            titulo="Escanear pase"
          />
        </View>
      ) : null}

      {error ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.textoError}>{error.message}</Text>
          <Pressable accessibilityRole="button" onPress={() => void recargar()}>
            <Text style={estilos.enlace}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}

      {cargando ? (
        <Esqueleto
          altoFila={ALTO_FILA_ESQUELETO}
          etiqueta="Cargando la mesa de trabajo"
          filas={3}
        />
      ) : null}

      {tablero ? (
        <View style={estilos.banda}>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Clases de hoy</Text>
            <Text style={estilos.cifra}>{tablero.cifras.clases}</Text>
            <Text style={estilos.nota}>{tablero.cifras.porEmpezar} por empezar</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>En curso</Text>
            <Text style={estilos.cifra}>{tablero.cifras.enCurso}</Text>
            <Text style={estilos.nota}>según la hora de Lima</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Pendientes en mostrador</Text>
            <Text style={estilos.cifraOro}>{tablero.cifras.pendientes}</Text>
            <Text style={estilos.nota}>cobros y renovaciones</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Membresías por vencer</Text>
            <Text style={estilos.cifra}>{tablero.cifras.porVencer}</Text>
            <Text style={estilos.nota}>próximos 7 días</Text>
          </View>
        </View>
      ) : null}

      <View style={[estilos.columnas, dosColumnas && estilos.columnasLado]}>
        <View style={estilos.bloque}>
          <View style={estilos.bloqueCabecera}>
            <Text style={estilos.subtitulo}>Cola de hoy</Text>
            <Text style={estilos.nota}>
              {pendientes} {pendientes === 1 ? 'pendiente' : 'pendientes'}
            </Text>
          </View>

          {tablero?.errorCola ? (
            <View style={estilos.bloqueError}>
              <Text style={estilos.textoError}>{tablero.errorCola}</Text>
              <Pressable accessibilityRole="button" onPress={() => void recargar()}>
                <Text style={estilos.enlace}>Reintentar</Text>
              </Pressable>
            </View>
          ) : null}

          {tablero && !tablero.errorCola && tablero.cola.length === 0 && !cargando ? (
            <Text style={estilos.vacio}>Nada pendiente en mostrador para hoy.</Text>
          ) : null}

          {tablero?.cola.map((fila) => (
            <View key={fila.userId} style={estilos.filaCola}>
              <View style={estilos.datosFila}>
                <View style={estilos.linea}>
                  <Text style={estilos.nombreFila}>{fila.nombre}</Text>
                  <View style={estilos.chip}>
                    <Text style={estilos.chipTexto}>
                      {fila.tipo === 'cobro' ? 'Cobro' : 'Renovación'}
                    </Text>
                  </View>
                </View>
                <Text style={estilos.detalleFila}>{fila.detalle}</Text>
              </View>
              <BotonIcono
                etiqueta={etiquetaAccion(fila)}
                href="/administracion/membresias"
                icono={fila.tipo === 'cobro' ? 'cobrar' : 'renovar'}
                pista={fila.tipo === 'cobro' ? 'Cobrar' : 'Renovar'}
              />
            </View>
          ))}
        </View>

        <View style={estilos.bloque}>
          <View style={estilos.bloqueCabecera}>
            <Text style={estilos.subtitulo}>Clases de hoy</Text>
            <Text style={estilos.nota}>
              {sesiones} {sesiones === 1 ? 'sesión' : 'sesiones'}
            </Text>
          </View>

          {tablero && tablero.clases.length === 0 && !cargando ? (
            <Text style={estilos.vacio}>Sin clases programadas para hoy.</Text>
          ) : null}

          {tablero?.clases.map((clase) => (
            <View key={clase.id} style={estilos.filaClase}>
              <Text style={estilos.hora}>{clase.hora}</Text>
              <View style={estilos.datosFila}>
                <Text style={estilos.nombreFila}>{clase.nombre}</Text>
                <Text style={estilos.detalleFila}>{clase.detalle}</Text>
              </View>
              {clase.estado === 'en curso' ? (
                <View style={estilos.chipEnCurso}>
                  <Text style={estilos.chipEnCursoTexto}>En curso</Text>
                </View>
              ) : (
                <Text style={estilos.cupo}>
                  {clase.estado === 'terminada' ? 'Terminada' : `${clase.cupo} cupos`}
                </Text>
              )}
            </View>
          ))}

          <View style={estilos.pieBloque}>
            <Text style={estilos.nota}>Actualizado con la agenda del día</Text>
            <Link asChild href="/administracion/agenda">
              <Pressable accessibilityRole="link">
                <Text style={estilos.enlace}>Abrir agenda</Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  pantalla: { backgroundColor: colors.background, flex: 1 },
  pagina: { gap: spacing.lg, padding: spacing.lg },
  cabecera: { gap: spacing.xs },
  etiqueta: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  titulo: {
    color: colors.text,
    fontFamily: typography.title.fontFamily,
    fontSize: typography.title.fontSize,
    lineHeight: typography.title.lineHeight,
  },
  entradilla: {
    color: colors.textSecondary,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  bloqueError: {
    alignItems: 'center',
    backgroundColor: colors.dangerVeil,
    borderColor: colors.dangerLine,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  textoError: {
    color: colors.danger,
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  enlace: {
    color: colors.supportBlue,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  accionIngreso: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  textoAccionIngreso: { flex: 1, gap: spacing.xxs, minWidth: 220 },
  botonIngreso: { flexShrink: 0 },
  banda: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    overflow: 'hidden',
  },
  celda: {
    borderRightColor: colors.divider,
    borderRightWidth: 1,
    flexBasis: 180,
    flexGrow: 1,
    gap: spacing.xxs,
    padding: spacing.md,
  },
  cifra: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: 24,
    lineHeight: 28,
  },
  cifraOro: {
    color: colors.gold,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: 24,
    lineHeight: 28,
  },
  nota: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  columnas: { gap: spacing.md },
  columnasLado: { alignItems: 'flex-start', flexDirection: 'row' },
  bloque: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
    padding: spacing.md,
  },
  bloqueCabecera: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  subtitulo: {
    color: colors.text,
    fontFamily: typography.subtitle.fontFamily,
    fontSize: typography.subtitle.fontSize,
    lineHeight: typography.subtitle.lineHeight,
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.md,
  },
  filaCola: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: spacing.sm,
  },
  datosFila: { flex: 1, gap: spacing.xxs, minWidth: 0 },
  linea: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  nombreFila: {
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  detalleFila: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  chip: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  chipTexto: {
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  filaClase: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    minHeight: 48,
    paddingVertical: spacing.sm,
  },
  hora: {
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    fontVariant: ['tabular-nums'],
    minWidth: 44,
  },
  cupo: {
    color: colors.textSecondary,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    textAlign: 'right',
  },
  chipEnCurso: {
    backgroundColor: colors.successChip,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  chipEnCursoTexto: {
    color: colors.successBright,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  pieBloque: {
    alignItems: 'center',
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
  },
});
