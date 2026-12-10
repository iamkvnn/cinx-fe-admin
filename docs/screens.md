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
   `PERM_<permission>`, and, for writes and sensitive reads, `@cinxMfaVerifier.requireSatisfied`
   (`cinx/common/.../CinxMfaVerifier.java`). A missing permission is a 403 and the screen shows the error toast
   from `src/utils/errorHandler.tsx`. Which role holds which permission:
   auth's migration `V8__role_permissions.sql` (`cinx/docs/guides/auth.md`).

An MFA failure (`MFA_STEP_UP_REQUIRED`) is handled once for the whole app in `src/lib/axios.ts`: a toast, then a
dialog for a TOTP code that calls `POST /api/v1/auth/step-up`, then the request is repeated. The table says **MFA** where the server demands it.

## Routes

"Generated" means a function of `src/services/*Service.ts` (see [`api-codegen.md`](api-codegen.md)); "hand-written"
means a client inside the feature folder. Paths are `/api/v1/...` through the gateway.

| Route | Folder (`src/features/`) | Permission the server checks | Main calls |
|---|---|---|---|
| `/login` | `auth` | none (public) | `POST auth/login` with `client_id` `admin`; an account without an operator role is refused and its session ended |
| `/login/mfa`, `/login/mfa/setup` | `auth` | none (a challenge token) | `POST auth/login/mfa`; first sign-in of a staff account without TOTP enrols it (`auth/mfa/totp/setup`, `confirm`) |
| `/` | `dashboard` | `reporting.dashboard.read` + MFA; `reporting.finance.read` + MFA; `learning.analytics.read.any` | hand-written `ReportingApi`: `GET reporting/overview`, `GET reporting/finance/overview`; generated `CourseStatisticsService.getAdminOverview`: `GET courses/admin/statistics/overview` |
| `/courses` | `courses` | `learning.course.review.any` | generated `AdminCourseService.getAllCourses_1`: `GET admin/courses`; `CategoryService.getAllCategories`; `UserService.getAllUsers` (instructor filter) |
| `/courses/:id` | `courses` | `learning.course.review.any`; approve adds `learning.course.publish.any` + MFA; reject and review notes add MFA | generated `AdminCourseService`: `GET admin/courses/{id}/draft`, `.../draft/curriculum`, `POST .../approve`; `CourseService.getReadableCourseById` and `getReadableCurriculum` (published side of a diff); hand-written `ReviewNotesApi`: `admin/courses/{id}/review-notes`, `POST admin/courses/{id}/reject`; `AssistantApi.suggestion` (AI course check) |
| `/lab-reviews`, `/lab-reviews/:releaseId` | `lab-reviews` | learning admin guard of `admin/**` (permission name to confirm on the controller); decisions are POSTs | hand-written `LabReviewsApi`: `GET admin/lab-reviews`, `GET admin/lab-reviews/{releaseId}`, `POST .../approve`, `POST .../reject` |
| `/users` | `users` | `user.profile.read.any` | generated `UserService.getAllUsers`: `GET admin/profiles` |
| `/users/:id` | `users` | `user.profile.read.any`; `auth.account.read.any`; suspend and reactivate add MFA; `learning.analytics.read.any`; `commerce.order.read.any` | generated `UserService.getUserById`, `IdentityService.findAccount` / `suspend` / `reactivate` (`identity/accounts/{id}`), `AdminEnrollmentService.getUserSummary`, `AdminLearningService.getUserSummary` / `getUserActivitySeries`, `OrderService.getOrdersByUserIdForAdmin` (`orders/admin/users/{id}`) |
| `/profile` | `users` | `user.profile.read.self`, `user.profile.update.self` | generated `UserService.getCurrentUser` / `updateUser`, `PresignedUrlService.getPresignedUrl` (avatar) |
| `/categories` | `categories` | list is public; create, update and delete need `learning.course.subscription-policy.manage.any` | generated `CategoryService`: `courses/categories` |
| `/instructors` | `instructors` | `user.profile.read.any`; verify, reject and terminate need `user.instructor.review.any` + MFA | generated `UserService.getAllUsers` (by `instructorApplicationStatus`), `verifyInstructor`, `rejectInstructor`, `terminatePartnership` |
| `/instructors/:id` | `instructors` | as `/users/:id`, plus `learning.analytics.read.any` for the summary | generated `UserService.getUserById`, `AdminInstructorService.getCourseSummary`, `AdminCourseService.getAllCourses_1`, `IdentityService.findAccount` / `reactivate`; `StatisticsService.getInstructorRevenueSeries` (see Known gaps) |
| `/coupons` | `vouchers` | `commerce.voucher.manage.any` | hand-written `VoucherApi`: `vouchers` list, create, `PUT vouchers/{code}`, `PATCH vouchers/{code}/active` |
| `/notifications` | `notifications` | `notification.read.self`, `notification.update.self` | generated `NotificationService.getNotifications` / `toggleRead` / `deleteNotification` |
| `/reports` | `reports` | `learning.community.moderate.any` + MFA | generated `AdminReportService`: `GET community/reports`, `DELETE .../{id}/dismiss`, `DELETE .../{id}/content` |
| `/ai-reports` | `ai-reports` | `assistant.capability.manage.any` | hand-written `AssistantApi`: `GET assistant/admin/answer-reports`, `PATCH assistant/admin/answer-reports/{id}` |
| `/ai-models` | `ai-models` | `assistant.capability.manage.any`; writes add MFA | hand-written `AiModelsApi`: `assistant/admin/model-providers[/{id}]`, `assistant/admin/models[/{id}]`, `POST assistant/admin/models/{id}/probe` |
| `/policies` | `policies` | `user.policy.manage.any`; publish needs `user.policy.publish.any` + MFA | generated `PolicyService`: `policies/versions`, `policies/detail/{id}`, create, update, `publish`, `archive` |
| `/featured` | `featured` | `learning.featured.manage.any`; writes add MFA | hand-written `FeaturedApi`: `learning/admin/featured/{paths,courses,reviews}` and `.../order`; `GET courses` and `GET community/reviews` for the pickers |
| `/daily-quiz` | `daily-quiz` (client in `featured/api.ts`) | `learning.featured.manage.any`; writes add MFA | hand-written `DailyQuizApi`: `learning/admin/daily-quiz`, `.../today`, `.../order` |
| `/owl-skins` | `owl-skins` | `learning.featured.manage.any`; writes add MFA | hand-written `OwlSkinsApi`: `GET` and `PATCH learning/admin/owl-skins[/{code}]` |
| `/experiments` | `analytics` | `reporting.dashboard.read` or `reporting.experiment.manage.any`, + MFA; create, start and stop need `reporting.experiment.manage.any` | hand-written `AnalyticsApi`: `reporting/experiments`, `.../{key}/start`, `.../stop`, `.../results`, `reporting/events/catalog` |
| `/funnels` | `analytics` | `reporting.dashboard.read` + MFA | hand-written `AnalyticsApi.funnel`: `GET reporting/funnels`; `reporting/events/catalog` |

