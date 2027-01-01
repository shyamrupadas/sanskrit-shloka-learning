import { expect, test, type Route } from "@playwright/test";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

const longText = Array.from(
  { length: 36 },
  (_, index) => `Строка шлоки ${index + 1}: дхарма-кшетре куру-кшетре`,
).join("\n");
const shloka = {
  code: "long-review",
  displayTitle: "Длинная шлока",
  number: "1",
  personalStatus: "reviewing",
  sourceTitle: "Источник",
  text: longText,
  fullTranslation: "Длинный перевод. ".repeat(40),
} satisfies ApiTypes.LibraryShlokaDto;

test("keeps review header and actions fixed while long content scrolls through completion", async ({ page }) => {
  let releaseItem: (() => void) | undefined;
  const itemReady = new Promise<void>((resolve) => {
    releaseItem = resolve;
  });
  await page.setViewportSize({ width: 320, height: 480 });
  await page.addInitScript(() => {
    localStorage.setItem("sanskrit-shloka-learning.access-token", "access-token-1");
    localStorage.setItem("sanskrit-shloka-learning.account", JSON.stringify({
      email: "learner@example.com",
      id: "account-1",
      roles: [],
    }));
  });
  await page.route(/^http:\/\/127\.0\.0\.1:4173\/api\//, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();

    if (method === "GET" && path === "/api/auth/session") {
      await fulfillJson(route, 200, {
        accessToken: "access-token-1",
        account: { email: "learner@example.com", id: "account-1", roles: [] },
      } satisfies ApiTypes.AuthSessionDto);
      return;
    }
    if (method === "GET" && path === "/api/library/items/long-review") {
      await itemReady;
      await fulfillJson(route, 200, shloka);
      return;
    }
    if (method === "GET" && path === "/api/account/settings") {
      await fulfillJson(route, 200, { hardMode: false, syllableHighlighting: false, wordByWordTranslation: false });
      return;
    }
    if (method === "GET" && path === "/api/dashboard/review-shlokas") {
      await fulfillJson(route, 200, {
        hasReviewingShlokas: true,
        items: [
          { ...shloka, padaUnits: [] },
          { code: "next-review", displayTitle: "Следующая шлока", text: "Текст", padaUnits: [] },
        ],
        remainingCount: 0,
        state: "active",
      } satisfies ApiTypes.DashboardReviewShlokaListDto);
      return;
    }
    if (method === "POST" && path === "/api/library/items/long-review/complete-review") {
      await fulfillJson(route, 201, {
        completedAt: "2026-07-12T12:00:00.000Z",
        result: "remembered_without_error",
        shlokaCode: shloka.code,
        userDay: "2026-07-12",
      } satisfies ApiTypes.CompletedReviewDto);
      return;
    }
    await fulfillJson(route, 404, { message: `Unexpected test request: ${method} ${path}` });
  });

  await page.goto("/library/shlokas/long-review/review");
  const header = page.locator("header");
  const footer = page.locator("footer");
  await expect(page.getByRole("status", { name: "Загрузка повторения" })).toBeVisible();
  await expect(header).toBeInViewport();
  await expect(footer).toHaveCount(0);
  releaseItem?.();
  await expect(page.getByRole("button", { name: "Вспомнил" })).toBeVisible();
  await expect(header).toBeInViewport();
  await expect(footer).toBeInViewport();
  const headerBefore = await header.boundingBox();
  const recallButton = await page.getByRole("button", { name: "Вспомнил" }).boundingBox();

  await page.getByText("Произнесите шлоку по памяти").scrollIntoViewIfNeeded();
  await expect(page.getByText("Текст скрыт")).not.toBeInViewport();
  await page.getByRole("button", { name: "Вспомнил" }).click();
  const assessment = page.getByText("Оцените себя честно", { exact: true });
  const help = page.getByRole("button", { name: "Почему важно оценивать честно" });
  const correct = footer.getByRole("button", { name: "Всё правильно" });
  await expect(assessment).toBeInViewport();
  await expect(help).toBeInViewport();
  const helpBefore = await help.boundingBox();
  await help.hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toBeVisible();
  const bubble = page.locator('[data-slot="tooltip-content"]');
  await expect(bubble).toBeInViewport({ ratio: 1 });
  await expect.poll(() => bubble.evaluate((element) =>
    element.getBoundingClientRect().bottom,
  )).toBeLessThanOrEqual(helpBefore!.y);
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();

  const footerBefore = await footer.boundingBox();
  expect((await correct.boundingBox())?.y).toBe(recallButton?.y);
  const canonicalText = page.getByLabel("Канонический текст шлоки");
  await expect(canonicalText).toContainText("Строка шлоки 36");
  await canonicalText.evaluate((element) => element.scrollIntoView({ block: "end" }));
  await expect.poll(async () => (await canonicalText.boundingBox())?.y ?? 0).toBeLessThan(0);
  const visibleTextBottom = await canonicalText.evaluate((element) => {
    let scrollArea = element.parentElement;
    while (scrollArea && getComputedStyle(scrollArea).overflowY !== "auto") {
      scrollArea = scrollArea.parentElement;
    }
    if (!scrollArea) throw new Error("Review content has no scroll area");
    return Math.min(
      element.getBoundingClientRect().bottom,
      scrollArea.getBoundingClientRect().bottom,
    );
  });
  expect(visibleTextBottom).toBeLessThanOrEqual((await footer.boundingBox())!.y + 1);
  await page.getByRole("region", { name: "Перевод" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("region", { name: "Перевод" })).toBeInViewport({ ratio: 0.01 });
  await expect.poll(async () => page.evaluate(() =>
    document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight,
  )).toBeLessThanOrEqual(1);
  expect((await header.boundingBox())?.y).toBe(headerBefore?.y);
  expect((await footer.boundingBox())?.y).toBe(footerBefore?.y);
  await expect(assessment).not.toBeInViewport();
  await expect(help).not.toBeInViewport();
  await expect(correct).toBeInViewport();

  await correct.click();
  await expect(page.getByRole("heading", { name: "Результат сохранён" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Закончить" })).toBeInViewport();
  await expect.poll(async () => page.evaluate(() =>
    document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight,
  )).toBeLessThanOrEqual(1);

  await page.route("**/api/library/items/long-review", (route) =>
    fulfillJson(route, 500, { message: "Не удалось загрузить повторение" }),
  );
  await page.reload();
  await expect(page.getByText("Ошибка", { exact: true })).toBeVisible();
  await expect(page.getByText("Не удалось загрузить повторение")).toBeVisible();
  await expect(header).toBeInViewport();
  await expect(footer).toHaveCount(0);
  await expect.poll(async () => page.evaluate(() =>
    document.scrollingElement!.scrollHeight - document.scrollingElement!.clientHeight,
  )).toBeLessThanOrEqual(1);
});

test("uses saved reading modes on revealed words, retries saving, and continues to a shloka without glosses", async ({ page }) => {
  const account = { email: "learner@example.com", id: "account-1", roles: [] };
  const padas = ["дхарма-кшетре куру-кшетре", "самавета̄ йуйутсавах̣", "ма̄мака̄х̣ па̄н̣д̣ава̄ш́ чаива", "ким акурвата санджайа"];
  const firstUnits: ApiTypes.ShlokaUnitDto[] = [
    { position: 1, writing: "дхарма", separator: "-", translation: "долг" },
    { position: 2, writing: "кшетре", separator: " ", translation: "поле" },
    { position: 3, writing: "куру-кшетре", separator: "", translation: "Курукшетра" },
  ];
  const legacyPadas = [Array(4).fill(padas[0]).join(" "), ...padas.slice(1)];
  const legacy = {
    code: "legacy-review",
    displayTitle: "Шлока без пословного перевода",
    text: legacyPadas.join("\n"),
    fullTranslation: "Полный перевод старой шлоки.",
    padaUnits: legacyPadas.map((line, index) => ({
      position: index + 1,
      leadingSeparator: "",
      units: line.split(" ").map((writing, unitIndex, words) => ({
        position: unitIndex + 1,
        writing,
        separator: unitIndex < words.length - 1 ? " " : "",
      })),
    })),
  } satisfies ApiTypes.DashboardReviewShlokaDto;
  const translated = {
    ...legacy,
    code: "translated-review",
    displayTitle: "Бхагавад-гита 1.1",
    text: padas.join("\n"),
    fullTranslation: "Дхритараштра спросил: О Санджая, что делали мои сыновья и сыновья Панду, собравшись на священном поле Курукшетра и желая вступить в бой?",
    padaUnits: legacy.padaUnits.map((pada) => pada.position === 1 ? { ...pada, units: firstUnits } : pada),
  } satisfies ApiTypes.DashboardReviewShlokaDto;
  const settings = { hardMode: false, syllableHighlighting: false, wordByWordTranslation: false };
  let saveAttempts = 0;
  let settingsWrites = 0;

  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((testAccount) => {
    localStorage.setItem("sanskrit-shloka-learning.access-token", "access-token-1");
    localStorage.setItem("sanskrit-shloka-learning.account", JSON.stringify(testAccount));
  }, account);
  await page.route(/^http:\/\/127\.0\.0\.1:4173\/api\//, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    switch (`${method} ${path}`) {
      case "GET /api/auth/session":
        return fulfillJson(route, 200, { account, accessToken: "access-token-1" });
      case "GET /api/library/items/translated-review":
        return fulfillJson(route, 200, {
          ...translated, number: "1", padas, personalStatus: "reviewing", sourceTitle: "Бхагавад-гита",
        } satisfies ApiTypes.LibraryShlokaDetailsDto);
      case "GET /api/dashboard/review-shlokas":
        return fulfillJson(route, 200, {
          hasReviewingShlokas: true, items: [translated, legacy], remainingCount: 0, state: "active",
        } satisfies ApiTypes.DashboardReviewShlokaListDto);
      case "GET /api/account/settings":
        return fulfillJson(route, 200, settings);
      case "PATCH /api/account/settings":
        expect(request.postDataJSON()).toEqual({ wordByWordTranslation: true });
        settingsWrites++;
        settings.wordByWordTranslation = true;
        return fulfillJson(route, 200, settings);
      case "POST /api/library/items/translated-review/complete-review":
        expect(request.postDataJSON()).toMatchObject({ result: "remembered_with_hint" });
        if (++saveAttempts === 1) return fulfillJson(route, 500, { message: "Не удалось сохранить результат повторения" });
        break;
      case "POST /api/library/items/legacy-review/complete-review":
        expect(request.postDataJSON()).toMatchObject({ result: "forgot" });
        break;
      default:
        return fulfillJson(route, 404, { message: `Unexpected test request: ${method} ${path}` });
    }
    return fulfillJson(route, 201, {
      completedAt: "2026-07-12T12:00:00.000Z",
      result: request.postDataJSON().result,
      shlokaCode: path.split("/")[4]!,
      userDay: "2026-07-12",
    } satisfies ApiTypes.CompletedReviewDto);
  });

  await page.goto("/library/shlokas/translated-review/review");
  const translation = page.getByRole("button", { name: "Пословный перевод" });
  const syllables = page.getByRole("button", { name: "Подсветка слогов" });
  const fullTranslation = page.getByRole("region", { name: "Перевод" });
  const gloss = page.getByText("долг", { exact: true });
  await expect(page.getByRole("img", { name: "Скрытые строки (4)" })).toBeVisible();
  await expect(translation).toHaveCount(0);
  await expect(syllables).toHaveCount(0);

  await page.getByRole("button", { name: "Нужна подсказка" }).click();
  await expect(syllables).toBeVisible();
  await expect(translation).toHaveAttribute("aria-pressed", "false");
  await translation.click();
  await expect(gloss).toBeVisible();
  await expect(page.getByText("Курукшетра", { exact: true })).toHaveCount(0);
  await expect(fullTranslation).toHaveCount(0);
  await page.getByRole("button", { name: "Ещё подсказка" }).click();
  await expect(page.getByText("Курукшетра", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Скрытые строки (3)" })).toBeVisible();
  await page.getByRole("button", { name: "Вспомнил" }).click();
  await expect(fullTranslation).toContainText(translated.fullTranslation);

  const complete = page.getByRole("button", { name: "Завершить" });
  await complete.click();
  await expect(page.getByRole("alert")).toHaveText("Не удалось сохранить результат повторения");
  await expect(translation).toHaveAttribute("aria-pressed", "true");
  await complete.click();
  await page.getByRole("button", { name: "Повторить следующую" }).click();
  await expect(page).toHaveURL(/\/legacy-review\/review$/);
  await expect(translation).toHaveCount(0);
  await expect(syllables).toHaveCount(0);
  await expect(gloss).toHaveCount(0);

  await page.getByRole("button", { name: "Нужна подсказка" }).click();
  await expect(translation).toBeDisabled();
  const legacyHint = page.getByLabel("Канонический текст шлоки");
  const hintBounds = (await legacyHint.boundingBox())!;
  const maskBounds = (await legacyHint.locator("svg").boundingBox())!;
  expect(hintBounds.height).toBeGreaterThan(maskBounds.height);
  expect(maskBounds.y + maskBounds.height / 2).toBeGreaterThan(hintBounds.y + hintBounds.height / 2);
  await translation.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Пословный перевод не добавлен");
  await page.getByRole("button", { name: "Ещё подсказка" }).click();
  await page.getByRole("button", { name: "Показать весь текст" }).click();
  await expect(complete).toBeEnabled();
  await expect(fullTranslation).toContainText(legacy.fullTranslation);
  await expect(translation).toBeDisabled();
  await expect(gloss).toHaveCount(0);
  expect(settingsWrites).toBe(1);
  expect(saveAttempts).toBe(2);
});

async function fulfillJson(route: Route, status: number, body: unknown): Promise<void> {
  await route.fulfill({ body: JSON.stringify(body), contentType: "application/json", status });
}
