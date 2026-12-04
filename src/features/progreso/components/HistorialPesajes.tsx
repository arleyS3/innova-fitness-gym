import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { BotonIcono } from '@/components/atoms/BotonIcono';
import { useAvisos } from '@/components/organisms/AvisoFlotante';
import { ModalDialogo } from '@/components/organisms/ModalDialogo';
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

/** Pesaje que espera confirmación en el diálogo: su identidad y la fecha que lo nombra. */
type PesajePorBorrar = {
  /** Identidad de la fila en `mediciones_peso`. */
  id: string;
  /** Fecha corta del pesaje, la misma que dibuja la fila. */
  fecha: string;
};

/**
 * Historial de pesajes con corrección y borrado de una fila equivocada.
 *
 * Corregir abre el peso ya guardado en el mismo campo del alta y sólo cambia `peso_kg`: la fecha
 * del pesaje no se mueve. Borrar no se ejecuta de un toque: el tacho abre `ModalDialogo`, que
 * nombra el pesaje y dice que no se puede deshacer, y sólo la acción destructiva del diálogo
 * escribe; cerrar, tocar el fondo o «Cancelar» no borran nada. El resultado lo cuenta el aviso
 * flotante de la app —«Pesaje eliminado» arriba a la derecha—: el diálogo pide permiso y el aviso
 * informa lo que pasó. Sin pesajes el bloque no dibuja una lista vacía: la pantalla conserva su
 * estado vacío de siempre.
 *
 * Las dos acciones de la fila son iconos (`BotonIcono`): repetir «Corregir» y «Borrar» en cada
 * pesaje agregaba ruido y quitaba ancho a la fecha y al peso. El dibujo no reemplaza a nada de lo
 * que sostiene la decisión: el nombre accesible y el tooltip de la web dicen a qué pesaje afecta
 * la acción —«Borrar el pesaje del 08/01»—, el tacho se distingue de la X que descarta un aviso y
 * el borrado sigue pidiendo confirmación, ahora en el diálogo del sistema.
 *
 * @param props - Pesajes del titular.
 * @param props.pesajes - Mediciones con su identidad de fila.
 * @returns La tarjeta del historial, o `null` cuando todavía no hay pesajes.
 */
export function HistorialPesajes({ pesajes }: HistorialPesajesProps) {
  const [corrigiendo, setCorrigiendo] = useState<{ id: string; texto: string } | null>(null);
  const [porBorrar, setPorBorrar] = useState<PesajePorBorrar | null>(null);
  const [error, setError] = useState('');
  const corregir = useCorregirMedicionPeso();
  const borrar = useBorrarMedicionPeso();
  const { avisar } = useAvisos();

  if (pesajes.length === 0) {
    return null;
  }

  function abrirCorreccion(pesaje: MedicionPeso) {
    setError('');
    setPorBorrar(null);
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

  function abrirConfirmacion(pesaje: MedicionPeso) {
    setError('');
    setCorrigiendo(null);
    setPorBorrar({ fecha: formatearFechaCorta(pesaje.medidoEn), id: pesaje.id });
  }

  function cerrarConfirmacion() {
    setPorBorrar(null);
  }

  function confirmarBorrado() {
    if (porBorrar === null || borrar.isPending) {
      return;
    }

    const { fecha, id } = porBorrar;

    borrar.mutate(id, {
      // El diálogo se cierra también cuando falla: el resultado se lee en el aviso flotante y no
      // queda tapado por el modal.
      onError: (fallo) => {
        avisar({ detalle: fallo.message, mensaje: 'No se pudo borrar el pesaje', tono: 'error' });
        setPorBorrar(null);
      },
      onSuccess: () => {
        avisar({ detalle: `El pesaje del ${fecha}`, mensaje: 'Pesaje eliminado', tono: 'exito' });
        setPorBorrar(null);
      },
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
                    pista={`Corregir el pesaje del ${fecha}`}
                  />
                  <BotonIcono
                    alPresionar={() => abrirConfirmacion(pesaje)}
                    etiqueta={`Borrar el pesaje del ${fecha}`}
                    icono="borrar"
                    pista={`Borrar el pesaje del ${fecha}`}
                  />
                </View>
              </>
            )}
          </View>
        );
      })}

      <ModalDialogo
        acciones={[
          {
            alPresionar: confirmarBorrado,
            cargando: borrar.isPending,
            titulo: 'Sí, borrar',
          },
          { alPresionar: cerrarConfirmacion, titulo: 'Cancelar', variante: 'secundario' },
        ]}
        alCerrar={cerrarConfirmacion}
        mensaje={porBorrar ? 'No se puede deshacer.' : null}
        titulo={porBorrar ? `¿Borrar el pesaje del ${porBorrar.fecha}?` : ''}
        tono="neutral"
        visible={porBorrar !== null}
      />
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
  bloque: {
    flex: 1,
    gap: spacing.xs,
  },
  rotulo: {
    color: colors.text,
    fontFamily: fontFamily.plusJakartaSans.semiBold,
    fontSize: 13,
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
