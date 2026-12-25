# Sanskrit Shloka Learning

Приложение помощник в заучивании наизусть шлок (стихов) на санскрите

## Status

Initial product discovery / pre-MVP.

## Documentation

- Product spec: `.scratch/initial-product/spec.md`
- Domain language: `GLOSSARY.md`
- Architecture decisions: `docs/adr/`
- ShlokaHub API VDS platform runbook: [процессовая платформа backend на VDS](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-api-vds-platform.md)
- ShlokaHub API deploy runbook: [деплой backend на VDS](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-api-deploy.md)
- ShlokaHub API DNS cutover runbook: [переключение домена API на VDS](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-api-dns-cutover.md)
- ShlokaHub static-domain runbook: [`docs/runbooks/shlokahub-static-domains.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-static-domains.md)
- ShlokaHub application release-inputs runbook: [`docs/runbooks/shlokahub-application-release-inputs.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-application-release-inputs.md)
- VDS secure-access runbook: [`docs/runbooks/vds-secure-access.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/vds-secure-access.md)
- VDS isolated HTTP platform runbook: [`docs/runbooks/vds-http-platform.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/vds-http-platform.md)
- VDS security/resource baseline runbook: [`docs/runbooks/vds-security-resource-baseline.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/vds-security-resource-baseline.md)

## Development

Runtime: Node.js 24.15+ (24.x LTS). Package manager: `pnpm@12.4.1` via Corepack.

Builds and typechecks use TypeScript 7 (`@typescript/native`). The `typescript`
alias provides the TypeScript 6 API required by ESLint and other tooling.

```sh
corepack enable pnpm
pnpm install
pnpm contract:generate
pnpm typecheck
pnpm test
pnpm build
pnpm dev
```

Playwright e2e tests need a local browser binary:

```sh
pnpm --filter @sanskrit-shloka-learning/web exec playwright install chromium
```

API local environment:

```sh
cp apps/api/.env.example apps/api/.env.local
```

Set `DATABASE_URL` to the Neon PostgreSQL connection string with `sslmode=require`.
For production, set `DATABASE_DIRECT_URL` to the separate direct Neon endpoint. Local
development may omit `DATABASE_DIRECT_URL`; local migrations then use `DATABASE_URL`
unchanged and never derive a hostname by removing `-pooler`.

Run local migrations from TypeScript:

```sh
pnpm --filter @sanskrit-shloka-learning/api db:migrate
```

For a manual run of compiled migrations after `pnpm build`:

```sh
pnpm --filter @sanskrit-shloka-learning/api db:migrate:production
```

Production on VDS is deployed by CI: `.github/workflows/backend-vds-deploy.yml`
builds and smoke-tests the release artifact, then runs the root-owned deploy script
on the server. The deploy script runs compiled migrations from the new release
exactly once per release before switching `current` and restarting the service.
See the [deploy runbook](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/shlokahub-api-deploy.md).

Workspace layout:

- `apps/web` - React SPA/PWA shell.
- `apps/api` - Nest API service.
- `packages/api-contract` - TypeSpec source and generated API contract artifacts.
