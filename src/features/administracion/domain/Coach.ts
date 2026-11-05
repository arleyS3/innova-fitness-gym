/** Coach del gimnasio con su ficha y su cuenta de acceso. */
export type Coach = {
  /** Cuenta del coach; es la persona instructora de sus sesiones. */
  userId: string;
  /** Nombre visible tomado de su perfil. */
  nombre: string;
  /** Correo de la cuenta, usado para iniciar sesión. */
  email: string | null;
  /** Especialidad declarada en la ficha. */
  especialidad: string | null;
  /** Teléfono de contacto. */
  telefono: string | null;
  /** Indica si sigue dictando clases. */
  activo: boolean;
};

/** Datos necesarios para dar de alta un coach con su cuenta. */
export type EntradaCoach = {
  /** Nombre visible que se guarda en el perfil. */
  nombre: string;
  /** Correo de acceso. */
  email: string;
  /** Contraseña temporal que la persona cambia después. */
  password: string;
  /** Especialidad de la ficha, o `null` si no se declaró. */
  especialidad: string | null;
  /** Teléfono de contacto, o `null`. */
  telefono: string | null;
};
