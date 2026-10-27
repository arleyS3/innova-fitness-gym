import { z } from 'zod';

export const esquemaSolicitudRecuperacion = z.object({
  correo: z.string().trim().toLowerCase().email('Ingresá un correo electrónico válido.'),
});

export const esquemaNuevaContrasena = z
  .object({
    contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
    confirmarContrasena: z.string(),
  })
  .refine((datos) => datos.contrasena === datos.confirmarContrasena, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarContrasena'],
  });
