# Panel de gestión: pruebas manuales

Checklist para validar el panel de administración de punta a punta: quién entra, qué ve cada
rol, qué permite la base cuando se apaga una capacidad y cómo se comportan las pantallas que
derivan datos solas. Cada prueba destructiva dice cómo volver al estado inicial.

## Preparación

Necesitás Docker corriendo y la versión de pnpm fijada en el repositorio. Desde la raíz del
proyecto:

```bash
pnpm dlx supabase@latest start
pnpm dlx supabase@latest migration up --local
```

Si la base local quedó de una versión anterior y las migraciones no aplican, reconstruila con
`pnpm dlx supabase@latest db reset --local`. Ese comando **borra la base local** y la vuelve a
crear desde el historial: usalo solo en una base descartable.

Cargá las cuentas de demostración con la cadena de conexión que imprime el CLI:

```bash
pnpm dlx supabase@latest status -o env
eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
psql "$DB_URL" -f supabase/seed-personal-demo.sql
```

El nombre de la variable lo imprime `status -o env`; si no aparece `DB_URL`, copiá la cadena de
conexión que muestra `pnpm dlx supabase@latest status`. El archivo es aditivo: se puede repetir
sin duplicar cuentas. Necesitás `psql` instalado; si no lo tenés, pegá el contenido de
`supabase/seed-personal-demo.sql` en el SQL Editor de Supabase Studio. El detalle de las cuentas
está en [docs/personal-y-roles.md](./personal-y-roles.md).

Apuntá la app web a la instancia local en `.env.local`, como explica
[docs/supabase-migrations.md](./supabase-migrations.md), y arrancala:

```bash
pnpm start --web
```

Abrí dos sesiones en navegadores distintos, o una normal y otra de incógnito, para tener
administración y recepción al mismo tiempo:

| Correo                           | Contraseña    | Rol     |
| -------------------------------- | ------------- | ------- |
| `innova.admin.demo@gmail.com`    | `Innova2026!` | `admin` |
| `innova.personal.demo@gmail.com` | `Innova2026!` | `staff` |

Estado de partida: cuatro roles, trece capacidades y la semilla aplicada. Para comprobarlo:

```sql
select rol, count(*) as capacidades
from public.rol_capacidad
group by rol
order by rol;
```

Esperado: `admin` con 13 y `staff` con 4. `coach` y `socio` no aparecen porque no tienen
ninguna: el coach trabaja en `/mi-clase`, que no se abre por capacidad de panel.

## Smoke automático

Con la pila local levantada y las cuentas de demostración aplicadas:

```bash
eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
node --experimental-strip-types scripts/smoke-permisos.mjs
```

El script ejercita la capa de datos con la sesión real de `innova.admin.demo@gmail.com`, así que
prueba RLS, triggers y claves foráneas, no solo el cliente. Se niega a correr contra una URL que
no sea `http://127.0.0.1` o `http://localhost`.

Esperado: veintidós líneas `ok N — …` y al final:

```text
Smoke test de permisos: 22 comprobaciones en verde.
```

Qué toca y cómo se limpia:

- Crea el rol temporal `smoke_temporal`, le copia las capacidades de recepción, lo apaga y lo
  vuelve a encender, comprueba que el servidor rechaza una capacidad exclusiva y que no se puede
  renombrar ni borrar un rol de sistema, y lo elimina al final.
- Agrega el rol `coach` a la cuenta de recepción, guarda una ficha, la lee, quita el rol y
  comprueba que la ficha sigue; después deja la ficha como estaba.
- Si el script se corta a la mitad, limpiá el rol temporal a mano:

```sql
delete from public.roles where id = 'smoke_temporal';
```

## Pruebas manuales

### 1. Entrar como administración y ver el panel

**Qué se hace:** iniciá sesión con `innova.admin.demo@gmail.com` y mirá la barra lateral.

**Esperado:**

- La ruta inicial es `/administracion/hoy`.
- La barra lateral muestra Hoy, Membresías, Clases, Agenda, Equipo, Roles y permisos y Reportes.
- La pantalla se titula «Hoy en Innova»: la banda de cifras arriba, y debajo los bloques «Cola de
  hoy» y «Clases de hoy».

**Restaurar:** nada, la prueba no escribe.

### 2. Entrar como recepción y comprobar que no ve Equipo ni Roles y permisos

**Qué se hace:** en la ventana de incógnito, iniciá sesión con
`innova.personal.demo@gmail.com`. Después escribí a mano `/administracion/equipo` en la barra de
direcciones.

**Esperado:**

- La ruta inicial es `/administracion/hoy` y la barra lateral muestra solo Hoy, Membresías, Clases
  y Agenda.
