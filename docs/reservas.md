# Reservas de clases

La app consulta solo las filas de `reservas_clase` del socio autenticado y
respeta las políticas RLS. Las acciones de reservar y cancelar se ejecutan
exclusivamente mediante `reservar_clase(p_sesion_id)` y
`cancelar_reserva(p_reserva_id)`; el cliente no inserta, actualiza ni elimina
reservas. Tras una operación exitosa se invalidan las consultas propias de
reservas, el catálogo de sesiones y el resumen de progreso.

El cliente no consulta reservas de otros socios ni calcula cupos disponibles.
El catálogo muestra únicamente el cupo máximo configurado para la sesión; la
RPC valida la disponibilidad global al reservar.

## Cancelación

La migración `20261027000002_classes_reservations_attendance.sql` define
inicialmente `horas_cancelacion_temprana` en 12 horas y la migración
`20261027000003_active_reservation_and_cancel_auth.sql` conserva ese valor al
crear una reserva. La cancelación compara el inicio de la sesión con el plazo
guardado en esa reserva. La pantalla no impone ni asume el límite de dos o doce
horas; la RPC clasifica el resultado y conserva el historial.

Este entorno no tiene conexión/configuración local para consultar el valor real
actual de `configuracion_gimnasio` o reservas ya creadas, por lo que no se
afirma que el valor remoto continúe en 12 horas. La cancelación no se bloquea
en el cliente y queda bajo la decisión del backend.

La herramienta MCP de Figma requiere autenticación no disponible en esta
sesión. Se reutilizan el tema, `Boton`, `TarjetaSesionClase`, la navegación y
los patrones de estado presentes en el proyecto; no se pudo validar el frame
visual específico de Mis clases ni los diálogos de reserva/cancelación.

## Uso en el inicio

La sección **TU PRÓXIMA CLASE** reutiliza la misma consulta de reservas propias:
elige la reserva vigente (`estado = 'reservada'`) con hora de inicio futura más
cercana y la muestra con día, hora, clase, persona instructora y sala. La cifra
"clases reservadas esta semana" cuenta las reservas vigentes dentro de la semana
de America/Lima (lunes a domingo).

La sala se guarda en `sesiones_clase.sala` (migración
`20261103000013_sesiones_sala_detalle.sql`). El nombre de la persona instructora
se lee con la función `public.detalle_sesion_clase(p_sesion_id)`: `profiles` sólo
es legible por su titular (`profiles_select_own`), así que la función devuelve
únicamente el nombre visible y la sala de una sesión de una clase activa. La app
no consulta `profiles` de terceros ni recibe el avatar ni el correo del personal.

## Reserva desde el catálogo

La tarjeta del catálogo **Clases** reserva en el lugar: ejecuta la misma RPC
`reservar_clase(p_sesion_id)` que el detalle, muestra la confirmación y marca la
tarjeta como reservada. El detalle sigue disponible al tocar la tarjeta, pero ya
no es obligatorio pasar por él para reservar.

El catálogo muestra el cupo máximo configurado de cada sesión, no las plazas
libres: RLS no expone las reservas de otras personas, así que la app no puede
afirmar cuántas quedan. La RPC valida la disponibilidad global al reservar y la
pantalla traduce el rechazo con `mensajeErrorReserva`.

El instructor y la sala de toda la lista se leen en una sola llamada a
`public.detalles_sesiones_clase(uuid[])`, que devuelve únicamente el nombre
visible y la sala de las sesiones de clases activas.

## Detalle de la clase

El detalle muestra fecha, horario con duración, sala, entrenador y cupos. La sala y
el nombre visible del instructor llegan de `detalles_sesiones_clase(uuid[])`, la
misma función acotada que usa el catálogo; los cupos siguen siendo el máximo
configurado y no plazas libres.

La barra inferior fija reserva con la misma RPC del catálogo. Si la persona ya
tiene una reserva vigente para la sesión, la barra queda en `YA RESERVADA` y no
dispara otra reserva. El botón de compartir usa el menú del sistema con el nombre
de la clase, la fecha y el horario.

## Confirmación de la reserva

Cuando la RPC de reserva responde con éxito, el catálogo y el detalle navegan a
`reserva-confirmada` en lugar de mostrar un diálogo. La pantalla del frame
`89:3313` arma el ticket con datos reales: clase, día y horario en America/Lima,
sala e instructor (`detalles_sesiones_clase`) y el primer nombre del titular.

El plazo de cancelación sale de `configuracion_gimnasio.horas_cancelacion_temprana`;
si el gimnasio no lo expone, la pantalla no inventa un plazo y remite a la
política del gimnasio. El botón **Agregar al calendario** usa `expo-calendar`:
pide permiso, elige el primer calendario editable y crea el evento; si el permiso
se niega o el dispositivo no tiene calendario, explica el motivo sin romper el
flujo. **Ver mis clases** abre el historial de reservas.

## Cancelar una reserva

En **Mis clases**, cada reserva próxima tiene la acción `Cancelar reserva`, que abre
el diálogo modal del sistema visual con la clase, la fecha larga, el horario, la
sala y la persona instructora (estos dos últimos desde `detalles_sesiones_clase`).
Confirmar ejecuta `cancelar_reserva(p_reserva_id)`; el backend clasifica la
cancelación según el plazo guardado en la reserva y conserva el historial. La
lista se refresca por la invalidación de la mutación y el resultado se informa con
el mismo modal.

Los avisos de la app (éxito, error, permisos y solicitudes) usan ese mismo
componente en lugar de los `Alert` del sistema.

## Pantalla Mis clases

El frame `108:93` organiza las reservas en dos vistas (`Próximas` e `Historial`) con
una tarjeta por reserva: portada de la clase, estado, fecha y horario, sala y
entrenador (por lote con `detalles_sesiones_clase`), recordatorio de llegada, y las
acciones `Ver detalle`, `Calendario` y `Cancelar`.

La nota inferior calcula el límite de cancelación sin cargo como
`inicio - horas_cancelacion_temprana` y lo muestra en America/Lima. El botón de
calendario usa el módulo `src/features/reservas/calendar/agregarClaseAlCalendario.ts`,
que pide permiso, elige un calendario editable y devuelve un resultado tipado
(`agregado`, `sin-permiso`, `sin-calendario`, `no-disponible`) que la pantalla
informa con el diálogo modal.
