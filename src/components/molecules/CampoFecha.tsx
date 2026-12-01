import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

import {
  aFormatoLocal,
  desdeFormatoLocal,
  formatearAlEscribir,
  type TipoCampo,
} from './campoFecha';

type CampoFechaProps = {
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  error?: string;
  tipo?: TipoCampo;
  min?: string;
  max?: string;
  deshabilitado?: boolean;
};

/**
 * Lo que el móvil pide en cada tipo.
 *
 * `digitos` es lo que hace falta para que el valor esté completo, `largo` lo que ocupa con su
 * separador, `ejemplo` lo que se ve mientras está vacío y `vacio` el aviso de un valor imposible.
 */
const MODELOS: Record<
  TipoCampo,
  { digitos: number; ejemplo: string; largo: number; pista: string; vacio: string }
> = {
  fecha: {
    digitos: 8,
    ejemplo: 'DD/MM/AAAA',
    largo: 10,
    pista: 'Escribí el día, el mes y el año',
    vacio: 'Esa fecha no existe',
  },
  hora: {
    digitos: 4,
    ejemplo: 'HH:MM',
    largo: 5,
    pista: 'Escribí la hora de 00 a 23 y los minutos',
    vacio: 'Esa hora no existe',
  },
};

/**
 * Pide una fecha o una hora con el control del sistema: el selector del navegador en la web y el
 * formato local con barras o dos puntos automáticos en el móvil.
 *
 * En la web el navegador es quien elige el día y la hora, así que el valor viaja tal como lo
 * entrega (`AAAA-MM-DD` para una fecha, `HH:MM` para una hora) y `min` y `max` acotan lo que el
 * calendario deja elegir. La caja la dibuja el contenedor y el `<input>` nativo queda transparente
 * con la clase `campo-nativo`, cuyo aspecto vive en la hoja de `focoWeb` junto al resto del
 * sistema. En el móvil nativo ese selector no existe: la persona escribe `DD/MM/AAAA` o `HH:MM`
 * con el separador puesto solo; un valor incompleto entrega `''` y uno que no existe (31/02, 29/02
 * de un año no bisiesto, 24:59) se avisa junto al campo en vez de guardarse.
 */
export function CampoFecha({
  etiqueta,
  valor,
  alCambiar,
  error,
  tipo = 'fecha',
  min,
  max,
  deshabilitado = false,
}: CampoFechaProps) {
  const esWeb = Platform.OS === 'web';
  const modelo = MODELOS[tipo];
  // El texto que se está escribiendo se guarda junto al valor que produjo: si el formulario cambia
  // la fecha o la hora por su cuenta, el texto se vuelve a dibujar desde `valor` en vez de quedar
  // viejo.
  const [borrador, setBorrador] = useState(() => ({ valor, texto: aFormatoLocal(valor, tipo) }));
  const texto = borrador.valor === valor ? borrador.texto : aFormatoLocal(valor, tipo);

  const escribir = (entrada: string) => {
    const formateada = formatearAlEscribir(entrada, tipo);
    const convertido = desdeFormatoLocal(formateada, tipo);

    setBorrador({ valor: convertido, texto: formateada });
    alCambiar(convertido);
  };

  const completa = texto.replace(/\D/g, '').length === modelo.digitos;
  const sinValorReal = completa && desdeFormatoLocal(texto, tipo) === '';
  const mensajeError = !esWeb && sinValorReal ? modelo.vacio : error;

  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {esWeb ? (
        <View
          dataSet={{ campoFoco: 'true' }}
          style={[
            estilos.cajaWeb,
            error && estilos.conError,
            deshabilitado && estilos.deshabilitado,
          ]}
        >
          <input
            aria-label={etiqueta}
            className="campo-nativo"
            disabled={deshabilitado}
            max={max}
            min={min}
            onChange={(evento) => alCambiar(evento.target.value)}
            type={tipo === 'hora' ? 'time' : 'date'}
            value={valor}
          />
        </View>
      ) : (
        <TextInput
          accessibilityHint={modelo.pista}
          accessibilityLabel={etiqueta}
          editable={!deshabilitado}
          keyboardType="number-pad"
          maxLength={modelo.largo}
          onChangeText={escribir}
          placeholder={modelo.ejemplo}
          placeholderTextColor={colors.textMuted}
          style={[
            estilos.entrada,
            error && estilos.conError,
            deshabilitado && estilos.deshabilitado,
          ]}
          value={texto}
        />
      )}
      {mensajeError ? <Text style={estilos.error}>{mensajeError}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: {
    gap: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textSecondary,
  },
  // La caja es la de `Campo`: superficie de controles y divisor del sistema sobre la tarjeta. La
  // dibuja este contenedor y no el `<input>` nativo, para que la caja y el anillo de foco sean los
  // mismos que en el resto de los campos.
  cajaWeb: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  // La caja del móvil es la de `Campo`, con el mismo borde que comunica error y deshabilitado.
  entrada: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  conError: {
    borderColor: colors.danger,
  },
  deshabilitado: { opacity: 0.55 },
  error: {
    ...typography.label,
    color: colors.danger,
  },
});
