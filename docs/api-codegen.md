# API codegen

`src/services/*Service.ts` and most of `src/types/*.ts` are generated from the gateway's OpenAPI documents. They
are never edited by hand. Setup and environment: [`../README.md`](../README.md). Route-to-API map:
[`screens.md`](screens.md).

## How it runs

```bash
pnpm swagger-generate        # package.json: swagger-ts-codegen --config codegen.config.json
```

The tool is `@iamkvnn/swagger-ts-codegen` (a dev-time dependency). `codegen.config.json` lists one entry per
service; each entry reads `http://localhost:9090/v3/api-docs/<name>` and writes a service file and a types file.

| Entry (`name`) | Services file (`src/services/`) | Types file (`src/types/`) |
|---|---|---|
| `auth` | `authService.ts` (`IdentityService`) | `auth.ts` |
| `user` | `userService.ts` (`UserService`, `PolicyService`, `PresignedUrlService`) | `userApi.ts` |
| `learning` | `learningService.ts` (courses, admin course review, admin reports, statistics, community) | `learningApi.ts` |
| `commerce` | `commerceService.ts` | `commerceApi.ts` |
| `notification` | `notificationService.ts` | `notificationApi.ts` |
| `reporting` | `reportingService.ts` | `reportingApi.ts` |

Settings every entry shares: `axiosImport: "@/lib/axios"` with the client `api` (so every generated call goes
through the token and MFA interceptors in `src/lib/axios.ts`), `paramsStyle: "object"` (a call takes one object,
`getUserById({ userId })`), `enumStyle: "union"`. `auth` and `learning` exclude the tag
`presigned-url-controller`. The generic wrappers (`ApiResponse<T>`, `PaginatedApiResponse<T>`) are in
`src/types/api.ts`, exported by `src/types/index.ts`.

The gateway must be reachable at `localhost:9090` with every service up, because the specs are fetched live
through its routes (`cinx/gateway/src/main/resources/application.yaml`, the `/v3/api-docs/<name>` routes).
Starting the stack: `cinx/docs/guides/local-run.md`.

## When to regenerate

- A backend controller or DTO changed: a path, a parameter, a field, an enum, a permission-visible response shape.
  The compiler then points at call sites that no longer fit (`pnpm build` runs `tsc -b`).
- A call returns 404 or the wrong shape although the screen did not change: the backend moved the path and the
  client is stale. Compare the generated path with the controller's `@RequestMapping`.
- You need an endpoint that is not in the generated file yet.

A regenerate is a diff to review, not a formality: `learningService.ts` and `learningApi.ts` are each about two
thousand lines.

## Not generated

Some clients live by hand in the feature folders because the spec was not usable when they were written. Each file
says so in its header.

| File | Why it is by hand |
|---|---|
| `src/features/vouchers/api/vouchers.ts` | commerce's spec was not reachable; the generated `VoucherService` in `enrollmentService.ts` is stale (it uses `{id}`, the API is keyed by code) |
| `src/features/dashboard/api/reporting.ts` | reporting was not in the generated set |
| `src/features/analytics/api.ts` | reporting experiments and funnels |
| `src/features/featured/api.ts`, `src/features/owl-skins/api.ts` | the learning admin endpoints of featured content, daily quiz and owl skins |
| `src/features/courses/api/reviewNotes.ts` | review notes and the reject call that carries them |
| `src/features/lab-reviews/api.ts` | the admin review of root-machine labs is not in the generated learning client yet |
| `src/features/assistant/api.ts` | the assistant service is not in `codegen.config.json` (the gateway does serve `/v3/api-docs/assistant`) |

A hand-written client uses the same `api` instance and the `ApiResponse` type from `src/types`. When its service
joins the config and a run covers it, move the call sites to the generated function and delete the file.

## Pitfalls

- **A run writes `src/types/shared.ts`,** from the specs in that run only. The repository does not keep that file:
  move any wrapper type it adds into `src/types/api.ts`, delete it, then run `pnpm build`.
- **The barrels are hand-edited.** `src/services/index.ts` and `src/types/index.ts` re-export every generated file
  and resolve name clashes by hand (`PaginatedMetadata`, `PresignedUrlResponse`, `UserEnrollmentSummaryResponse`,
  and `EnrollmentService`, which `learningService.ts` now owns). A new generated type that clashes breaks the barrel
  with a duplicate-export error; add an explicit `export type { X } from "./<file>"` line.
- **Retired files stay until someone removes them.** `src/services/enrollmentService.ts`
  and `src/types/enrollmentApi.ts` come from a service the backend no longer has and are not in
  `codegen.config.json`, so a run neither refreshes nor deletes them. Screens still import
  `AdminEnrollmentService`, `OrderService` and `StatisticsService` from `enrollmentService.ts`: two of those
  paths exist on the backend (`enrollments/admin/users/{id}/summary`, `orders/admin/users/{id}`), the revenue one
  does not (see [`screens.md`](screens.md) § Known gaps). Before deleting the file, move what works.
- **Config entries without files.** `commerce` and `reporting` are in `codegen.config.json` but `commerceService.ts`
  and `reportingService.ts` are not in the repository. The first full run adds them; the hand-written vouchers and
  reporting clients keep working beside them until their call sites are moved.
- **The README's service list is older than the config.** `../README.md` lists seven services, including `course`,
  `enrollment` and `social`, and the production host. The config file is the truth: six services, `localhost:9090`.
- **Method names come from the spec.** A numeric suffix such as `getAllCourses_1` marks a name the generator had to
  disambiguate; a backend rename changes the function name and breaks the call site, which is the compiler's cue.
- **Never fix a generated file in place.** The next run overwrites it. Fix the backend's OpenAPI annotations, or the
  call site, or add a hand-written client with a header that says why.
