import { Esqueleto } from '@/components/atoms/Esqueleto';

/**
 * Alto del valor de la tarjeta de métrica del Perfil.
 *
 * Es el `lineHeight` de `valorMetrica` en `PantallaPerfil`: el bloque mide exactamente el renglón
 * del número que reemplaza, y la tarjeta de 66 px conserva su alto porque el relleno lo aporta
 * ella. Así el perfil no se mueve cuando llegan la racha, la asistencia y el nivel.
 */
const ALTO_VALOR_METRICA = 26;

/** Props del esqueleto de una cifra del perfil. */
type PropiedadesEsqueletoValor = {
  /** Etiqueta accesible del estado de carga; nombra la cifra que va a aparecer. */
  etiqueta: string;
};

/**
 * Cifra del perfil mientras su consulta está pendiente.
 *
 * @param props - Props del esqueleto.
 * @param props.etiqueta - Etiqueta accesible del estado de carga.
 * @returns El bloque de la cifra.
 */
export function EsqueletoValorMetrica({ etiqueta }: PropiedadesEsqueletoValor) {
  return (
    <Esqueleto
      altoFila={ALTO_VALOR_METRICA}
      etiqueta={etiqueta}
      estilo={{ paddingVertical: 0, width: 44 }}
      filas={1}
    />
  );
}
