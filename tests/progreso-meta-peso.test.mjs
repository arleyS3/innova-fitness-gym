import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import * as medicion from '../src/features/progreso/domain/medicionPeso.ts';

const FORMULARIO = 'src/features/progreso/components/FormularioMetaPeso.tsx';
const GRAFICA = 'src/features/progreso/components/GraficaPeso.tsx';
const PANTALLA = 'src/features/progreso/screens/PantallaProgreso.tsx';
const HOOK = 'src/features/progreso/hooks/useGuardarMetaPeso.ts';
const CONSULTA = 'src/features/progreso/hooks/useProgresoPersonal.ts';

/**
 * Lee una fuente del repositorio con los espacios colapsados.
 *
 * @param ruta - Ruta relativa a la raíz del proyecto.
 * @returns El contenido del archivo, o cadena vacía si todavía no existe.
 */
function leer(ruta) {
  try {
    return readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
  } catch {
    return '';
  }
}

/** Convierte `['a', "b"]` en `['a', 'b']` para comparar literales de clave. */
function literalesDeArreglo(arreglo) {
  const literales = [...arreglo.matchAll(/'([^']*)'|"([^"]*)"/g)].map(
    (coincidencia) => coincidencia[1] ?? coincidencia[2],
  );

  assert.ok(literales.length > 0, `la clave debe declarar literales, no ${arreglo}`);

  return literales;
}

/** Clave de caché que declara la consulta que alimenta Progreso e Inicio. */
function claveDeLaConsulta() {
  const declaracion = leer(CONSULTA).match(/claveConsultaProgresoPersonal = (\[[^\]]*\]) as const/);

  assert.ok(declaracion, 'useProgresoPersonal debe declarar claveConsultaProgresoPersonal');

  return literalesDeArreglo(declaracion[1]);
}

test('interpretarMetaPeso acepta el mismo formato que una medición, con coma decimal', () => {
  assert.deepEqual(medicion.interpretarMetaPeso('72,5'), { pesoKg: 72.5 });
  assert.deepEqual(medicion.interpretarMetaPeso('72.5'), { pesoKg: 72.5 });
  assert.deepEqual(medicion.interpretarMetaPeso(' 69 '), { pesoKg: 69 });
});

test('la meta usa el rango de peso que ya declaran las mediciones, sin repetirlo', () => {
  assert.equal(medicion.PESO_MEDICION_MINIMO_KG, 30);
  assert.equal(medicion.PESO_MEDICION_MAXIMO_KG, 400);
  assert.deepEqual(medicion.interpretarMetaPeso('30'), { pesoKg: 30 });
  assert.deepEqual(medicion.interpretarMetaPeso('400'), { pesoKg: 400 });
  assert.match(medicion.interpretarMetaPeso('29,9').error, /30 y 400 kg/);
  assert.match(medicion.interpretarMetaPeso('400,1').error, /30 y 400 kg/);
});

test('rechaza la meta vacía y la que no es número con un mensaje en español', () => {
  const vacia = medicion.interpretarMetaPeso('');

  assert.ok('error' in vacia, 'la meta vacía no se acepta');
  assert.match(vacia.error, /meta de peso/i);

  const letras = medicion.interpretarMetaPeso('setenta');

  assert.ok('error' in letras, 'una meta sin número no se acepta');
  assert.match(letras.error, /número/);
});

test('metaPesoATexto precarga la meta con coma y deja el campo vacío sin meta', () => {
  assert.equal(medicion.metaPesoATexto(null), '');
  assert.equal(medicion.metaPesoATexto(72.5), '72,5');
  assert.equal(medicion.metaPesoATexto(69), '69,0');
});

test('la medición conserva su resultado y sus mensajes de siempre', () => {
  assert.deepEqual(medicion.interpretarPesoMedicion('72,46'), { pesoKg: 72.46 });
  assert.deepEqual(medicion.interpretarPesoMedicion(''), { error: 'Ingresá tu peso.' });
  assert.deepEqual(medicion.interpretarPesoMedicion('setenta'), {
    error: 'Usá un número, por ejemplo 72,5.',
  });
  assert.deepEqual(medicion.interpretarPesoMedicion('500'), { error: 'Entre 30 y 400 kg.' });
});

test('guardar la meta invalida la clave exacta que consume la consulta de progreso', () => {
  const texto = leer(HOOK);

  assert.notEqual(texto, '', 'existe el hook useGuardarMetaPeso');
  assert.match(
    texto,
    /import \{ claveConsultaProgresoPersonal \} from '\.\/useProgresoPersonal';/,
    'la clave se importa del hook de progreso en lugar de repetir el literal',
  );
  assert.match(
    texto,
    /invalidateQueries\(\{ queryKey: claveConsultaProgresoPersonal \}\)/,
    'la meta se invalida con el mismo prefijo que la consulta, no con toda la caché',
  );
  assert.deepEqual(claveDeLaConsulta(), ['progreso', 'personal']);
});

