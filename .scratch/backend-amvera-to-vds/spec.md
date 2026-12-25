# Перенос backend с Amvera на VDS без контейнеров

Status: awaiting-human-review
Accepted: 2026-12-25

Решение зафиксировано в `docs/adr/0010-backend-on-vds-without-containers.md`
и в переработанном плане `infra/docs/runbooks/backend-hosting-migration.md`
(2026-12-25). Эта спека покрывает подготовку кода репозитория и задачи по
runbook'ам; декомпозиция на tickets — отдельный шаг.

## Problem Statement

Production backend работает в Amvera на тарифе «Начальный» (290 ₽/30 дней) как
временная площадка. Собственный VDS (VDSina, 1 vCPU / 1 ГБ RAM / 10 ГБ диск,
Ubuntu 26.04) уже обслуживает четыре статических сайта через Nginx и имеет
настроенный деплой-контур: GitHub Actions собирает артефакты в CI и доставляет
их rsync пользователем `deploy` с проверенным `known_hosts`. Docker на VDS не
установлен. Neon остаётся внешней production-базой.

Владелец перенесёт backend на VDS **без Docker и без реестра образов**: минимум
движущихся частей, максимум работы в CI, минимум RAM-нагрузки на сервере.
Запланирован будущий rewrite backend на Go, поэтому платформенный слой должен
пережить смену runtime. Запуск в Amvera и Docker-сборка — наследие временной
площадки, подлежащее удалению после окна стабильности.

Сейчас Backend CI (`backend-ci.yml`) продвигает верстку `amvera-api` через
`.github/scripts/backend-release.mjs`, миграции выполняются entrypoint'ом при
каждом старте контейнера, а smoke-проверка CI собирает Docker-образ. Всё это
заменяется: артефакт `pnpm --prod deploy` (~46 МБ, замер 2026-12-25), systemd
на VDS, миграции шагом deploy-скрипта, smoke прямым запуском артефакта.

## Solution

### Целевая схема

CI по push в `main` (только при изменении backend-входов, path-фильтры по
образцу `application-production-release.yml`): typecheck, тесты, build →
`pnpm --filter api --prod deploy` артефакт + tar + sha256 → smoke: прямой запуск
`node dist/main.js` с заглушками env, проверка `/health/live` → rsync тарболла
на VDS пользователем `deploy` (существующие секреты `SSH_PRIVATE_KEY`,
`SSH_KNOWN_HOSTS`, vars `DEPLOY_HOST`, `DEPLOY_USER`) → ssh → sudo-allowlist
(ровно одна команда) → root-owned deploy-скрипт:

1. распаковка в `/opt/shlokahub-api/releases/<sha>/`, проверка sha256;
2. миграция БД отдельным шагом из **нового** релиза (провал → деплой прерван,
   работающий сервис не тронут);
3. переключение symlink `current`, `systemctl restart shlokahub-api`;
4. health-check `/health/live` и `/health/ready`;
5. при провале — авто-откат на предыдущий релиз (retention 3);
6. удаление тарболла; `/opt/shlokahub-api` не растёт между релизами.

Runtime на VDS: пинованный официальный тарболл Node 24 в `/opt/node-vX.Y.Z` +
symlink `/opt/node` (версия = CI `node-version-file: package.json`, апгрейд
только по runbook). systemd-юнит от выделенного system user:
`Restart=on-failure`, memory-лимиты парой: `MemoryMax=300M` (cgroup) +
`NODE_OPTIONS=--max-old-space-size=200` (куча V8), лимиты journald, hardening;
секреты —
root-owned `EnvironmentFile` (`NODE_ENV`, `PORT=8080`, `FRONTEND_ORIGIN`,
`DATABASE_POOL_MAX`, `DATABASE_URL`, `DATABASE_DIRECT_URL`), редактирует
`admin`. CI секретов Neon не содержит. Вход: nginx-vhost `api.shlokahub.com` →
`proxy_pass 127.0.0.1:8080`, TLS — Certbot по образцу статических сайтов.

### Cutover и заморозка Amvera

После запуска и smoke на VDS (без переключения DNS) — переключение CNAME
`api` в Cloudflare с `edge.msk1.amvera.io` на A-запись VDS (DNS only, TTL 300
с). В день cutover promote-механика Amvera удаляется из CI (новый workflow
заменяет `backend-ci.yml`); приложение Amvera остаётся работать замороженным
на последнем пре-cutover релизе как аварийный откат (возврат CNAME) на ~неделю.
Откат на Amvera — на старую версию; расхождение схемы БД за окно наблюдения —
принятый риск (MVP без пользователей). После подтверждённой стабильности —
чистка: удаление `Dockerfile`, `docker/api-entrypoint.sh`, `amvera.yaml`,
`.github/scripts/backend-release.mjs` (+ тесты) и вызовов, ветки `amvera-api`,
приложения Amvera. До этого Dockerfile и `amvera.yaml` в репозитории не
трогаются.

