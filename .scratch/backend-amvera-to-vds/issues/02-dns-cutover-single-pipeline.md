# 02: Cutover — единственный деплой-контур

**What to build:** В день cutover, после обкатки окна наблюдения (первый тикет
уже деплоит на VDS при живом Amvera-проде): владелец переключает CNAME `api`
в Cloudflare с `edge.msk1.amvera.io` на A-запись VDS (DNS only, TTL 300 с) по
runbook `infra/docs/runbooks/shlokahub-api-dns-cutover.md`; агент в тот же
день удаляет из CI promote-механику Amvera — старый backend workflow
(`backend-ci.yml`) и пушинг ветки `amvera-api`. Новый workflow становится
единственным деплой-контуром backend. Приложение Amvera остаётся замороженным
на последнем пре-cutover релизе как аварийный откат (возврат CNAME) на ~неделю;
откат на старую версию, расхождение схемы БД за окно наблюдения — принятый
риск (MVP без пользователей). Спека:
`.scratch/backend-amvera-to-vds/spec.md`.

**Blocked by:** 01 (Трассирующий деплой backend на VDS).

**Status:** awaiting-human-review
Accepted: 2026-12-25

- [ ] Старый Amvera backend workflow удалён из CI, ветка `amvera-api` больше
      не пушится
- [ ] Новый workflow — единственный backend-деплой-контур, зелёный после
      удаления старого
- [ ] Владелец переключил CNAME по cutover-рунбуку; `api.shlokahub.com`
      обслуживается VDS: `/health/ready` отвечает 200 извне, TLS Certbot
      настроен по образцу статических сайтов
- [ ] UFW на VDS открывает только 22/80/443 (8080 закрыт снаружи)
- [ ] Uptime-проверка hetrixtools `https://api.shlokahub.com/health/ready`
      зелёная после переключения
- [ ] Amvera-приложение заморожено на последнем пре-cutover релизе; процедура
      отката (возврат CNAME) описана в cutover-рунбуке

**Implementation notes:** Удалён `.github/workflows/backend-ci.yml` — Amvera
promote-механика (`backend-release.mjs`) больше не запускается и ветка
`amvera-api` больше не пушится. `.github/workflows/backend-vds-deploy.yml`
остался единственным backend-деплой-контуром; файлы Docker/Amvera-хвостов и
скрипт с тестами оставлены до тикета 03 по спеке. Владельцу остаётся выполнить
ручные шаги по `shlokahub-api-dns-cutover.md` и `shlokahub-api-vds-platform.md`:
переключить CNAME `api` в Cloudflare на A-запись VDS, выпустить TLS Certbot,
заменить vhost, проверить внешний smoke/CORS, убедиться в UFW 22/80/443 и
зелёной проверке hetrixtools, заморозить Amvera на последнем пре-cutover
релизе, а после push в `main` подтвердить зелёный прогон нового workflow.
