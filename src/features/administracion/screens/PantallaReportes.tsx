import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { colors, radii, spacing, typography } from '@/theme';

import { puede } from '../domain/capacidades';
import { useCapacidadesPropias } from '../hooks/useCapacidadesPropias';
import type { ExportacionCobros } from '../hooks/useExportarCobros';
import { mensajeErrorExportacion, useExportarCobros } from '../hooks/useExportarCobros';
import { useReportes } from '../hooks/useReportes';

/** Formato de moneda en soles. */
const MONEDA = new Intl.NumberFormat('es-PE', {
  currency: 'PEN',
  maximumFractionDigits: 2,
  style: 'currency',
});

/** Meses que se pueden consultar hacia atrás. */
const MESES = 6;

/** Primer día de un mes, desplazado desde el actual. */
function primerDiaDelMes(desplazamiento: number): Date {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth() - desplazamiento, 1);
}

/** Nombre corto y mes en ISO de una fecha. */
function etiquetaDeMes(fecha: Date): { iso: string; nombre: string } {
  const nombre = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' }).format(fecha);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');

  return {
    iso: `${fecha.getFullYear()}-${mes}-01`,
    nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1),
  };
}

/**
 * Entrega el CSV a la persona que exporta.
 *
 * En web descarga un archivo real con un `Blob` y su URL temporal; el BOM hace que Excel abra el
 * texto como UTF-8 y no rompa las tildes. En nativo abre la hoja de compartir con el mismo texto:
 * no hay carpeta de descargas, pero tampoco se rompe.
 *
 * @param exportacion - Contenido y nombre del archivo a entregar.
 */
