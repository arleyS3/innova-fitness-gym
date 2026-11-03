/** Traduce los errores de dominio conocidos emitidos por las RPC de reservas. */
export function mensajeErrorReserva(mensaje: string): string {
  const mensajeNormalizado = mensaje.toLocaleLowerCase('es');

  if (mensajeNormalizado.includes('cupo completo')) {
    return 'Esta sesión ya no tiene cupos disponibles.';
  }

  if (mensajeNormalizado.includes('ya existe una reserva')) {
    return 'Ya tienes una reserva activa para esta sesión.';
  }

  if (
    mensajeNormalizado.includes('membresía') ||
    mensajeNormalizado.includes('membresia') ||
    mensajeNormalizado.includes('membresía pagada')
  ) {
    return 'Necesitas una membresía pagada y vigente para reservar.';
  }

  if (
    mensajeNormalizado.includes('autenticación') ||
    mensajeNormalizado.includes('autenticacion') ||
    mensajeNormalizado.includes('insufficient privilege') ||
    mensajeNormalizado.includes('permission denied') ||
    mensajeNormalizado.includes('auth session missing') ||
    mensajeNormalizado.includes('jwt')
  ) {
    return 'Inicia sesión para gestionar tus reservas.';
  }

  if (
    mensajeNormalizado.includes('sesión no disponible') ||
    mensajeNormalizado.includes('sesion no disponible') ||
    mensajeNormalizado.includes('clase no disponible') ||
    mensajeNormalizado.includes('sesión ya inició') ||
    mensajeNormalizado.includes('sesion ya inicio')
  ) {
    return 'Esta sesión ya no está disponible para reservar.';
  }

  if (mensajeNormalizado.includes('reserva ya cancelada')) {
    return 'Esta reserva ya fue cancelada.';
  }

  if (mensajeNormalizado.includes('reserva no disponible')) {
    return 'No se encontró una reserva cancelable para tu cuenta.';
  }

  return 'No pudimos completar la operación. Revisa tu conexión e inténtalo nuevamente.';
}
