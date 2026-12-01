import { z } from 'zod';

const esquemaCorreoRegistro = z.string().trim().email('Ingresá un correo electrónico válido.');

/** Objetivos de peso que el alta acepta; el móvil arranca con el primero elegido. */
export const OBJETIVOS_PESO = ['bajar', 'subir', 'mantener'] as const;

/** Objetivo de peso declarado por el socio al darse de alta. */
export type ObjetivoPeso = (typeof OBJETIVOS_PESO)[number];

/** Rango de peso inicial aceptado, en kilogramos. */
export const PESO_INICIAL_MINIMO_KG = 30;
export const PESO_INICIAL_MAXIMO_KG = 400;
export const TALLA_MINIMA_CM = 100;
export const TALLA_MAXIMA_CM = 250;

/**
 * Valida los campos y reglas de consistencia de una nueva cuenta.
 *
 * El objetivo, el peso inicial y la talla son opcionales: el alta web no elige un objetivo por
 * su cuenta y ninguna de las dos altas obliga a declarar datos corporales.
 */
export const esquemaDatosRegistro = z
  .object({
    nombreCompleto: z.string().trim().min(1, 'Ingresá tu nombre completo.'),
    correo: esquemaCorreoRegistro,
    contrasena: z.string().min(8, 'Mínimo 8 caracteres.'),
    confirmarContrasena: z.string(),
    objetivoPeso: z.enum(OBJETIVOS_PESO, { message: 'Elegí tu objetivo de peso.' }).optional(),
    pesoKg: z
      .number({ error: 'Usá un número, por ejemplo 72,5.' })
      .min(
        PESO_INICIAL_MINIMO_KG,
        `Entre ${PESO_INICIAL_MINIMO_KG} y ${PESO_INICIAL_MAXIMO_KG} kg.`,
      )
      .max(
        PESO_INICIAL_MAXIMO_KG,
        `Entre ${PESO_INICIAL_MINIMO_KG} y ${PESO_INICIAL_MAXIMO_KG} kg.`,
      )
      .optional(),
    tallaCm: z
      .number({ error: 'Usá un número entero de centímetros.' })
      .int('Usá centímetros sin decimales.')
      .min(TALLA_MINIMA_CM, `Entre ${TALLA_MINIMA_CM} y ${TALLA_MAXIMA_CM} cm.`)
      .max(TALLA_MAXIMA_CM, `Entre ${TALLA_MINIMA_CM} y ${TALLA_MAXIMA_CM} cm.`)
      .optional(),
  })
  .refine((datos) => datos.contrasena === datos.confirmarContrasena, {
    path: ['confirmarContrasena'],
    message: 'Las contraseñas no coinciden.',
  });
/** Datos de registro inferidos del esquema validado. */
export type DatosRegistro = z.infer<typeof esquemaDatosRegistro>;

/** Current registration field values and validation touch state. */
export interface DatosEstadoRegistro {
  nombreCompleto: string;
  correo: string;
  contrasena: string;
  confirmarContrasena: string;
  nombreTocado?: boolean;
  intentoEnvio?: boolean;
}

/** Conditional status labels shown beside registration fields. */
export interface EstadosCamposRegistro {
  nombre: string | null;
  correo: string | null;
  contrasena: string | null;
  confirmarContrasena: string | null;
}

/** Deriva indicadores de campo solo cuando se cumple su condición. */
export function obtenerEstadosCamposRegistro(datos: DatosEstadoRegistro): EstadosCamposRegistro {
  const nombreRequerido = datos.nombreTocado || datos.intentoEnvio;
  const correoValido = esquemaCorreoRegistro.safeParse(datos.correo).success;

  return {
    nombre: nombreRequerido && !datos.nombreCompleto.trim() ? 'Requerido' : null,
    correo: correoValido ? 'Válido' : null,
    contrasena: datos.contrasena.length >= 8 ? '8+ caracteres' : null,
    confirmarContrasena:
      datos.confirmarContrasena.length > 0 && datos.confirmarContrasena === datos.contrasena
        ? 'Coincidencia'
        : null,
  };
}

/**
 * Interpreta el texto del campo de peso como kilogramos.
 *
 * Acepta coma o punto decimal. Un texto vacío queda como `undefined` (el peso es opcional);
 * un texto no numérico devuelve `NaN` para que el esquema lo rechace con su mensaje.
 *
 * @param texto - Lo escrito por la persona.
 * @returns Los kilogramos, `undefined` si está vacío, o `NaN` si no es un número.
 */
export function interpretarPesoInicial(texto: string): number | undefined {
  const limpio = texto.trim().replace(',', '.');

  if (!limpio) {
    return undefined;
  }

  return Number(limpio);
}

/**
 * Interpreta el texto de la talla como centímetros enteros.
 *
 * @param texto - Lo escrito por la persona.
 * @returns Los centímetros, `undefined` si está vacío, o `NaN` si no es un número.
 */
export function interpretarTalla(texto: string): number | undefined {
  const limpio = texto.trim().replace(',', '.');

  if (!limpio) {
    return undefined;
  }

  return Number(limpio);
}
