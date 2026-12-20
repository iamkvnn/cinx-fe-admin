# Screens

Every route of the admin app: where it lives, who may open it, and which API it calls. Routes are one
table in `src/app/routes.tsx` (path, lazily loaded page, sidebar name and icon); `src/app/router.tsx` and the
sidebar in `src/layouts/AdminLayout.tsx` are both built from it, so a new screen is one row there; each screen is
`src/features/<folder>/pages/*Page.tsx`. What the screens do for an admin: the workspace's
[`admin-console.md`](../../docs/2-product/features/admin-console.md).

## Who may open a screen

There are two layers, and the app only implements the first.

1. **Operator gate (client).** `src/components/common/ProtectedRoute.tsx` wraps every route but `/login`,
   `/login/mfa` and `/login/mfa/setup`. Signed out goes to `/login` (`src/features/auth/session.ts` › `login`); signed in without
   an operator role (`OPERATOR_ROLES` in `src/features/auth/claims.ts`) sees a refusal page. No route checks
   a finer role or permission, and the sidebar shows every item to every operator.
2. **Permission per API (server).** Each call is checked by its controller: `@PreAuthorize` on a
   `PERM_<permission>`. A missing permission is a 403 and the screen shows the error toast
   from `src/utils/errorHandler.tsx`. Which role holds which permission:
   `PLATFORM_ADMIN`, the only operator role, holds all of them (auth migration `V13__single_admin_role.sql`).

TOTP is asked once, at sign-in. The server no longer demands a fresh code per action (`@cinxMfaVerifier.requireSatisfied` is on no controller); the step-up dialog and its handler in `src/lib/axios.ts` stay as unused code.

Where to confirm a permission: the controller named by the path (`rg "PERM_" cinx/<service>`), and the role that
holds it in `cinx-authorization.yaml`.

## Shell around every screen

| Piece | File | What it does |
|---|---|---|
| Sidebar and header | `src/layouts/AdminLayout.tsx` | navigation, the signed-in name and role label (`roleLabel` in `claims.ts`), logout |
| Notification bell | `AdminLayout.tsx`, `src/hooks/useNotificationWebSocket.ts` | `NotificationService.countUnreadNotifications` and `getNotifications`; a STOMP socket at `<API_URL>/ws/notifications` with the access token pushes new ones; a click maps to a route in `src/utils/notificationHelper.tsx` |
| Assistant panel | `src/features/assistant/AssistantPanel.tsx` | floating "Trợ lý" button on every screen; its capabilities follow the page: `/courses/:id` is `admin_course_review`, `/reports` is `admin_moderation`, the rest `admin_reports`, or `admin_operations` when the admin switches to it inside the panel; calls `assistant/*` (`src/features/assistant/api.ts`) |
| Session | `src/features/auth/{oidc,session,store}` | the `auth` service (`/api/v1/auth/**`), client id `admin`, password then TOTP , refresh on `/refresh`, tokens kept in `localStorage` |
| Shared table | `src/components/shared/data-table`, `src/hooks/useTableState.ts` | paging, sort, column visibility used by the list screens |

## Known gaps

- `StatisticsService.getInstructorRevenueSeries` calls `GET /api/v1/statistics/admin/instructors/{id}/revenue/series`
  (from the retired enrollment client, `src/services/enrollmentService.ts`). No controller in `cinx/` serves that
  path (`rg "revenue/series" cinx --glob '*.java'`), so the revenue chart on `/instructors/:id` has no data source.
- `src/features/auth/api/profile.ts` (`ProfileApi`) is not imported by any screen.
- No screen sends a broadcast: `NotificationService.broadcast` exists in the generated client, but `/notifications`
  is the admin's own inbox.
