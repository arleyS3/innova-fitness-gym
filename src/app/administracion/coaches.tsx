import { Redirect } from 'expo-router';

/**
 * Ruta anterior del catálogo de coaches.
 *
 * El panel pasó a administrar personas con roles en Equipo, así que los enlaces y marcadores
 * viejos siguen funcionando sin mantener dos pantallas para lo mismo.
 */
export default function RutaCoachesAntigua() {
  return <Redirect href="/administracion/equipo" />;
}