- La ruta `/administracion/equipo` no llega a la pantalla: el panel muestra «Acceso restringido»
  con el aviso «Tu rol no habilita este módulo» y vuelve a Hoy. El servidor sigue siendo la
  frontera aunque la guarda se saltee: `listar_personas()` responde «Permiso para gestionar el
  equipo requerido».

**Restaurar:** nada, la prueba no escribe.

### 3. Crear un rol copiando recepción y ver la vista previa de módulos

**Qué se hace:** como administración, abrí `/administracion/permisos`, pulsá «+ Nuevo rol»,
escribí el nombre `Supervisión`, elegí Recepción en «Arranca con los permisos de» y pulsá «Crear
rol». Después elegí «Supervisión» en la columna de roles.

**Esperado:**

- La cabecera pasa a «5 roles · 13 capacidades».
- La lista muestra Supervisión con `0 personas` y la marca `Editable`.
- La matriz repite las cuatro capacidades de recepción encendidas y las demás apagadas.
- El bloque «Con estas capacidades ve» muestra encendidos Hoy, Membresías, Clases y Agenda, y
  atenuados Equipo, Roles y permisos y Reportes.

**Restaurar:** con Supervisión elegido, pulsá «Eliminar». No pide confirmación y el rol no tiene
personas, así que desaparece.

### 4. Apagar `cobrar_membresia` a recepción y comprobar que Membresías desaparece

**Qué se hace:** como administración, en `/administracion/permisos` elegí Recepción y apagá el
interruptor «Cobrar una membresía». Después, en la ventana de recepción, recargá la página.

**Esperado:**

- Membresías desaparece de la barra lateral: el panel pregunta a la base por las capacidades de la
  sesión (`mis_capacidades()`), no por una copia local de la semilla.
- Si se escribe `/administracion/membresias` a mano, el panel muestra «Acceso restringido» con el
  aviso «Tu rol no habilita este módulo» y vuelve a Hoy.
- Los planes se siguen leyendo: la escritura de precios exige `editar_catalogo`, la lectura no.

La base mantiene su propia guarda: `listar_socios_membresia()` exige `cobrar_membresia` y
responde «Permiso para cobrar membresías requerido».

En administración, este cambio deja su fila en el historial:

```sql
select rol, capacidad, accion, actor, momento
from public.permisos_historial
where rol = 'staff'
order by momento desc
limit 5;
```

Esperado: la última fila dice `revocado` para `cobrar_membresia`.

**Restaurar:** volvé a encender «Cobrar una membresía» en Recepción. En recepción, recargá: Membresías
vuelve a la barra lateral y la lista de socios carga. La prueba deja además una fila
`otorgado` en el historial, que es el registro esperado.

### 5. Intentar quitar el último administrador

**Qué se hace:** como administración, abrí `/administracion/equipo`, elegí a Andrés Cabrera y
pulsá el chip «Administración», que está encendido, para quitarlo.

**Esperado:**

- El chip sigue encendido y la lista no cambia.
- El mensaje del servidor, «No se puede quitar el último administrador», aparece en el bloque de
  error de arriba y también como aviso debajo del detalle de la persona.
- La guarda es solo para `admin`: quitar el rol `Coach` a otra persona sigue funcionando, como en
  la prueba 7.

**Restaurar:** nada, la operación se rechaza sin escribir.

### 6. Asignar el rol de coach a una persona y comprobar que aparece la ficha

**Qué se hace:** en `/administracion/equipo`, elegí a Marisol Quispe y pulsá el chip `Coach`.
Completá Especialidad con `Prueba manual`, un teléfono cualquiera y pulsá «Guardar ficha».

**Esperado:**

- La fila de la lista pasa a mostrar los chips `Recepción` y `Coach`.
- Aparece el bloque «Ficha de coach» con la nota «Aparece porque tiene el rol. Quitar el rol no
  borra la ficha.» y los campos Especialidad, Teléfono, «Dicta clases» y «Guardar ficha».
- Al guardar, el aviso dice «Ficha guardada».

**Restaurar:** no hace falta todavía: la prueba 7 sigue con la misma persona y limpia al final.

### 7. Quitar el rol y comprobar que la ficha sigue

**Qué se hace:** con Marisol Quispe elegida, pulsá otra vez el chip `Coach` para quitarlo y
después volvé a pulsarlo para asignarlo de nuevo.

**Esperado:**

- Al quitar el rol, la ficha desaparece y en su lugar aparece «Sin el rol de coach no hay ficha:
  los datos de la persona viven en su cuenta y los edita la propia persona desde la app.»
- Al volver a asignar `Coach`, la ficha reaparece con la especialidad «Prueba manual» intacta: el
  anexo sobrevivió a la baja del rol.

