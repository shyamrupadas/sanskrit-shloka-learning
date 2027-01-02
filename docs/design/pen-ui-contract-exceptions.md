# Исключения из pen.dev UI-контракта

Канонический контракт: `design/pen-design.pen`. Реестр содержит только текущие
намеренные расхождения, явно принятые владельцем продукта. Нерешенные
`UI Contract Collision` хранятся в соответствующих specs/tickets.

## UIE-001 — Статусы и действия карточек библиотеки

- Причина: продуктовый контракт требует показывать личный статус шлоки и
  действия управления, включая `Учить`, `Убрать из списка` и `Повторить`; базовая карточка
  фиксирует только переход к шлоке.
- Design reference: `Product / Shloka Card` (`Vzs9b`), `Библиотека — буду
  учить` (`g0MoYL`).
- Область реализации: `apps/web/src/shared/design-system/components/shloka-card.tsx`,
  `apps/web/src/features/library/ui/library-view.tsx`.
- Условие удаления: сохраненный дизайн получает варианты карточки со статусами и
  соответствующими action sets либо продуктовый контракт перестает их требовать.

## UIE-003 — Раскрытые списки дашборда

- Причина: `Показать еще N` и `Показать все` раскрывают полные списки на месте,
  продолжая существующие вертикальные patterns без отдельных design states.
- Design reference: `Дашборд - обычный` (`xJFoj`), `Product / Review Pack /
  Active` (`MTM4W`), `Product / Want To Learn Block` (`OPAt8`).
- Область реализации: `apps/web/src/features/dashboard/dashboard.page.tsx`.
- Условие удаления: сохраненный дизайн фиксирует оба раскрытых состояния либо
  продуктовый flow больше не раскрывает списки inline.

## UIE-006 — Обязательные поля admin-форм

- Причина: API/domain contract требует коды частей и глав, выбор части,
  неизменяемую ссылку на шлоку и предупреждение об изменении канонического
  текста; design components не фиксируют весь этот функциональный состав.
- Design reference: `Product / Source Admin Form` (`QUgwl`), `Product / Shloka
  Admin Form` (`gkqb9`).
- Область реализации: `apps/web/src/features/admin/source-editor/`,
  `apps/web/src/features/admin/shloka-editor/`.
- Условие удаления: сохраненные admin-form components отражают обязательные
  domain-поля и safety states либо соответствующие требования удалены из
  продукта.
