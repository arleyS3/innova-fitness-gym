import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, fontFamily, radii, spacing, typography } from '@/theme';

import { type Membresia, obtenerPresentacionMembresia } from '../domain/Membresia';

type TarjetaMembresiaDigitalProps = {
  membresia: Membresia;
  nombreTitular?: string | null;
  alRenovar?: () => void;
};

/** Tarjeta digital de socio que muestra vigencia, estado y beneficios. */
export function TarjetaMembresiaDigital({
  membresia,
  nombreTitular,
  alRenovar,
}: TarjetaMembresiaDigitalProps) {
  const presentacion = obtenerPresentacionMembresia(membresia);
  const esActiva = membresia.estado === 'activa';
  const esProxima = membresia.estado === 'proxima';

  const colorEstado = esActiva
    ? colors.successBright
    : esProxima
      ? colors.supportBlue
      : colors.danger;

  const colorBarra = esActiva ? colors.selection : esProxima ? colors.supportBlue : colors.danger;

  const estiloInsignia = esActiva
    ? estilos.insigniaActiva
    : esProxima
      ? estilos.insigniaProxima
      : estilos.insigniaVencida;

  return (
    <View style={estilos.tarjeta}>
      {/* Resplandor superior decorativo */}
      <View accessible={false} style={estilos.resplandor} />

      {/* Cabecera */}
      <View style={estilos.cabecera}>
        <View style={estilos.infoMarca}>
          <Text style={estilos.subtituloMarca}>INNOVA FITNESS CLUB</Text>
          <Text style={estilos.nombrePlan}>{membresia.condiciones.nombre}</Text>
        </View>

        <View style={[estilos.insigniaEstado, estiloInsignia]}>
          <View style={[estilos.puntoEstado, { backgroundColor: colorEstado }]} />
          <Text style={[estilos.textoInsignia, { color: colorEstado }]}>
            {presentacion.etiquetaEstado}
          </Text>
        </View>
      </View>

      {/* Identificación de socio */}
      <View style={estilos.filaIdentificacion}>
        <View accessible={false} style={estilos.chip}>
          <View style={estilos.lineaChip} />
          <View style={estilos.lineaChip} />
        </View>
        <Text style={estilos.idSocio}>
          SOCIO #{membresia.userId ? membresia.userId.slice(0, 8).toUpperCase() : 'INNOVA'}
        </Text>
      </View>

      {/* Datos del titular y fecha de referencia */}
      <View style={estilos.filaDatos}>
        <View style={estilos.columnaDato}>
          <Text style={estilos.etiquetaDato}>TITULAR</Text>
          <Text numberOfLines={1} style={estilos.valorDato}>
            {nombreTitular ? nombreTitular.toUpperCase() : 'SOCIO INNOVA'}
          </Text>
        </View>

        <View style={[estilos.columnaDato, { alignItems: 'flex-end' }]}>
          <Text style={estilos.etiquetaDato}>{presentacion.etiquetaFecha}</Text>
          <Text style={estilos.valorDato}>{presentacion.fechaMostrada}</Text>
        </View>
      </View>

      {/* Barra de progreso de días restantes */}
      <View style={estilos.seccionProgreso}>
        <View style={estilos.cabeceraProgreso}>
          <Text style={estilos.textoDiasRestantes}>{presentacion.textoProgreso}</Text>
          <Text style={estilos.porcentajeProgreso}>{presentacion.porcentajeRestante}%</Text>
        </View>

        <View style={estilos.rielProgreso}>
          <View
            style={[
              estilos.barraProgreso,
              {
                width: `${presentacion.porcentajeRestante}%`,
                backgroundColor: colorBarra,
              },
            ]}
          />
        </View>
      </View>

      {/* Lista de beneficios incluidos */}
      {membresia.condiciones.beneficios && membresia.condiciones.beneficios.length > 0 ? (
        <View style={estilos.seccionBeneficios}>
          <Text style={estilos.tituloBeneficios}>BENEFICIOS INCLUIDOS</Text>
          {membresia.condiciones.beneficios.map((beneficio, i) => (
            <View key={i} style={estilos.filaBeneficio}>
              <Text style={estilos.tildeBeneficio}>✓</Text>
              <Text style={estilos.textoBeneficio}>{beneficio}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Botón de acción reutilizando el átomo Boton */}
      {alRenovar ? (
        <View style={estilos.contenedorBoton}>
          <Boton
            titulo={presentacion.tituloBoton}
            alPresionar={alRenovar}
            variante={presentacion.varianteBoton}
          />
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barraProgreso: {
    borderRadius: 3,
    height: '100%',
  },
  cabecera: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cabeceraProgreso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  chip: {
    backgroundColor: colors.goldDeep,
    borderColor: colors.gold,
    borderRadius: 6,
    borderWidth: 1,
    height: 26,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    width: 34,
  },
  columnaDato: {
    flex: 1,
  },
  contenedorBoton: {
    marginTop: spacing.md,
  },
  etiquetaDato: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  filaBeneficio: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: 6,
  },
  filaDatos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  filaIdentificacion: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.smPlus,
    marginVertical: spacing.sm,
  },
  idSocio: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 12,
    letterSpacing: 1.2,
  },
  infoMarca: {
    flex: 1,
  },
  insigniaActiva: {
    backgroundColor: colors.successVeil,
    borderColor: colors.successGlow,
  },
  insigniaEstado: {
    alignItems: 'center',
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
  },
  insigniaProxima: {
    backgroundColor: 'rgba(188, 194, 255, 0.14)',
    borderColor: 'rgba(188, 194, 255, 0.35)',
  },
  insigniaVencida: {
    backgroundColor: colors.dangerVeil,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  lineaChip: {
    backgroundColor: colors.goldDark,
    height: 1,
    marginVertical: 2,
    width: '100%',
  },
  nombrePlan: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 22,
    marginTop: 2,
  },
  porcentajeProgreso: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 11,
  },
  puntoEstado: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  resplandor: {
    backgroundColor: colors.action,
    borderRadius: 100,
    height: 120,
    opacity: 0.22,
    position: 'absolute',
    right: -20,
    top: -30,
    width: 120,
  },
  rielProgreso: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 3,
    height: 6,
    overflow: 'hidden',
    width: '100%',
  },
  seccionBeneficios: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  seccionProgreso: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  subtituloMarca: {
    color: colors.supportViolet,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: 'rgba(188, 194, 255, 0.15)',
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
    padding: spacing.md,
    position: 'relative',
  },
  textoBeneficio: {
    ...typography.body,
    color: colors.textSecondary,
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  textoDiasRestantes: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
  textoInsignia: {
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  tildeBeneficio: {
    color: colors.successBright,
    fontSize: 12,
    fontWeight: '700',
  },
  tituloBeneficios: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: spacing.xs,
  },
  valorDato: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 13,
    marginTop: 2,
  },
});
