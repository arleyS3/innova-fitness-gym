/**
 * Sustituto mínimo de `expo-router` para las pruebas.
 *
 * Los hooks que cierran sesión importan `useRouter`, y el paquete real arrastra React Native,
 * que no se puede interpretar en Node. Las pruebas llaman a la parte del cierre de sesión que
 * no monta React y le pasan su propio router, así que acá solo hace falta que el import exista.
 */

/**
 * Router inerte para cuando un módulo se carga sin montar la pantalla.
 *
 * @returns Un router cuya navegación no hace nada.
 */
export function useRouter() {
  return { replace: () => {} };
}
