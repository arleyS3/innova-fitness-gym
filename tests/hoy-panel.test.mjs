import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Los módulos que se prueban acá importan entre sí sin extensión, como los resuelve el
 * empaquetador, y Node necesita el archivo exacto. El gancho hace esa resolución igual que
 * `tests/reservas-portada.test.mjs`, así la prueba ejecuta el código real del panel.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];

  return (
    candidatos.find((candidato) => existsSync(candidato) && statSync(candidato).isFile()) ?? null
  );
}

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const base = especificador.startsWith('@/')
      ? path.join(raizFuentes, especificador.slice(2))
      : especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
        ? path.resolve(path.dirname(fileURLToPath(contexto.parentURL)), especificador)
        : null;
    const archivo = base ? archivoDeModulo(base) : null;

    return archivo
      ? siguiente(pathToFileURL(archivo).href, contexto)
      : siguiente(especificador, contexto);
  },
});

const rutaRepositorioHoy = '../src/features/administracion/data/hoyRepositorio.ts';
const rutaDominioHoy = '../src/features/administracion/domain/hoy.ts';
const rutaCapacidades = '../src/features/administracion/domain/capacidades.ts';

const { cargarTableroHoy } = await import(rutaRepositorioHoy);
const { cifrasDeHoy, clasesDeHoy, claveFechaLima, colaDeHoy, fechaDeHoy, inicioDelDiaLima } =
  await import(rutaDominioHoy);
const { moduloDeRuta, modulosDelPanel } = await import(rutaCapacidades);

/**
 * Miércoles 25 de noviembre de 2026, 10:36 en America/Lima.
 *
 * El reloj se fija para que "hoy" no dependa del día en que corre la prueba.
 */
const AHORA = new Date('2026-11-25T15:36:00.000Z');

const RAIZ_APP = fileURLToPath(new URL('../src/app', import.meta.url));

/** Sesión de la agenda con los campos que usa la mesa de trabajo. */
function sesion({ inicio, fin, nombre = 'Cross funcional', sala = 'Sala A', cupo = 18 }) {
  return {
    id: `sesion-${inicio}`,
    inicio,
    fin,
    cupo,
    sala,
    instructorId: 'coach-1',
    claseNombre: nombre,
    claseCodigo: 'CROSS',
  };
}

/** Socio con el resumen de su membresía. */
function socio({ nombre, plan = 'Mensual', estado = 'vigente', vigenteHasta }) {
  return { userId: `socio-${nombre}`, nombre, plan, estado, vigenteHasta };
}

test('hoy abre con la fecha del gimnasio y no con la del dispositivo', () => {
  assert.equal(claveFechaLima(AHORA), '2026-11-25');
  assert.equal(inicioDelDiaLima(AHORA).toISOString(), '2026-11-25T05:00:00.000Z');
  assert.equal(fechaDeHoy(AHORA), 'Miércoles 25 de noviembre');
});

test('la fecha de hoy rechaza un reloj inválido', () => {
  assert.throws(() => inicioDelDiaLima(new Date(Number.NaN)), RangeError);
  assert.throws(() => fechaDeHoy(new Date(Number.NaN)), RangeError);
});

test('las clases de hoy salen de la agenda en el calendario de Lima', () => {
  const clases = clasesDeHoy(
    [
      sesion({ inicio: '2026-11-24T22:00:00.000Z', fin: '2026-11-24T23:00:00.000Z' }),
      sesion({
        inicio: '2026-11-25T12:00:00.000Z',
        fin: '2026-11-25T13:00:00.000Z',
        nombre: 'Cross funcional',
      }),
      sesion({
        inicio: '2026-11-25T23:30:00.000Z',
        fin: '2026-11-26T00:30:00.000Z',
        nombre: 'Spinning',
        sala: null,
        cupo: 12,
      }),
      sesion({ inicio: '2026-11-26T04:59:00.000Z', fin: '2026-11-26T05:59:00.000Z' }),
      sesion({ inicio: '2026-11-26T05:00:00.000Z', fin: '2026-11-26T06:00:00.000Z' }),
    ],
    AHORA,
  );

  assert.deepEqual(
    clases.map((clase) => clase.hora),
    ['07:00', '18:30', '23:59'],
  );
  assert.equal(clases[1].nombre, 'Spinning');
  assert.equal(clases[1].detalle, 'Sin sala');
  assert.equal(clases[1].cupo, 12);
});

test('una clase se marca en curso, por empezar o terminada según su hora', () => {
  const clases = clasesDeHoy(
    [
      sesion({ inicio: '2026-11-25T12:00:00.000Z', fin: '2026-11-25T13:00:00.000Z' }),
      sesion({ inicio: '2026-11-25T15:00:00.000Z', fin: '2026-11-25T16:00:00.000Z' }),
      sesion({ inicio: '2026-11-25T16:00:00.000Z', fin: '2026-11-25T17:00:00.000Z' }),
    ],
    AHORA,
  );

  assert.deepEqual(
    clases.map((clase) => clase.estado),
    ['terminada', 'en curso', 'por empezar'],
  );
});

