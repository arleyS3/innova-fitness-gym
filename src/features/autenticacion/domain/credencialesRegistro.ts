import { z } from 'zod';

const esquemaCorreoRegistro = z.string().trim().email('Ingresá un correo electrónico válido.');

/** Valida los campos y reglas de consistencia de una nueva cuenta. */
export const esquemaDatosRegistro = z
  .object({
    nombreCompleto: z.string().trim().min(1, 'Ingresá tu nombre completo.'),
    correo: esquemaCorreoRegistro,
    contrasena: z.string().min(8, 'Mínimo 8 caracteres.'),
    confirmarContrasena: z.string(),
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
