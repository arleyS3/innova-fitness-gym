import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { BotonIcono } from '../atoms/BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

/** Tono del aviso: cambia el ícono y su halo, nunca el mensaje. */
export type TonoAviso = 'exito' | 'error' | 'info';

/** Aviso que ya está en la cola del proveedor. */
export type AvisoFlotante = {
  /** Identificador interno, para descartar el aviso correcto. */
  id: number;
  /** Tono con el que se dibuja. */
  tono: TonoAviso;
  /** Resultado en lenguaje directo, con el objeto de la acción. */
  mensaje: string;
  /** Contexto opcional del resultado, por ejemplo qué puede hacer la persona. */
  detalle?: string;
};

/** Pedido de aviso que recibe la función `avisar`. */
export type PeticionAviso = {
  /** Tono del resultado. */
  tono: TonoAviso;
  /** Resultado de la acción, en lenguaje directo. */
  mensaje: string;
  /** Contexto opcional del resultado. */
  detalle?: string;
};

/** Máximo de avisos apilados: el cuarto descarta el más viejo. */
export const MAXIMO_AVISOS = 3;

/** Cuánto queda cada tono en pantalla antes de cerrarse solo, en milisegundos. */
const DURACION: Record<TonoAviso, number> = {
  exito: 4000,
  error: 6000,
  info: 4000,
};

/** Entrada del aviso, en milisegundos: una transición breve que no retrasa la lectura. */
const DURACION_ENTRADA = 180;

/** Trazo, color y halo de cada tono. */
const TONOS: Record<TonoAviso, { color: string; halo: string; trazo: string }> = {
  exito: {
    color: colors.successBright,
    halo: colors.successVeil,
    trazo: 'M5 12.5 9.5 17 19 7',
  },
  error: {
    color: colors.danger,
    halo: colors.dangerVeil,
    trazo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8v5M12 16h.01',
  },
  info: {
    color: colors.supportBlue,
    halo: colors.selectionLine,
    trazo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8h.01',
  },
};

/** Valor del contexto de avisos: la función con la que cualquier pantalla avisa un resultado. */
type ValorAvisos = { avisar: (peticion: PeticionAviso) => void };

const ContextoAvisos = createContext<ValorAvisos | null>(null);

/** Props de la capa flotante. */
type PropsAvisosFlotantes = {
  /** Avisos que se dibujan, del más nuevo al más viejo. */
  avisos: AvisoFlotante[];
  /** Descarta el aviso con ese identificador. */
  alCerrar: (id: number) => void;
};

/** Props de una tarjeta de aviso. */
type PropsTarjetaAviso = {
  /** Aviso que se dibuja. */
  aviso: AvisoFlotante;
  /** Descarta el aviso con ese identificador. */
  alCerrar: (id: number) => void;
};

/**
 * Proveedor de avisos flotantes de la aplicación.
 *
 * Guarda la cola de avisos y dibuja la capa flotante por encima del contenido. Se monta una sola
 * vez, en `AppProviders`, así el aviso sobrevive a la navegación entre pantallas del panel en
 * lugar de remontarse en cada una.
 *
 * @param props - Contenido de la aplicación, que se dibuja debajo de los avisos.
 * @param props.children - Pantallas y navegación de la aplicación.
 * @returns El contenido con la capa de avisos por encima.
 */
export function ProveedorAvisos({ children }: PropsWithChildren) {
  const [avisos, setAvisos] = useState<AvisoFlotante[]>([]);
  const siguienteId = useRef(0);

  const descartar = useCallback((id: number) => {
    setAvisos((actuales) => actuales.filter((aviso) => aviso.id !== id));
  }, []);

  const avisar = useCallback(({ detalle, mensaje, tono }: PeticionAviso) => {
    siguienteId.current += 1;
    const nuevo = { detalle, id: siguienteId.current, mensaje, tono };

    setAvisos((actuales) => [nuevo, ...actuales].slice(0, MAXIMO_AVISOS));
  }, []);

  const valor = useMemo(() => ({ avisar }), [avisar]);

  return (
    <ContextoAvisos.Provider value={valor}>
      {children}
      <AvisosFlotantes alCerrar={descartar} avisos={avisos} />
    </ContextoAvisos.Provider>
  );
}

/**
 * Acceso al aviso flotante desde cualquier pantalla.
 *
 * @returns La función `avisar` del proveedor compartido.
 * @throws Error si se usa fuera de `ProveedorAvisos`.
 */