Where to confirm a permission: the controller named by the path (`rg "PERM_" cinx/<service>`), and the role that
holds it in `cinx-authorization.yaml`.

## Shell around every screen

| Piece | File | What it does |
|---|---|---|
| Sidebar and header | `src/layouts/AdminLayout.tsx` | navigation, the signed-in name and role label (`roleLabel` in `claims.ts`), logout |
| Notification bell | `AdminLayout.tsx`, `src/hooks/useNotificationWebSocket.ts` | `NotificationService.countUnreadNotifications` and `getNotifications`; a STOMP socket at `<API_URL>/ws/notifications` with the access token pushes new ones; a click maps to a route in `src/utils/notificationHelper.tsx` |
| Assistant panel | `src/features/assistant/AssistantPanel.tsx` | floating "Trợ lý" button on every screen; its capabilities follow the page: `/courses/:id` is `admin_course_review`, `/reports` is `admin_moderation`, the rest `admin_reports`, or `admin_operations` when the admin switches to it inside the panel; calls `assistant/*` (`src/features/assistant/api.ts`) |
| Session | `src/features/auth/{oidc,session,store}` | the `auth` service (`/api/v1/auth/**`), client id `admin`, password then TOTP (`acr` `urn:cinx:loa:2`), refresh on `/refresh`, tokens kept in `localStorage` |
| Shared table | `src/components/shared/data-table`, `src/hooks/useTableState.ts` | paging, sort, column visibility used by the list screens |

## Known gaps

- `StatisticsService.getInstructorRevenueSeries` calls `GET /api/v1/statistics/admin/instructors/{id}/revenue/series`
  (from the retired enrollment client, `src/services/enrollmentService.ts`). No controller in `cinx/` serves that
  path (`rg "revenue/series" cinx --glob '*.java'`), so the revenue chart on `/instructors/:id` has no data source.
- `src/features/auth/api/profile.ts` (`ProfileApi`) is not imported by any screen.
- No screen sends a broadcast: `NotificationService.broadcast` exists in the generated client, but `/notifications`
  is the admin's own inbox.
