/** Pase de acceso efímero que el socio muestra en el torniquete. */
export type PaseAcceso = {
  /** Token opaco de un solo uso; es lo único que se codifica en el código QR. */
  token: string;
  /** Instante ISO en el que el servidor deja de aceptar el pase. */
  expiraEn: string;
};
