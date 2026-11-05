# Datos de demostración del inicio

`supabase/seed-inicio-demo.sql` siembra el escenario que muestra el frame `28:986`
de Inicio: membresía vigente, asistencias del mes, racha semanal, dos reservas de
la semana y una próxima clase con instructor y sala.

Es un script **aditivo e idempotente**: no borra ni sobrescribe filas existentes y
los identificadores se derivan de `(clase, fecha)` y `(sesión, persona)`, así que
ejecutarlo dos veces no duplica datos. Está pensado para desarrollo y staging;
nunca para producción.

## Qué crea

- Cuenta ficticia `innova.instructor.demo@gmail.com` (persona instructora "Diego
  Salazar", rol `staff`) y su identidad de acceso.
- Clases `CROSS`, `YOGA`, `SPINNING` y `FUNCIONAL`, si no existen, con su intensidad
  (`alta`, `media`, `baja`) y calorías estimadas para la tarjeta del catálogo.
- Seis sesiones semanales hacia atrás y diez sesiones diarias recientes, todas con
  asistencia, y tres sesiones futuras. Las sesiones futuras llevan `sala`.
- Reservas y asistencias de la cuenta `innova.socia.demo@gmail.com`: las dos
  próximas sesiones quedan reservadas y todas las sesiones ya dictadas quedan
  asistidas.

Las sesiones se calculan respecto de `now()` en America/Lima, así que cada corrida
mantiene la próxima clase en el futuro.

## Cómo se aplica

Con el MCP de Supabase sobre el proyecto de prueba (`execute_sql`), o con una
conexión directa:

```bash
psql "$DATABASE_URL" -f supabase/seed-inicio-demo.sql
```

La migración que necesita el script (`sala` en `sesiones_clase` y la función
`detalle_sesion_clase`) es `20261103000013_sesiones_sala_detalle.sql` y debe estar
aplicada antes.

## Qué no hace

- No crea membresías ni pagos: la cuenta socia de demostración ya tiene una
  membresía vigente. Si no la tuviera, hay que registrarla con
  `registrar_membresia_y_pago` o con el flujo de personal.
- No registra asistencias por la RPC `registrar_asistencia_clase` (que exige
  personal autorizado y una reserva vigente): inserta las filas como rol de
  servicio, igual que el resto del seed.
- No modifica sesiones existentes de otras personas instructoras.
