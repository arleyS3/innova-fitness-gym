# Migraciones de Supabase

La migración inicial `20261027000000_initial_profiles_memberships.sql` define perfiles, roles de personal, planes, períodos de membresía, pagos confirmados y el bucket privado de avatares. La migración `20261027000001_restrict_direct_membership_writes.sql` revoca privilegios directos de escritura y conserva solo los permisos necesarios. La migración `20261027000002_classes_reservations_attendance.sql` agrega catálogo y sesiones de clases, reservas transaccionales sujetas a membresía pagada vigente, cancelaciones, asistencias asociadas a reservas y registros separados de acceso al gimnasio. La migración `20261027000003_active_reservation_and_cancel_auth.sql` conserva el historial y permite re-reservar tras cancelar, limita la unicidad a reservas activas y exige identidad para cancelar. La migración `20261027000004_progress_metrics.sql` agrega mediciones privadas en kg, objetivo actual de peso, metas semanales efectivas el siguiente lunes de `America/Lima` y progreso propio con porcentaje mensual de asistencia. La migración incremental `20261027000005_progress_completed_sessions.sql` limita el porcentaje a sesiones finalizadas (`fin <= now()`), sin contar sesiones todavía en curso. La migración `20261103000012_notifications_and_schema_reconciliation.sql` versiona la tabla `notificaciones` con políticas RLS y privilegios acotados, y reconcilia de forma idempotente y sin pérdida de datos el esquema de planes, membresías y pagos. Cada archivo documenta sus reglas de dominio con comentarios en español.

Los cambios funcionales posteriores deben ser migraciones incrementales; no cambies sentencias ejecutables de migraciones aplicadas. Se permiten correcciones exclusivamente editoriales de comentarios, sin reejecutar ni resetear la base.

Para crear una migración nueva:

```bash
pnpm dlx supabase@latest migration new <descriptive-name>
```

Revisá SQL, restricciones y políticas RLS antes de versionar. Ejecutá pruebas con rutas explícitas y `--local`; esta configuración no autoriza aplicar cambios a ningún proyecto remoto.

Consultá el [flujo local de migraciones con Supabase](../../docs/supabase-migrations.md).
