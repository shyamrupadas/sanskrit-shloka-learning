import { expect, test, type Page, type Route } from "@playwright/test";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

const accessTokenStorageKey = "sanskrit-shloka-learning.access-token";
const accountStorageKey = "sanskrit-shloka-learning.account";

for (const viewport of [
  { height: 844, width: 390 },
  { height: 800, width: 360 },
]) {
  test(`keeps settings and admin routes usable at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await mockAdminApi(page);
    await storeAdminSession(page);

    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Настройки" }),
    ).toBeVisible();
    await expect(
      page.getByRole("switch", { name: "Интенсивное повторение" }),
    ).toBeVisible();
    const transliteration = page.getByRole("radiogroup", { name: "Транслитерация" });
    const ru = transliteration.getByRole("radio", { name: "ru" });
    const en = transliteration.getByRole("radio", { name: "en" });
    await expect(ru).toBeChecked();
    await ru.press("ArrowRight");
    await expect(en).toBeChecked();
    await expect(page.getByText("Настройка сохранена")).toBeVisible();
    await expect(page.getByText(adminSession.account.email)).toBeVisible();
    await expectPageFitsViewport(page);

    await page.getByRole("link", { name: "Админка" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(
      page.getByRole("heading", { name: "Админка" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Каталог шлок/ }).click();
    await expect(page).toHaveURL(/\/admin\/catalog$/);
    await expect(page.getByRole("heading", { name: "Каталог шлок" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: longSourceTitle }),
    ).toBeVisible();
    await expect(page.getByText("gita · 1 глава")).toBeVisible();
    await expectPageFitsViewport(page);
    const lastSource = page.getByRole("heading", { name: "Дополнительный источник 8" });
    await lastSource.scrollIntoViewIfNeeded();
    await expect(lastSource).toBeInViewport();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await page.getByRole("link", { name: "Новый источник" }).click();
    await expect(page).toHaveURL(/\/admin\/sources\/new$/);
    await expect(
      page.getByRole("heading", { name: "Новый источник" }),
    ).toBeVisible();
    await expect(page.getByLabel("Код источника")).toBeVisible();
    await page.getByRole("tab", { name: "Части" }).click();
    await expect(page.getByLabel("Код части 1")).toBeVisible();
    await expect(page.getByLabel("Название главы 1")).toBeVisible();
    await expect(page.getByRole("button", { name: /удалить/i })).toHaveCount(0);
    await expectPageFitsViewport(page);

    await page.getByRole("link", { name: "Каталог шлок", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/catalog$/);
    await page.getByRole("link", { name: "Новая шлока" }).click();
    await expect(page).toHaveURL(/\/admin\/shlokas\/new$/);
    await expect(
      page.getByRole("heading", { name: "Новая шлока" }),
    ).toBeVisible();
    await page.getByLabel("Источник").selectOption("mahabharata");
    await expect(page.getByLabel("Часть")).toBeVisible();
    await page.getByLabel("Часть").selectOption("bhishma-parva");
    await expect(page.getByLabel("Глава")).toBeVisible();
    await expect(page.getByLabel("Номер шлоки")).toBeVisible();
    await expectPageFitsViewport(page);
    await page.setViewportSize({ width: viewport.width, height: 500 });
    await expectFormEndReachableWithoutDocumentScroll(page);
    await page.setViewportSize(viewport);

    await page.goto("/admin/sources/gita/edit");
    await expect(
      page.getByRole("heading", { name: "Редактирование источника" }),
    ).toBeVisible();
    await expect(page.getByLabel("Код источника")).toHaveAttribute(
      "readonly",
      "",
    );
    await expect(page.getByLabel("Структура")).toHaveAttribute("readonly", "");
    await expectPageFitsViewport(page);

    await page.goto("/admin/shlokas/mahabharata-bhishma-1-1/edit");
    await expect(
      page.getByRole("heading", { name: "Редактирование шлоки" }),
    ).toBeVisible();
    await expect(page.getByLabel("Часть")).toHaveAttribute("readonly", "");
    await expectPageFitsViewport(page);

    for (const translation of await page.getByRole("textbox", { name: /^Пословный перевод —/ }).all()) {
      await translation.fill("Перевод");
    }
    await page.clock.install();
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(page).toHaveURL(/\/admin\/catalog$/);
    const toast = page.getByRole("region", { name: /^Уведомления/ }).getByText("Шлока сохранена");
    await expect(toast).toBeVisible();
    await page.clock.runFor(4_500);
    await expect(toast).toBeHidden();
  });
}

async function storeAdminSession(page: Page, session: ApiTypes.AuthSessionDto = adminSession): Promise<void> {
  await page.addInitScript(
    ({ accountKey, session, tokenKey }) => {
      window.localStorage.setItem(tokenKey, session.accessToken);
      window.localStorage.setItem(accountKey, JSON.stringify(session.account));
    },
    {
      accountKey: accountStorageKey,
      session,
      tokenKey: accessTokenStorageKey,
    },
  );
}

async function mockAdminApi(page: Page, serverSession: ApiTypes.AuthSessionDto = adminSession): Promise<void> {
  let settings: ApiTypes.AccountSettingsDto = {
    hardMode: false,
    syllableHighlighting: false,
    transliteration: "ru",
    wordByWordTranslation: false,
  };

  await page.route(/^http:\/\/127\.0\.0\.1:4173\/api\//, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (method === "GET" && url.pathname === "/api/auth/session") {
      await fulfillJson(route, 200, serverSession);
      return;
    }

    if (method === "GET" && url.pathname === "/api/dashboard/review-shlokas") {
      await fulfillJson(route, 200, { hasReviewingShlokas: false, items: [], remainingCount: 0, state: "empty" });
      return;
    }

    if (method === "GET" && url.pathname === "/api/dashboard/learning-shlokas") {
      await fulfillJson(route, 200, { hasLearningShlokas: false, items: [], remainingCount: 0 });
      return;
    }

    if (method === "GET" && url.pathname === "/api/dashboard/streak") {
      await fulfillJson(route, 200, { continuedToday: false, days: 0, history: [] });
      return;
    }

    if (method === "GET" && url.pathname === "/api/account/settings") {
      await fulfillJson(route, 200, settings);
      return;
    }

    if (method === "PATCH" && url.pathname === "/api/account/settings") {
      settings = { ...settings, ...(request.postDataJSON() as ApiTypes.UpdateAccountSettingsRequest) };
      await fulfillJson(route, 200, settings);
      return;
    }

    if (method === "GET" && url.pathname === "/api/admin/catalog") {
      await fulfillJson(route, 200, adminCatalog);
      return;
    }

    if (method === "GET" && url.pathname === "/api/admin/sources/options") {
      await fulfillJson(route, 200, sourceOptions);
      return;
    }

    if (method === "GET" && url.pathname === "/api/admin/sources/gita") {
      await fulfillJson(route, 200, chapterSource);
      return;
    }

    if (
      method === "GET" &&
      url.pathname === "/api/admin/shlokas/mahabharata-bhishma-1-1"
    ) {
      await fulfillJson(route, 200, adminShloka);
      return;
    }

    if (method === "PATCH" && url.pathname === "/api/admin/shlokas/mahabharata-bhishma-1-1") {
      const update = request.postDataJSON() as ApiTypes.UpdateShlokaRequest;
      await fulfillJson(route, 200, { ...adminShloka, ...update });
      return;
    }

    await fulfillJson(route, 404, {
      code: "UNEXPECTED_TEST_REQUEST",
      message: `Unexpected test request: ${method} ${url.pathname}`,
    });
  });
}

async function fulfillJson(
  route: Route,
  status: number,
  body: unknown,
): Promise<void> {
  await route.fulfill({
    body: JSON.stringify(body),
    contentType: "application/json",
    status,
  });
}

async function expectPageFitsViewport(page: Page): Promise<void> {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
}

async function expectFormEndReachableWithoutDocumentScroll(page: Page): Promise<void> {
  const lastField = page.getByLabel("Полный перевод");
  await lastField.scrollIntoViewIfNeeded();
  await expect(lastField).toBeInViewport();
  const submit = page.getByRole("button", { name: "Создать шлоку" });
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Новая шлока" })).not.toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}

const adminSession = {
  account: {
    id: "admin-account",
    email: "admin-with-a-long-address@example.com",
    roles: ["admin"],
  },
  accessToken: "admin-access-token",
} satisfies ApiTypes.AuthSessionDto;

const regularSession = {
  account: { ...adminSession.account, roles: [] },
  accessToken: adminSession.accessToken,
} satisfies ApiTypes.AuthSessionDto;

for (const { name, storedSession, serverSession, destination } of [
  { name: "guest", storedSession: null, serverSession: adminSession, destination: "/login" },
  { name: "regular user", storedSession: regularSession, serverSession: regularSession, destination: "/dashboard" },
  { name: "stale saved admin role", storedSession: adminSession, serverSession: regularSession, destination: "/dashboard" },
  { name: "new server admin role", storedSession: regularSession, serverSession: adminSession, destination: "/admin/learning/new" },
  { name: "administrator", storedSession: adminSession, serverSession: adminSession, destination: "/admin/learning/new" },
]) {
  test(`checks the server role on repeated cold admin entry for ${name}`, async ({ page }) => {
    await mockAdminApi(page, serverSession);
    if (storedSession) await storeAdminSession(page, storedSession);

    for (let entry = 0; entry < 2; entry += 1) {
      await page.goto("/admin/learning/new");
      await expect(page).toHaveURL(destination);
      await expectDestinationPage(page, destination);
    }

    if (destination === "/admin/learning/new") {
      await page.reload();
      await expect(page).toHaveURL(destination);
      await expectDestinationPage(page, destination);
    }
  });
}

async function expectDestinationPage(page: Page, destination: string): Promise<void> {
  if (destination === "/login") {
    await expect(page.getByRole("heading", { name: "Вход" })).toBeVisible();
  } else if (destination === "/dashboard") {
    await expect(page.getByRole("navigation", { name: "Основная навигация" })).toBeVisible();
  } else {
    await expect(page.getByRole("heading", { name: "Новый совет" })).toBeVisible();
  }
}

const longSourceTitle =
  "Бхагавад-гита — очень длинное название источника для мобильной проверки";

const chapterSource = {
  code: "gita",
  title: longSourceTitle,
  description: "Диалог Кришны и Арджуны",
  structureType: "chapters",
  chapters: [{ code: "chapter-2", title: "Глава 2", order: 1 }],
  parts: [],
} satisfies ApiTypes.AdminSourceDto;

const adminCatalog = {
  sources: [
    {
      ...chapterSource,
      shlokas: [
        {
          code: "gita-chapter-2-2-47",
          chapterCode: "chapter-2",
          number: "2.47",
          text: "карманй эвадхикарас те сверхдлинноесловобезпробелов ма пхалешу кадачана",
        },
      ],
    },
    ...Array.from({ length: 8 }, (_, index) => ({
      ...chapterSource,
      code: `extra-${index + 1}`,
      title: `Дополнительный источник ${index + 1}`,
      shlokas: [],
    })),
  ],
} satisfies ApiTypes.AdminCatalogDto;

const sourceOptions = {
  sources: [
    chapterSource,
    {
      code: "mahabharata",
      title: "Махабхарата",
      structureType: "parts",
      chapters: [],
      parts: [
        {
          code: "bhishma-parva",
          title: "Бхишма-парва",
          order: 1,
          chapters: [{ code: "chapter-1", title: "Глава 1", order: 1 }],
        },
      ],
    },
  ],
} satisfies ApiTypes.AdminSourceOptionsDto;

const adminShloka = {
  code: "mahabharata-bhishma-1-1",
  sourceCode: "mahabharata",
  sourceTitle: "Махабхарата",
  partCode: "bhishma-parva",
  partTitle: "Бхишма-парва",
  chapterCode: "chapter-1",
  chapterTitle: "Глава 1",
  number: "1",
  text: "дхармакшетре курукшетре\nсамавета юютсавах\nмамаках пандаваш чайва\nким акурвата санджая",
  padas: [
    "дхармакшетре курукшетре",
    "самавета юютсавах",
    "мамаках пандаваш чайва",
    "ким акурвата санджая",
  ],
  padaUnits: [
    "дхармакшетре курукшетре",
    "самавета юютсавах",
    "мамаках пандаваш чайва",
    "ким акурвата санджая",
  ].map((pada, padaIndex) => ({
    position: padaIndex + 1,
    leadingSeparator: "",
    units: pada.split(" ").map((word, wordIndex, words) => ({
      position: wordIndex + 1,
      separator: wordIndex === words.length - 1 ? "" : " ",
      transliterationRu: word,
      transliterationEn: word,
    })),
  })),
  fullTranslation: "На поле дхармы, на поле Куру.",
} satisfies ApiTypes.AdminShlokaDto;
