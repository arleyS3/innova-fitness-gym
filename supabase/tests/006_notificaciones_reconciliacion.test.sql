begin;

select plan(11);

select has_table('public', 'notificaciones', 'la tabla de notificaciones existe');
select has_column('public', 'membresias', 'condiciones', 'membresias conserva la columna condiciones');
select has_column('public', 'pagos', 'estado', 'pagos conserva el estado del pago');
select has_column('public', 'pagos', 'confirmado_en', 'pagos conserva la fecha de confirmación');

select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.notificaciones')), false),
  'RLS protege notificaciones'
);

select ok(
  not has_table_privilege('anon', 'public.notificaciones', 'SELECT')
  and not has_table_privilege('anon', 'public.notificaciones', 'INSERT')
  and not has_table_privilege('anon', 'public.notificaciones', 'UPDATE')
  and not has_table_privilege('anon', 'public.notificaciones', 'DELETE')
  and not has_table_privilege('authenticated', 'public.notificaciones', 'INSERT')
  and not has_table_privilege('authenticated', 'public.notificaciones', 'DELETE'),
  'anon no accede a notificaciones y authenticated no inserta ni elimina directamente'
);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('60000000-0000-4000-8000-000000000001', 'notif1@test.invalid', '{"full_name":"Socia Uno"}'),
  ('60000000-0000-4000-8000-000000000002', 'notif2@test.invalid', '{"full_name":"Socia Dos"}');

insert into public.notificaciones (id, user_id, titulo, mensaje, tipo, leida)
values
  ('61000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'Pago registrado', 'Tu pago fue confirmado.', 'pago', false),
  ('61000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000002', 'Aviso ajeno', 'No debe ser visible.', 'general', false);

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';

select results_eq(
  'select id::text from public.notificaciones order by created_at desc',
  $$values ('61000000-0000-4000-8000-000000000001'::text)$$,
  'cada persona solo puede leer sus propias notificaciones'
);

select lives_ok(
  $$update public.notificaciones set leida = true where id = '61000000-0000-4000-8000-000000000001'$$,
  'la persona titular puede marcar su notificación como leída'
);

select is(
  (select leida from public.notificaciones where id = '61000000-0000-4000-8000-000000000001'),
  true,
  'el cambio de lectura persiste para la persona titular'
);

select results_eq(
  $$update public.notificaciones set leida = true where id = '61000000-0000-4000-8000-000000000002' returning id::text$$,
  $$select null::text where false$$,
  'la persona no puede marcar como leída una notificación ajena'
);

select throws_ok(
  $$update public.notificaciones set titulo = 'Alterado' where id = '61000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'la persona no puede modificar el contenido ni el título de una notificación'
);

select * from finish();
rollback;

