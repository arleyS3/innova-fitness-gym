begin;

select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('e0000000-0000-4000-8000-000000000001', 'admin-cobro@test.invalid', '{"full_name":"Admin Cobro"}'),
  ('e0000000-0000-4000-8000-000000000002', 'socio-cobro@test.invalid', '{"full_name":"Socio Cobro"}'),
  ('e0000000-0000-4000-8000-000000000003', 'socio-completado@test.invalid', '{"full_name":"Socio Completado"}');

insert into public.roles_personal (user_id, rol)
values ('e0000000-0000-4000-8000-000000000001', 'admin');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses, beneficios, activo)
values ('COBRO', 'Plan Cobro', 120, 1, '[]'::jsonb, true)
on conflict (codigo) do nothing;

-- El estado del pago acepta los dos vocabularios: se registra uno con el del hospedado.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'e0000000-0000-4000-8000-000000000003', id,
       (now() at time zone 'America/Lima')::date,
       (now() at time zone 'America/Lima')::date + 30,
       120, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'COBRO';

insert into public.pagos (membresia_id, monto, moneda, metodo, registrado_por, estado)
select m.id, 1, 'PEN', 'efectivo', 'e0000000-0000-4000-8000-000000000001', 'completado'
from public.membresias m
where m.user_id = 'e0000000-0000-4000-8000-000000000003';

select is(
  (select count(*)::integer from public.pagos where estado = 'completado'),
  1,
  'el estado completado del hospedado sigue siendo válido'
);

select is(
  (select count(*)::integer from public.pagos where estado = 'confirmado' and monto = 1),
  0,
  'el pago de prueba no se confundió con un cobro confirmado'
);

set local role authenticated;
set local request.jwt.claim.sub = 'e0000000-0000-4000-8000-000000000001';

select lives_ok(
  $$select public.registrar_membresia_y_pago(
      'e0000000-0000-4000-8000-000000000002',
      (select id from public.planes_membresia where codigo = 'COBRO'),
      120,
      'efectivo',
      'caja 1'
    )$$,
  'el cobro se registra'
);

reset role;

select is(
  (
    select count(*)::integer from public.pagos p
    join public.membresias m on m.id = p.membresia_id
    where m.user_id = 'e0000000-0000-4000-8000-000000000002'
  ),
  1,
  'queda un pago para el socio'
);

select is(
  (
    select p.user_id from public.pagos p
    join public.membresias m on m.id = p.membresia_id
    where m.user_id = 'e0000000-0000-4000-8000-000000000002'
  ),
  'e0000000-0000-4000-8000-000000000002'::uuid,
  'el pago guarda la cuenta del socio'
);

select ok(
  (
    select p.numero_factura is not null and length(p.numero_factura) > 3
    from public.pagos p
    join public.membresias m on m.id = p.membresia_id
    where m.user_id = 'e0000000-0000-4000-8000-000000000002'
  ),
  'el pago trae número de comprobante'
);

select is(
  (
    select p.metodo_pago from public.pagos p
    join public.membresias m on m.id = p.membresia_id
    where m.user_id = 'e0000000-0000-4000-8000-000000000002'
  ),
  'efectivo',
  'el pago guarda la forma de pago'
);

-- Sin referencia: el mostrador no la pide.
insert into auth.users (id, email, raw_user_meta_data)
values ('e0000000-0000-4000-8000-000000000004', 'socio-sin-ref@test.invalid', '{"full_name":"Socio Sin Ref"}');

set local role authenticated;
set local request.jwt.claim.sub = 'e0000000-0000-4000-8000-000000000001';

select lives_ok(
  $$select public.registrar_membresia_y_pago(
      'e0000000-0000-4000-8000-000000000004',
      (select id from public.planes_membresia where codigo = 'COBRO'),
      120,
      'efectivo',
      null
    )$$,
  'el cobro se registra sin referencia'
);

reset role;

select * from finish();

rollback;
