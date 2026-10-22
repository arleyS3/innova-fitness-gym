import { z } from 'zod';

/** Valida las credenciales mínimas requeridas para iniciar sesión. */
export const esquemaCredencialesInicioSesion = z.object({
  correo: z.string().trim().email('Ingresá un correo electrónico válido.'),
  contrasena: z.string().min(1, 'Ingresá tu contraseña.'),
});

/** Representa las credenciales validadas del formulario de acceso. */
export type CredencialesInicioSesion = z.infer<typeof esquemaCredencialesInicioSesion>;
