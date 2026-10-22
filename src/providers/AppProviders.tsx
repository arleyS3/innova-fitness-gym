import { QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';

import { clienteConsultas } from '@/services/queryClient';

export function AppProviders({ children }: PropsWithChildren) {
  return <QueryClientProvider client={clienteConsultas}>{children}</QueryClientProvider>;
}
