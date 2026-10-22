/** Representa al usuario autenticado dentro de la aplicación. */
export type Usuario = {
  identificador: string;
  correoElectronico: string | null;
  nombreVisible: string | null;
};
