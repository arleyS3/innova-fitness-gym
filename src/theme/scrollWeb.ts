import { colors } from './colors';

/** Marca del estilo ya inyectado, para no duplicarlo. */
const ID = 'innova-scroll-sistema';

/**
 * Estilo del scroll con los tokens del sistema.
 *
 * Vive acá y no en `+html.tsx` porque el proyecto exporta como SPA: ese archivo solo se usa con
 * render estático, así que sus reglas nunca llegaban al navegador. Se inyecta una vez al
 * arrancar y también fija `color-scheme: dark`, que es lo que hace que el navegador dibuje sus
 * propios widgets —scroll incluido— en oscuro.
 */
const CSS = `
:root {
  color-scheme: dark;
}

html,
body {
  background-color: ${colors.background};
}

* {
  scrollbar-color: ${colors.surfaceOverlay} transparent;
  scrollbar-width: thin;
}

*::-webkit-scrollbar {
  height: 10px;
  width: 10px;
}

*::-webkit-scrollbar-track {
  background: transparent;
}

*::-webkit-scrollbar-thumb {
  background-color: ${colors.surfaceOverlay};
  background-clip: content-box;
  border: 2px solid transparent;
  border-radius: 999px;
}

*::-webkit-scrollbar-thumb:hover {
  background-color: ${colors.divider};
}

*::-webkit-scrollbar-corner {
  background: transparent;
}
`;

/** Inyecta el estilo una sola vez; no hace nada fuera del navegador. */
export function aplicarEstiloDeScroll(): void {
  if (typeof document === 'undefined' || document.getElementById(ID)) {
    return;
  }

  const estilo = document.createElement('style');
  estilo.id = ID;
  estilo.textContent = CSS;
  document.head.appendChild(estilo);
}
