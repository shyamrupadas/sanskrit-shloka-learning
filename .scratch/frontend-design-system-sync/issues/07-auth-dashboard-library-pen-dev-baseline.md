# 07 — Перевести auth, dashboard и library baseline на pen.dev design system

**What to build:** Перевести видимый baseline экранов auth, dashboard и library на pen.dev-синхронизированные tokens и project components, сохранив существующее поведение продукта. После среза пользователь должен видеть согласованный визуальный язык на входе, регистрации, дашборде, библиотеке и странице шлоки, а route-level проверки должны подтверждать пользовательские состояния вместо приватной структуры компонентов.

**Blocked by:** None — can start immediately

**Status:** awaiting-human-review
Accepted: 2026-07-11

- [x] Экраны регистрации и входа используют pen.dev-синхронизированную тему, поля и кнопки без изменения auth behavior.
- [x] Dashboard states используют project components для review pack, want-to-learn block, streak indicator, empty state и shloka card там, где они применимы.
- [x] Library tabs, search state, shloka cards, empty states и страница шлоки используют project components или явно зафиксированное UI-contract решение.
- [x] Пустые состояния вкладок используют общий `Product / Empty State`.
- [x] Длинные названия и текст шлок не ломают mobile layout.
- [x] Dashboard остается спокойным по визуальной плотности и не усиливает давление количеством повторений сверх pen.dev-паттерна.
- [x] Route-level tests покрывают пользовательские состояния auth, dashboard и library без проверки приватной композиции project components.
- [x] Playwright или существующий full-app seam проверяет ключевые auth/dashboard/library экраны на mobile-first размерах, включая `390x844` и `360x800`.
- [x] Existing routes, route params, query keys, localStorage keys, API calls and generated API artifacts не меняются.
- [x] Backend, схема базы данных и данные не меняются; новые DB migrations не требуются.
- [x] Обязательные frontend-проверки проходят.

## Parent

`.scratch/frontend-design-system-sync/spec.md`

## pen.dev references

- Экран: `Регистрация` (`Wklvv`)
- Экран: `Вход` (`J9sKf`)
- Экран: `Дашборд - обычный` (`xJFoj`)
- Экран: `Дашборд - новый пользователь` (`iT1Xy`)
- Экран: `Дашборд - повторения завершены` (`V5wKHO`)
- Экран: `Библиотека — повторяю` (`fLWms`)
- Экран: `Библиотека — буду учить` (`g0MoYL`)
- Экран: `Библиотека — все` (`tCzug`)
- Экран: `Библиотека — нет результатов` (`LeWUO`)
- Экран: `Страница шлоки` (`Q0ALx5`)
- Компонент: `Product / Shloka Card` (`Vzs9b`)
- Компонент: `Product / Empty State` (`RPtlw`)
- Компонент: `Product / Tabs / Library` (`T8Ktz7`)
- Компонент: `Product / Review Pack / Active` (`MTM4W`)
- Компонент: `Product / Review Pack / Completed` (`zE99y`)
- Компонент: `Product / Want To Learn Block` (`OPAt8`)
- Компонент: `Product / Want To Learn Block / Empty` (`Kir4Y`)
- Компонент: `Product / Streak Indicator` (`e16iU`)

## Принятые UI-решения

- Решение пользователя от 2026-07-11: активное состояние library tabs следует
  фактически выбранной вкладке. Экранные инстансы `Библиотека — повторяю`
  (`fLWms`), `Библиотека — буду учить` (`g0MoYL`), `Библиотека — все`
  (`tCzug`) и `Библиотека — нет результатов` (`LeWUO`) обновлены в pen.dev.
- Базовая строка `Product / Shloka Row` (`Vzs9b`) показывает отображаемое
  название шлоки. Варианты строки библиотеки показывают статус и действие.
- Решение пользователя от 2026-07-11: вкладки `Повторяю` и
  `Буду учить` используют общий визуальный контракт `Product / Empty State`
  (`RPtlw`) с продуктовыми текстами API и опциональным action. Dashboard
  передает action, library empty/search states сохраняют текущее поведение без
  action.
- Раскрытые списки дашборда исключены из baseline-среза: текущий публичный
  API возвращает только `EmptyDashboardDto`, поэтому active/completed review
  pack, streak и раскрываемый want-to-learn list недостижимы без запрещенного
  изменения API-контракта.

## Результат

- Auth forms переведены на pen.dev-синхронизированные поля, размеры controls,
  карточки и checkbox `Показать пароль`; регистрация, вход, валидация и
  redirects сохранены.
- Добавлены shared project components `EmptyState`, `LibraryTabs` и
  `ShlokaCard`; dashboard использует локальный empty want-to-learn block поверх
  общего `EmptyState`.
- Library получила синхронизированные tabs, search field, карточки, empty/search
  states и минимальную страницу шлоки. Действия карточки зависят от статуса
  шлоки и выбранной вкладки.
- Route-level tests проверяют доступные пользовательские состояния, а
  Playwright проверяет auth, empty dashboard, library, длинную карточку,
  страницу шлоки и navigation shell на `390x844` и `360x800`.
- Маршруты, params, query/localStorage keys, API calls, generated API artifacts,
  backend и БД не менялись; миграции не требуются.

pen.dev references:

- Screens: `Регистрация` (`Wklvv`), `Вход` (`J9sKf`),
  `Дашборд - новый пользователь` (`iT1Xy`), `Библиотека — повторяю`
  (`fLWms`), `Библиотека — буду учить` (`g0MoYL`), `Библиотека — все`
  (`tCzug`), `Библиотека — нет результатов` (`LeWUO`), `Страница шлоки`
  (`Q0ALx5`).
- Components: `Core / Button / Primary` (`M6qnk`), `Core / Field / Input`
  (`VvKs5`), `Product / Field / Email` (`PEmail`),
  `Product / Field / Password` (`PPass`), `Product / Shloka Card` (`Vzs9b`),
  `Product / Empty State` (`RPtlw`), `Product / Tabs / Library` (`T8Ktz7`),
  `Product / Want To Learn Block / Empty` (`Kir4Y`),
  `Product / Bottom Navigation` (`S7Pta`).
