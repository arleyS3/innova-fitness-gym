import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { colors, fontFamily, radii, spacing } from '@/theme';

import { interpretarPesoMedicion, pesoMedicionATexto } from '../domain/medicionPeso';
import type { MedicionPeso } from '../domain/progresoPersonal';
import { formatearFechaCorta, formatearPesoKg } from '../domain/progresoPersonal';
import { useBorrarMedicionPeso } from '../hooks/useBorrarMedicionPeso';
import { useCorregirMedicionPeso } from '../hooks/useCorregirMedicionPeso';

/** Pesajes que el historial lista, ya ordenados por la serie de peso. */
type HistorialPesajesProps = {
  /** Mediciones del titular tal como llegan de la consulta de progreso. */
  pesajes: MedicionPeso[];
};

/**
 * Historial de pesajes con corrección y borrado de una fila equivocada.
 *
 * Corregir abre el peso ya guardado en el mismo campo del alta y sólo cambia `peso_kg`: la fecha
 * del pesaje no se mueve. Borrar no se ejecuta de un toque: el primer toque abre una confirmación
 * en la misma fila y la acción destructiva queda después del «Cancelar», así un segundo toque
 * accidental cancela en lugar de borrar. Sin pesajes el bloque no dibuja una lista vacía: la
 * pantalla conserva su estado vacío de siempre.
 *
 * Las dos acciones de la fila son iconos (`BotonIcono`): repetir «Corregir» y «Borrar» en cada
 * pesaje agregaba ruido y quitaba ancho a la fecha y al peso. El dibujo no reemplaza a nada de lo
 * que sostiene la decisión: el nombre accesible dice a qué pesaje afecta la acción, el tooltip de
 * la web muestra el nombre corto y el borrado sigue pidiendo confirmación.
 *
 * @param props - Pesajes del titular.
 * @param props.pesajes - Mediciones con su identidad de fila.
 * @returns La tarjeta del historial, o `null` cuando todavía no hay pesajes.
 */