test('la meta se guarda por el repositorio, no con un cliente suelto', () => {
  const texto = leer(HOOK);

  assert.match(
    texto,
    /new SupabaseProgresoRepository\(obtenerClienteSupabase\(\)\)\.guardarMetaPeso\(pesoKg\)/,
    'la mutación delega en el repositorio de progreso',
  );
  assert.doesNotMatch(texto, /\.from\(/, 'el hook no escribe tablas por su cuenta');
});

test('el bloque Meta ofrece definir la meta cuando falta y editarla cuando está definida', () => {
  const grafica = leer(GRAFICA);

  assert.match(
    grafica,
    /metaPesoKg === null \? 'Definir meta' : 'Editar meta'/,
    'la acción cambia de rótulo según haya meta',
  );
  assert.match(
    grafica,
    /\{metaPesoKg === null \? 'Sin definir' : pesoLegible\(metaPesoKg\)\}/,
    'el valor actual de la meta se sigue leyendo igual',
  );
  assert.match(
    grafica,
    /faltan \$\{pesoLegible\(Math\.abs\(resumen\.actual - metaPesoKg\)\)\}/,
    'la distancia a la meta se sigue mostrando',
  );
  assert.match(grafica, /onPress=\{alEditarMeta\}/, 'la acción abre el formulario de meta');
});

test('el formulario de meta precarga el valor actual al editarla', () => {
  const formulario = leer(FORMULARIO);

  assert.notEqual(formulario, '', 'existe FormularioMetaPeso');
  assert.match(
    formulario,
    /useState\(\(\) => metaPesoATexto\(metaActualKg\)\)/,
    'el campo arranca con la meta vigente, no vacío',
  );
  assert.match(formulario, /Guardar meta/, 'el botón confirma la meta');
  assert.match(
    formulario,
    /accessibilityLabel="[^"]*kilogramos"/i,
    'la etiqueta accesible nombra la unidad',
  );
  assert.match(
    formulario,
    /dataSet=\{\{ campoFoco: 'true' \}\}/,
    'el campo marca su contenedor de foco',
  );
  assert.match(formulario, />kg</, 'el sufijo de la unidad es kg');
});

test('el formulario valida antes de escribir y no toca Supabase por su cuenta', () => {
  const formulario = leer(FORMULARIO);
  const validacion = formulario.indexOf('interpretarMetaPeso(peso)');
  const retorno = formulario.indexOf("if ('error' in resultado)");
  const escritura = formulario.indexOf('.mutate(resultado.pesoKg');

  assert.ok(validacion > -1, 'la meta se valida con el dominio');
  assert.ok(retorno > validacion, 'el error del dominio corta el guardado');
  assert.ok(escritura > retorno, 'sólo se escribe después de validar');
  assert.doesNotMatch(
    formulario,
    /obtenerClienteSupabase|\.upsert\(|metas_peso/,
    'el formulario no escribe la tabla: eso queda en el repositorio',
  );
});

test('la pantalla abre el formulario de meta con el valor vigente', () => {
  const pantalla = leer(PANTALLA);

  assert.match(
    pantalla,
    /const \[editandoMeta, setEditandoMeta\] = useState\(false\)/,
    'la pantalla es dueña del estado del formulario',
  );
  assert.match(
    pantalla,
    /<FormularioMetaPeso alCerrar=\{\(\) => setEditandoMeta\(false\)\} metaActualKg=\{progresoQuery\.data\?\.metaPesoKg \?\? null\} \/>/,
    'el formulario recibe la meta vigente y cierra al guardar',
  );

  const grafica = pantalla.indexOf('<GraficaPeso');
  const accion = pantalla.indexOf('alEditarMeta={alEditarMeta}', grafica);

  assert.ok(grafica > -1, 'la pantalla dibuja la gráfica');
  assert.ok(accion > grafica, 'la gráfica recibe la acción de abrir el formulario');
});

test('sin gráfica todavía, la tarjeta igual deja definir la meta', () => {
  const pantalla = leer(PANTALLA);
  const vacio = pantalla.indexOf('serie.mensaje ??');
  const accion = pantalla.indexOf("'Definir meta' : 'Editar meta'", vacio);

  assert.ok(vacio > -1, 'el estado sin serie conserva su mensaje');
  assert.ok(accion > vacio, 'el estado vacío también ofrece definir la meta');
});