export function useAvisos() {
  const valor = useContext(ContextoAvisos);

  if (!valor) {
    throw new Error('useAvisos necesita un <ProveedorAvisos> por encima en el árbol.');
  }

  return valor;
}

/**
 * Capa flotante de avisos, apilada en la esquina superior derecha.
 *
 * Se dibuja por encima del contenido sin mover el layout y deja pasar el puntero, así una persona
 * sigue trabajando mientras el aviso está en pantalla. Respeta el área segura y se ancla al borde
 * derecho con un ancho máximo, de modo que no invade la barra lateral del panel.
 *
 * @param props - Avisos a dibujar y la acción que los descarta.
 * @param props.avisos - Avisos de la cola, del más nuevo al más viejo.
 * @param props.alCerrar - Descarta el aviso cerrado a mano o por su temporizador.
 * @returns La capa de avisos, o `null` cuando no hay nada que avisar.
 */
export function AvisosFlotantes({ alCerrar, avisos }: PropsAvisosFlotantes) {
  const insets = useSafeAreaInsets();

  if (avisos.length === 0) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={[estilos.capa, { right: insets.right, top: insets.top }]}>
      {avisos.map((aviso) => (
        <TarjetaAviso alCerrar={alCerrar} aviso={aviso} key={aviso.id} />
      ))}
    </View>
  );
}

/**
 * Tarjeta de un aviso: ícono del tono, texto y cierre manual.
 *
 * Se cierra sola con el temporizador de su tono y cancela ese temporizador al desmontarse. La
 * entrada es una transición breve que se omite cuando el sistema pide menos movimiento; el texto
 * y el ícono comunican el resultado por sí solos, así que la animación nunca es la única señal.
 *
 * @param props - Aviso a dibujar y la acción que lo descarta.
 * @param props.aviso - Aviso con su tono, mensaje y detalle opcional.
 * @param props.alCerrar - Descarta el aviso cerrado a mano o por su temporizador.
 * @returns La tarjeta del aviso.
 */
function TarjetaAviso({ alCerrar, aviso }: PropsTarjetaAviso) {
  const tono = TONOS[aviso.tono];
  const [entrada] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let vigente = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((reducido) => {
      if (!vigente || reducido) {
        entrada.setValue(1);
        return;
      }

      animacion = Animated.timing(entrada, {
        duration: DURACION_ENTRADA,
        toValue: 1,
        useNativeDriver: true,
      });
      animacion.start();
    });

    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [entrada]);

  useEffect(() => {
    const temporizador = setTimeout(() => alCerrar(aviso.id), DURACION[aviso.tono]);

    return () => {
      clearTimeout(temporizador);
    };
  }, [alCerrar, aviso.id, aviso.tono]);

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      accessibilityRole={aviso.tono === 'error' ? 'alert' : undefined}
      style={[
        estilos.tarjeta,
        {
          opacity: entrada,
          transform: [
            {
              translateY: entrada.interpolate({
                inputRange: [0, 1],
                outputRange: [-spacing.sm, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View accessible={false} style={[estilos.halo, { backgroundColor: tono.halo }]}>
        <Svg height={16} viewBox="0 0 24 24" width={16}>
          <Path
            d={tono.trazo}
            fill="none"
            stroke={tono.color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
          />
        </Svg>
      </View>
      <View style={estilos.textos}>
        <Text style={estilos.mensaje}>{aviso.mensaje}</Text>
        {aviso.detalle ? <Text style={estilos.detalle}>{aviso.detalle}</Text> : null}
      </View>
      <BotonIcono
        alPresionar={() => alCerrar(aviso.id)}
        etiqueta={`Cerrar aviso: ${aviso.mensaje}`}
        icono="cerrar"
        pista="Cerrar"
      />
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  // Se ancla arriba a la derecha con un ancho máximo: cubre el contenido sin moverlo, deja pasar
  // el puntero y no se estira sobre la barra lateral del panel.
  capa: {
    alignItems: 'flex-end',
    elevation: 12,
    gap: spacing.sm,
    maxWidth: 360,
    padding: spacing.md,
    position: 'absolute',
    zIndex: 30,
  },
  tarjeta: {
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    maxWidth: '100%',
    padding: spacing.smPlus,
    shadowColor: colors.shadow,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
  },
  halo: {
    alignItems: 'center',
    borderRadius: radii.pill,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  textos: {
    flexShrink: 1,
    gap: spacing.xxs,
    paddingTop: spacing.xxs,
  },
  mensaje: {
    ...typography.body,
    color: colors.text,
  },
  detalle: {
    ...typography.label,
    color: colors.textMuted,
  },
});
