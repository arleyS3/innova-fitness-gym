import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const SQL = readFileSync(
  'supabase/migrations/20261125055427_recordatorio_peso_semanal.sql',
  'utf8',
);

test('el recordatorio escribe en notificaciones y no en otra tabla', () => {
  assert.match(SQL, /insert into public\.notificaciones/);
  assert.match(SQL, /'general'/);
  assert.match(SQL, /'origen', 'recordatorio_peso'/);
});

test('sólo avisa a quien tiene mediciones y lleva 28 días sin registrar', () => {
  assert.match(
    SQL,
    /exists \(\s*select 1 from public\.mediciones_peso m where m\.user_id = p\.user_id/,
  );
  assert.match(SQL, /medido_en > now\(\) - interval '28 days'/);
});

test('no repite el aviso dentro de la misma semana', () => {
  assert.match(SQL, /aviso\.datos_adicionales ->> 'origen' = 'recordatorio_peso'/);
  assert.match(SQL, /created_at > now\(\) - interval '7 days'/);
});

test('se ejecuta por cron una vez por semana y es idempotente al reprogramar', () => {
  assert.match(SQL, /create extension if not exists pg_cron/);
  assert.match(SQL, /cron\.unschedule\('recordatorio-peso-semanal'\)/);
  assert.match(SQL, /cron\.schedule\('recordatorio-peso-semanal', '0 13 \* \* 1'/);
  assert.match(SQL, /security definer/);
});
