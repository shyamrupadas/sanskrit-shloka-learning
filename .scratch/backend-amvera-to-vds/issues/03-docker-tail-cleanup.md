# 03: Чистка Docker-хвостов после окна стабильности

**What to build:** По команде владельца после ~недели подтверждённой
стабильности production на VDS (откатная сеть Amvera больше не нужна):
удалить из репозитория наследие временной Amvera-площадки — Dockerfile,
`docker/api-entrypoint.sh`, `amvera.yaml`, скрипт promote-механики
`.github/scripts/backend-release.mjs` вместе с его тестами и всеми вызовами,
ветку `amvera-api`. Удаление приложения Amvera в панели — шаг владельца
(описан в runbook `infra/docs/runbooks/shlokahub-api-post-stability-cleanup.md`).
Спека: `.scratch/backend-amvera-to-vds/spec.md`. До подтверждённой
стабильности Docker-хвосты в репозитории не трогать — они часть откатного
механизма.

**Blocked by:** 02 (Cutover — единственный деплой-контур).

**Status:** awaiting-human-review
Accepted: 2026-12-25

- [ ] `Dockerfile`, `docker/api-entrypoint.sh`, `amvera.yaml` удалены
- [ ] Скрипт promote-механики и его тесты удалены; ссылок/вызовов на них в
      CI и скриптах не осталось
- [ ] Ветка `amvera-api` удалена
- [ ] CI зелёный после чистки: нет битых ссылок на удалённое
- [ ] Владелец удалил приложение Amvera в панели (владельческий шаг,
      фиксируется вручную)
