import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

import { clienteConsultas } from '@/services/queryClient';

/** Compone los providers compartidos de la aplicación. */
export function AppProviders({ children }: PropsWithChildren) {
  return <QueryClientProvider client={clienteConsultas}>{children}</QueryClientProvider>;
}