export function HistorialPesajes({ pesajes }: HistorialPesajesProps) {
  const [corrigiendo, setCorrigiendo] = useState<{ id: string; texto: string } | null>(null);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState<string | null>(null);
  const [error, setError] = useState('');
  const corregir = useCorregirMedicionPeso();
  const borrar = useBorrarMedicionPeso();

  if (pesajes.length === 0) {
    return null;
  }

  function abrirCorreccion(pesaje: MedicionPeso) {
    setError('');
    setConfirmandoBorrado(null);
    setCorrigiendo({ id: pesaje.id, texto: pesoMedicionATexto(pesaje.pesoKg) });
  }

  function cerrarCorreccion() {
    setError('');
    setCorrigiendo(null);
  }

  function guardarCorreccion() {
    if (corrigiendo === null) {
      return;
    }

    const resultado = interpretarPesoMedicion(corrigiendo.texto);

    if ('error' in resultado) {
      setError(resultado.error);
      return;
    }

    setError('');
    corregir.mutate(
      { id: corrigiendo.id, pesoKg: resultado.pesoKg },
      {
        onError: (fallo) => setError(fallo.message),
        onSuccess: () => setCorrigiendo(null),
      },
    );
  }

  function abrirConfirmacion(id: string) {
    setError('');
    setCorrigiendo(null);
    setConfirmandoBorrado(id);
  }

  function cerrarConfirmacion() {
    setError('');
    setConfirmandoBorrado(null);
  }

  function confirmarBorrado() {
    if (confirmandoBorrado === null) {
      return;
    }

    setError('');
    borrar.mutate(confirmandoBorrado, {
      onError: (fallo) => setError(fallo.message),
      onSuccess: () => setConfirmandoBorrado(null),
    });
  }

  return (
    <View style={estilos.tarjeta}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        Historial de pesajes
      </Text>
      <Text style={estilos.ayuda}>
        Corregí un peso mal escrito o borrá un pesaje que no corresponde.
      </Text>

      {pesajes.map((pesaje) => {
        const fecha = formatearFechaCorta(pesaje.medidoEn);
        const editando = corrigiendo?.id === pesaje.id;
        const confirmando = confirmandoBorrado === pesaje.id;

        return (
          <View key={pesaje.id} style={estilos.fila}>
            {editando ? (
              <View style={estilos.bloque}>
                <Text style={estilos.rotulo}>{`Corregir el pesaje del ${fecha}`}</Text>

                <View dataSet={{ campoFoco: 'true' }} style={estilos.control}>
                  <TextInput
                    accessibilityLabel={`Peso del pesaje del ${fecha} en kilogramos`}
                    autoFocus
                    editable={!corregir.isPending}
                    inputMode="decimal"
                    keyboardType="decimal-pad"
                    onChangeText={(valor) => {
                      setCorrigiendo({ id: pesaje.id, texto: valor });
                      setError('');
                    }}
                    onSubmitEditing={guardarCorreccion}
                    placeholder="Ej. 72,5"
                    placeholderTextColor={colors.textMuted}
                    style={estilos.entrada}
                    value={corrigiendo?.texto ?? ''}
                  />
                  <Text style={estilos.sufijo}>kg</Text>
                </View>

                {error ? (
                  <Text accessibilityLiveRegion="polite" style={estilos.error}>
                    {error}
                  </Text>
                ) : null}

                <View style={estilos.acciones}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={corregir.isPending}
                    onPress={cerrarCorreccion}
                    style={({ pressed }) => [estilos.cancelar, pressed && estilos.presionado]}
                  >
                    <Text style={estilos.textoCancelar}>Cancelar</Text>
                  </Pressable>
                  <Boton
                    alPresionar={guardarCorreccion}
                    cargando={corregir.isPending}
                    estilo={estilos.guardar}
                    titulo="Guardar peso"
                  />
                </View>
              </View>
            ) : confirmando ? (
              <View style={estilos.bloque}>
                <Text style={estilos.rotulo}>{`¿Borrar el pesaje del ${fecha}?`}</Text>
                <Text style={estilos.detalle}>No se puede deshacer.</Text>

                {error ? (
                  <Text accessibilityLiveRegion="polite" style={estilos.error}>
                    {error}
                  </Text>
                ) : null}

                {/* El borrado no queda en el lugar del toque anterior: el segundo toque
                    accidental cae en «Cancelar» y no destruye nada. */}
                <View style={estilos.acciones}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={borrar.isPending}
                    onPress={confirmarBorrado}
                    style={({ pressed }) => [estilos.peligro, pressed && estilos.presionado]}
                  >
                    <Text style={estilos.textoPeligro}>Sí, borrar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={borrar.isPending}
                    onPress={cerrarConfirmacion}
                    style={({ pressed }) => [estilos.cancelar, pressed && estilos.presionado]}
                  >
                    <Text style={estilos.textoCancelar}>Cancelar</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <View style={estilos.textos}>
                  <Text style={estilos.fecha}>{fecha}</Text>
                  <Text style={estilos.peso}>{formatearPesoKg(pesaje.pesoKg)}</Text>
                </View>

                <View style={estilos.accionesFila}>
                  <BotonIcono
                    alPresionar={() => abrirCorreccion(pesaje)}
                    etiqueta={`Corregir el pesaje del ${fecha}`}
                    icono="editar"
                    pista="Corregir"
                  />
                  <BotonIcono
                    alPresionar={() => abrirConfirmacion(pesaje.id)}
                    etiqueta={`Borrar el pesaje del ${fecha}`}
                    icono="cerrar"
                    pista="Borrar"
                  />
                </View>
              </>
            )}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 15,
  },
  ayuda: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  fila: {
    alignItems: 'center',
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 44,
    paddingTop: spacing.sm,
  },
  textos: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  fecha: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
  },
  peso: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 14,
  },
  accionesFila: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xxs,
  },
  textoPeligro: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 12,
  },
  bloque: {
    flex: 1,
    gap: spacing.xs,
  },
  rotulo: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 13,
  },
  detalle: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
  },
  control: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: spacing.xxs,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  entrada: {
    color: colors.text,
    flex: 1,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 15,
    minHeight: 44,
    padding: 0,
  },
  sufijo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  error: {
    color: colors.danger,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
  },
  acciones: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-start',
    marginTop: spacing.xxs,
  },
  cancelar: {
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  peligro: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.danger,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  presionado: {
    opacity: 0.7,
  },
  textoCancelar: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 13,
  },
  guardar: {
    height: 44,
    minWidth: 148,
  },
});
