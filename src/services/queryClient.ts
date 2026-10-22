import { QueryClient } from '@tanstack/react-query';

/** Configura el cliente compartido para las consultas de la aplicación. */
export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});
