-- Plan de demostración ficticio: únicamente desarrollo local/staging, nunca producción.
insert into public.planes_membresia (codigo, nombre, precio, moneda, periodo_meses, beneficios)
values ('DEMO-MENSUAL', 'Plan ficticio de prueba', 1.00, 'PEN', 1, '["Acceso de demostración"]'::jsonb)
on conflict (codigo) do nothing;