**Restaurar:** con `Coach` puesto, borrá Especialidad y Teléfono, pulsá «Guardar ficha» y después
quitá el chip `Coach` para que Marisol quede solo con `Recepción`, su estado de partida. La fila
de `coaches` queda vacía pero existe, y la agenda la lista como instructor; para dejarla
exactamente como al principio, borrala:

```sql
-- Quita la ficha de prueba de la cuenta de recepción de demostración.
delete from public.coaches
where user_id = (select id from auth.users where email = 'innova.personal.demo@gmail.com');
```

### 8. Crear una clase sin escribir código y verificar que el código se generó

**Qué se hace:** como administración, abrí `/administracion/clases`, pulsá «Nueva clase»,
escribí el nombre `Cross funcional`, elegí la intensidad `Alta` y pulsá «Guardar cambios». No
hay campo de código en el formulario.

**Esperado:**

- El campo Calorías muestra `450` con la nota `calculado`, y cambia a 250 o 350 al elegir baja o
  media.
- Al guardar aparece el aviso «Cross funcional guardada» y la fila entra en la tabla como
  `Activa`, intensidad `Alta` y `450 kcal`.
- La consulta confirma el código derivado:

```sql
select nombre, codigo, kcal_estimadas
from public.clases
where nombre in ('Cross funcional', 'Cross funcional PM');
```

Esperado: una fila con `codigo` = `CROSS-FUNCIONAL` y `450` calorías.

- Al editar la clase y cambiar el nombre a `Cross funcional PM`, el código sigue siendo
  `CROSS-FUNCIONAL`: se conserva el que la clase ya tenía.

**Restaurar:** borrá las clases de prueba:

```sql
delete from public.clases
where nombre in ('Cross funcional', 'Cross funcional PM');
```

Si usaste esa clase en una sesión, borrá primero esas sesiones desde la agenda con «Cancelar»; la
clase no se puede eliminar mientras tenga sesiones.

### 9. Programar una sesión repetida y comprobar la vista previa

Hacela como administración: el selector de instructor se llena con `listar_coaches()`, que exige
`gestionar_equipo`, y recepción no tiene esa capacidad en la semilla.

**Qué se hace:** abrí `/administracion/agenda` y pulsá «Programar»: el alta se abre en su propia
pantalla, `/administracion/agenda-nueva`. Completá clase, instructor, sala, fecha, hora, duración
y cupo. Elegí los días lunes, miércoles y viernes y poné en «Hasta» —el campo de fecha del
sistema— una fecha dos semanas posterior. No confirmes todavía.

**Esperado:**

- La vista previa dice «Se van a crear N sesiones», con N igual a la cantidad de lunes,
  miércoles y viernes entre la fecha inicial y el corte, ambas inclusive.
- Debajo lista las cuatro primeras fechas con día, fecha y hora; si la serie es más larga, agrega
  «y N más hasta <fecha>».
- Sin días elegidos, el formulario muestra «Sin días elegidos se crea una sola sesión» y la vista
  previa dice «Se va a crear 1 sesión».
- Mientras la serie tenga días elegidos y el corte vacío, la vista previa no anuncia ninguna
  cuenta: falta el dato con el que se cuenta la serie.
- Si el corte cae en un día elegido, esa última sesión entra en la cuenta y en la lista.
- Si confirmás, el aviso dice «Sesión creada» o «N sesiones creadas» y volvés a la agenda, en la
  misma semana que estabas mirando, con las sesiones agrupadas por día.

**Restaurar:** descartá el formulario con el ícono de cerrar y no se crea nada. Si confirmaste,
cancelá cada sesión de la serie con «Cancelar sesión» en la agenda: administración tiene
`cancelar_sesion`.

## Restaurar todo

Cada prueba deja su propio estado limpio. Si algo quedó a medias, volvé a aplicar el seed (es
idempotente) y borrá los roles de prueba que hayas creado desde el panel:

```bash
eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
psql "$DB_URL" -f supabase/seed-personal-demo.sql
```

```sql
delete from public.roles where id not in ('admin', 'staff', 'coach', 'socio');
```

Un rol con personas asignadas no se puede eliminar: quitalas primero desde **Equipo**.

La última salida es reconstruir la base local, que borra todo lo que no esté en las migraciones:

```bash
pnpm dlx supabase@latest db reset --local
```

Después de un reset hay que volver a sembrar las cuentas de demostración. No uses `db reset`
contra la base compartida ni contra producción.

## Si algo falla

- El rechazo del servidor aparece siempre en pantalla, con el mensaje de la base; si no lo ves,
  recargá la pantalla para descartar una consulta vieja en caché.
- Los cambios de permisos quedan en `public.permisos_historial` con su actor y su momento: es la
  primera consulta para saber si el interruptor llegó a la base.
- Las pruebas automáticas de la base están en `supabase/tests/` y se ejecutan con
  `pnpm dlx supabase@latest test db`; el detalle está en
  [docs/supabase-migrations.md](./supabase-migrations.md).

