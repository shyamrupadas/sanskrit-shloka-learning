# 01: Трассирующий деплой backend на VDS (без переключения DNS)

**What to build:** Новый backend-деплой-контур в CI, работающий параллельно с
существующим Amvera-контуром (тот до cutover не меняется). Push в `main` с
backend-изменениями (path-фильтры по образцу существующего
production-release-workflow) → typecheck, тесты, build → prod-артефакт
(`pnpm --filter api --prod deploy`, ~46 МБ) → tar + sha256 → smoke прямым
запуском артефакта с заглушками env и проверкой `/health/live` → rsync тарболла
на VDS пользователем `deploy` (существующие секреты `SSH_PRIVATE_KEY`,
`SSH_KNOWN_HOSTS`, vars `DEPLOY_HOST`, `DEPLOY_USER`) → ssh → sudo ровно одна
команда из allowlist → root deploy-скрипт на VDS: распаковка с проверкой
sha256, миграции из нового релиза (провал — деплой прерван, работающий сервис
не тронут), переключение symlink `current`, restart, health `/health/live` и
`/health/ready`, авто-откат на предыдущий релиз, retention 3. Секреты Neon
остаются только в root-owned EnvironmentFile на VDS — CI их не знает.

VDS-платформа (systemd-юниты с парой memory-лимитов `MemoryMax=300M` +
`NODE_OPTIONS=--max-old-space-size=200`, deploy-скрипт, nginx-vhost,
sudoers) уже готова владельцем по platform-рунбуку — рунбук:
`infra/docs/runbooks/shlokahub-api-vds-platform.md`. Спека: `.scratch/backend-amvera-to-vds/spec.md`.

**Blocked by:** None (can start immediately).

**Status:** awaiting-human-review
Accepted: 2026-12-25

- [ ] Push в `main` с backend-изменениями проходит полный цикл: CI зелёный,
      артефакт собран, smoke выполнен ровно тем артефактом, который едет на VDS
- [ ] Frontend-only push не запускает backend-деплой-контур
- [ ] После CI-прогона сервис на VDS здоров: `/health/live` и `/health/ready`
      на `127.0.0.1:8080` отвечают 200 (`systemctl status shlokahub-api` —
      active)
- [ ] Миграции выполняются deploy-скриптом ровно один раз на релиз, из нового
      релиза; при провале миграции работающий сервис не тронут
- [ ] Провал health после рестарта → авто-откат на предыдущий релиз
      (проверяется владельцем вручную по deploy-рунбуку — автотестов сверх
      CI-smoke спека не требует)
- [ ] Пользователь `deploy` не получает прав сверх sudo-allowlist одной
      команды
- [ ] Существующий Amvera-контур продолжает работать без изменений
- [ ] Секреты Neon не появляются в CI: `DATABASE_URL`/`DATABASE_DIRECT_URL`
      живут только в root-owned EnvironmentFile на VDS

**Implementation notes:** Добавлен `.github/workflows/backend-vds-deploy.yml`: push в `main` по backend-путям или ручной запуск → typecheck/тесты/build → `pnpm --filter @sanskrit-shloka-learning/api --prod deploy` → tar+sha256+40-hex release id → smoke из того же тарболла с проверкой `/health/live` → rsync трёх файлов в `/opt/shlokahub-api/incoming/` → одна ssh-команда `sudo -n /opt/shlokahub-api/bin/deploy-release.sh`. Существующие Amvera workflow/скрипты не изменены; новых секретов/vars не требуется. После исправления platform/deploy runbook'ов (шаблонный `shlokahub-api-migrate@.service`) workflow run `51713088910` зелёный; владелец подтвердил работу на VDS.
