# cinx-fe-admin docs

What this app's docs cover, and when to read each. Running the app, environment variables and
Docker: `../README.md`. How the repositories fit together: the workspace's
[`docs/README.md`](../../docs/README.md) (`~/Src/docs/README.md`). What an admin does with each screen,
in business terms: [`docs/2-product/features/admin-console.md`](../../docs/2-product/features/admin-console.md).

| Doc | Read it when |
|---|---|
| [`screens.md`](screens.md) | a request names an admin screen; you need its route, feature folder, who may use it, or which API it calls |
| [`api-codegen.md`](api-codegen.md) | a backend contract changed; a call returns 404 or a wrong shape; you touch `src/services/` or `src/types/`; you add a hand-written client |

Every doc here describes the app as it is now. When a doc and the code disagree, the code
wins and the doc is corrected in the same change.