### Alta de una cuenta desde el panel

1. Entrá como administración y abrí **Equipo**.
2. Pulsá **+ Nueva cuenta**, escribí un nombre y mirá cómo el correo se arma solo.
3. Dejá la contraseña generada (o pulsá **Generar** para otra) y elegí el rol de coach.
4. Completá especialidad y teléfono, y pulsá **Crear cuenta**.
   **Esperado:** el modal se cierra con «Cuenta creada: …», la persona aparece en la lista con sus roles y su ficha, y la contraseña mostrada sirve para entrar.
5. Elegí solo el rol de recepción en otra alta y comprobá que los campos de coach desaparecen.

**Restaurar:** borrá la cuenta de prueba desde el SQL Editor (`delete from auth.users where email = '<correo>';`), que arrastra perfil, roles y ficha.

## Alta de cuentas (Edge Function)

La función se despliega con `verify_jwt: false` **a propósito**: con la verificación del gateway
activa, el navegador no puede completar el preflight CORS y el alta falla antes de llegar a la
función. La función valida la sesión y el permiso por su cuenta con `quien_soy()`, que devuelve
la cuenta y sus capacidades a partir del JWT.

> La cuenta `innova.socia.demo@gmail.com` tenía una contraseña distinta de la documentada; se
> restableció a `Innova2026!` en el hospedado el 25 de noviembre de 2026 y ya inicia sesión.

### Que la app del socio lea la base y no mocks

Se verificó contra el hospedado: una sesión creada en `sesiones_clase` apareció en la app del
socio (`SALA PROPAGACIÓN · CROSS TRAINING · 19:00-20:00`, con coach y cupos) y desapareció al
borrarla. El plan y los días restantes de la membresía salen de `membresias`. Sin sesión
iniciada, la app no muestra clases: no hay datos locales que dibujen la pantalla.

La función está desplegada en el proyecto hospedado. Contra el hospedado solo se comprobaron los rechazos: sin cabecera y con la clave publicable sin sesión, ambas responden 401. El alta real conviene probarla primero en local con el smoke de abajo.

La función `crear-cuenta` existe en `supabase/functions/crear-cuenta/` y se prueba en local sin desplegar nada:

```bash
pnpm dlx supabase@latest functions serve crear-cuenta --no-verify-jwt &
eval "$(pnpm dlx supabase@latest status -o env | sed 's/^/export /')"
SUPABASE_ANON_KEY="$ANON_KEY" SUPABASE_URL="$API_URL" \
  node --experimental-strip-types scripts/smoke-alta-cuenta.mjs
```

Esperado: once comprobaciones en verde, incluidos los rechazos sin sesión (401), desde recepción (403), nombre corto (400), rol inexistente (400), rol de socio (400) y correo repetido (409). El script imprime la sentencia para borrar la cuenta de prueba.

## Esqueletos en la app del socio

Las once cargas de contenido de las pantallas del socio usan `Esqueleto` (filas con la altura
del contenido real y etiqueta accesible), igual que el panel. Quedan ocho `ActivityIndicator`
que son **estado de una acción** y no carga de contenido: reservar, cancelar, marcar asistencia,
registrar ingreso y esperar el permiso de cámara. Un esqueleto ahí prometería contenido que no
va a aparecer.

## Datos de prueba realistas en el hospedado

Sembrados el 25 de noviembre de 2026 para probar el panel sin inventar nada:

| Qué             | Detalle                                                                                |
| --------------- | -------------------------------------------------------------------------------------- |
| Clases          | Fuerza Total (alta, 430 kcal), HIIT (alta, 480), Movilidad y Estiramiento (suave, 160) |
| Sesiones        | siete, repartidas en los próximos tres días en Sala A, Sala B y Estudio 2              |
| Socia de prueba | `lucia.ferrer@innovafitness.pe` · contraseña `Innova2026!`                             |
| Su membresía    | Plan Pro Mensual, S/ 149, del 24/11 al 24/12, con su pago                              |
| Su app          | una reserva en Fuerza Total y un aviso de bienvenida                                   |

**Cobro y renovación:** `registrar_membresia_y_pago` cobra a un socio sin membresía o renueva
desde el día siguiente al período vigente; nunca solapa. Los guiones `scripts/smoke-cobro.mjs`
y `scripts/smoke-crud-admin.mjs` verifican esto contra el proyecto configurado y se niegan a
correr contra otro host.

**Para borrar los datos de prueba** (el socio se borra con sus membresías, pagos y reservas):

```sql
delete from auth.users where email = 'lucia.ferrer@innovafitness.pe';
delete from public.clases where codigo in ('FUERZA', 'HIIT', 'MOVILIDAD');
```
