# Propuesta de modelo de datos: perfil, membresías y progreso

- **Estado:** T1 implementa perfil y membresías; T2 implementa clases, reservas, asistencia y accesos separados; T3 implementa mediciones, metas y métricas de progreso.
- **Alcance:** Reglas acordadas y modelo conceptual para Perfil, Membresía, acceso, clases y Progreso.
- **Persistencia:** T1 crea perfil, avatares privados, roles, planes, membresías y pagos; T2 crea clases, sesiones, reservas, asistencias, configuración y accesos; T3 crea progreso privado. Esta tarea aplicó la migración #04 al proyecto remoto autorizado como base de prueba.
- **Fuente:** Reglas acordadas durante la conversación y pantallas Figma indicadas al final.

## Objetivo

Documentar las entidades y reglas de negocio que guían las migraciones de Supabase, sin convertir en requisitos los valores ilustrativos de Figma. T1 implementa perfil, avatares privados, roles, planes, membresías y pagos; T2 implementa clases, reservas, asistencia y accesos; T3 implementa mediciones privadas, metas semanales y métricas de progreso. La identidad se gestiona con Supabase Auth y los datos del gimnasio se protegen con Row Level Security (RLS).

Esta propuesta no autoriza aplicar cambios a un proyecto remoto ni sustituye la revisión del SQL, las políticas RLS y el estado de la base remota.

## Reglas de negocio acordadas

### Perfil

- `auth.users` es la fuente de identidad y correo electrónico.
- `profiles` es la fuente de verdad del nombre visible de la aplicación. El `user_metadata.full_name` existente puede inicializarlo, pero no es la fuente permanente ni otorga permisos.
- El perfil guarda el nombre visible y una referencia a la foto. La foto vive en almacenamiento privado y, hasta que se acuerde otra necesidad, solo la persona titular puede acceder a ella.
- No guardar email duplicado, roles, estado de membresía ni métricas agregadas en `profiles`.

### Planes, membresías y pagos

- Se contempla un catálogo administrado de planes; para la primera etapa se acordó un plan mensual, con moneda PEN. El nombre, precio y beneficios reales todavía no se confirmaron.
- La duración es por mes calendario. Si la fecha de inicio cae en un día que no existe en el mes siguiente, se usa el último día de ese mes.
- Cada período vendido conserva una copia del precio y las condiciones del plan para que los cambios futuros del catálogo no alteren el historial.
- El personal registra manualmente únicamente pagos confirmados. Nunca se almacenan datos de tarjeta.
- Registrar un pago confirmado es el evento que habilita la venta de la membresía. El registro del pago y la creación del período deben ser atómicos para evitar pagos sin período o períodos activados sin pago.
- Una persona tiene como máximo una membresía vigente en un momento dado; el historial se conserva.
- Si se paga una renovación antes del vencimiento actual, el nuevo período comienza al terminar el vigente. El pago queda registrado al momento de recibirlo, sin superponer períodos ni perder días.
- El congelamiento de la membresía queda fuera del alcance inicial, pese a que Figma lo menciona como beneficio posible.
- Los valores `PLAN MENSUAL`, `Pro` y `S/ 79.00` de Figma son ilustrativos, no datos aprobados para producción.

### Clases, reservas y asistencia

- El QR general registra el ingreso al gimnasio en una tabla separada, por personal autorizado y sujeto a membresía pagada vigente; nunca acredita ni genera asistencia a una clase.
- La asistencia a una clase se registra para una reserva y la confirma instructor o personal autorizado; el titular no puede registrarla y debe existir una reserva.
- Cada sesión programada tiene un cupo. La reserva transaccional bloquea la sesión, exige membresía pagada vigente y limita a una reserva activa por persona/sesión; no se contempla lista de espera. Las cancelaciones quedan en el historial y permiten volver a reservar si hay cupo y membresía vigente.
- Una cancelación con al menos el plazo configurado es temprana; con menos horas, tardía. El plazo por gimnasio tiene valor inicial de 12 horas y cada reserva conserva el plazo aplicado.
- La asistencia mensual se calcula como clases asistidas divididas por reservas de clases que ya ocurrieron en el mes calendario actual. Las cancelaciones tempranas se excluyen; las tardías y las reservas sin asistencia confirmada cuentan como no asistencia.
- Si el denominador es cero, la interfaz muestra `0%`.

