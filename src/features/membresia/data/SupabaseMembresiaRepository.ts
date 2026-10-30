import type { SupabaseClient } from '@supabase/supabase-js';

import type { Membresia } from '../domain/Membresia';
import type { MembresiaRepository } from '../domain/MembresiaRepository';
import type { Pago } from '../domain/Pago';
import type { PlanMembresia } from '../domain/PlanMembresia';

const PLANES_POR_DEFECTO: PlanMembresia[] = [
  {
    id: 'plan-basico',
    codigo: 'PLAN-BASICO',
    nombre: 'Plan Básico',
    precio: 79.0,
    moneda: 'PEN',
    periodoMeses: 1,
    beneficios: [
      'Acceso libre a sala de musculación y cardio',
      'Evaluación física inicial',
      'Acceso a lockers y vestidores',
      'Sede principal',
    ],
    activo: true,
    destacado: false,
  },
  {
    id: 'plan-smart-pro',
    codigo: 'PLAN-SMART-PRO',
    nombre: 'Plan Smart Pro',
    precio: 129.0,
    moneda: 'PEN',
    periodoMeses: 1,
    beneficios: [
      'Acceso ilimitado a todas las sedes',
      'Clases grupales ilimitadas (Spinning, Yoga, Pilates)',
      'Acceso al pase QR en la app móvil',
      'Seguimiento mensual de progreso',
      'Duchas y casilleros premium',
    ],
    activo: true,
    destacado: true,
  },
  {
    id: 'plan-black-vip',
    codigo: 'PLAN-BLACK-VIP',
    nombre: 'Plan Black VIP',
    precio: 189.0,
    moneda: 'PEN',
    periodoMeses: 1,
    beneficios: [
      'Acceso total e ilimitado 24/7',
      'Todas las clases grupales y talleres especiales',
      'Zona VIP de relajación y sauna',
      '5 pases de invitado gratis al mes',
      'Asesoría nutricional personalizada',
    ],
    activo: true,
    destacado: false,
  },
];

type FilaPlanRemoto = {
  id: string;
  nombre: string;
  descripcion?: string | null;
  precio: number | string;
  moneda: string;
  duracion_dias?: number;
  periodo_meses?: number;
  beneficios?: unknown;
  codigo?: string;
  activo?: boolean;
};

type FilaMembresia = {
  id: string;
  user_id: string;
  plan_id: string;
  fecha_inicio: string;
  fecha_fin: string;
  precio?: number | string;
  moneda?: string;
  estado?: Membresia['estado'];
  condiciones?: unknown;
  planes?: FilaPlanRemoto | null;
  planes_membresia?: FilaPlanRemoto | null;
};

type FilaPago = {
  id: string;
  user_id?: string;
  membresia_id: string;
  monto: number | string;
  moneda?: string;
  metodo?: Pago['metodo'];
  metodo_pago?: Pago['metodo'];
  concepto?: string;
  numero_factura?: string;
  referencia?: string | null;
  fecha_pago?: string;
  confirmado_en?: string;
  created_at?: string;
  estado?: string;
};

/** Implementación del repositorio de membresías y pagos sobre Supabase. */
export class SupabaseMembresiaRepository implements MembresiaRepository {
  private readonly cliente: SupabaseClient;

  constructor(cliente: SupabaseClient) {
    this.cliente = cliente;
  }

  async obtenerPlanes(): Promise<PlanMembresia[]> {
    try {
      // 1. Intentar tabla 'planes'
      const { data: dataPlanes, error: errorPlanes } = await this.cliente
        .from('planes')
        .select('*')
        .order('precio', { ascending: true });

      if (!errorPlanes && dataPlanes && dataPlanes.length > 0) {
        return (dataPlanes as FilaPlanRemoto[]).map(mapearPlan);
      }

      // 2. Intentar tabla 'planes_membresia'
      const { data: dataPlanesMem, error: errorPlanesMem } = await this.cliente
        .from('planes_membresia')
        .select('*')
        .eq('activo', true)
        .order('precio', { ascending: true });

      if (!errorPlanesMem && dataPlanesMem && dataPlanesMem.length > 0) {
        return (dataPlanesMem as FilaPlanRemoto[]).map(mapearPlan);
      }

      return PLANES_POR_DEFECTO;
    } catch {
      return PLANES_POR_DEFECTO;
    }
  }