test('una sesión con fecha de inicio inválida se informa en vez de desaparecer', () => {
  assert.throws(
    () => clasesDeHoy([sesion({ inicio: 'no-es-fecha', fin: 'no-es-fecha' })], AHORA),
    RangeError,
  );
});

test('la cola de hoy pide cobrar lo vencido y renovar lo que vence esta semana', () => {
  const cola = colaDeHoy(
    [
      socio({ nombre: 'Renzo Chávez', vigenteHasta: '2026-11-22' }),
      socio({ nombre: 'Camila Rojas', plan: 'Trimestral', vigenteHasta: '2026-11-25' }),
      socio({ nombre: 'Lucía Reátegui', vigenteHasta: '2026-11-27' }),
      socio({ nombre: 'Marco Alvarado', plan: null, vigenteHasta: '2026-12-02' }),
      socio({ nombre: 'Diego Salazar', vigenteHasta: '2026-12-03' }),
      socio({ nombre: 'Sin paso', estado: 'sin membresía', vigenteHasta: null }),
    ],
    AHORA,
  );

  assert.deepEqual(
    cola.map((fila) => [fila.nombre, fila.tipo, fila.detalle]),
    [
      ['Camila Rojas', 'cobro', 'Trimestral · vence hoy'],
      ['Renzo Chávez', 'cobro', 'Mensual · venció hace 3 días'],
      ['Lucía Reátegui', 'renovación', 'Mensual · vence en 2 días'],
      ['Marco Alvarado', 'renovación', 'Sin plan · vence en 7 días'],
    ],
  );
});

test('una membresía vencida hace semanas no tapa la que venció ayer', () => {
  const cola = colaDeHoy(
    [
      socio({ nombre: 'Vencida hace un mes', vigenteHasta: '2026-10-26' }),
      socio({ nombre: 'Venció ayer', vigenteHasta: '2026-11-24' }),
    ],
    AHORA,
  );

  assert.deepEqual(
    cola.map((fila) => fila.nombre),
    ['Venció ayer', 'Vencida hace un mes'],
  );
  assert.equal(cola[1].detalle, 'Mensual · venció hace 30 días');
});

test('las cifras de la banda cuentan clases y membresías que necesitan mostrador', () => {
  const clases = clasesDeHoy(
    [
      sesion({ inicio: '2026-11-25T12:00:00.000Z', fin: '2026-11-25T13:00:00.000Z' }),
      sesion({ inicio: '2026-11-25T15:00:00.000Z', fin: '2026-11-25T16:00:00.000Z' }),
      sesion({ inicio: '2026-11-25T23:30:00.000Z', fin: '2026-11-26T00:30:00.000Z' }),
    ],
    AHORA,
  );
  const socios = [
    socio({ nombre: 'Renzo Chávez', vigenteHasta: '2026-11-22' }),
    socio({ nombre: 'Camila Rojas', vigenteHasta: '2026-11-25' }),
    socio({ nombre: 'Lucía Reátegui', vigenteHasta: '2026-11-27' }),
    socio({ nombre: 'Diego Salazar', vigenteHasta: '2026-12-20' }),
  ];
  const cola = colaDeHoy(socios, AHORA);

  assert.deepEqual(cifrasDeHoy(clases, cola, socios, AHORA), {
    clases: 3,
    enCurso: 1,
    porEmpezar: 1,
    pendientes: 3,
    porVencer: 2,
  });
});

