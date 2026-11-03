# Innova Fitness Gym — Feature Proposal

**Proposed scope: 9 feature areas.** This groups the Figma screens into product capabilities; screen variants and empty/error states are part of their feature, not extra features.

## Proposed feature areas

| #   | Feature            | Figma-derived scope                                                                                                                           |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Autenticación**  | Sign in, registration, password recovery, and the sent-link, account-created, and access-error states.                                        |
| 2   | **Inicio**         | Membership status and renewal summary, reserved-class count, attendance and streak metrics, and shortcuts to the QR pass and notifications.   |
| 3   | **Clases**         | Class schedule and catalog, filters, availability, room, instructor, intensity, class detail, booking, confirmation, and full-capacity state. |
| 4   | **Reservas**       | Upcoming reservations, calendar, class history, empty state, cancellation flow, and cancellation policy.                                      |
| 5   | **Membresía**      | Plan status, renewal date, price, benefits, membership management, and payment history.                                                       |
| 6   | **Acceso QR**      | Digital access pass, reachable from the header/home shortcut rather than a primary tab.                                                       |
| 7   | **Progreso**       | Weight trend and goal, attendance, training duration, and streak indicators.                                                                  |
| 8   | **Perfil**         | Member identity and avatar, account actions, and sign out.                                                                                    |
| 9   | **Notificaciones** | Notification center, reachable from the home screen.                                                                                          |

## Fixed primary navigation

The requested Figma navigation component (`28:1102`) has four tabs, in this order: **Inicio**, **Clases**, **Progreso**, **Perfil**; **Inicio** is selected in this node. The alternate component state at `79:213` shows **Clases** selected. Authentication remains outside the tab group; QR access, reservations, membership, and notifications are secondary destinations within the feature flows above.

## Initial implementation boundary

Create team-facing labeled placeholders for the nine approved feature areas, keeping feature behavior out of scope. Configure `src/theme/colors.ts` from color guide node `106:4`. Keep only Inicio, Clases, Progreso, and Perfil in the bottom tab bar; authentication and the QR, reservations, membership, and notifications destinations remain outside the primary tabs.

## Figma references

- Primary navigation: `28:1102` (Inicio selected); alternate selected state: `79:213` (Clases selected)
- Color guide: `106:4`
- Main views: Login `79:36`, Clases `79:98`, Inicio `79:241`, Perfil `79:386`, Progreso `79:523`, Registro `79:710`, Código QR `79:803`
- Supporting flows: Mis clases `108:93`, Detalle de clase `89:3233`, Confirmación de reserva `89:3313`, Detalle de membresía `89:3426`, Recuperar contraseña `89:3379`
- States and secondary flows include cancellation, calendar, notifications, membership administration, payment history, and full/empty states.
