import { calcularDestinoInicial } from '../../administracion/domain/destinoInicial.ts';
import type { DestinoInicial } from '../../administracion/domain/destinoInicial.ts';

/** Decisión de acceso a «Mi clase» para la cuenta autenticada. */
export type AccesoMiClase = { tipo: 'permitido' } | { tipo: 'redirigir'; destino: DestinoInicial };

/** Rol que habilita la pantalla de escaneo del coach. */
export const ROL_COACH = 'coach';

/**
 * Decide si la cuenta puede abrir «Mi clase» y, si no, a dónde mandarla.
 *
 * Es una decisión pura para poder probarla sin montar la pantalla ni la cámara. La pantalla
 * solo la usa cuando ya conoce los roles: mientras cargan no hay nada que decidir.
 *
 * @param plataforma - `Platform.OS` del dispositivo.
 * @param roles - Roles de la cuenta en `roles_personal`.
 * @returns Si la cuenta entra a su clase o la ruta a la que hay que redirigirla.
 */
export function resolverAccesoMiClase(plataforma: string, roles: string[]): AccesoMiClase {
  if (roles.includes(ROL_COACH)) {
    return { tipo: 'permitido' };
  }

  const destino = calcularDestinoInicial(plataforma, roles);

  // La guarda solo se aplica fuera del coach. Si el destino calculado fuese esta misma
  // pantalla, la redirección se quedaría rebotando, así que se cae a la app del socio.
  return { tipo: 'redirigir', destino: destino === '/mi-clase' ? '/(socio)/(tabs)' : destino };
}