test('el tablero de hoy se arma con las lecturas que ya existen en el panel', async () => {
  const llamadas = [];
  const cliente = {
    from(tabla) {
      llamadas.push(['from', tabla]);

      return {
        select(columnas) {
          return {
            gt(campo, valor) {
              llamadas.push(['gt', campo, valor]);

              return {
                order(campoOrden, opciones) {
                  llamadas.push(['order', campoOrden, opciones]);

                  return {
                    limit(tope) {
                      llamadas.push(['limit', tope]);

                      return Promise.resolve({
                        data: [
                          {
                            id: 'sesion-1',
                            inicio: '2026-11-25T23:30:00.000Z',
                            fin: '2026-11-26T00:30:00.000Z',
                            cupo: 12,
                            sala: 'Sala B',
                            instructor_id: 'coach-1',
                            clases: { nombre: 'Spinning', codigo: 'SPIN' },
                          },
                        ],
                        error: null,
                      });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
    rpc(nombre, argumentos) {
      llamadas.push(['rpc', nombre, argumentos]);

      return Promise.resolve({
        data: [
          {
            user_id: 'socio-1',
            nombre: 'Renzo Chávez',
            plan: 'Mensual',
            estado: 'vencida',
            vigente_hasta: '2026-11-22',
          },
        ],
        error: null,
      });
    },
  };

  const tablero = await cargarTableroHoy(cliente, AHORA);

  assert.deepEqual(
    llamadas.filter((llamada) => llamada[0] !== 'limit' && llamada[0] !== 'order'),
    [
      ['from', 'sesiones_clase'],
      ['gt', 'inicio', '2026-11-25T05:00:00.000Z'],
      ['rpc', 'listar_socios_membresia', undefined],
    ],
  );
  assert.equal(tablero.fecha, 'Miércoles 25 de noviembre');
  assert.deepEqual(
    tablero.clases.map((clase) => [clase.hora, clase.nombre]),
    [['18:30', 'Spinning']],
  );
  assert.deepEqual(
    tablero.cola.map((fila) => [fila.nombre, fila.tipo]),
    [['Renzo Chávez', 'cobro']],
  );
  assert.equal(tablero.errorCola, null);
});

test('si la cola no se puede leer, las clases del día se muestran igual', async () => {
  const cliente = {
    from() {
      return {
        select() {
          return {
            gt() {
              return {
                order() {
                  return { limit: () => Promise.resolve({ data: [], error: null }) };
                },
              };
            },
          };
        },
      };
    },
    rpc() {
      return Promise.resolve({
        data: null,
        error: { message: 'Permiso para cobrar membresías requerido' },
      });
    },
  };

  const tablero = await cargarTableroHoy(cliente, AHORA);

  assert.deepEqual(tablero.clases, []);
  assert.deepEqual(tablero.cola, []);
  assert.equal(tablero.errorCola, 'Permiso para cobrar membresías requerido');
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const PANTALLA_HOY = leer('src/features/administracion/screens/PantallaHoy.tsx');

test('la acción de la cola es un botón de icono que sigue llevando a membresías', () => {
  const accion = sinEspacios(PANTALLA_HOY).match(/<BotonIcono ([^>]*?)\/>/);

  assert.ok(accion, 'la cola de hoy no dibuja un BotonIcono');
  assert.match(
    accion[1],
    /icono=\{fila\.tipo === 'cobro' \? 'cobrar' : 'renovar'\}/,
    'el icono tiene que decir si la fila es un cobro o una renovación',
  );
  assert.match(
    accion[1],
    /etiqueta=\{etiquetaAccion\(fila\)\}/,
    'el nombre accesible de la acción sale de etiquetaAccion',
  );
  assert.match(
    accion[1],
    /href="\/administracion\/membresias"/,
    'la acción de la cola tiene que seguir llevando a membresías',
  );
  assert.match(
    accion[1],
    /pista=\{fila\.tipo === 'cobro' \? 'Cobrar' : 'Renovar'\}/,
    'el tooltip tiene que decir la acción en una palabra, no el detalle de la fila',
  );
});

test('la cola ya no repite «Cobrar» y «Renovar» como texto visible', () => {
  const texto = sinEspacios(PANTALLA_HOY);

  assert.ok(!texto.includes('>Cobrar</Text>'), '«Cobrar» ya no se dibuja como texto en la fila');
  assert.ok(!texto.includes('>Renovar</Text>'), '«Renovar» ya no se dibuja como texto en la fila');
});

test('la acción de la cola no deja estilos sin uso', () => {
  const texto = sinEspacios(PANTALLA_HOY);

  assert.ok(!texto.includes('accionTexto'), 'estilos.accionTexto ya no se usa');
  assert.ok(!texto.includes('accionPresionada'), 'estilos.accionPresionada ya no se usa');
  assert.ok(!texto.includes('estilos.accion,'), 'estilos.accion ya no se usa');
});

test('el enlace de la cola lo dibuja el botón de icono y no se anidan dos enlaces', () => {
  const enlaces = sinEspacios(PANTALLA_HOY).match(/<Link asChild href="[^"]*">/g) ?? [];

  assert.deepEqual(
    enlaces,
    ['<Link asChild href="/administracion/agenda">'],
    'solo «Abrir agenda» envuelve su botón en un Link; la cola navega con el href del botón',
  );
});

test('el nombre accesible de la acción nombra la fila, como antes', () => {
  const texto = sinEspacios(PANTALLA_HOY);

  assert.match(texto, /function etiquetaAccion\(fila: FilaColaHoy\): string \{/);
  assert.match(
    texto,
    /\$\{fila\.tipo === 'cobro' \? 'Cobrar' : 'Renovar'\} la membresía de \$\{fila\.nombre\}/,
    'la etiqueta tiene que decir qué se hace y a quién',
  );
});

test('hoy es el primer módulo del panel y tiene su ruta y su pantalla', () => {
  const [primero] = modulosDelPanel(['admin']);

  assert.equal(primero.id, 'hoy');
  assert.equal(primero.ruta, '/administracion/hoy');
  assert.equal(moduloDeRuta('/administracion/hoy'), 'hoy');
  assert.ok(
    existsSync(path.join(RAIZ_APP, 'administracion/hoy.tsx')),
    'la ruta de Hoy tiene que existir',
  );
  assert.ok(
    existsSync(
      fileURLToPath(
        new URL('../src/features/administracion/screens/PantallaHoy.tsx', import.meta.url),
      ),
    ),
    'la pantalla de Hoy tiene que existir',
  );
  assert.match(
    readFileSync(path.join(RAIZ_APP, 'administracion/hoy.tsx'), 'utf8'),
    /export default PantallaHoy;/,
  );
});