async function entregarCsv(exportacion: ExportacionCobros): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const blob = new Blob([`\uFEFF${exportacion.contenido}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');

    enlace.href = url;
    enlace.download = exportacion.archivo;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);

    return;
  }

  await Share.share({ message: exportacion.contenido, title: exportacion.archivo });
}

/**
 * Reportes de ingresos del gimnasio.
 *
 * Muestra el mes elegido con sus cobros, monto, ticket promedio y socios vigentes, más el
 * desglose por plan. La cuenta la hace el servidor: la pantalla no suma pagos por su cuenta ni
 * trae filas de más.
 *
 * Encima del resumen, y solo para la cuenta con `exportar_reportes`, ofrece descargar el detalle
 * de cobros del mes en CSV. La base vuelve a exigir la capacidad en cada lectura.
 *
 * @returns La pantalla de reportes.
 */
export function PantallaReportes() {
  const meses = Array.from({ length: MESES }, (_, indice) =>
    etiquetaDeMes(primerDiaDelMes(indice)),
  );
  const [mesElegido, setMesElegido] = useState(meses[0].iso);
  const { resumen, porPlan, cargando, error, recargar } = useReportes(mesElegido);
  const { capacidades } = useCapacidadesPropias();
  const exportacion = useExportarCobros();
  const [exportando, setExportando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorExportacion, setErrorExportacion] = useState<string | null>(null);
  const mes = meses.find((candidato) => candidato.iso === mesElegido) ?? meses[0];
  const puedeExportar = puede(capacidades, 'exportar_reportes');

  async function exportar() {
    setAviso(null);
    setErrorExportacion(null);
    setExportando(true);

    try {
      const resultado = await exportacion.mutateAsync(mesElegido);

      await entregarCsv(resultado);
      setAviso(
        resultado.filas === 0
          ? `Se descargó ${resultado.archivo} con el encabezado: el mes no tiene cobros.`
          : `Se exportaron ${resultado.filas} ${
              resultado.filas === 1 ? 'cobro' : 'cobros'
            } de ${mes.nombre.toLowerCase()}.`,
      );
    } catch (fallo) {
      setErrorExportacion(mensajeErrorExportacion(fallo));
    } finally {
      setExportando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={estilos.pagina} style={estilos.pantalla}>
      <View style={estilos.cabecera}>
        <Text style={estilos.etiqueta}>Administración</Text>
        <Text accessibilityRole="header" style={estilos.titulo}>
          Reportes
        </Text>
        <Text style={estilos.entradilla}>
          Ingresos confirmados del mes. Los cobros anulados no cuentan.
        </Text>
      </View>

      <View style={estilos.filaMes}>
        <View style={estilos.meses}>
          {meses.map((candidato) => {
            const activo = candidato.iso === mesElegido;

            return (
              <Pressable
                accessibilityLabel={`Ver ${candidato.nombre}`}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                key={candidato.iso}
                onPress={() => setMesElegido(candidato.iso)}
                style={[estilos.mes, activo && estilos.mesActivo]}
              >
                <Text style={[estilos.mesTexto, activo && estilos.mesTextoActivo]}>
                  {candidato.nombre}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {puedeExportar ? (
          <View style={estilos.accionesExportar}>
            <Boton
              cargando={exportando}
              estilo={estilos.botonExportar}
              etiquetaAccesible={`Exportar los cobros de ${mes.nombre}`}
              alPresionar={() => void exportar()}
              titulo="Exportar"
              variante="secundario"
            />
            {errorExportacion ? (
              <Text accessibilityLiveRegion="polite" style={estilos.errorExportacion}>
                {errorExportacion}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {aviso ? (
        <Text accessibilityLiveRegion="polite" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : null}

      {error ? (
        <View style={estilos.bloqueError}>
          <Text style={estilos.textoError}>{error.message}</Text>
          <Pressable accessibilityRole="button" onPress={() => void recargar()}>
            <Text style={estilos.enlace}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}

      {cargando ? <Esqueleto altoFila={72} etiqueta="Cargando reportes" filas={2} /> : null}

      {resumen ? (
        <View style={estilos.banda}>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Cobros</Text>
            <Text style={estilos.cifra}>{resumen.cobros}</Text>
            <Text style={estilos.nota}>{mes.nombre}</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Monto</Text>
            <Text style={estilos.cifraOro}>{MONEDA.format(resumen.monto)}</Text>
            <Text style={estilos.nota}>pagos confirmados</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Ticket promedio</Text>
            <Text style={estilos.cifra}>{MONEDA.format(resumen.ticketPromedio)}</Text>
            <Text style={estilos.nota}>por cobro</Text>
          </View>
          <View style={estilos.celda}>
            <Text style={estilos.etiqueta}>Socios vigentes</Text>
            <Text style={estilos.cifra}>{resumen.sociosVigentes}</Text>
            <Text style={estilos.nota}>hoy</Text>
          </View>
        </View>
      ) : null}

      <View style={estilos.bloque}>
        <Text style={estilos.etiqueta}>Por plan</Text>
        {porPlan.length === 0 && !cargando ? (
          <Text style={estilos.vacio}>Sin cobros en {mes.nombre.toLowerCase()}.</Text>
        ) : null}
        {porPlan.map((fila) => (
          <View key={fila.plan} style={estilos.filaPlan}>
            <Text style={estilos.planNombre}>{fila.plan}</Text>
            <Text style={estilos.planCobros}>
              {fila.cobros} {fila.cobros === 1 ? 'cobro' : 'cobros'}
            </Text>
            <Text style={estilos.planMonto}>{MONEDA.format(fila.monto)}</Text>
          </View>
        ))}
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
  meses: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: spacing.sm },
  filaMes: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  botonExportar: { height: 40, paddingHorizontal: spacing.md },
  accionesExportar: { alignItems: 'flex-end', flexShrink: 1, gap: spacing.xxs },
  errorExportacion: {
    color: colors.danger,
    flexShrink: 1,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    textAlign: 'right',
  },
  aviso: {
    color: colors.supportBlue,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
  },
  mes: {
    borderColor: colors.divider,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  mesActivo: { backgroundColor: colors.selection, borderColor: colors.selection },
  mesTexto: {
    color: colors.textSecondary,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.label.fontSize,
  },
  mesTextoActivo: { color: colors.text },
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
  bloque: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md,
  },
  filaPlan: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
  },
  planNombre: {
    color: colors.text,
    flex: 2,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  planCobros: {
    color: colors.textMuted,
    flex: 1,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    textAlign: 'right',
  },
  planMonto: {
    color: colors.text,
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    textAlign: 'right',
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    paddingVertical: spacing.md,
  },
});
