interface ErrorSupabase {
  code?: unknown;
  message?: unknown;
  name?: unknown;
  status?: unknown;
}

const MENSAJES = {
  correoExistente:
    'No se pudo completar el registro con ese correo. Si ya tenés cuenta, iniciá sesión o recuperá la contraseña.',
  contrasenaDebil:
    'La contraseña no cumple los requisitos de seguridad. Elegí otra e intentá de nuevo.',
  correoInvalido: 'Ese correo no puede usarse. Revisá la dirección e intentá de nuevo.',
  registroDeshabilitado:
    'El registro por correo no está habilitado en este momento. Probá más tarde.',
  limiteIntentos: 'Se hicieron demasiados intentos. Esperá unos minutos e intentá de nuevo.',
  errorRed: 'No pudimos conectar con el servicio. Revisá tu conexión e intentá de nuevo.',
  configuracion: 'La conexión de registro no está configurada. Contactá al equipo de soporte.',
  desconocido: 'No pudimos completar el registro ahora. Probá de nuevo más tarde.',
} as const;

/** Maps known signup failures to safe user-facing messages without exposing server details. */
export function mensajeErrorRegistro(error: unknown): string {
  if (
    error instanceof Error &&
    error.message === 'Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY.'
  ) {
    return MENSAJES.configuracion;
  }

  const authError = leerErrorSupabase(error);
  const code = typeof authError?.code === 'string' ? authError.code : '';
  const status = typeof authError?.status === 'number' ? authError.status : undefined;
  const name = typeof authError?.name === 'string' ? authError.name : '';

  if (
    status === 429 ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit'
  ) {
    return MENSAJES.limiteIntentos;
  }
  if (
    error instanceof TypeError ||
    name === 'AuthRetryableFetchError' ||
    code === 'request_timeout'
  ) {
    return MENSAJES.errorRed;
  }

  switch (code) {
    case 'email_exists':
    case 'user_already_exists':
      return MENSAJES.correoExistente;
    case 'weak_password':
      return MENSAJES.contrasenaDebil;
    case 'email_address_invalid':
      return MENSAJES.correoInvalido;
    case 'signup_disabled':
    case 'email_provider_disabled':
      return MENSAJES.registroDeshabilitado;
    default:
      return MENSAJES.desconocido;
  }
}

function leerErrorSupabase(error: unknown): ErrorSupabase | null {
  return typeof error === 'object' && error !== null ? (error as ErrorSupabase) : null;
}
