# 04 — Закрепить security- и resource-baseline VDS

**What to build:** общий production-host устойчив к типовым SSH-атакам, неконтролируемому росту журналов и кратковременному дефициту памяти, сохраняя минимально необходимую сетевую поверхность и управляемые обновления.

**Blocked by:** 03 — Поднять изолированную HTTP-платформу для четырёх сайтов

**Status:** awaiting-human-review
Accepted: 2026-07-28

Ручная инструкция: [`docs/runbooks/vds-security-resource-baseline.md`](https://github.com/shyamrupadas/infra/blob/main/docs/runbooks/vds-security-resource-baseline.md)

- [x] Firewall использует deny incoming / allow outgoing и публикует только TCP-порты `22`, `80` и `443`; фактически слушающие порты сверены с правилами.
- [x] Fail2ban защищает SSH через firewall с согласованными ограничениями повторных попыток и подтверждённым active state.
- [x] Journald ограничен 200 МБ и сохраняет 2 ГБ свободного места; штатная rotation журналов Nginx, firewall и Fail2ban проверена.
- [x] Security updates устанавливаются ежедневно, автоматическая перезагрузка выключена, а наличие отложенной перезагрузки проверяется оператором.
- [x] При отсутствии swap и наличии не менее 3 ГБ свободного места создан swap размером 1 ГБ; при нехватке места изменение остановлено до освобождения диска или повышения тарифа.
- [x] Итоговая диагностика безопасно фиксирует диск, `MemAvailable`, swap, OOM, load, журналы и ownership без вывода чувствительных runtime-значений.