### Metas y mediciones de progreso

- Cada persona puede configurar su meta semanal de clases; no se fija un valor predeterminado.
- Un cambio de meta rige a partir de la semana siguiente. La semana va de lunes a domingo, usando la zona horaria del gimnasio: `America/Lima`.
- No se calcula ni almacena una racha diaria o semanal en la primera etapa.
- El peso es autodeclarado, se almacena en kilogramos y solo la persona titular puede leer, corregir o borrar sus mediciones.
- La meta de peso es opcional y representa el objetivo actual; no se requiere historial de metas por ahora.
- Las métricas se derivan de reservas, asistencias y mediciones. No guardar porcentajes o valores de muestra de los diseños como datos de perfil.

### Sede

- Por ahora existe una sola sede. La propuesta no agrega una entidad relacional de sedes; la información descriptiva puede ser configuración del gimnasio.

## Modelo conceptual propuesto

El inventario describe responsabilidades y relaciones. T1 implementa `profiles`, `planes_membresia`, `membresias`, `pagos` y `roles_personal`. T2 implementa `clases`, `sesiones_clase`, `reservas_clase`, `asistencias_clase`, `accesos_gimnasio` y `configuracion_gimnasio`. T3 implementa `mediciones_peso`, `metas_peso` y `metas_semanales`; el porcentaje de asistencia se deriva de reservas, sesiones y asistencias.

