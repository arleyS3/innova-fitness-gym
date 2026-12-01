import { useState } from 'react';

/** Acción destructiva del panel que espera confirmación en el diálogo del sistema. */
export type ConfirmacionPanel<T> = {
  /** Acción elegida; `null` cuando no hay nada que confirmar y el diálogo está cerrado. */
  pendiente: T | null;
  /** Abre el diálogo para la acción elegida, sin mutar nada. */
  pedir: (siguiente: T) => void;
  /** Ejecuta la acción pendiente; recibe `completar` para descartarla cuando termina. */
  confirmar: () => void;
  /** Descarta la acción pendiente sin mutar: fondo, atrás y «Volver». */
  cerrar: () => void;
};

/**
 * Estado de la acción destructiva que espera confirmación en `ModalDialogo`.
 *
 * Las pantallas del panel que confirman una acción destructiva comparten la misma forma: un único
 * diálogo en la raíz, la acción elegida en el estado y la acción primaria atada a la mutación.
 * `completar` la descarta cuando la mutación termina, así el diálogo no queda abierto con una
 * acción que ya corrió.
 *
 * @param ejecutar - Acción que corre al confirmar; recibe el pendiente y `completar`.
 * @returns El pendiente, la forma de abrirlo y la forma de confirmarlo o descartarlo.
 */
export function useConfirmacionPanel<T>(
  ejecutar: (pendiente: T, completar: () => void) => void,
): ConfirmacionPanel<T> {
  const [pendiente, setPendiente] = useState<T | null>(null);

  const cerrar = () => setPendiente(null);

  const pedir = (siguiente: T) => setPendiente(siguiente);

  const confirmar = () => {
    if (pendiente === null) {
      return;
    }

    ejecutar(pendiente, cerrar);
  };

  return { cerrar, confirmar, pedir, pendiente };
}
