import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

import { colors } from '@/theme';

// Esta función se ejecuta durante el renderizado web y no accede a APIs del navegador.
export default function RaizWeb({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: fondoWeb }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

const fondoWeb = `
body {
  background-color: ${colors.background};
}

/* Scroll del sistema de diseño: pulgar sobre superficie, pista invisible, radio de píldora. */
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
  border: 2px solid transparent;
  border-radius: 999px;
  background-clip: content-box;
}

*::-webkit-scrollbar-thumb:hover {
  background-color: ${colors.divider};
}

*::-webkit-scrollbar-corner {
  background: transparent;
}
`;
