/** Estados posibles para el período de una membresía de socio. */
export type EstadoMembresia = 'activa' | 'vencida' | 'proxima';

/** Condiciones inmutables registradas al momento de adquirir la membresía. */
export type CondicionesMembresia = {
  nombre: string;
  beneficios: string[];
  periodoMeses: number;
};

/** Representa el período de membresía de una persona titular. */
export type Membresia = {
  id: string;
  userId: string;
  planId: string;
  fechaInicio: string;
  fechaFin: string;
  precio: number;
  moneda: string;
  condiciones: CondicionesMembresia;
  estado: EstadoMembresia;
  diasRestantes: number;
};

/** Datos derivados para presentar la tarjeta digital de membresía según su estado y duración. */
export type PresentacionMembresia = {
  etiquetaEstado: 'ACTIVA' | 'PRÓXIMA' | 'VENCIDA';
  etiquetaFecha: 'VENCE EL' | 'INICIA EL' | 'VENCIÓ EL';
  fechaMostrada: string;
  periodoMeses: number;
  diasTotales: number;
  porcentajeRestante: number;
  textoProgreso: string;
  tituloBoton: 'Renovar Membresía' | 'Reactivar Membresía';
  varianteBoton: 'primario' | 'secundario';
};

/**
 * Calcula las etiquetas, barra de progreso y acciones de la tarjeta de membresía.
 *
 * @param membresia - Período de membresía del socio.
 * @returns Datos normalizados de presentación para la interfaz.
 */
export function obtenerPresentacionMembresia(membresia: Membresia): PresentacionMembresia {
  const condicionesRaw = membresia.condiciones as CondicionesMembresia & {
    periodo_meses?: unknown;
  };
  const mesesCandidato = Number(condicionesRaw?.periodoMeses ?? condicionesRaw?.periodo_meses);
  const periodoMeses =
    Number.isFinite(mesesCandidato) && mesesCandidato > 0 ? Math.round(mesesCandidato) : 1;
  const diasTotales = periodoMeses * 30;

  if (membresia.estado === 'proxima') {
    return {
      etiquetaEstado: 'PRÓXIMA',
      etiquetaFecha: 'INICIA EL',
      fechaMostrada: membresia.fechaInicio,
      periodoMeses,
      diasTotales,
      porcentajeRestante: 100,
      textoProgreso: `Inicia el ${membresia.fechaInicio} • Vence el ${membresia.fechaFin}`,
      tituloBoton: 'Renovar Membresía',
      varianteBoton: 'secundario',
    };
  }

  if (membresia.estado === 'activa') {
    const porcentajeRestante = Math.min(
      100,
      Math.max(0, Math.round((membresia.diasRestantes / diasTotales) * 100)),
    );

    return {
      etiquetaEstado: 'ACTIVA',
      etiquetaFecha: 'VENCE EL',
      fechaMostrada: membresia.fechaFin,
      periodoMeses,
      diasTotales,
      porcentajeRestante,
      textoProgreso: `${membresia.diasRestantes} días restantes de entrenamiento`,
      tituloBoton: 'Renovar Membresía',
      varianteBoton: 'secundario',
    };
  }

  return {
    etiquetaEstado: 'VENCIDA',
    etiquetaFecha: 'VENCIÓ EL',
    fechaMostrada: membresia.fechaFin,
    periodoMeses,
    diasTotales,
    porcentajeRestante: 0,
    textoProgreso: 'Período finalizado',
    tituloBoton: 'Reactivar Membresía',
    varianteBoton: 'primario',
  };
}
