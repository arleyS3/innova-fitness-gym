import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabaseAutenticacionRepository } from '../src/features/autenticacion/data/SupabaseAutenticacionRepository.ts';
import { esquemaDatosRegistro } from '../src/features/autenticacion/domain/credencialesRegistro.ts';

const BASE = {
  nombreCompleto: 'Valeria Ríos',
  correo: 'valeria@correo.pe',
  contrasena: 'secreto123',
  confirmarContrasena: 'secreto123',
  objetivoPeso: 'bajar',
};

/** Cliente falso que captura el payload del signUp y devuelve un usuario mapeable. */
function crearCliente(llamadas) {
  return {
    auth: {
      signUp: async (opciones) => {
        llamadas.push(opciones);
        return {
          data: {
            user: { id: 'nuevo', email: opciones.email, user_metadata: opciones.options.data },
            session: null,
          },
          error: null,
        };
      },
    },
  };
}

test('el alta acepta objetivo y peso válidos y los normaliza', () => {
  const resultado = esquemaDatosRegistro.safeParse({ ...BASE, pesoKg: 68.4 });

  assert.equal(resultado.success, true);
  assert.equal(resultado.data.objetivoPeso, 'bajar');
  assert.equal(resultado.data.pesoKg, 68.4);
});

test('el peso inicial es opcional', () => {
  const resultado = esquemaDatosRegistro.safeParse(BASE);

  assert.equal(resultado.success, true);
  assert.equal(resultado.data.pesoKg, undefined);
});

test('rechaza un objetivo fuera de la lista admitida', () => {
  const resultado = esquemaDatosRegistro.safeParse({ ...BASE, objetivoPeso: 'engordar' });

  assert.equal(resultado.success, false);
  assert.equal(resultado.error.issues[0].path[0], 'objetivoPeso');
});

test('rechaza pesos fuera del rango 30-400 kg', () => {
  for (const pesoKg of [29.9, 400.1, 0, -5]) {
    const resultado = esquemaDatosRegistro.safeParse({ ...BASE, pesoKg });

    assert.equal(resultado.success, false, `debería rechazar ${pesoKg}`);
    assert.equal(resultado.error.issues[0].path[0], 'pesoKg');
  }
});

test('el signUp manda objetivo y peso en la metadata para que el trigger los guarde', async () => {
  const llamadas = [];
  const repositorio = new SupabaseAutenticacionRepository(crearCliente(llamadas));

  await repositorio.registrarConCorreo(
    'Valeria Ríos',
    'valeria@correo.pe',
    'secreto123',
    'https://app/auth/email-confirmation',
    { objetivoPeso: 'subir', pesoKg: 70.25 },
  );

  assert.deepEqual(llamadas[0].options.data, {
    full_name: 'Valeria Ríos',
    objetivo_peso: 'subir',
    peso_kg: 70.25,
  });
});

test('sin perfil inicial no inventa campos en la metadata', async () => {
  const llamadas = [];
  const repositorio = new SupabaseAutenticacionRepository(crearCliente(llamadas));

  await repositorio.registrarConCorreo(
    'Valeria Ríos',
    'valeria@correo.pe',
    'secreto123',
    'https://app/auth/email-confirmation',
  );

  assert.deepEqual(llamadas[0].options.data, { full_name: 'Valeria Ríos' });
});

test('la migración agrega la columna con su check y valida la metadata antes de escribir', () => {
  const sql = readFileSync('supabase/migrations/20261125053913_objetivo_peso_socio.sql', 'utf8');

  assert.match(sql, /add column objetivo_peso text/);
  assert.match(sql, /objetivo_peso in \('bajar', 'subir', 'mantener'\)/);
});

test('el objetivo es opcional: el alta web no inventa uno que nadie eligió', () => {
  const resultado = esquemaDatosRegistro.safeParse({
    nombreCompleto: BASE.nombreCompleto,
    correo: BASE.correo,
    contrasena: BASE.contrasena,
    confirmarContrasena: BASE.confirmarContrasena,
  });

  assert.equal(resultado.success, true);
  assert.equal(resultado.data.objetivoPeso, undefined);
});

test('la talla avisa en español cuando no es un número o lleva decimales', () => {
  const noEsNumero = esquemaDatosRegistro.safeParse({ ...BASE, tallaCm: Number.NaN });

  assert.equal(noEsNumero.success, false);
  assert.equal(noEsNumero.error.issues[0].path[0], 'tallaCm');
  assert.equal(noEsNumero.error.issues[0].message, 'Usá un número entero de centímetros.');

  const conDecimales = esquemaDatosRegistro.safeParse({ ...BASE, tallaCm: 168.5 });

  assert.equal(conDecimales.success, false);
  assert.equal(conDecimales.error.issues[0].message, 'Usá centímetros sin decimales.');
});

