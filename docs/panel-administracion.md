# Panel de administración

El panel vive dentro del mismo proyecto Expo y se abre en el navegador (`pnpm start --web`).
Comparte cliente de Supabase, tema y componentes con la app del socio; no es un proyecto
aparte.

## Quién entra

En web, el panel es el armazón del personal: la ruta inicial manda al panel a las cuentas con rol
`admin` o `staff`, y la barra lateral muestra solo los módulos que el rol puede abrir (Coaches
queda para `admin`). Un coach entra a `/mi-clase` y un socio a sus pestañas; en móvil la cuenta
administradora sigue entrando a las pestañas del socio: el panel no reemplaza la app del socio.

Cuentas con rol `admin` o `staff` en `public.roles_personal`. La guarda del cliente muestra
«Acceso restringido» y vuelve al inicio para cualquier otro rol, y el servidor vuelve a exigir
el rol en cada escritura: ocultar la pantalla no es la frontera de seguridad.

| Rol     | Clases | Planes | Agenda | Cobrar membresía | Escanear ingreso |
| ------- | ------ | ------ | ------ | ---------------- | ---------------- |
| `admin` | edita  | edita  | edita  | sí               | sí               |
| `staff` | lee    | lee    | lee    | sí               | sí               |

Recepción conserva el cobro porque es una operación de mostrador; lo que no puede es cambiar
el catálogo.

## Inicio de sesión en web

El acceso de escritorio usa una composición en dos columnas con el mismo formulario de la app
—validación, Google y recuperación de contraseña— resuelta en `iniciar-sesion.web.tsx`. La
pantalla móvil no se modifica.

Después de entrar, la ruta inicial decide el destino:

| Plataforma | Cuenta            | Destino                  |
| ---------- | ----------------- | ------------------------ |
| Web        | `admin` o `staff` | `/administracion/clases` |
| Web        | `coach`           | `/mi-clase`              |
| Web        | socio             | Pestañas del socio       |
| Móvil      | `admin` o `staff` | `/recepcion` (escaneo)   |
| Móvil      | `coach`           | `/mi-clase`              |
| Móvil      | socio             | Pestañas del socio       |

## Rutas

| Ruta                         | Pantalla                             |
| ---------------------------- | ------------------------------------ |
| `/administracion/clases`     | Catálogo de clases                   |
| `/administracion/membresias` | Planes, socios y cobro de membresías |
| `/administracion/coaches`    | Alta y listado de coaches            |

## Clases

- Lista el catálogo completo, incluidas las clases inactivas, ordenado por nombre.
- Crear y editar comparten formulario.
- La validación local replica las restricciones de la base: código de 3 a 24 caracteres con
  letras, números y guiones; nombre de 3 a 80; descripción hasta 240; intensidad `baja`,
  `media` o `alta`; calorías entre 50 y 2000.
- La **portada** se sube desde el formulario al bucket público `portadas-clases` y se guarda
  en `clases.imagen_url`. La app de socio la usa en la tarjeta y en el detalle; si la clase no
  tiene portada cargada, cae a la foto incluida en la app para las clases conocidas.

## Agenda

- Lista las próximas sesiones agrupadas por día, con hora, clase, sala, instructor y cupo.
- Cada sesión se puede **editar** (cupo, sala e instructor) o **cancelar**. Cancelar exige
  confirmación y se bloquea si la sesión ya tiene reservas: primero hay que avisar a los socios.
- «Nueva sesión» pide clase, instructor, sala, fecha, hora, duración y cupo.
- La **repetición** genera una sesión por cada día elegido entre la fecha inicial y el corte,
  ambas inclusive, con un tope de 60 sesiones. Sin días elegidos se crea una sola.
- El instructor debe tener ficha en `coaches`: se crea desde **Coaches**. Una cuenta de Auth
  sin ficha no aparece en el selector.
- La hora se interpreta en la zona del navegador y se guarda en UTC. Con el equipo trabajando
  en Lima no hay corrimiento, pero conviene tenerlo presente si alguien administra desde otra
  zona.

## Coaches

- Lista el equipo con especialidad, correo y estado. Al tocar una fila se edita la ficha: especialidad, teléfono y si sigue dictando clases.
- «Nuevo coach» crea la cuenta, el rol `coach` y la ficha en una sola operación.
- La creación pasa por la función `crear-coach`, porque crear cuentas exige `service_role`
  y esa clave nunca puede estar en el cliente. La función comprueba con el token de quien
  llama que sea administrador, y solo entonces usa privilegios elevados. Si falla el rol o la
  ficha, deshace el alta completa para no dejar cuentas huérfanas.

## Membresías

### Planes

Precio en soles con hasta dos decimales, período de 1 a 36 meses y beneficios escritos uno por
línea (hasta 10, de 120 caracteres cada uno). La moneda la fija el servidor en `PEN`.

El **código del plan se genera desde el nombre**: se quitan los acentos, se pasa a mayúsculas y
los separadores se vuelven guiones (`Plan Pro Mensual` → `PLAN-PRO-MENSUAL`). No se escribe a
mano, así el catálogo queda consistente entre planes.

### Socios

La lista sale de `public.listar_socios_membresia()`, una función del servidor que exige el rol
`admin` y devuelve solo lo necesario: nombre visible, plan, estado y último día cubierto.

Los socios que nunca tuvieron una membresía aparecen como `sin membresía`, así se les puede
cobrar la primera. El personal (`admin` y `staff`) queda fuera del listado.

### Cobro

El cobro usa `public.registrar_membresia_y_pago(...)`, que en una sola transacción:

1. Verifica que el monto cubra el precio total del plan.
2. Calcula el inicio desde el último día cubierto, o desde hoy si no tiene membresía.
3. Inserta la membresía y el pago, con la referencia y el método elegidos.
4. Toma un bloqueo por socio para que dos cobros simultáneos no se solapen.

Métodos aceptados por la base: `efectivo`, `transferencia`, `tarjeta`, `otro`.

El panel no escribe montos a mano: el total sale del plan elegido, así no hay forma de cobrar
menos que el precio sin que el servidor lo rechace.

## Probar el panel

```bash
pnpm start --web
```

Usá `innova.admin.demo@gmail.com` / `Innova2026!` y abrí `/administracion/clases` o
`/administracion/membresias`. Las cuentas están descritas en
[docs/personal-y-roles.md](./personal-y-roles.md).

## Límites actuales

- La repetición no excluye feriados: si el gimnasio cierra un día, hay que cancelar esa sesión a mano.
- La ficha del coach se edita desde el panel, pero la contraseña y el correo se administran en Supabase.
- No hay edición de datos del socio desde el panel: nombres y contactos viven en su perfil.
