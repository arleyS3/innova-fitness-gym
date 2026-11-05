# Publicar Expo web en Vercel

La web se publica en Vercel como una SPA. Android e iOS se compilan y distribuyen por separado: este despliegue no modifica sus releases.

## Publicar

Desde la raíz del proyecto, con Vercel CLI instalado:

```bash
vercel login
vercel link --project innova-fitness-gym
vercel env add EXPO_PUBLIC_SUPABASE_URL production
vercel env add EXPO_PUBLIC_SUPABASE_ANON_KEY production
vercel deploy --prod
```

Los comandos `env add` solicitan los valores de forma interactiva. También se pueden cargar desde **Settings → Environment Variables → Production**. Para previews, agregalos al entorno `preview` por separado. No pegues valores en comandos guardados, commits o mensajes.

## Configuración

| Ajuste      | Comportamiento                                                                                |
| ----------- | --------------------------------------------------------------------------------------------- |
| Instalación | pnpm 11.9.0 con lockfile congelado; Husky deshabilitado en el build remoto                    |
| Build       | `EXPO_NO_DOTENV=1 pnpm exec expo export --platform web`                                       |
| Salida      | `dist`                                                                                        |
| Rutas       | Fallback a `index.html`; Vercel conserva la prioridad de archivos estáticos                   |
| Upload      | `.vercelignore` excluye variables, firmas Android, credenciales, worktrees y archivos locales |

Expo incorpora las variables `EXPO_PUBLIC_*` al JavaScript durante el build. Son públicas: usá la clave anónima/publicable de Supabase, **nunca `service_role`**. La protección de los datos depende de RLS. Después de cambiar una variable, volvé a desplegar:

```bash
vercel deploy --prod
```

No subas ni leas `.env.local` generado por Vercel para copiar tokens. El build obtiene las variables del proyecto remoto, no de los archivos locales.

## Verificar

- Abrí el dominio de producción y la pantalla de inicio de sesión.
- Abrí una ruta interna directamente y recargala: no debe devolver un 404 del hosting.
- Verificá que los archivos JavaScript y las fuentes se sirvan como archivos, no como HTML.
- Probá el acceso con Supabase. OAuth y recuperación requieren URLs de redirección autorizadas por plataforma en Supabase; publicar la web no las configura automáticamente.

Los cambios web no actualizan un APK ya instalado. Las variables de EAS/Android se configuran aparte de Vercel.
