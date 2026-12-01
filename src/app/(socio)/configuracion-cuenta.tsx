import { useRouter } from 'expo-router';

import { PantallaConfiguracionCuenta } from '@/features/perfil';

/**
 * Ruta de Configuración de cuenta.
 *
 * La pantalla sólo edita: al cancelar avisa, y acá se decide a dónde volver. Se prefiere el
 * historial para respetar desde dónde entró la persona; si no hay historial (enlace directo o
 * recarga en web) se cae en Perfil, que es la pantalla desde la que se abre esta configuración.
 *
 * @returns La pantalla de Configuración de cuenta con la salida conectada.
 */
export default function RutaConfiguracionCuenta() {
  const router = useRouter();

  function cancelar() {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/(socio)/(tabs)/perfil');
  }

  return <PantallaConfiguracionCuenta alCancelar={cancelar} />;
}
