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
