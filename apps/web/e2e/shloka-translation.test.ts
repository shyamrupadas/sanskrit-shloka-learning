import { expect, test } from "@playwright/test";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

test.use({ hasTouch: true, viewport: { width: 320, height: 640 } });

test("opens the full word translation from the original and its caption", async ({ page }) => {
  const firstTranslation = "и вместе с тем в перечислении";
  const secondTranslation = "сельскохозяйственно".repeat(4);
  const padas = ["чаива", "дхарма", "карма", "йога"];
  const shloka = {
    code: "translated",
    displayTitle: "Шлока с переводом",
    number: "1",
    personalStatus: "available",
    sourceTitle: "Источник",
    text: padas.join("\n"),
    padas,
    padaUnits: padas.map((writing, index) => ({
      position: index + 1,
      leadingSeparator: "",
      units: index === 0 ? [
        { position: 1, writing: "ча", separator: "", translation: firstTranslation },
        { position: 2, writing: "ива", separator: "", translation: secondTranslation },
      ] : [{ position: 1, writing, separator: "" }],
    })),
  } satisfies ApiTypes.LibraryShlokaDetailsDto;
  const session = {
    accessToken: "access-token-1",
    account: { email: "learner@example.com", id: "account-1", roles: [] },
  } satisfies ApiTypes.AuthSessionDto;
  const settings = {
    hardMode: false,
    syllableHighlighting: false,
    wordByWordTranslation: true,
  } satisfies ApiTypes.AccountSettingsDto;
  const responses = new Map<string, unknown>([
    ["/api/auth/session", session],
    ["/api/account/settings", settings],
    ["/api/library/items/translated", shloka],
  ]);
  await page.addInitScript(({ accessToken, account }) => {
    localStorage.setItem("sanskrit-shloka-learning.access-token", accessToken);
    localStorage.setItem("sanskrit-shloka-learning.account", JSON.stringify(account));
  }, session);
  await page.route(/^http:\/\/127\.0\.0\.1:4173\/api\//, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const response = request.method() === "GET" && responses.get(path);
    await route.fulfill(response ? { json: response } : {
      status: 404,
      json: { message: `Unexpected test request: ${request.method()} ${path}` },
    });
  });

  await page.goto("/library/shlokas/translated");
  await expect(page.getByRole("heading", { name: shloka.displayTitle })).toBeVisible();
  const text = page.getByLabel("Канонический текст шлоки");
  const firstCaption = text.getByText(firstTranslation, { exact: true });
  const firstTooltip = page.getByRole("tooltip", { name: firstTranslation });
  const secondTooltip = page.getByRole("tooltip", { name: secondTranslation });

  await expect(firstCaption).toBeVisible();
  expect(await firstCaption.evaluate((caption) => caption.scrollWidth > caption.clientWidth)).toBe(true);
  await firstCaption.hover();
  await expect(firstTooltip).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(firstTooltip).toBeHidden();

  await text.getByRole("button", { name: "ива", exact: true }).tap({ position: { x: 4, y: 4 } });
  await expect(secondTooltip).toBeInViewport({ ratio: 1 });
  expect(await secondTooltip.evaluate((tooltip) => tooltip.scrollWidth <= tooltip.clientWidth)).toBe(true);
  await firstCaption.tap();
  await expect(firstTooltip).toBeVisible();
  await expect(secondTooltip).toBeHidden();
});
