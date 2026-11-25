import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, fontFamily, radii, spacing, useDispositivoSocio } from '@/theme';

import type { PlanMembresia } from '../domain/PlanMembresia';

type TarjetaPlanProps = {
  plan: PlanMembresia;
  esPlanActual?: boolean;
  alSeleccionar: (plan: PlanMembresia) => void;
  estaCargando?: boolean;
};

/** Tarjeta de catálogo para un plan de membresía, reutilizando el átomo Boton. */
export function TarjetaPlan({
  plan,
  esPlanActual = false,
  alSeleccionar,
  estaCargando = false,
}: TarjetaPlanProps) {
  const { esMovil, esEscritorio } = useDispositivoSocio();
  // Desde 768 px la tarjeta vive en la grilla de planes: dos por fila y tres desde 1200 px.
  const pesoEnGrilla = esEscritorio
    ? [estilos.tarjetaEnGrilla, estilos.tarjetaEnGrillaEscritorio]
    : esMovil
      ? null
      : estilos.tarjetaEnGrilla;

  return (
    <View style={[estilos.tarjeta, plan.destacado && estilos.tarjetaDestacada, pesoEnGrilla]}>
      {plan.destacado ? (
        <View style={estilos.badgeDestacado}>
          <Text style={estilos.textoDestacado}>MÁS POPULAR</Text>
        </View>
      ) : null}

      <View style={estilos.cabecera}>
        <Text style={estilos.nombrePlan}>{plan.nombre}</Text>

        <View style={estilos.filaPrecio}>
          <Text style={estilos.simboloPrecio}>S/</Text>
          <Text style={estilos.precio}>{plan.precio.toFixed(2)}</Text>
          <Text style={estilos.frecuencia}>
            {plan.periodoMeses > 1 ? `/ ${plan.periodoMeses} meses` : '/ mes'}
          </Text>
        </View>
      </View>

      <View style={estilos.divisor} />

      <View style={estilos.listaBeneficios}>
        <Text style={estilos.tituloBeneficios}>INCLUYE:</Text>
        {plan.beneficios.map((beneficio, indice) => (
          <View key={indice} style={estilos.filaBeneficio}>
            <View style={estilos.iconoCheck}>
              <Text style={estilos.tildeCheck}>✓</Text>
            </View>
            <Text style={estilos.textoBeneficio}>{beneficio}</Text>
          </View>
        ))}
      </View>

      <View style={[estilos.pieAccion, !esMovil && estilos.pieAccionAlPie]}>
        <Boton
          titulo={esPlanActual ? 'Plan Actual' : 'Elegir Plan'}
          alPresionar={() => alSeleccionar(plan)}
          deshabilitado={esPlanActual}
          cargando={estaCargando}
          variante={plan.destacado ? 'primario' : 'secundario'}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  badgeDestacado: {
    backgroundColor: colors.action,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: 16,
    top: -12,
  },
  cabecera: {
    marginBottom: spacing.xs,
  },
  divisor: {
    backgroundColor: colors.divider,
    height: 1,
    marginVertical: spacing.md,
  },
  filaBeneficio: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
    marginBottom: spacing.sm,
  },
  filaPrecio: {
    alignItems: 'baseline',
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
  frecuencia: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    marginLeft: 6,
  },
  iconoCheck: {
    alignItems: 'center',
    backgroundColor: 'rgba(77, 224, 130, 0.15)',
    borderRadius: radii.smPlus,
    height: 18,
    justifyContent: 'center',
    marginTop: 1,
    width: 18,
  },
  listaBeneficios: {
    marginBottom: spacing.md,
  },
  nombrePlan: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 20,
  },
  pieAccion: {
    marginTop: spacing.xs,
  },
  // Las tarjetas de una misma fila igualan alto, así que el botón baja al pie.
  pieAccionAlPie: {
    marginTop: 'auto',
  },
  precio: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 32,
  },
  simboloPrecio: {
    color: colors.supportBlue,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 20,
    marginRight: spacing.xs,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.md,
    position: 'relative',
  },
  tarjetaDestacada: {
    borderColor: colors.action,
    borderWidth: 1.5,
  },
  // La separación de la grilla la aporta el gap del contenedor.
  tarjetaEnGrilla: {
    flexBasis: '48%',
    flexGrow: 1,
    marginBottom: 0,
  },
  tarjetaEnGrillaEscritorio: {
    flexBasis: '31%',
  },
  textoBeneficio: {
    color: colors.text,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  textoDestacado: {
    color: colors.onPrimary,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 10,
    letterSpacing: 0.8,
  },
  tildeCheck: {
    color: colors.successBright,
    fontSize: 11,
    fontWeight: '700',
  },
  tituloBeneficios: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
  },
});
