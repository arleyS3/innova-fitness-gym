import { useMutation, useQueryClient } from '@tanstack/react-query';

import { claveConsultaProgresoPersonal } from '@/features/progreso/hooks/useProgresoPersonal';
import { obtenerClienteSupabase } from '@/services/supabaseClient';

import { guardarDatosPersonales } from '../data/datosPersonales';
import { guardarPreferenciasAviso } from '../data/preferenciasAviso';
import type { DatosPersonales } from '../domain/datosPersonales';
import type { PreferenciaAviso } from '../domain/preferenciasAviso';

/** Lo que guarda el botón «Guardar» de Configuración de cuenta. */
export type ConfiguracionCuenta = {
  /** Datos personales ya validados por `validarDatosPersonales`. */
  datos: DatosPersonales;
  /** Decisión de la cuenta sobre cada tipo de aviso. */
  preferencias: PreferenciaAviso[];
};

/** Clave de caché de la lista de avisos, que se filtra con las preferencias guardadas. */
const CLAVE_AVISOS = ['notificaciones'] as const;

/**
 * Guarda en dos escrituras la configuración de la cuenta.
 *
 * Primero los datos personales, porque pasan por la función validada de la base y son los que la
 * persona espera ver confirmados; después las preferencias de aviso. Si la segunda escritura
 * falla, el mensaje dice que los datos personales ya quedaron guardados para que nadie vuelva a
 * escribir lo mismo creyendo que no se guardó nada.
 */
export function useGuardarConfiguracionCuenta(usuarioId?: string) {
  const clienteConsultas = useQueryClient();

  return useMutation({
    mutationFn: async ({ datos, preferencias }: ConfiguracionCuenta) => {
      if (!usuarioId) {
        throw new Error('Necesitás una sesión activa para guardar tu configuración.');
      }

      const cliente = obtenerClienteSupabase();

      await guardarDatosPersonales(cliente, datos);

      try {
        await guardarPreferenciasAviso(cliente, usuarioId, preferencias);
      } catch (fallo) {
        const detalle = fallo instanceof Error ? fallo.message : String(fallo);

        throw new Error(
          `Tus datos personales se guardaron, pero no pudimos guardar tus avisos: ${detalle}`,
        );
      }
    },
    onSuccess: () => {
      // Las preferencias cambian la lista de avisos y el nombre visible cambia en Perfil.
      void clienteConsultas.invalidateQueries({ queryKey: ['perfil'] });
      void clienteConsultas.invalidateQueries({ queryKey: CLAVE_AVISOS });
      // La talla alimenta el IMC y el objetivo la tendencia de Progreso: mismo prefijo que usa la
      // consulta, así se vuelven a pedir sus métricas sin esperar el `staleTime` de cinco minutos.
      void clienteConsultas.invalidateQueries({ queryKey: claveConsultaProgresoPersonal });
    },
  });
}