  async obtenerMembresiaActual(): Promise<Membresia | null> {
    try {
      const { data: usuarioAuth } = await this.cliente.auth.getUser();
      if (!usuarioAuth.user) return null;

      // Intentar primero select con join a tabla 'planes'
      let resultado = await this.cliente
        .from('membresias')
        .select('*, planes(*)')
        .eq('user_id', usuarioAuth.user.id)
        .order('fecha_fin', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (resultado.error || !resultado.data) {
        // Intentar join a tabla 'planes_membresia'
        resultado = await this.cliente
          .from('membresias')
          .select('*, planes_membresia(*)')
          .eq('user_id', usuarioAuth.user.id)
          .order('fecha_fin', { ascending: false })
          .limit(1)
          .maybeSingle();
      }

      if (resultado.error || !resultado.data) {
        // Reintento con consulta plana si el join no está permitido
        resultado = await this.cliente
          .from('membresias')
          .select('*')
          .eq('user_id', usuarioAuth.user.id)
          .order('fecha_fin', { ascending: false })
          .limit(1)
          .maybeSingle();
      }

      if (resultado.error || !resultado.data) {
        return null;
      }

      return mapearMembresia(resultado.data as FilaMembresia);
    } catch {
      return null;
    }
  }

  async obtenerHistorialPagos(): Promise<Pago[]> {
    try {
      const { data: usuarioAuth } = await this.cliente.auth.getUser();
      if (!usuarioAuth.user) return [];

      const { data: membresiasUsuario } = await this.cliente
        .from('membresias')
        .select('id, condiciones')
        .eq('user_id', usuarioAuth.user.id);

      const idsMembresias: string[] = [];
      const mapaConceptos = new Map<string, string>();

      if (membresiasUsuario) {
        for (const m of membresiasUsuario) {
          idsMembresias.push(m.id);
          const cond = m.condiciones as { nombre?: string } | undefined;
          mapaConceptos.set(m.id, cond?.nombre ? `Pago de ${cond.nombre}` : 'Pago de membresía');
        }
      }

      let consulta = this.cliente.from('pagos').select('*');
      if (idsMembresias.length > 0) {
        consulta = consulta.in('membresia_id', idsMembresias);
      } else {
        consulta = consulta.eq('user_id', usuarioAuth.user.id);
      }

      const { data: pagosData, error: errorPagos } = await consulta;

      if (errorPagos || !pagosData || pagosData.length === 0) {
        return [];
      }

      return (pagosData as FilaPago[]).map((pago) => ({
        id: pago.id,
        membresiaId: pago.membresia_id,
        monto: Number(pago.monto),
        moneda: pago.moneda || 'PEN',
        metodo: pago.metodo_pago ?? pago.metodo ?? 'tarjeta',
        referencia:
          pago.numero_factura || pago.referencia || `REC-${pago.id.slice(0, 8).toUpperCase()}`,
        confirmadoEn:
          pago.fecha_pago || pago.confirmado_en || pago.created_at || new Date().toISOString(),
        concepto: pago.concepto || mapaConceptos.get(pago.membresia_id) || 'Pago de membresía',
      }));
    } catch {
      return [];
    }
  }
}

function mapearPlan(fila: FilaPlanRemoto): PlanMembresia {
  const codigo = fila.codigo || fila.nombre.toUpperCase().replace(/\s+/g, '-');
  return {
    id: fila.id,
    codigo,
    nombre: fila.nombre,
    precio: Number(fila.precio),
    moneda: fila.moneda || 'PEN',
    periodoMeses:
      fila.periodo_meses ||
      (fila.duracion_dias ? Math.max(1, Math.round(fila.duracion_dias / 30)) : 1),
    beneficios: Array.isArray(fila.beneficios) ? (fila.beneficios as string[]) : [],
    activo: fila.activo ?? true,
    destacado: codigo.includes('SMART') || codigo.includes('PRO') || codigo.includes('VIP'),
  };
}

function mapearMembresia(fila: FilaMembresia): Membresia {
  const ahora = new Date();
  const fin = new Date(`${fila.fecha_fin}T23:59:59`);
  const inicio = new Date(`${fila.fecha_inicio}T00:00:00`);
  const diasRestantes = Math.max(
    0,
    Math.ceil((fin.getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24)),
  );

  let estado: Membresia['estado'] = fila.estado ?? 'vencida';
  if (!fila.estado || (fila.estado as string) === 'activa') {
    if (ahora < inicio) {
      estado = 'proxima';
    } else if (diasRestantes > 0) {
      estado = 'activa';
    } else {
      estado = 'vencida';
    }
  }

  const planRel = fila.planes ?? fila.planes_membresia;
  const condiciones =
    typeof fila.condiciones === 'object' && fila.condiciones !== null
      ? (fila.condiciones as Membresia['condiciones'])
      : {
          nombre: planRel?.nombre ?? 'Plan Pro Innova',
          beneficios: Array.isArray(planRel?.beneficios)
            ? (planRel.beneficios as string[])
            : [
                'Acceso ilimitado a zona de pesas y máquinas',
                'Acceso a clases grupales',
                'Acceso a casilleros y duchas',
              ],
          periodoMeses:
            planRel?.periodo_meses ||
            (planRel?.duracion_dias ? Math.max(1, Math.round(planRel.duracion_dias / 30)) : 1),
        };

  return {
    id: fila.id,
    userId: fila.user_id,
    planId: fila.plan_id,
    fechaInicio: fila.fecha_inicio,
    fechaFin: fila.fecha_fin,
    precio: fila.precio != null ? Number(fila.precio) : Number(planRel?.precio ?? 149),
    moneda: fila.moneda || planRel?.moneda || 'PEN',
    condiciones,
    estado,
    diasRestantes,
  };
}
