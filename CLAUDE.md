# cinx-fe-admin

The admin dashboard (React 19, Vite, React Router 7, TanStack Query, Zustand, shadcn). It
talks only to the cinx gateway. Setup, environment, structure and Docker: `README.md`. How it
fits with the backend and cinx-web: the workspace's `docs/README.md`.

## Generated API clients

`src/services/*Service.ts` and their types are generated from the gateway's
`/v3/api-docs/<service>` by `pnpm swagger-generate` (`codegen.config.json`); never edit them by
hand. A backend contract change means regenerating, then fixing the call sites the compiler
points to (`README.md` § Automatic API Client Generation).

## Where things are

Screens live in `src/features/<area>/` (`ls src/features` for the list); routes in
`src/app/router.tsx`; shared UI in `src/components/`.

## Check a change

`pnpm lint` · `pnpm build` (runs `tsc -b`). `pnpm test` runs the Vitest unit tests.
