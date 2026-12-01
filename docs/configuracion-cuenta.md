# Configuración de cuenta

Configuración de cuenta es la pantalla del socio para editar sus datos personales y elegir qué
avisos internos quiere recibir. Vive en la app del socio, no en el panel: el panel no edita los
datos de nadie.

## Cómo se llega

Se abre desde **Perfil › Configuración de cuenta** y también por la ruta `/configuracion-cuenta`.
La ruta está en `src/app/(socio)/configuracion-cuenta.tsx`: al cancelar vuelve por el historial y,
si no hay a dónde volver —enlace directo o recarga en web—, regresa a Perfil.

## Datos personales

Los cinco campos editables son columnas de `public.profiles`:

| Campo              | Regla                                                                    |
| ------------------ | ------------------------------------------------------------------------ |
| `nombre_visible`   | Obligatorio, hasta 120 caracteres.                                       |
| `telefono`         | Opcional; admite el `+` de país, espacios, paréntesis y guiones.         |
| `fecha_nacimiento` | Opcional, en `aaaa-mm-dd` y nunca futura: se compara con el día de Lima. |
| `objetivo_peso`    | Opcional: `bajar`, `subir` o `mantener`.                                 |
| `talla_cm`         | Opcional, entero entre 100 y 250.                                        |

El correo de acceso no se edita acá: la pantalla lo muestra y aclara que se administra desde la
cuenta.

La validación se hace dos veces. En el cliente, `validarDatosPersonales` marca el error junto a
cada campo antes de enviar nada; en la base, `public.actualizar_datos_personales(...)` vuelve a
validar cada valor y escribe solo la fila de `auth.uid()`, sin recibir el identificador como
parámetro. Sus mensajes —«El nombre visible es obligatorio», «El teléfono no tiene un formato
válido», «La fecha de nacimiento no puede estar en el futuro», «El objetivo de peso debe ser
bajar, subir o mantener», «La talla debe estar entre 100 y 250 cm»— se muestran tal cual.

Guardar hace dos escrituras, en ese orden: primero los datos personales y después las
preferencias de aviso. Si la segunda falla, el mensaje avisa que los datos ya quedaron guardados
para que nadie vuelva a escribirlos. Al terminar, la consulta del perfil se invalida y **Perfil**
muestra el nombre nuevo. Cancelar descarta lo escrito y deja a la vista los valores guardados, así
que una edición abandonada o un guardado fallido no dejan datos a medio camino.

## Avisos internos

Hay un interruptor por tipo de aviso: `membresia`, `pago`, `clase`, `general` y `promocion`, la
misma lista que aceptan `public.notificaciones.tipo` y `public.preferencia_aviso.tipo`. La
decisión vive en `public.preferencia_aviso`, una fila por cuenta y tipo, con políticas que
limitan lectura y escritura a las filas de quien llama.

- **Sin fila significa activo.** Una cuenta que nunca abrió esta pantalla recibe todos los
  avisos, así que no hace falta sembrar cinco filas por persona.
- Apagar un aviso guarda `activo = false` con un `upsert` sobre `(user_id, tipo)`; no borra la
  fila, porque la tabla no tiene política de borrado.
- La lista de **Notificaciones** filtra los tipos apagados al leerla.

### Límite del MVP

Las preferencias filtran lo que la cuenta ve: el servidor sigue generando el aviso y no hay push,
SMS ni correo. Si la lectura de las preferencias falla, la lista se muestra completa en lugar de
vaciarse por un error de red.

## Invariantes

- La cuenta solo lee y escribe lo suyo: las políticas de `profiles` y `preferencia_aviso` filtran
  por `auth.uid()` y la función de guardado no recibe el identificador de la cuenta.
- Los campos que no están en la tabla de arriba no se editan desde esta pantalla: el avatar se
  cambia desde Perfil, y la contraseña y el correo se administran desde la cuenta y Supabase.
- Ningún cambio de acá toca membresías, pagos, reservas ni asistencias.
