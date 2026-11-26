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
html {
  background-color: ${colors.background};
}

body {
  background-color: ${colors.background};
}
`;