test('el peso inicial avisa en español cuando no es un número', () => {
  const resultado = esquemaDatosRegistro.safeParse({ ...BASE, pesoKg: 'setenta' });

  assert.equal(resultado.success, false);
  assert.equal(resultado.error.issues[0].path[0], 'pesoKg');
  assert.equal(resultado.error.issues[0].message, 'Usá un número, por ejemplo 72,5.');
});

test('la metadata del alta omite el objetivo cuando nadie lo eligió', async () => {
  const llamadas = [];

  await new SupabaseAutenticacionRepository(crearCliente(llamadas)).registrarConCorreo(
    'Valeria Ríos',
    'valeria@correo.pe',
    'secreto123',
    'https://app/auth/email-confirmation',
    { objetivoPeso: undefined, pesoKg: undefined, tallaCm: undefined },
  );

  assert.deepEqual(llamadas[0].options.data, { full_name: 'Valeria Ríos' });
});

test('la talla es opcional y se valida entre 100 y 250 cm', () => {
  const conTalla = esquemaDatosRegistro.safeParse({ ...BASE, tallaCm: 172 });

  assert.equal(conTalla.success, true);
  assert.equal(conTalla.data.tallaCm, 172);

  for (const tallaCm of [99, 251, 172.5]) {
    const resultado = esquemaDatosRegistro.safeParse({ ...BASE, tallaCm });

    assert.equal(resultado.success, false, `debería rechazar ${tallaCm}`);
    assert.equal(resultado.error.issues[0].path[0], 'tallaCm');
  }
});

test('el signUp manda la talla cuando se declara y la omite cuando no', async () => {
  const conTalla = [];
  await new SupabaseAutenticacionRepository(crearCliente(conTalla)).registrarConCorreo(
    'Valeria Ríos',
    'valeria@correo.pe',
    'secreto123',
    'https://app/auth/email-confirmation',
    { objetivoPeso: 'mantener', tallaCm: 172 },
  );
  assert.equal(conTalla[0].options.data.talla_cm, 172);

  const sinTalla = [];
  await new SupabaseAutenticacionRepository(crearCliente(sinTalla)).registrarConCorreo(
    'Valeria Ríos',
    'valeria@correo.pe',
    'secreto123',
    'https://app/auth/email-confirmation',
    { objetivoPeso: 'mantener' },
  );
  assert.equal('talla_cm' in sinTalla[0].options.data, false);
});

test('la migración de talla agrega la columna con su rango y la valida en el alta', () => {
  const sql = readFileSync('supabase/migrations/20261125053927_talla_socio_cm.sql', 'utf8');

  assert.match(sql, /add column talla_cm integer/);
  assert.match(sql, /talla_cm between 100 and 250/);
  assert.match(sql, /talla_cm between 100 and 250/);

  const trigger = readFileSync(
    'supabase/migrations/20261125053951_alta_con_objetivo_talla_peso.sql',
    'utf8',
  );
  assert.match(trigger, /case when v_objetivo in \('bajar', 'subir', 'mantener'\)/);
  assert.match(trigger, /v_talla between 100 and 250/);
  assert.match(trigger, /round\(v_talla\)/);
  assert.match(trigger, /insert into public\.mediciones_peso/);
  assert.match(trigger, /round\(v_peso, 1\)/);
});

test('el formulario de peso valida el número antes de mandarlo', async () => {
  const { interpretarPesoMedicion } =
    await import('../src/features/progreso/domain/medicionPeso.ts');

  assert.deepEqual(interpretarPesoMedicion('72,5'), { pesoKg: 72.5 });
  assert.deepEqual(interpretarPesoMedicion(' 70 '), { pesoKg: 70 });
  assert.deepEqual(interpretarPesoMedicion(''), { error: 'Ingresá tu peso.' });
  assert.deepEqual(interpretarPesoMedicion('setenta'), {
    error: 'Usá un número, por ejemplo 72,5.',
  });
  assert.deepEqual(interpretarPesoMedicion('29'), { error: 'Entre 30 y 400 kg.' });
  assert.deepEqual(interpretarPesoMedicion('401'), { error: 'Entre 30 y 400 kg.' });
});