### Учёт будущего rewrite на Go

Платформенный слой (systemd-юнит, EnvironmentFile, nginx-vhost, раскладка
релизов, deploy-скрипт с health-check и откатом, sudoers) — runtime-агностичен.
Runtime-слой (Node-тарболл, сборка артефакта, smoke) — минимальный и заменяемый.
Схема БД (Neon + SQL-миграции) и API-контракт (TypeSpec) — языко-независимые.
Имена и структура артефактов не должны bake'ить Node глубже необходимого
(например, runbook Node-runtime — отдельный документ, а не часть
platform-runbook).

### Runbook'и в infra

План переноса переработан (2026-12-25). Рунбуки написаны:
`vds-node-runtime.md`,
`shlokahub-api-vds-platform.md`, `shlokahub-api-deploy.md`,
`shlokahub-api-dns-cutover.md`, `shlokahub-api-post-stability-cleanup.md`.
Каждый содержит шаги, проверку результата и порядок отката (AGENTS infra).
Мониторинг `hetrixtools` не меняется — URL `api.shlokahub.com/health/ready`
остаётся прежним; эта проверка уже есть в runbook cutover.

## User Stories

1. Как владелец приложения, я хочу разместить backend на собственном VDS, чтобы отказаться от оплаты Amvera и лишней площадки.
2. Как владелец приложения, я хочу схему без Docker и реестра образов, чтобы не тратить диск VDS и не обслуживать Docker Engine.
3. Как разработчик, я хочу собирать и проверять артефакт целиком в CI, чтобы VDS выполнял только запуск готового кода.
4. Как разработчик, я хочу smoke-проверять в CI ровно тот артефакт, который едет на VDS, чтобы ошибки boot'а ловились до деплоя.
5. Как владелец приложения, я хочу доставлять артефакт тем же SSH/rsync-каналом, что статику, чтобы не создавать второй деплой-контур.
6. Как владелец приложения, я хочу деплой одним автоматическим действием после проверки в CI, чтобы релиз не требовал ручных шагов.
7. Как владелец приложения, я хочу, чтобы deploy-скрипт выполнялся root'ом по sudo-allowlist ровно одной командой, чтобы пользователь `deploy` не получил широких прав.
8. Как разработчик, я хочу миграции отдельным шагом деплоя ровно один раз на релиз, чтобы провал миграции не трогал работающий сервис.
9. Как владелец приложения, я хочу хранить секреты Neon только в root-owned EnvironmentFile на VDS, чтобы CI и репозиторий не знали production-базу.
10. Как владелец приложения, я хочу пинованный Node 24 официальным тарболлом в `/opt/node`, чтобы версия runtime совпадала с CI и менялась только осознанно.
11. Как владелец приложения, я хочу systemd-юнит с автоперезапуском, memory-лимитом и hardening, чтобы процесс был изолирован без контейнера.
12. Как владелец приложения, я хочу retention 3 релиза с авто-откатом на предыдущий, чтобы откат занимал секунды и не зависел от внешних систем.
13. Как владелец приложения, я хочу переключить DNS за минуты с окном отката через возврат CNAME, чтобы cutover был дешёвым и обратимым.
14. Как владелец приложения, я хочу заморозить Amvera на последнем релизе вместо параллельного promote, чтобы не усложнять окно наблюдения (MVP без пользователей).
15. Как разработчик, я хочу удалить Docker-хвосты репозитория одним коммитом после окна стабильности, чтобы в репозитории не осталось мёртвой инфраструктуры.
16. Как владелец приложения, я хочу платформенный слой deployment runtime-агностичным, чтобы будущий rewrite на Go заменил только runtime-слой.
17. Как разработчик, я хочу, чтобы frontend-only push не запускал backend-деплой, чтобы неизменившийся API не перезапускался.
18. Как владелец приложения, я хочу сохранить `/health/live` и `/health/ready` как контракт деплоя, чтобы smoke и мониторинг не менялись.
19. Как владелец приложения, я хочу, чтобы uptime-мониторинг продолжал работать без изменений, чтобы cutover не создавал слепую зону.
20. Как владелец приложения, я хочу даунтайм деплоя в секунды рестарта без блю-грина, чтобы не строить лишнюю инфраструктуру для MVP.

## Out of scope

- Перенос Sadhana API (Fastify) — позже, тем же pipeline, после окна
  стабилизации ShlokaHub.
- Перенос данных или изменение Neon-топологии; новая DB migration.
- Блю-грин/zero-downtime, staging-окружение, менеджер секретов, Ansible/IaC
  (см. `infra/BACKLOG.md`).
- Сам rewrite на Go — только обеспечение его дешевизны структурой deployment.
- Изменение frontend release lifecycle.
- Автотесты нового деплой-контура сверх CI-smoke: работу деплоя владелец
проверяет вручную по runbook'ам.
