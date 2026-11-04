# Historial de asistencias

La app consulta `asistencias_clase` y sus relaciones con `reservas_clase`,
`sesiones_clase` y `clases`. La consulta exige un usuario autenticado, filtra
por su `user_id` y queda además protegida por las políticas RLS existentes.
Solo las filas de asistencia registradas aparecen en el historial; reservas
futuras o canceladas no se presentan como asistencia.

El socio no puede marcar su propia asistencia: la app no ejecuta
`registrar_asistencia_clase` ni escribe directamente en las tablas operativas.
Para una prueba integrada, un miembro de personal autorizado debe registrar la
asistencia de una reserva propia del socio mediante el flujo autorizado del
backend. Luego se abre **Asistencias** desde la tarjeta del inicio con la cuenta
de ese socio.

El test `supabase/tests/003_clases_reservas_asistencia.test.sql` crea una
asistencia de prueba desde un usuario de personal y verifica las políticas RLS.
Los fixtures se ejecutan dentro de la transacción del test y no quedan como
datos persistentes para abrir la app. Para ejecutarlo de forma local, inicia
Supabase local y corre:

```bash
pnpm dlx supabase@latest start
pnpm dlx supabase@latest test db supabase/tests/003_clases_reservas_asistencia.test.sql
```

No se deben insertar datos ficticios en producción ni usar una sesión de socio
para registrar asistencias. En este checkout no se detectó una instancia local
de Supabase ni configuración para consultar un entorno de prueba.
