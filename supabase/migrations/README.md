# Migraciones de Supabase

Esta carpeta no contiene migraciones SQL intencionalmente. Todavía no se aprobó un esquema de base de datos para la aplicación.

Cuando se apruebe el modelo de datos, creá migraciones SQL con marca de tiempo usando:

```bash
pnpm dlx supabase@latest migration new <descriptive-name>
```

Revisá cada archivo SQL generado antes de versionarlo. No inventes un esquema ni apliques migraciones a un proyecto remoto como parte de esta configuración.

Consultá el [flujo local de migraciones con Supabase](../../docs/supabase-migrations.md).
