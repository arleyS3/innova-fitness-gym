import type { ModuloPanel } from '../domain/capacidades';

/**
 * Trazo de cada módulo del panel, en el `viewBox` 24×24.
 *
 * Vive en la capa de presentación y no en el dominio: `capacidades.ts` describe qué puede abrir
 * una cuenta y lo importan pruebas que corren en Node, así que ahí un icono no tiene nada que
 * hacer. El mapa es exhaustivo contra `ModuloPanel`, de modo que un módulo nuevo sin dibujo no
 * compila.
 */
export const ICONOS_MODULO: Record<ModuloPanel, string> = {
  // Calendario con el punto del día de hoy: el círculo se dibuja como subpath propio para que
  // siga leyéndose a 20 px, donde un punto de un solo trazo desaparece.
  hoy: 'M4 6h16v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6ZM4 10h16M8 3v4M16 3v4M12 15m-1.25 0a1.25 1.25 0 1 0 2.5 0 1.25 1.25 0 1 0-2.5 0',
  // Marco de escaneo con el pase adentro: las esquinas dibujan el lector y el cuadrado es el
  // código que se lee, en el mismo trazo de 1.6 que el resto.
  ingreso:
    'M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4M9.5 9.5h5v5h-5z',
  // Credencial con banda y nombre: la membresía que se cobra y se renueva.
  membresias: 'M3 7h18v10H3zM3 11h18M7 15h3',
  // Mancuerna: el catálogo de clases que se dictan.
  clases: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10',
  // Calendario con reloj: programar sesiones en el tiempo. El cuerpo abre la esquina inferior
  // derecha y el reloj ocupa ese hueco con una unidad de aire de cada lado, sin tocar ningún borde.
  agenda:
    'M4 10h16V6H4v13a1 1 0 0 0 1 1h5M8 3v4M15 3v4M16 16m-3.4 0a3.4 3.4 0 1 0 6.8 0 3.4 3.4 0 1 0-6.8 0M16 14.2V16h1.8',
  // Dos personas: el equipo del gimnasio.
  equipo:
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M16 5.2a3 3 0 0 1 0 5.6M18.5 20v-1.5a6.5 6.5 0 0 0-2.2-4.9',
  // Escudo con tilde: quién puede hacer qué.
  permisos: 'M12 3l7 3v5.5c0 4.1-2.9 7.4-7 9.5-4.1-2.1-7-5.4-7-9.5V6l7-3ZM8.8 11.6l2.2 2.2 4.2-4.4',
  // Barras sobre un eje: los reportes de ingresos.
  reportes: 'M4 4v16h16M8 17v-5M13 17V8M18 17v-3',
};
