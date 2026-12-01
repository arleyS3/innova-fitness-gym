import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabasePlanRepository } from '../src/features/administracion/data/SupabasePlanRepository.ts';
import { validarPlan } from '../src/features/administracion/domain/validacionPlan.ts';

const FILA_PLAN = {
  id: 'plan-1',
  codigo: 'PRO',
  nombre: 'Pro',
  precio: '149.00',
  moneda: 'PEN',
  periodo_meses: 1,
  beneficios: ['Clases ilimitadas', 'Acceso total'],
  activo: true,
};

test('acepta un plan completo y normaliza precio y periodo', () => {
  const resultado = validarPlan({
    codigo: 'pro',
    nombre: '  Pro  ',
    precio: '149.00',
    periodoMeses: '1',
    beneficios: 'Clases ilimitadas\nAcceso total',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.codigo, 'PRO');
  assert.equal(resultado.valor.nombre, 'Pro');
  assert.equal(resultado.valor.precio, 149);
  assert.equal(resultado.valor.periodoMeses, 1);
  assert.deepEqual(resultado.valor.beneficios, ['Clases ilimitadas', 'Acceso total']);
});

test('rechaza un precio que no es positivo', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '0', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un precio con más de dos decimales', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149.999',
    periodoMeses: '1',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un periodo fuera del rango permitido', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '149', periodoMeses: '0' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.periodoMeses);
});

test('deriva el código del nombre con guiones', () => {
  const resultado = validarPlan({ nombre: 'Plan Pro 2026', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valor.codigo, 'PLAN-PRO-2026');
});

test('quita los acentos al derivar el código', () => {
  const resultado = validarPlan({ nombre: 'Básico Trimestral', precio: '200', periodoMeses: '3' });

  assert.equal(resultado.valor.codigo, 'BASICO-TRIMESTRAL');
});

test('rechaza un nombre que no genera un código suficiente', () => {
  const resultado = validarPlan({ nombre: '###', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.codigo);
});

test('descarta beneficios vacíos y conserva el orden escrito', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149',
    periodoMeses: '1',
    beneficios: 'Segundo\n\n  Primero  \n',
  });

  assert.deepEqual(resultado.valor.beneficios, ['Segundo', 'Primero']);
});

test('lista los planes traducidos al dominio, del más económico al más caro', async () => {
  const llamadas = [];
  const cliente = {
    from(tabla) {
      llamadas.push(tabla);
      return {
        select(columnas) {
          llamadas.push(columnas);
          return {
            order(campo, opciones) {
              llamadas.push([campo, opciones]);
              return Promise.resolve({ data: [FILA_PLAN], error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  const planes = await repositorio.listar();

  assert.deepEqual(planes, [
    {
      id: 'plan-1',
      codigo: 'PRO',
      nombre: 'Pro',
      precio: 149,
      periodoMeses: 1,
      beneficios: ['Clases ilimitadas', 'Acceso total'],
      activo: true,
    },
  ]);
  assert.equal(llamadas[0], 'planes_membresia');
  assert.deepEqual(llamadas[2], ['precio', { ascending: true }]);
});

test('crea un plan nuevo con la moneda fija en soles', async () => {
  let insertado = null;
  const cliente = {
    from() {
      return {
        insert(fila) {
          insertado = fila;
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({ data: FILA_PLAN, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    codigo: 'pro',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: ['Clases ilimitadas', 'Acceso total'],
    activo: true,
  });

  assert.equal(insertado.codigo, 'PRO');
  assert.equal(insertado.moneda, 'PEN');
  assert.equal(insertado.precio, 149);
});

test('actualiza un plan existente por identificador', async () => {
  let actualizado = null;
  let filtro = null;
  const cliente = {
    from() {
      return {
        update(fila) {
          actualizado = fila;
          return {
            eq(campo, valor) {
              filtro = [campo, valor];
              return {
                select() {
                  return {
                    single() {
                      return Promise.resolve({ data: FILA_PLAN, error: null });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    id: 'plan-1',
    codigo: 'PRO',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: [],
    activo: false,
  });

  assert.equal(actualizado.activo, false);
  assert.deepEqual(filtro, ['id', 'plan-1']);
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const PANTALLA_MEMBRESIAS = leer(
  'src/features/administracion/screens/PantallaMembresiasAdministracion.tsx',
);

/** Bloque de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const bloque = (codigo, nombre) =>
  codigo.match(
    new RegExp(`const ${nombre} = (?:async )?\\(\\) => \\{([\\s\\S]*?)\\n {2}\\};`),
  )?.[1] ?? '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const ENVIAR_PLAN = bloque(PANTALLA_MEMBRESIAS, 'enviarPlan');

test('guardar un plan avisa el resultado con su nombre y según sea alta o edición', () => {
  const aviso = avisoCon(ENVIAR_PLAN, 'Plan creado');

  assert.ok(aviso, 'guardar un plan no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de guardar es un éxito');
  assert.match(aviso, /'Plan actualizado'/, 'editar avisa «Plan actualizado», no «Plan creado»');
  assert.match(aviso, /detalle: plan\.nombre/, 'el aviso nombra el plan guardado');
});

test('S13: un error al guardar el plan se queda inline y el panel sigue abierto', () => {
  const plan = sinEspacios(ENVIAR_PLAN);
  const exito = plan.slice(plan.indexOf('onSuccess'), plan.indexOf('onError'));
  const fallo = plan.slice(plan.indexOf('onError'));

  assert.match(
    fallo,
    /setErrorPlan\(error\.message\)/,
    'el rechazo del servidor se muestra inline, junto a los campos del plan',
  );
  assert.ok(
    !avisoCon(ENVIAR_PLAN, 'No se pudo guardar el plan'),
    'el rechazo no se repite en el aviso flotante',
  );
  assert.ok(!fallo.includes('cerrarPaneles()'), 'el panel del plan sigue abierto con lo tipeado');
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito sí cierra el panel del plan');
  assert.match(
    sinEspacios(PANTALLA_MEMBRESIAS),
    /\{errorPlan \?.{0,120}?\{errorPlan\}<\/Text>/,
    'el formulario del plan muestra su error inline',
  );
});

test('la pantalla de membresías avisa con el proveedor compartido y no repite el éxito inline', () => {
  const pantalla = sinEspacios(PANTALLA_MEMBRESIAS);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  assert.ok(
    !PANTALLA_MEMBRESIAS.includes('setAviso('),
    'el estado `aviso` ya no guarda el resultado de la acción',
  );
  assert.ok(
    !PANTALLA_MEMBRESIAS.includes('style={estilos.aviso}'),
    'ya no queda un texto de éxito inline en la pantalla de membresías',
  );
  assert.ok(!/^ {2}aviso: \{/m.test(PANTALLA_MEMBRESIAS), 'estilos.aviso quedó sin uso');
  assert.ok(
    !pantalla.includes('No se pudo guardar el plan: ') &&
      !pantalla.includes('No se pudo registrar el cobro: '),
    'el error de la mutación se avisa flotante, no se repite inline',
  );
  assert.match(
    pantalla,
    /Elegí un plan para cobrar/,
    'la validación del cobro sigue inline, junto al formulario',
  );
});