| Entidad propuesta        | Datos principales                                                                               | Relaciones y propósito                                                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`               | `user_id`, `nombre_visible`, `avatar_path`, marcas de tiempo                                    | `user_id` referencia `auth.users.id`; una fila por persona.                                                                                                |
| `planes_membresia`       | nombre, duración, precio vigente, moneda, beneficios, disponibilidad                            | Catálogo administrado; el precio se expresa en PEN y los datos reales todavía no están definidos.                                                          |
| `membresias`             | persona, plan, inicio y fin, precio/moneda/condiciones vendidos                                 | Conserva un registro por período vendido y mantiene el historial. Un período futuro pagado puede estar en cola mientras la membresía actual sigue vigente. |
| `pagos`                  | membresía, monto, moneda, fecha, método, referencia opcional, persona del staff que lo registró | Representa solo pagos confirmados ingresados por personal autorizado.                                                                                      |
| `sesiones_clase`         | clase, inicio/fin, cupo, persona instructora                                                    | Instancia programada de una clase con capacidad propia.                                                                                                    |
| `reservas_clase`         | sesión, persona, fecha de reserva, estado, fecha de cancelación, regla de cancelación aplicada  | Una reserva activa por persona/sesión; conserva cancelaciones para distinguirlas como tempranas o tardías y permitir un nuevo intento.                     |
| `asistencias_clase`      | reserva, marca temporal, persona del staff que confirma                                         | Confirma asistencia a una reserva; no se crea por el QR general.                                                                                           |
| `accesos_gimnasio`       | persona, persona del personal que registra, fecha/hora y resultado                              | Registro separado de ingreso al gimnasio. No debe persistir el token secreto del QR.                                                                       |
| `mediciones_peso`        | persona, valor en kg, fecha de medición                                                         | Historial privado de mediciones autodeclaradas.                                                                                                            |
| `metas_peso`             | persona, valor objetivo en kg, fecha de actualización                                           | Una meta actual opcional por persona.                                                                                                                      |
| `metas_semanales`        | persona, clases objetivo, fecha desde la que rige                                               | Conserva cambios de objetivo sin modificar semanas anteriores.                                                                                             |
| `configuracion_gimnasio` | zona horaria y plazo configurable de cancelación (12 horas por defecto)                         | Configuración de la única sede y reglas operativas.                                                                                                        |
| `roles_personal`         | persona, rol, vigencia, asignador                                                               | Roles `admin`/`staff` y asignación controlada; nunca por auto-registro.                                                                                    |

### Convención híbrida de nombres

Para mantener la convención híbrida del proyecto, se propone:

- Usar nombres ingleses para la estructura común y de Supabase: `profiles`, `id`, `user_id`, `created_at`, `updated_at`.
- Usar español, sin tildes ni espacios, para las entidades y atributos propios del dominio: `membresias`, `planes_membresia`, `sesiones_clase`, `fecha_inicio`, `monto`.
- No traducir nombres propios de Supabase (`auth.users`, `auth.uid()`) ni convenciones técnicas que deban coincidir con sus APIs.
- Mantener los identificadores consistentes entre SQL, tipos generados y adaptadores; la UI traduce etiquetas para las personas.

## Autorización y RLS por entidad

RLS debe estar habilitado en todas las tablas expuestas a la API. La interfaz no es una frontera de autorización.

| Datos                                      | Persona autenticada                                   | Personal/admin                                      | Escritura confiable                                                                       |
| ------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `profiles`                                 | Leer y actualizar su propia fila                      | Sin acceso adicional definido                       | Alta inicial desde flujo controlado o política de inserción propia con campos limitados   |
| `planes_membresia`                         | Leer planes disponibles                               | Administrar catálogo                                | Cambios sujetos a permisos de staff                                                       |
| `membresias`                               | Leer sus períodos                                     | Registrar y consultar períodos según rol            | Activación y renovación con transacción controlada                                        |
| `pagos`                                    | Leer sus propios pagos                                | Registrar pagos confirmados                         | Nunca insertar o editar pagos desde el cliente de la persona titular                      |
| `reservas_clase`                           | Leer y gestionar sus reservas según reglas            | Consultar; instructor/staff gestiona según permisos | Reserva de cupo en operación atómica del servidor                                         |
| `asistencias_clase`                        | Leer sus propias asistencias                          | Instructor/staff autorizado registra asistencia     | Verificar que exista reserva para esa sesión                                              |
| `accesos_gimnasio`                         | Leer sus propios accesos si el producto lo requiere   | Consulta según rol                                  | Crear desde scanner/backend confiable; no confiar en un cliente móvil para validar acceso |
| `mediciones_peso`, `metas_peso`            | CRUD de sus propios datos                             | Sin acceso por defecto                              | RLS de titular                                                                            |
| `metas_semanales`                          | Leer sus metas y cambiarlas desde la función validada | Sin acceso por defecto                              | La función programa el lunes siguiente en `America/Lima`; no se permite DML directo       |
| `configuracion_gimnasio`, `roles_personal` | Sin escritura                                         | Admin autorizado                                    | Bootstrap del primer admin mediante operación SQL/CLI controlada                          |

La tabla de roles no debe permitir que una persona se otorgue permisos a sí misma. El primer administrador debe asignarse mediante un procedimiento controlado después de que exista su usuario Auth. Las operaciones que requieren privilegios privilegiados deben ejecutarse en un entorno confiable y nunca con `service_role` dentro de la app.

## Consistencia y cálculos

- **Pago y membresía:** insertar el pago confirmado y crear el período correspondiente en una única transacción. No actualizar el catálogo para representar el plan histórico vendido.
- **Renovación anticipada:** calcular el comienzo del próximo período usando el fin del período vigente; impedir solapamientos. La regla exacta de límites de fecha/hora debe fijarse en el SQL y probarse alrededor del fin de mes y cambios de horario.
- **Cupo de clase:** `reservar_clase` bloquea la fila de la sesión antes de comprobar capacidad e insertar, serializando solicitudes concurrentes en PostgreSQL. La prueba funcional cubre cupo lleno; concurrencia real requiere verificación independiente.
- **Asistencia:** una asistencia corresponde como máximo a una reserva. Un registro de asistencia duplicado no debe inflar el numerador.
- **Política de cancelación:** guardar la regla aplicada al momento de reservar (o versionar la configuración) evita que cambiar el plazo del gimnasio reescriba los porcentajes históricos.
- **Métricas:** `obtener_progreso_personal()` deriva peso reciente, objetivo actual, meta semanal vigente y porcentaje mensual de asistencia desde las tablas fuente; no acepta un `user_id` ajeno. Cuenta únicamente sesiones finalizadas (`fin <= now()`) dentro del mes calendario actual de `America/Lima`; una sesión en curso no altera el porcentaje. Excluye cancelaciones tempranas y considera cancelaciones tardías y reservas sin asistencia de sesiones finalizadas como ausencias; sin reservas elegibles devuelve `0%`.
- **QR:** `registrar_acceso_gimnasio` registra acceso permitido/denegado sin guardar secretos QR; requiere personal autorizado y comprueba membresía para permitir acceso. Emisión, rotación y validación criptográfica quedan fuera del SQL y requieren diseño de seguridad propio.

## Semillas y entornos

- Las migraciones definen estructura, restricciones, funciones y políticas; no deben incluir precio o contenido real de un plan que todavía no fue confirmado.
- Se acordó usar un plan claramente ficticio en `supabase/seed.sql` para desarrollo local y staging, nunca en producción.
- `supabase/config.toml` habilita el seed en el flujo local; al operar staging remoto, `db push --include-seed` requiere una decisión explícita. Nunca incluir el seed en producción.
- Los planes reales de producción deben cargarse mediante un proceso autorizado separado. Los seeds no contienen datos reales de personas, membresías o pagos.

## Decisiones aplicadas y trabajo pendiente

- T1 aplica pago completo en PEN al registrar el período, guarda una copia de las condiciones y encadena renovaciones después del período ya pagado. `fecha_fin` se guarda como fecha inclusiva en `America/Lima`; el cálculo mensual avanza por mes calendario.
- Los roles actuales son `admin` y `staff`. La asignación inicial es una operación controlada; no existe política para autoasignarse.
- El seed `DEMO-MENSUAL` es ficticio (S/ 1.00 de prueba) y la carga se habilita solo en la configuración local/staging; no representa precio de producción ni usa valores ilustrativos de Figma.
- T2 implementa clases, sesiones, reservas, cancelación, asistencia y acceso. T3 implementa mediciones autodeclaradas en kg con objetivo de peso actual opcional; metas semanales personales sin valor inicial, aplicables desde el lunes siguiente de `America/Lima`; y porcentaje mensual de asistencia propio, sin rachas.
- Para T3 se aplicaron las migraciones #04 y #05 a la base remota autorizada como test; #05 limita el denominador de asistencia a sesiones finalizadas (`fin <= now()`). No se realizaron resets ni cambios a otros proyectos.

## Referencias Figma

- Perfil: [28:1131](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM?node-id=28-1131&m=dev)
- Inicio (resumen de membresía y asistencias): [28:986](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM?node-id=28-986&m=dev)
- Detalle de membresía: [89:3426](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM?node-id=89-3426&m=dev)
- Progreso: [236:380](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM?node-id=236-380&m=dev)
- Código QR de acceso: [236:567](https://www.figma.com/design/jXgAvO8m5PXVKDm6MihA5d/Innova-Fitness-GYM?node-id=236-567&m=dev)
- [Guía de migraciones de Supabase del proyecto](./supabase-migrations.md)
- [Row Level Security de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Flujo local de desarrollo y seeds](https://supabase.com/docs/guides/local-development/cli-workflows)
