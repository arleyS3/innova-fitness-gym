import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

import { ProveedorAvisos } from '@/components/organisms/AvisoFlotante';
import { clienteConsultas } from '@/services/queryClient';

/**
 * Compone los providers compartidos de la aplicación.
 *
 * Los avisos flotantes viven acá y no en cada pantalla del panel: así un aviso sigue en pantalla
 * mientras la persona navega entre módulos.
 */
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={clienteConsultas}>
      <ProveedorAvisos>{children}</ProveedorAvisos>
    </QueryClientProvider>
  );
}
