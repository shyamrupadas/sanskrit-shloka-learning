import { expect, test } from "@playwright/test";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });

const firstTranslation = "и вместе с тем в перечислении";
const secondTranslation = "сельскохозяйственно".repeat(4);
const shortTranslation = "скажи";
const longWord = "карпан̣йа-дошопахата-свабха̄вах̣";
const shlokaTitle = "Шлока с переводом";

test.beforeEach(async ({ page }) => {
  const padas = [
    [
      { writing: "ча", separator: "", translation: firstTranslation },
      { writing: "ива", separator: "", translation: secondTranslation },
    ],
    [
      { writing: longWord, separator: " " },
      { writing: "брӯхи", separator: "", translation: shortTranslation },
    ],
    [
      { writing: longWord, separator: " " },
      { writing: "тва̄м̇", separator: "" },
    ],
    [{ writing: "йога", separator: "" }],
  ];
  const padaTexts = padas.map((units) => units.map(({ writing, separator }) => writing + separator).join(""));
  const shloka = {
    code: "translated",
    displayTitle: shlokaTitle,
    number: "1",
    personalStatus: "available",
    sourceTitle: "Источник",
    text: padaTexts.join("\n"),
    padas: padaTexts,
    padaUnits: padas.map((units, index) => ({
      position: index + 1,
      leadingSeparator: "",
      units: units.map((unit, position) => ({ ...unit, position: position + 1 })),
    })),
  } satisfies ApiTypes.LibraryShlokaDetailsDto;
  const session = {
    accessToken: "access-token-1",
    account: { email: "learner@example.com", id: "account-1", roles: [] },
  } satisfies ApiTypes.AuthSessionDto;
  let settings: ApiTypes.AccountSettingsDto = {
    hardMode: false,
    syllableHighlighting: false,
    transliteration: "ru",
    wordByWordTranslation: true,
  };
  const responses = new Map<string, unknown>([
    ["/api/auth/session", session],
    ["/api/library/items/translated", shloka],
  ]);
  await page.addInitScript(({ accessToken, account }) => {
    localStorage.setItem("sanskrit-shloka-learning.access-token", accessToken);
    localStorage.setItem("sanskrit-shloka-learning.account", JSON.stringify(account));
  }, session);
  await page.route(/^http:\/\/127\.0\.0\.1:4173\/api\//, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/account/settings") {
      if (request.method() === "PATCH") {
        settings = { ...settings, ...(request.postDataJSON() as ApiTypes.UpdateAccountSettingsRequest) };
      }
      if (request.method() === "GET" || request.method() === "PATCH") {
        await route.fulfill({ json: settings });
        return;
      }
    }
    const response = request.method() === "GET" && responses.get(path);
    await route.fulfill(response ? { json: response } : {
      status: 404,
      json: { message: `Unexpected test request: ${request.method()} ${path}` },
    });
  });

  await page.goto("/library/shlokas/translated");
  await expect(page.getByRole("heading", { name: shlokaTitle })).toBeVisible();
});

test("keeps the first line fixed when toggling word-by-word translation", async ({ page }) => {
  const text = page.getByLabel("Канонический текст шлоки");
  const toggle = page.getByRole("button", { name: "Пословный перевод" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => document.fonts.ready);

  const firstLineTop = () => text.evaluate((verse) => {
    const firstWord = document.createTreeWalker(verse, NodeFilter.SHOW_TEXT).nextNode()!;
    const range = document.createRange();
    range.selectNodeContents(firstWord);
    return range.getBoundingClientRect().top;
  });
  const initialTop = await firstLineTop();
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  expect(await firstLineTop()).toBeCloseTo(initialTop);
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await firstLineTop()).toBeCloseTo(initialTop);
});

test("opens only clipped translations below their captions and dismisses them", async ({ page }) => {
  const text = page.getByLabel("Канонический текст шлоки");
  const firstCaption = text.getByText(firstTranslation, { exact: true });
  const firstTooltip = page.getByRole("tooltip", { name: firstTranslation });
  const secondTooltip = page.getByRole("tooltip", { name: secondTranslation });
  const shortCaption = text.getByText(shortTranslation, { exact: true });

  await shortCaption.hover();
  await expect(page.getByRole("tooltip")).toBeHidden();
  await shortCaption.tap();
  await expect(text.getByRole("button", { name: "брӯхи" })).toHaveCount(0);
  await expect(page.getByRole("tooltip")).toBeHidden();

  await expect(firstCaption).toBeVisible();
  expect(await firstCaption.evaluate((caption) => caption.scrollWidth > caption.clientWidth)).toBe(true);
  await firstCaption.hover();
  await expect(firstTooltip).toBeInViewport({ ratio: 1 });
  const captionBox = (await firstCaption.boundingBox())!;
  expect((await firstTooltip.boundingBox())!.y).toBeGreaterThanOrEqual(captionBox.y + captionBox.height);
  await page.keyboard.press("Escape");
  await expect(firstTooltip).toBeHidden();

  await text.getByRole("button", { name: "ива", exact: true }).tap({ position: { x: 4, y: 4 } });
  await expect(secondTooltip).toBeInViewport({ ratio: 1 });
  expect(await secondTooltip.evaluate((tooltip) => tooltip.scrollWidth <= tooltip.clientWidth)).toBe(true);
  await firstCaption.tap();
  await expect(firstTooltip).toBeVisible();
  await expect(secondTooltip).toBeHidden();
  await firstCaption.tap();
  await expect(firstTooltip).toBeHidden({ timeout: 600 });

  await firstCaption.click();
  await expect(firstTooltip).toBeVisible();
  await firstCaption.click();
  await expect(firstTooltip).toBeHidden({ timeout: 600 });

  await page.clock.install();
  await firstCaption.tap();
  await expect(firstTooltip).toBeVisible();
  await page.clock.runFor(1_500);
  await expect(firstTooltip).toBeVisible();
  await page.clock.runFor(750);
  await expect(firstTooltip).toBeHidden();
});

test("soft wraps both translated and untranslated words flush with the pada", async ({ page }) => {
  const text = page.getByLabel("Канонический текст шлоки");
  await page.setViewportSize({ width: 480, height: 640 });
  await page.evaluate(async () => { await document.fonts.ready; });
  const textBox = (await text.boundingBox())!;
  const longWords = text.getByText(longWord, { exact: true });
  const longWordBox = (await longWords.first().boundingBox())!;
  const gutter = page.viewportSize()!.width - textBox.width;
  await page.setViewportSize({ width: Math.ceil(longWordBox.width + gutter), height: 640 });

  for (const [index, word] of [shortTranslation, "тва̄м̇"].entries()) {
    const wordBox = (await text.getByText(word, { exact: true }).boundingBox())!;
    const padaBox = (await longWords.nth(index).boundingBox())!;
    expect(wordBox.y).toBeGreaterThan(padaBox.y);
    expect(wordBox.x).toBeCloseTo(padaBox.x);
  }
});
