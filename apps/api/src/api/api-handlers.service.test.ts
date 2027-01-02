import "reflect-metadata";

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { AccountSettingsService } from "../accounts/account-settings.service.js";
import { InMemoryAccountRepository } from "../accounts/in-memory-account.repository.js";
import { AuthService } from "../auth/auth.service.js";
import { PasswordHasher } from "../auth/password-hasher.js";
import { CatalogService, ShlokaDataIntegrityError } from "../catalog/catalog.service.js";
import { InMemoryCatalogRepository } from "../catalog/in-memory-catalog.repository.js";
import { buildPadaUnitsFromPadas } from "../catalog/shloka-units.js";
import { DashboardService } from "../dashboard/dashboard.service.js";
import { InMemoryReviewHistoryRepository } from "../dashboard/in-memory-review-history.repository.js";
import { StreakService } from "../dashboard/streak.service.js";
import { InMemoryUserLibraryRepository } from "../library/in-memory-user-library.repository.js";
import { UserLibraryService } from "../library/user-library.service.js";
import type { LearningTipRepository } from "../learning/learning-tip.repository.js";
import { ApiHandlersService } from "./api-handlers.service.js";

describe("ApiHandlersService auth", () => {
  test("rejects registration passwords shorter than six characters", async () => {
    const handlers = createHandlers();

    const response = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "12345",
        passwordConfirmation: "12345",
      },
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.code, "VALIDATION_ERROR");
    assert.deepEqual(response.body.details, ["Пароль должен быть не короче 6 символов"]);
  });

  test("rejects mismatched password confirmation", async () => {
    const handlers = createHandlers();

    const response = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "abcdef",
      },
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.code, "VALIDATION_ERROR");
    assert.deepEqual(response.body.details, ["Пароль и подтверждение должны совпадать"]);
  });

  test("registers, returns the current session, and logs out", async () => {
    const handlers = createHandlers();

    const registerResponse = await handlers.register({
      body: {
        email: "Learner@Example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });

    assert.equal(registerResponse.status, 201);
    assert.equal(registerResponse.body.account.email, "learner@example.com");
    assert.ok(registerResponse.body.accessToken.length > 20);

    const authorization = `Bearer ${registerResponse.body.accessToken}`;
    const sessionResponse = await handlers.getSession({ authorization });
    assert.equal(sessionResponse.status, 200);
    assert.equal(sessionResponse.body.account.email, "learner@example.com");
    assert.deepEqual(sessionResponse.body.account.roles, []);

    const logoutResponse = await handlers.logout({ authorization });
    assert.equal(logoutResponse.status, 204);

    const expiredSessionResponse = await handlers.getSession({ authorization });
    assert.equal(expiredSessionResponse.status, 401);
  });

  test("uses a generic login error for missing email and wrong password", async () => {
    const handlers = createHandlers();

    await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });

    const missingEmailResponse = await handlers.login({
      body: {
        email: "missing@example.com",
        password: "123456",
      },
    });
    const wrongPasswordResponse = await handlers.login({
      body: {
        email: "learner@example.com",
        password: "abcdef",
      },
    });

    assert.equal(missingEmailResponse.status, 401);
    assert.equal(wrongPasswordResponse.status, 401);
    assert.deepEqual(missingEmailResponse.body, wrongPasswordResponse.body);
    assert.equal(missingEmailResponse.body.message, "Неверный email или пароль");
  });

  test("rejects duplicate registrations", async () => {
    const handlers = createHandlers();

    const body = {
      email: "learner@example.com",
      password: "123456",
      passwordConfirmation: "123456",
    };

    assert.equal((await handlers.register({ body })).status, 201);

    const duplicateResponse = await handlers.register({ body });
    assert.equal(duplicateResponse.status, 409);
    assert.equal(duplicateResponse.body.code, "EMAIL_ALREADY_REGISTERED");
  });
});

describe("ApiHandlersService protected resources", () => {
  test("requires authorization for dashboard, library, and account settings", async () => {
    const handlers = createHandlers();

    const dashboardResponse = await handlers.getDashboard({});
    const learningShlokasResponse = await handlers.getLearningShlokas({});
    const reviewShlokasResponse = await handlers.getReviewShlokas({
      timeZone: "UTC",
    });
    const streakResponse = await handlers.getStreak({ timeZone: "UTC" });
    const libraryResponse = await handlers.getLibrary({});
    const itemResponse = await handlers.getItem({ shlokaCode: "missing" });
    const completeLearningResponse = await handlers.completeLearning({
      body: { timeZone: "UTC" },
      shlokaCode: "missing",
    });
    const completeReviewResponse = await handlers.completeReview({
      body: { result: "forgot", timeZone: "UTC" },
      shlokaCode: "missing",
    });
    const settingsResponse = await handlers.getSettings({});
    const updateSettingsResponse = await handlers.updateSettings({
      body: { hardMode: true },
    });

    assert.equal(dashboardResponse.status, 401);
    assert.equal(learningShlokasResponse.status, 401);
    assert.equal(reviewShlokasResponse.status, 401);
    assert.equal(streakResponse.status, 401);
    assert.equal(libraryResponse.status, 401);
    assert.equal(itemResponse.status, 401);
    assert.equal(completeLearningResponse.status, 401);
    assert.equal(completeReviewResponse.status, 401);
    assert.equal(settingsResponse.status, 401);
    assert.equal(updateSettingsResponse.status, 401);
  });

  test("returns a safe data integrity error for a corrupt detailed shloka", async () => {
    const catalog = {
      getLibraryShlokaDetails: async () => {
        throw new ShlokaDataIntegrityError();
      },
    } as unknown as CatalogService;
    const handlers = createHandlers({ catalog });
    const registration = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(registration.status, 201);

    const response = await handlers.getItem({
      authorization: `Bearer ${registration.body.accessToken}`,
      shlokaCode: "corrupt-shloka",
    });

    assert.deepEqual(response, {
      status: 500,
      body: {
        code: "DATA_INTEGRITY_ERROR",
        message: "Не удалось загрузить шлоку",
      },
    });
    assert.doesNotMatch(JSON.stringify(response), /structural invariant|storage|pada/i);
  });

  test("saves hard mode between sessions without changing MVP dashboard behavior", async () => {
    const handlers = createHandlers();
    const registerResponse = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(registerResponse.status, 201);
    const firstAuthorization = `Bearer ${registerResponse.body.accessToken}`;

    const initialSettings = await handlers.getSettings({
      authorization: firstAuthorization,
    });
    assert.deepEqual(initialSettings, {
      status: 200,
      body: { hardMode: false, syllableHighlighting: false, transliteration: "ru", wordByWordTranslation: false },
    });
    const dashboardBeforeUpdate = await handlers.getDashboard({
      authorization: firstAuthorization,
    });

    const updatedSettings = await handlers.updateSettings({
      authorization: firstAuthorization,
      body: { hardMode: true },
    });
    assert.deepEqual(updatedSettings, {
      status: 200,
      body: { hardMode: true, syllableHighlighting: false, transliteration: "ru", wordByWordTranslation: false },
    });

    assert.equal((await handlers.logout({ authorization: firstAuthorization })).status, 204);
    const loginResponse = await handlers.login({
      body: {
        email: "learner@example.com",
        password: "123456",
      },
    });
    assert.equal(loginResponse.status, 200);
    const secondAuthorization = `Bearer ${loginResponse.body.accessToken}`;

    assert.deepEqual(
      await handlers.getSettings({ authorization: secondAuthorization }),
      {
        status: 200,
        body: { hardMode: true, syllableHighlighting: false, transliteration: "ru", wordByWordTranslation: false },
      },
    );
    assert.deepEqual(
      await handlers.getDashboard({ authorization: secondAuthorization }),
      dashboardBeforeUpdate,
    );
  });

  test("persists independent reading modes for the signed-in account", async () => {
    const handlers = createHandlers();
    const credentials = { email: "reader@example.com", password: "123456" };
    const register = async (email: string) => {
      const result = await handlers.register({
        body: { ...credentials, email, passwordConfirmation: credentials.password },
      });
      assert.equal(result.status, 201);
      return `Bearer ${result.body.accessToken}`;
    };
    const authorization = await register(credentials.email);
    const otherAuthorization = await register("other@example.com");
    const defaults = {
      hardMode: false,
      syllableHighlighting: false,
      transliteration: "ru",
      wordByWordTranslation: false,
    } satisfies ApiTypes.AccountSettingsDto;

    assert.deepEqual(await handlers.getSettings({ authorization }), { status: 200, body: defaults });
    assert.equal((await handlers.updateSettings({ authorization, body: {} })).status, 400);
    assert.equal((await handlers.updateSettings({
      authorization,
      body: JSON.parse('{"wordByWordTranslation":null}'),
    })).status, 400);

    assert.equal((await handlers.updateSettings({ authorization, body: { hardMode: true } })).status, 200);
    await Promise.all([
      handlers.updateSettings({ authorization, body: { wordByWordTranslation: true } }),
      handlers.updateSettings({ authorization, body: { syllableHighlighting: true } }),
      handlers.updateSettings({ authorization, body: { transliteration: "en" } }),
    ]);
    assert.equal((await handlers.updateSettings({
      authorization,
      body: JSON.parse('{"transliteration":"de","hardMode":false}'),
    })).status, 400);
    const saved = { ...defaults, hardMode: true, transliteration: "en", wordByWordTranslation: true };
    assert.deepEqual(await handlers.updateSettings({ authorization, body: { syllableHighlighting: false } }), {
      status: 200,
      body: saved,
    });

    assert.equal((await handlers.logout({ authorization })).status, 204);
    const login = await handlers.login({ body: credentials });
    assert.equal(login.status, 200);
    const nextAuthorization = `Bearer ${login.body.accessToken}`;
    assert.deepEqual(await handlers.getSettings({ authorization: nextAuthorization }), {
      status: 200,
      body: saved,
    });
    assert.deepEqual(await handlers.getSettings({ authorization: otherAuthorization }), {
      status: 200,
      body: defaults,
    });
    assert.deepEqual(await handlers.updateSettings({
      authorization: nextAuthorization,
      body: { transliteration: "ru" },
    }), {
      status: 200,
      body: { ...saved, transliteration: "ru" },
    });
  });

  test("returns empty dashboard and library for a new account", async () => {
    const handlers = createHandlers({
      now: () => new Date("2026-08-22T12:00:00.000Z"),
    });

    const registerResponse = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });

    assert.equal(registerResponse.status, 201);
    const authorization = `Bearer ${registerResponse.body.accessToken}`;

    const dashboardResponse = await handlers.getDashboard({ authorization });
    assert.equal(dashboardResponse.status, 200);
    assert.deepEqual(dashboardResponse.body, {
      hasPersonalShlokas: false,
      showStreak: false,
      showReviewBlock: false,
      primaryAction: {
        label: "Добавить",
        target: "/library",
      },
    });

    const libraryResponse = await handlers.getLibrary({ authorization });
    assert.equal(libraryResponse.status, 200);
    assert.equal(libraryResponse.body.defaultTab, "reviewing");
    assert.deepEqual(
      libraryResponse.body.tabs.map((tab) => tab.id),
      ["reviewing", "learning", "available", "all"],
    );
    assert.deepEqual(
      libraryResponse.body.tabs.find((tab) => tab.id === "available"),
      {
        id: "available",
        label: "Доступные",
        emptyTitle: "Вы взяли в работу все шлоки из библиотеки.",
        emptyDescription:
          "Все доступные шлоки уже добавлены в списки «Буду учить» или «Повторяю».",
      },
    );
    assert.deepEqual(libraryResponse.body.allShlokas, []);

    assert.deepEqual(
      await handlers.getLearningShlokas({ authorization, limit: 3 }),
      {
        status: 200,
        body: {
          hasLearningShlokas: false,
          items: [],
          remainingCount: 0,
        },
      },
    );
    assert.deepEqual(
      await handlers.getReviewShlokas({
        authorization,
        limit: 5,
        timeZone: "UTC",
      }),
      {
        status: 200,
        body: {
          hasReviewingShlokas: false,
          items: [],
          remainingCount: 0,
          state: "empty",
        },
      },
    );
    assert.deepEqual(
      await handlers.getStreak({ authorization, timeZone: "UTC" }),
      {
        status: 200,
        body: {
          continuedToday: false,
          days: 0,
          history: [
            { hasActivity: false, userDay: "2026-08-18" },
            { hasActivity: false, userDay: "2026-08-19" },
            { hasActivity: false, userDay: "2026-08-20" },
            { hasActivity: false, userDay: "2026-08-21" },
            { hasActivity: false, userDay: "2026-08-22" },
          ],
        },
      },
    );
  });

  test("validates dashboard list limits and the user timezone", async () => {
    const handlers = createHandlers();
    const registerResponse = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(registerResponse.status, 201);
    const authorization = `Bearer ${registerResponse.body.accessToken}`;

    const learning = await handlers.getLearningShlokas({
      authorization,
      limit: 0,
    });
    const review = await handlers.getReviewShlokas({
      authorization,
      limit: Number.NaN,
      timeZone: "not-a-timezone",
    });
    const completion = await handlers.completeReview({
      authorization,
      body: {
        result: "invalid" as ApiTypes.ReviewResult,
        timeZone: "not-a-timezone",
      },
      shlokaCode: "missing",
    });
    const streak = await handlers.getStreak({
      authorization,
      timeZone: "not-a-timezone",
    });
    const learningCompletion = await handlers.completeLearning({
      authorization,
      body: { timeZone: "not-a-timezone" },
      shlokaCode: "missing",
    });

    assert.equal(learning.status, 400);
    assert.deepEqual(learning.body.details, [
      "Лимит должен быть положительным целым числом",
    ]);
    assert.equal(review.status, 400);
    assert.deepEqual(review.body.details, [
      "Лимит должен быть положительным целым числом",
      "Таймзона пользователя должна быть корректной IANA-таймзоной",
    ]);
    assert.equal(completion.status, 400);
    assert.deepEqual(completion.body.details, [
      "Результат повторения должен быть одним из четырех допустимых значений",
      "Таймзона пользователя должна быть корректной IANA-таймзоной",
    ]);
    assert.equal(streak.status, 400);
    assert.deepEqual(streak.body.details, [
      "Таймзона пользователя должна быть корректной IANA-таймзоной",
    ]);
    assert.equal(learningCompletion.status, 400);
    assert.deepEqual(learningCompletion.body.details, [
      "Таймзона пользователя должна быть корректной IANA-таймзоной",
    ]);
  });
});

describe("ApiHandlersService streak", () => {
  test("counts unique meaningful activity days across gaps of up to three calendar days", async () => {
    const context = await createStreakTestContext(
      "2026-07-09T12:00:00.000Z",
    );
    await addReviewActivity(context, "2026-07-01", 1);
    await addReviewActivity(context, "2026-07-02", 2);
    await addLearningActivity(context, "2026-07-04", 1);
    await addReviewActivity(context, "2026-07-04", 3);
    await addReviewActivity(context, "2026-07-04", 4);
    await addReviewActivity(context, "2026-07-07", 5);

    assert.deepEqual(await getStreak(context), {
      status: 200,
      body: {
        continuedToday: false,
        days: 4,
        history: [
          { hasActivity: false, userDay: "2026-07-05" },
          { hasActivity: false, userDay: "2026-07-06" },
          { hasActivity: true, userDay: "2026-07-07" },
          { hasActivity: false, userDay: "2026-07-08" },
          { hasActivity: false, userDay: "2026-07-09" },
        ],
      },
    });
  });

  test("keeps the series through the third missed day and ends it on the fourth", async () => {
    let now = new Date("2026-07-10T23:59:59.999Z");
    const context = await createStreakTestContext(() => now);
    await addReviewActivity(context, "2026-07-04", 1);
    await addReviewActivity(context, "2026-07-07", 2);

    const thirdMissedDay = await getStreak(context);
    assert.equal(thirdMissedDay.status, 200);
    assert.equal(thirdMissedDay.body.days, 2);

    now = new Date("2026-07-11T00:00:00.000Z");
    assert.deepEqual(await getStreak(context), {
      status: 200,
      body: {
        continuedToday: false,
        days: 0,
        history: [
          { hasActivity: true, userDay: "2026-07-07" },
          { hasActivity: false, userDay: "2026-07-08" },
          { hasActivity: false, userDay: "2026-07-09" },
          { hasActivity: false, userDay: "2026-07-10" },
          { hasActivity: false, userDay: "2026-07-11" },
        ],
      },
    });
  });

  test("starts a new series at one without clearing recent history", async () => {
    const context = await createStreakTestContext(
      "2026-07-12T12:00:00.000Z",
    );
    await addReviewActivity(context, "2026-07-08", 1);
    await addReviewActivity(context, "2026-07-12", 2);

    assert.deepEqual(await getStreak(context), {
      status: 200,
      body: {
        continuedToday: true,
        days: 1,
        history: [
          { hasActivity: true, userDay: "2026-07-08" },
          { hasActivity: false, userDay: "2026-07-09" },
          { hasActivity: false, userDay: "2026-07-10" },
          { hasActivity: false, userDay: "2026-07-11" },
          { hasActivity: true, userDay: "2026-07-12" },
        ],
      },
    });
  });

  test("uses the local user day for the series and history across a UTC boundary", async () => {
    const context = await createStreakTestContext(
      "2026-07-12T00:30:00.000Z",
      "America/Los_Angeles",
    );
    await addReviewActivity(context, "2026-07-07", 1);
    await addReviewActivity(context, "2026-07-09", 2);
    await addReviewActivity(context, "2026-07-11", 3);
    await addReviewActivity(context, "2026-07-12", 4);

    assert.deepEqual(await getStreak(context), {
      status: 200,
      body: {
        continuedToday: true,
        days: 3,
        history: [
          { hasActivity: true, userDay: "2026-07-07" },
          { hasActivity: false, userDay: "2026-07-08" },
          { hasActivity: true, userDay: "2026-07-09" },
          { hasActivity: false, userDay: "2026-07-10" },
          { hasActivity: true, userDay: "2026-07-11" },
        ],
      },
    });
  });
});

describe("ApiHandlersService admin catalog", () => {
  test("rejects admin APIs for unauthenticated and regular users", async () => {
    const handlers = createHandlers();

    const registerResponse = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });

    assert.equal(registerResponse.status, 201);
    const authorization = `Bearer ${registerResponse.body.accessToken}`;

    assert.equal((await handlers.sources({ body: validSourceRequest() })).status, 401);
    assert.equal((await handlers.sources({ authorization, body: validSourceRequest() })).status, 403);
    assert.equal((await handlers.getCatalog({})).status, 401);
    assert.equal((await handlers.getCatalog({ authorization })).status, 403);
    assert.equal((await handlers.getSource({ sourceCode: "source" })).status, 401);
    assert.equal((await handlers.getSource({ authorization, sourceCode: "source" })).status, 403);
    assert.equal(
      (
        await handlers.updateSource({
          sourceCode: "source",
          body: { title: "Источник" },
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await handlers.updateSource({
          authorization,
          sourceCode: "source",
          body: { title: "Источник" },
        })
      ).status,
      403,
    );
    assert.equal((await handlers.getShloka({ shlokaCode: "source-1" })).status, 401);
    assert.equal((await handlers.getShloka({ authorization, shlokaCode: "source-1" })).status, 403);
    assert.equal(
      (
        await handlers.updateShloka({
          shlokaCode: "source-1",
          body: { padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]) },
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await handlers.updateShloka({
          authorization,
          shlokaCode: "source-1",
          body: { padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]) },
        })
      ).status,
      403,
    );
  });

  test("lets admins keep normal user behavior and create all source structures", async () => {
    const handlers = createHandlers();
    const registerResponse = await handlers.register({
      body: {
        email: "admin@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(registerResponse.status, 201);
    handlers.accounts.grantRole(registerResponse.body.account.id, "admin");
    const authorization = `Bearer ${registerResponse.body.accessToken}`;

    const sessionResponse = await handlers.getSession({ authorization });
    assert.equal(sessionResponse.status, 200);
    assert.deepEqual(sessionResponse.body.account.roles, ["admin"]);
    assert.equal((await handlers.getDashboard({ authorization })).status, 200);

    assert.equal(
      (await handlers.sources({
        authorization,
        body: validSourceRequest({ code: "free", structureType: "none" }),
      })).status,
      201,
    );
    assert.equal(
      (await handlers.sources({
        authorization,
        body: validSourceRequest({
          code: "chapters",
          structureType: "chapters",
          chapters: [{ code: "1", title: "Глава 1", order: 1 }],
        }),
      })).status,
      201,
    );
    assert.equal(
      (await handlers.sources({
        authorization,
        body: validSourceRequest({
          code: "parts",
          structureType: "parts",
          parts: [
            {
              code: "1",
              title: "Часть 1",
              order: 1,
              chapters: [{ code: "1", title: "Глава 1", order: 1 }],
            },
          ],
        }),
      })).status,
      201,
    );
  });

  test("validates source metadata and duplicate source codes", async () => {
    const { authorization, handlers } = await createAdminHandlers();

    const invalidResponse = await handlers.sources({
      authorization,
      body: {
        code: "Bad Code",
        title: "",
        structureType: "chapters",
        chapters: [],
      },
    });

    assert.equal(invalidResponse.status, 400);
    assert.ok(invalidResponse.body.details?.includes("Название источника обязательно"));
    assert.ok(invalidResponse.body.details?.includes("Добавьте хотя бы одну главу"));

    const invalidLocationCodes = await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "invalid-location-codes",
        structureType: "parts",
        parts: [
          {
            code: "part-one",
            title: "Часть 1",
            order: 1,
            chapters: [{ code: "chapter-one", title: "Глава 1", order: 1 }],
          },
        ],
      }),
    });

    assert.equal(invalidLocationCodes.status, 400);
    assert.ok(invalidLocationCodes.body.details?.includes("Код части должен содержать только цифры"));
    assert.ok(invalidLocationCodes.body.details?.includes("Код главы должен содержать только цифры"));

    assert.equal((await handlers.sources({ authorization, body: validSourceRequest() })).status, 201);
    assert.equal((await handlers.sources({ authorization, body: validSourceRequest() })).status, 409);
  });

  test("allows the same chapter code inside different source parts", async () => {
    const { authorization, handlers } = await createAdminHandlers();

    const sourceResponse = await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "sb",
        title: "Шримад Бхагаватам",
        structureType: "parts",
        parts: [
          {
            code: "1",
            title: "Песнь 1",
            order: 1,
            chapters: [
              { code: "1", title: "1", order: 1 },
              { code: "2", title: "2", order: 2 },
            ],
          },
          {
            code: "2",
            title: "Песнь 2",
            order: 2,
            chapters: [{ code: "1", title: "1", order: 1 }],
          },
        ],
      }),
    });

    assert.equal(sourceResponse.status, 201);

    const first = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "sb",
        partCode: "1",
        chapterCode: "1",
        number: "1",
        padaUnits: editablePadas(["первая шлока первой песни 1", "первая шлока первой песни 2", "первая шлока первой песни 3", "первая шлока первой песни 4"]),
      },
    });
    const second = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "sb",
        partCode: "2",
        chapterCode: "1",
        number: "1",
        padaUnits: editablePadas(["первая шлока второй песни 1", "первая шлока второй песни 2", "первая шлока второй песни 3", "первая шлока второй песни 4"]),
      },
    });

    assert.equal(first.status, 201);
    assert.equal(first.body.code, "sb-1-1-1");
    assert.equal(second.status, 201);
    assert.equal(second.body.code, "sb-2-1-1");

    const libraryResponse = await handlers.getLibrary({ authorization });
    assert.equal(libraryResponse.status, 200);
    assert.deepEqual(
      libraryResponse.body.allShlokas.map((shloka) => shloka.displayTitle),
      ["Шримад Бхагаватам 1.1.1", "Шримад Бхагаватам 2.1.1"],
    );
  });

  test("creates valid shlokas, orders padas, and exposes them in library order", async () => {
    const { authorization, handlers } = await createAdminHandlers();

    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        structureType: "chapters",
        chapters: [{ code: "2", title: "Глава 2", order: 1 }],
      }),
    });
    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "amrita",
        title: "Амрита",
        structureType: "none",
      }),
    });

    const first = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "2",
        number: "2.47",
        padaUnits: editablePadas(["карманй эвадхикарас те", "ма пхалешу кадачана", "ма кармапхалахетур бхур", "ма те санго сту акармани"]),
        fullTranslation: "Только на действие у тебя право.",
      },
    });
    const second = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "amrita",
        number: "1",
        padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
      },
    });

    assert.equal(first.status, 201);
    assert.equal(first.body.code, "gita-2-2-47");
    assert.equal(first.body.text, "карманй эвадхикарас те\nма пхалешу кадачана\nма кармапхалахетур бхур\nма те санго сту акармани");
    assert.equal(first.body.fullTranslation, "Только на действие у тебя право.");
    assert.equal(first.body.personalStatus, "available");
    assert.equal(second.status, 201);

    const libraryResponse = await handlers.getLibrary({ authorization });
    assert.equal(libraryResponse.status, 200);
    assert.deepEqual(
      libraryResponse.body.allShlokas.map((shloka) => shloka.code),
      ["amrita-1", "gita-2-2-47"],
    );
  });

  test("uses the account transliteration for library, learning and review texts", async () => {
    const { authorization, handlers } = await createAdminHandlers();
    const source = await handlers.sources({ authorization, body: validSourceRequest() });
    assert.equal(source.status, 201);

    const ruPadas = ["  дхарма-кшетрам ।", "йога", "манас", "шантих"];
    const enPadas = ["  dharma-kṣetraṃ ।", "yoga", "manas", "śāntiḥ"];
    const padaUnits = editablePadas(ruPadas.slice(1)).map((pada, index) => ({
      ...pada,
      position: pada.position + 1,
      units: pada.units.map((unit) => ({ ...unit, transliterationEn: enPadas[index + 1]! })),
    }));
    padaUnits.unshift({
      position: 1,
      leadingSeparator: "  ",
      units: [
        { position: 1, separator: "-", transliterationRu: "дхарма", transliterationEn: "dharma", translationRu: "долг" },
        { position: 2, separator: " ।", transliterationRu: "кшетрам", transliterationEn: "kṣetraṃ", translationRu: "поле" },
      ],
    });
    const created = await handlers.shlokas({
      authorization,
      body: { sourceCode: "source", number: "1", padaUnits, fullTranslation: "Полный перевод" },
    });
    assert.equal(created.status, 201);
    const shlokaCode = created.body.code;
    const itemRequest = { authorization, shlokaCode };

    const original = await handlers.getLibrary({ authorization });
    assert.equal(original.status, 200);
    assert.equal(original.body.allShlokas[0]?.text, ruPadas.join("\n"));

    assert.equal((await handlers.updateSettings({ authorization, body: { transliteration: "en" } })).status, 200);
    const library = await handlers.getLibrary({ authorization });
    assert.equal(library.status, 200);
    const enText = enPadas.join("\n");
    assert.equal(library.body.allShlokas[0]?.text, enText);

    const detail = await handlers.getItem(itemRequest);
    assert.equal(detail.status, 200);
    assert.deepEqual(detail.body.padas, enPadas);
    assert.equal(detail.body.text, enText);
    assert.equal(detail.body.fullTranslation, "Полный перевод");
    assert.deepEqual(detail.body.padaUnits[0], {
      position: 1,
      leadingSeparator: "  ",
      units: [
        { position: 1, separator: "-", writing: "dharma", translation: "долг" },
        { position: 2, separator: " ।", writing: "kṣetraṃ", translation: "поле" },
      ],
    });

    const added = await handlers.updateItem({ ...itemRequest, body: { personalStatus: "learning" } });
    assert.equal(added.status, 200);
    assert.equal(added.body.text, enText);
    const learning = await handlers.getLearningShlokas({ authorization });
    assert.equal(learning.status, 200);
    assert.equal(learning.body.items[0]?.text, enText);

    const completed = await handlers.completeLearning({ ...itemRequest, body: { timeZone: "UTC" } });
    assert.equal(completed.status, 200);
    assert.equal(completed.body.shloka.text, enText);
    const review = await handlers.getReviewShlokas({ authorization, timeZone: "UTC" });
    assert.equal(review.status, 200);
    assert.equal(review.body.items[0]?.text, enText);
    assert.deepEqual(review.body.items[0]?.padaUnits, detail.body.padaUnits);

    const admin = await handlers.getShloka(itemRequest);
    assert.equal(admin.status, 200);
    assert.deepEqual(admin.body.padaUnits, padaUnits);
  });

  test("records learning and review activity while preserving reviewing", async () => {
    const learnedAt = new Date("2026-07-12T09:30:00.000Z");
    let now = learnedAt;
    const { authorization, handlers } = await createAdminHandlers({
      now: () => now,
    });

    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        structureType: "chapters",
        chapters: [{ code: "2", title: "Глава 2", order: 1 }],
      }),
    });
    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "2",
        number: "2.47",
        padaUnits: editablePadas(["карманй эвадхикарас те", "ма пхалешу кадачана", "ма кармапхалахетур бхур", "ма те санго сту акармани"]),
      },
    });

    const learner = await handlers.register({
      body: {
        email: "learner@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(learner.status, 201);
    const learnerAuthorization = `Bearer ${learner.body.accessToken}`;

    const initialLibrary = await handlers.getLibrary({ authorization: learnerAuthorization });
    assert.equal(initialLibrary.status, 200);
    const initialShloka = initialLibrary.body.allShlokas.at(0);
    assert.ok(initialShloka);
    assert.equal(initialShloka.personalStatus, "available");
    assert.equal("padas" in initialShloka, false);

    const addResponse = await handlers.updateItem({
      authorization: learnerAuthorization,
      shlokaCode: "gita-2-2-47",
      body: { personalStatus: "learning" },
    });

    assert.equal(addResponse.status, 200);
    assert.equal(addResponse.body.personalStatus, "learning");
    assert.equal("padas" in addResponse.body, false);
    const addedItemResponse = await handlers.getItem({
      authorization: learnerAuthorization,
      shlokaCode: "gita-2-2-47",
    });
    assert.equal(addedItemResponse.status, 200);
    assert.equal(addedItemResponse.body.personalStatus, "learning");
    assert.equal(
      addedItemResponse.body.text,
      "карманй эвадхикарас те\nма пхалешу кадачана\nма кармапхалахетур бхур\nма те санго сту акармани",
    );
    assert.deepEqual(addedItemResponse.body.padas, [
      "карманй эвадхикарас те",
      "ма пхалешу кадачана",
      "ма кармапхалахетур бхур",
      "ма те санго сту акармани",
    ]);
    const afterAddLibrary = await handlers.getLibrary({ authorization: learnerAuthorization });
    assert.equal(afterAddLibrary.status, 200);
    const afterAddShloka = afterAddLibrary.body.allShlokas.at(0);
    assert.ok(afterAddShloka);
    assert.equal(afterAddShloka.personalStatus, "learning");

    const otherLearner = await handlers.register({
      body: {
        email: "other@example.com",
        password: "123456",
        passwordConfirmation: "123456",
      },
    });
    assert.equal(otherLearner.status, 201);
    const otherLibrary = await handlers.getLibrary({ authorization: `Bearer ${otherLearner.body.accessToken}` });
    assert.equal(otherLibrary.status, 200);
    const otherShloka = otherLibrary.body.allShlokas.at(0);
    assert.ok(otherShloka);
    assert.equal(otherShloka.personalStatus, "available");
    const otherItemResponse = await handlers.getItem({
      authorization: `Bearer ${otherLearner.body.accessToken}`,
      shlokaCode: "gita-2-2-47",
    });
    assert.equal(otherItemResponse.status, 200);
    assert.equal(otherItemResponse.body.personalStatus, "available");

    const removeResponse = await handlers.updateItem({
      authorization: learnerAuthorization,
      shlokaCode: "gita-2-2-47",
      body: { personalStatus: "available" },
    });

    assert.equal(removeResponse.status, 200);
    assert.equal(removeResponse.body.personalStatus, "available");
    const afterRemoveLibrary = await handlers.getLibrary({ authorization: learnerAuthorization });
    assert.equal(afterRemoveLibrary.status, 200);
    const afterRemoveShloka = afterRemoveLibrary.body.allShlokas.at(0);
    assert.ok(afterRemoveShloka);
    assert.equal(afterRemoveShloka.personalStatus, "available");

    assert.equal(
      (
        await handlers.updateItem({
          authorization: learnerAuthorization,
          shlokaCode: "gita-2-2-47",
          body: { personalStatus: "learning" },
        })
      ).status,
      200,
    );
    const completeResponse = await handlers.completeLearning({
      authorization: learnerAuthorization,
      body: { timeZone: "UTC" },
      shlokaCode: "gita-2-2-47",
    });

    assert.equal(completeResponse.status, 200);
    assert.equal(completeResponse.body.shloka.personalStatus, "reviewing");
    assert.equal("padas" in completeResponse.body.shloka, false);
    assert.deepEqual(completeResponse.body.remainingLearningShlokas, []);
    const immediateReview = await handlers.getReviewShlokas({
      authorization: learnerAuthorization,
      timeZone: "UTC",
    });
    assert.equal(immediateReview.status, 200);
    assert.deepEqual(
      immediateReview.body.items.map(({ code }) => code),
      ["gita-2-2-47"],
    );
    assert.deepEqual(immediateReview.body.items[0]?.padaUnits, addedItemResponse.body.padaUnits);
    assert.equal(immediateReview.body.state, "active");
    const reviewingRecord = (
      await handlers.userLibraryRepository.listShlokaStatuses(
        learner.body.account.id,
      )
    ).at(0);
    assert.ok(reviewingRecord);
    assert.equal(reviewingRecord.status, "reviewing");
    assert.equal(reviewingRecord.reviewingStartedAt?.toISOString(), learnedAt.toISOString());
    assert.equal(reviewingRecord.reviewingStartedUserDay, "2026-07-12");
    assert.deepEqual(
      await handlers.getStreak({
        authorization: learnerAuthorization,
        timeZone: "UTC",
      }),
      {
        status: 200,
        body: {
          continuedToday: true,
          days: 1,
          history: [
            { hasActivity: false, userDay: "2026-07-08" },
            { hasActivity: false, userDay: "2026-07-09" },
            { hasActivity: false, userDay: "2026-07-10" },
            { hasActivity: false, userDay: "2026-07-11" },
            { hasActivity: true, userDay: "2026-07-12" },
          ],
        },
      },
    );

    const removalFromReviewing = await handlers.updateItem({
      authorization: learnerAuthorization,
      shlokaCode: "gita-2-2-47",
      body: { personalStatus: "available" },
    });
    assert.equal(removalFromReviewing.status, 400);
    const reviewingItem = await handlers.getItem({
      authorization: learnerAuthorization,
      shlokaCode: "gita-2-2-47",
    });
    assert.equal(reviewingItem.status, 200);
    assert.equal(reviewingItem.body.personalStatus, "reviewing");

    now = new Date("2026-07-13T11:00:00.000Z");
    assert.equal(
      (
        await handlers.completeLearning({
          authorization: learnerAuthorization,
          body: { timeZone: "UTC" },
          shlokaCode: "gita-2-2-47",
        })
      ).status,
      200,
    );
    const recordAfterDuplicateCompletion = (
      await handlers.userLibraryRepository.listShlokaStatuses(
        learner.body.account.id,
      )
    ).at(0);
    assert.equal(
      recordAfterDuplicateCompletion?.reviewingStartedAt?.toISOString(),
      learnedAt.toISOString(),
    );
    assert.equal(
      recordAfterDuplicateCompletion?.reviewingStartedUserDay,
      "2026-07-12",
    );
    assert.deepEqual(
      await handlers.getStreak({
        authorization: learnerAuthorization,
        timeZone: "UTC",
      }),
      {
        status: 200,
        body: {
          continuedToday: false,
          days: 1,
          history: [
            { hasActivity: false, userDay: "2026-07-09" },
            { hasActivity: false, userDay: "2026-07-10" },
            { hasActivity: false, userDay: "2026-07-11" },
            { hasActivity: true, userDay: "2026-07-12" },
            { hasActivity: false, userDay: "2026-07-13" },
          ],
        },
      },
    );

    assert.equal(
      (
        await handlers.completeReview({
          authorization: learnerAuthorization,
          body: {
            result: "remembered_without_error",
            timeZone: "UTC",
          },
          shlokaCode: "gita-2-2-47",
        })
      ).status,
      201,
    );
    assert.deepEqual(
      await handlers.getStreak({
        authorization: learnerAuthorization,
        timeZone: "UTC",
      }),
      {
        status: 200,
        body: {
          continuedToday: true,
          days: 2,
          history: [
            { hasActivity: false, userDay: "2026-07-09" },
            { hasActivity: false, userDay: "2026-07-10" },
            { hasActivity: false, userDay: "2026-07-11" },
            { hasActivity: true, userDay: "2026-07-12" },
            { hasActivity: true, userDay: "2026-07-13" },
          ],
        },
      },
    );

    assert.equal(
      (
        await handlers.completeLearning({
          authorization: `Bearer ${otherLearner.body.accessToken}`,
          body: { timeZone: "UTC" },
          shlokaCode: "gita-2-2-47",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await handlers.updateItem({
          authorization: learnerAuthorization,
          shlokaCode: "missing",
          body: { personalStatus: "learning" },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await handlers.completeLearning({
          authorization: learnerAuthorization,
          body: { timeZone: "UTC" },
          shlokaCode: "missing",
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await handlers.getItem({
          authorization: learnerAuthorization,
          shlokaCode: "missing",
        })
      ).status,
      404,
    );
  });

  test("returns admin catalog with empty sources and stable shloka order", async () => {
    const { authorization, handlers } = await createAdminHandlers();

    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "empty",
        title: "Пустой источник",
        structureType: "none",
      }),
    });
    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        structureType: "chapters",
        chapters: [
          { code: "1", title: "Глава 1", order: 1 },
          { code: "2", title: "Глава 2", order: 2 },
        ],
      }),
    });

    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "2",
        number: "10",
        padaUnits: editablePadas(["десятая шлока 1", "десятая шлока 2", "десятая шлока 3", "десятая шлока 4"]),
      },
    });
    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "1",
        number: "2",
        padaUnits: editablePadas(["вторая шлока 1", "вторая шлока 2", "вторая шлока 3", "вторая шлока 4"]),
      },
    });
    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "2",
        number: "2",
        padaUnits: editablePadas(["еще одна вторая 1", "еще одна вторая 2", "еще одна вторая 3", "еще одна вторая 4"]),
      },
    });

    const catalogResponse = await handlers.getCatalog({ authorization });
    assert.equal(catalogResponse.status, 200);
    const emptySource = catalogResponse.body.sources.find((source) => source.code === "empty");
    assert.ok(emptySource);
    assert.deepEqual(emptySource.shlokas, []);

    const gitaSource = catalogResponse.body.sources.find((source) => source.code === "gita");
    assert.ok(gitaSource);
    assert.deepEqual(
      gitaSource.shlokas.map((shloka) => shloka.code),
      ["gita-1-2", "gita-2-2", "gita-2-10"],
    );

    const libraryResponse = await handlers.getLibrary({ authorization });
    assert.equal(libraryResponse.status, 200);
    assert.deepEqual(
      libraryResponse.body.allShlokas.map((shloka) => shloka.code),
      ["gita-1-2", "gita-2-2", "gita-2-10"],
    );
  });

  test("updates source editable fields and rejects immutable structure changes", async () => {
    const { authorization, handlers } = await createAdminHandlers();

    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        description: "Старое описание",
        structureType: "chapters",
        chapters: [{ code: "1", title: "Глава 1", order: 1 }],
      }),
    });
    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "1",
        number: "1",
        padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
      },
    });

    const updated = await handlers.updateSource({
      authorization,
      sourceCode: "gita",
      body: {
        title: "Гита",
        description: "Новое описание",
        chapters: [
          { code: "1", title: "Первая глава", order: 1 },
          { code: "2", title: "Вторая глава", order: 2 },
        ],
      },
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.title, "Гита");
    assert.equal(updated.body.description, "Новое описание");
    assert.deepEqual(
      updated.body.chapters.map((chapter) => chapter.code),
      ["1", "2"],
    );

    const shlokaResponse = await handlers.getShloka({ authorization, shlokaCode: "gita-1-1" });
    assert.equal(shlokaResponse.status, 200);
    assert.equal(shlokaResponse.body.sourceTitle, "Гита");
    assert.equal(shlokaResponse.body.chapterTitle, "Первая глава");

    const removedChapter = await handlers.updateSource({
      authorization,
      sourceCode: "gita",
      body: {
        title: "Гита",
        chapters: [{ code: "2", title: "Вторая глава", order: 2 }],
      },
    });
    assert.equal(removedChapter.status, 400);
    assert.ok(removedChapter.body.details?.includes("Нельзя удалять существующие главы"));

    const changedOrder = await handlers.updateSource({
      authorization,
      sourceCode: "gita",
      body: {
        title: "Гита",
        chapters: [
          { code: "1", title: "Первая глава", order: 2 },
          { code: "2", title: "Вторая глава", order: 1 },
        ],
      },
    });
    assert.equal(changedOrder.status, 400);
    assert.ok(changedOrder.body.details?.includes("Нельзя менять порядок существующих глав"));

    const changedStructure = await handlers.updateSource({
      authorization,
      sourceCode: "gita",
      body: {
        title: "Гита",
        parts: [
          {
            code: "1",
            title: "Часть 1",
            order: 1,
            chapters: [{ code: "1", title: "Первая глава", order: 1 }],
          },
        ],
      },
    });
    assert.equal(changedStructure.status, 400);
    assert.ok(changedStructure.body.details?.includes("Для источника с главами нельзя добавить части"));
  });

  test("saves structured padas atomically and refreshes library reads without changing the reference", async () => {
    const { authorization, handlers } = await createAdminHandlers();
    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        structureType: "chapters",
        chapters: [{ code: "1", title: "1", order: 1 }],
      }),
    });
    const created = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "1",
        number: "1",
        padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
      },
    });

    assert.equal(created.status, 201);
    assert.equal((await handlers.getLibrary({ authorization })).status, 200);

    const newPadas = ["сарва-лока чаива ।", "обновленная вторая", "обновленная третья", "обновленная четвертая"];
    const padaUnits = editablePadas(newPadas.slice(1)).map((pada) => ({ ...pada, position: pada.position + 1 }));
    const firstPada = {
      position: 1,
      leadingSeparator: "",
      units: [
        { position: 1, separator: "-", transliterationRu: "сарва", transliterationEn: "sarva", translationRu: "всех" },
        { position: 2, separator: " ", transliterationRu: "лока", transliterationEn: "loka", translationRu: "миров" },
        { position: 3, separator: "", transliterationRu: "ча", transliterationEn: "cā", translationRu: "и, также" },
        { position: 4, separator: " ।", transliterationRu: "ива", transliterationEn: "iva", translationRu: "словно" },
      ],
    } satisfies ApiTypes.SaveShlokaPadaRequest;
    padaUnits.unshift(firstPada);

    const updated = await handlers.updateShloka({
      authorization,
      shlokaCode: "gita-1-1",
      body: {
        padaUnits,
        fullTranslation: "Новый перевод",
      },
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.code, "gita-1-1");
    assert.equal(updated.body.sourceCode, "gita");
    assert.equal(updated.body.chapterCode, "1");
    assert.equal(updated.body.number, "1");
    assert.deepEqual(updated.body.padas, newPadas);
    assert.equal(updated.body.text, newPadas.join("\n"));
    assert.equal(updated.body.fullTranslation, "Новый перевод");

    const libraryResponse = await handlers.getLibrary({ authorization });
    assert.equal(libraryResponse.status, 200);
    assert.deepEqual(libraryResponse.body.allShlokas, [
      {
        code: "gita-1-1",
        displayTitle: "Бхагавад-гита 1.1",
        sourceTitle: "Бхагавад-гита",
        number: "1",
        text: newPadas.join("\n"),
        personalStatus: "available",
        fullTranslation: "Новый перевод",
      },
    ]);

    const detail = await handlers.getItem({ authorization, shlokaCode: "gita-1-1" });
    assert.equal(detail.status, 200);
    assert.deepEqual(detail.body.padas, newPadas);
    assert.deepEqual(detail.body.padaUnits[0]?.units[2], {
      position: 3, separator: "", writing: "ча", translation: "и, также",
    });

    const invalidPadas = [
      [],
      [...padaUnits].reverse(),
      [{ ...firstPada, units: [...firstPada.units].reverse() }, ...padaUnits.slice(1)],
      ...[
        { translationRu: undefined },
        { translationRu: "  " },
        { transliterationRu: " " },
        { transliterationEn: " " },
        { separator: "-|" },
        { transliterationRu: "са|рва" },
      ].map((missing) => [
        { ...firstPada, units: [{ ...firstPada.units[0], ...missing }, ...firstPada.units.slice(1)] },
        ...padaUnits.slice(1),
      ]),
      [
        { ...firstPada, units: [
          { ...firstPada.units[0], transliterationRu: "сарва-", separator: "" },
          ...firstPada.units.slice(1),
        ] },
        ...padaUnits.slice(1),
      ],
      [
        { ...firstPada, units: [
          ...firstPada.units.slice(0, 3),
          { ...firstPada.units[3], transliterationEn: "\u0304iva" },
        ] },
        ...padaUnits.slice(1),
      ],
    ];
    for (const invalidUnits of invalidPadas) {
      const invalid = await handlers.updateShloka({
        authorization,
        shlokaCode: "gita-1-1",
        body: {
          padaUnits: invalidUnits,
          fullTranslation: "Этот перевод нельзя сохранить",
        } as ApiTypes.UpdateShlokaRequest,
      });
      assert.equal(invalid.status, 400);
    }
    const invalidFullTranslation = await handlers.updateShloka({
      authorization,
      shlokaCode: "gita-1-1",
      body: { padaUnits, fullTranslation: 123 } as unknown as ApiTypes.UpdateShlokaRequest,
    });
    assert.equal(invalidFullTranslation.status, 400);

    const reopened = await handlers.getShloka({ authorization, shlokaCode: "gita-1-1" });
    assert.equal(reopened.status, 200);
    assert.deepEqual(reopened.body, updated.body);
    assert.deepEqual(reopened.body.padaUnits[0], firstPada);
  });

  test("keeps personal progress and review history when canonical catalog data changes", async () => {
    const { authorization, handlers } = await createAdminHandlers();
    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        title: "Бхагавад-гита",
        structureType: "chapters",
        chapters: [{ code: "1", title: "1", order: 1 }],
      }),
    });
    await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        chapterCode: "1",
        number: "1",
        padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
      },
    });

    const registerAccount = async (email: string) => {
      const response = await handlers.register({
        body: {
          email,
          password: "123456",
          passwordConfirmation: "123456",
        },
      });
      assert.equal(response.status, 201);
      return {
        accountId: response.body.account.id,
        authorization: `Bearer ${response.body.accessToken}`,
      };
    };
    const learningAccount = await registerAccount("learning-after-edit@example.com");
    const reviewingAccount = await registerAccount("reviewing-after-edit@example.com");
    const createdAt = new Date("2026-07-10T09:00:00.000Z");
    await Promise.all([
      handlers.userLibraryRepository.setShlokaStatus({
        accountId: learningAccount.accountId,
        createdAt,
        shlokaCode: "gita-1-1",
        status: "learning",
      }),
      handlers.userLibraryRepository.setShlokaStatus({
        accountId: reviewingAccount.accountId,
        createdAt,
        shlokaCode: "gita-1-1",
        status: "learning",
      }),
    ]);
    assert.equal(
      (
        await handlers.userLibraryRepository.markShlokaLearned({
          accountId: reviewingAccount.accountId,
          reviewingStartedAt: new Date("2026-07-10T10:00:00.000Z"),
          reviewingStartedUserDay: "2026-07-10",
          shlokaCode: "gita-1-1",
        })
      ).kind,
      "transitioned",
    );
    await handlers.reviewHistoryRepository.create({
      accountId: reviewingAccount.accountId,
      completedAt: new Date("2026-07-11T09:00:00.000Z"),
      id: "review-before-catalog-edit",
      result: "remembered_with_hint",
      shlokaCode: "gita-1-1",
      userDay: "2026-07-11",
    });

    const learningStatusBefore = await handlers.userLibraryRepository.listShlokaStatuses(
      learningAccount.accountId,
    );
    const reviewingStatusBefore = await handlers.userLibraryRepository.listShlokaStatuses(
      reviewingAccount.accountId,
    );
    const reviewHistoryBefore = handlers.reviewHistoryRepository.listRecords(
      reviewingAccount.accountId,
    );
    assert.equal(learningStatusBefore.at(0)?.status, "learning");
    assert.equal(reviewingStatusBefore.at(0)?.status, "reviewing");
    assert.equal(reviewHistoryBefore.length, 1);

    const updatedShloka = await handlers.updateShloka({
      authorization,
      shlokaCode: "gita-1-1",
      body: {
        padaUnits: editablePadas([
          "обновленная первая",
          "обновленная вторая",
          "обновленная третья",
          "обновленная четвертая",
        ]),
        fullTranslation: "Обновленный перевод",
      },
    });
    const updatedSource = await handlers.updateSource({
      authorization,
      sourceCode: "gita",
      body: {
        title: "Гита",
        chapters: [
          { code: "1", title: "Первая глава", order: 1 },
        ],
      },
    });
    assert.equal(updatedShloka.status, 200);
    assert.equal(updatedSource.status, 200);

    const learningLibrary = await handlers.getLibrary({
      authorization: learningAccount.authorization,
    });
    const reviewingLibrary = await handlers.getLibrary({
      authorization: reviewingAccount.authorization,
    });
    assert.equal(learningLibrary.status, 200);
    assert.equal(reviewingLibrary.status, 200);
    const learningShloka = learningLibrary.body.allShlokas.at(0);
    const reviewingShloka = reviewingLibrary.body.allShlokas.at(0);
    assert.ok(learningShloka);
    assert.ok(reviewingShloka);
    for (const [shloka, personalStatus] of [
      [learningShloka, "learning"],
      [reviewingShloka, "reviewing"],
    ] as const) {
      assert.deepEqual(shloka, {
        code: "gita-1-1",
        displayTitle: "Гита 1.1",
        fullTranslation: "Обновленный перевод",
        number: "1",
        personalStatus,
        sourceTitle: "Гита",
        text: "обновленная первая\nобновленная вторая\nобновленная третья\nобновленная четвертая",
      });
    }
    assert.deepEqual(
      await handlers.userLibraryRepository.listShlokaStatuses(
        learningAccount.accountId,
      ),
      learningStatusBefore,
    );
    assert.deepEqual(
      await handlers.userLibraryRepository.listShlokaStatuses(
        reviewingAccount.accountId,
      ),
      reviewingStatusBefore,
    );
    assert.deepEqual(
      handlers.reviewHistoryRepository.listRecords(
        reviewingAccount.accountId,
      ),
      reviewHistoryBefore,
    );
  });

  test("validates shloka structure, required padas, and unique reference", async () => {
    const { authorization, handlers } = await createAdminHandlers();
    await handlers.sources({
      authorization,
      body: validSourceRequest({
        code: "gita",
        structureType: "chapters",
        chapters: [{ code: "1", title: "Глава 1", order: 1 }],
      }),
    });

    const invalidResponse = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        number: "1",
        padaUnits: [],
      },
    });

    assert.equal(invalidResponse.status, 400);
    assert.ok(invalidResponse.body.details?.some((detail) => detail.startsWith("Заполните все четыре пады шлоки")));

    const invalidStructure = await handlers.shlokas({
      authorization,
      body: {
        sourceCode: "gita",
        number: "1",
        padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
      },
    });

    assert.equal(invalidStructure.status, 400);
    assert.ok(invalidStructure.body.details?.includes("Выберите главу"));

    const request = {
      sourceCode: "gita",
      chapterCode: "1",
      number: "1",
      padaUnits: editablePadas(["первая пада", "вторая пада", "третья пада", "четвертая пада"]),
    };

    const { padaUnits: _padaUnits, ...reference } = request;
    const legacyCreate = {
      ...reference,
      padas: ["первая пада", "вторая пада", "третья пада", "четвертая пада"],
    } as unknown as ApiTypes.CreateShlokaRequest;
    assert.equal((await handlers.shlokas({ authorization, body: legacyCreate })).status, 400);
    assert.equal((await handlers.shlokas({ authorization, body: request })).status, 201);
    assert.equal((await handlers.shlokas({ authorization, body: request })).status, 409);
  });
});

type TestHandlers = ApiHandlersService & {
  accounts: InMemoryAccountRepository;
  reviewHistoryRepository: InMemoryReviewHistoryRepository;
  userLibraryRepository: InMemoryUserLibraryRepository;
};

type StreakTestContext = {
  accountId: string;
  authorization: string;
  handlers: TestHandlers;
  timeZone: string;
};

async function createStreakTestContext(
  now: string | (() => Date),
  timeZone = "UTC",
): Promise<StreakTestContext> {
  const handlers = createHandlers({
    now: typeof now === "string" ? () => new Date(now) : now,
  });
  const registration = await handlers.register({
    body: {
      email: "learner@example.com",
      password: "123456",
      passwordConfirmation: "123456",
    },
  });
  assert.equal(registration.status, 201);

  return {
    accountId: registration.body.account.id,
    authorization: `Bearer ${registration.body.accessToken}`,
    handlers,
    timeZone,
  };
}

async function addReviewActivity(
  context: StreakTestContext,
  userDay: string,
  index: number,
): Promise<void> {
  await context.handlers.reviewHistoryRepository.create({
    accountId: context.accountId,
    completedAt: new Date(`${userDay}T12:00:00.000Z`),
    id: `review-${index}`,
    result: "remembered_without_error",
    shlokaCode: `review-shloka-${index}`,
    userDay,
  });
}

async function addLearningActivity(
  context: StreakTestContext,
  userDay: string,
  index: number,
): Promise<void> {
  const shlokaCode = `learning-shloka-${index}`;
  await context.handlers.userLibraryRepository.setShlokaStatus({
    accountId: context.accountId,
    createdAt: new Date(`${userDay}T10:00:00.000Z`),
    shlokaCode,
    status: "learning",
  });
  await context.handlers.userLibraryRepository.markShlokaLearned({
    accountId: context.accountId,
    reviewingStartedAt: new Date(`${userDay}T12:00:00.000Z`),
    reviewingStartedUserDay: userDay,
    shlokaCode,
  });
}

function getStreak(context: StreakTestContext) {
  return context.handlers.getStreak({
    authorization: context.authorization,
    timeZone: context.timeZone,
  });
}

function createHandlers(
  options: { catalog?: CatalogService; now?: () => Date; tips?: Partial<LearningTipRepository> } = {},
): TestHandlers {
  const accounts = new InMemoryAccountRepository();
  const passwordHasher = new PasswordHasher();
  const auth = new AuthService(accounts, passwordHasher);
  const accountSettings = new AccountSettingsService(accounts);
  const catalog = options.catalog ?? new CatalogService(new InMemoryCatalogRepository());
  const userLibraryRepository = new InMemoryUserLibraryRepository();
  const userLibrary = new UserLibraryService(
    catalog,
    userLibraryRepository,
    options.now ?? (() => new Date()),
  );
  const reviewHistoryRepository = new InMemoryReviewHistoryRepository();
  const dashboard = new DashboardService(
    catalog,
    userLibraryRepository,
    reviewHistoryRepository,
    options.now ?? (() => new Date()),
    { reviewLearnedShlokasImmediately: true },
  );
  const streak = new StreakService(
    userLibraryRepository,
    reviewHistoryRepository,
    options.now ?? (() => new Date()),
  );

  return Object.assign(
    new ApiHandlersService(
      auth,
      accountSettings,
      catalog,
      dashboard,
      streak,
      userLibrary,
      {
        list: async () => [],
        create: async () => { throw new Error("Unexpected tip creation"); },
        update: async () => { throw new Error("Unexpected tip update"); },
        move: async () => { throw new Error("Unexpected tip move"); },
        delete: async () => { throw new Error("Unexpected tip deletion"); },
        ...options.tips,
      },
    ),
    { accounts, reviewHistoryRepository, userLibraryRepository },
  );
}

async function createAdminHandlers(
  options: { now?: () => Date } = {},
): Promise<{
  authorization: string;
  handlers: TestHandlers;
}> {
  const handlers = createHandlers(options);
  const registerResponse = await handlers.register({
    body: {
      email: "admin@example.com",
      password: "123456",
      passwordConfirmation: "123456",
    },
  });
  assert.equal(registerResponse.status, 201);
  handlers.accounts.grantRole(registerResponse.body.account.id, "admin");

  return {
    authorization: `Bearer ${registerResponse.body.accessToken}`,
    handlers,
  };
}

function editablePadas(padas: string[]): ApiTypes.SaveShlokaPadaRequest[] {
  return buildPadaUnitsFromPadas(padas).map(({ position, leadingSeparator, units }) => ({
    position,
    leadingSeparator,
    units: units.map((unit) => ({
      position: unit.position,
      separator: unit.separator,
      transliterationRu: unit.spellingRu,
      transliterationEn: unit.spellingEn,
      translationRu: "Перевод",
    })),
  }));
}

function validSourceRequest(overrides: Partial<ApiTypes.CreateSourceRequest> = {}): ApiTypes.CreateSourceRequest {
  return {
    code: "source",
    title: "Источник",
    structureType: "none",
    ...overrides,
  };
}


describe("ApiHandlersService learning tips", () => {
  test("restricts moves and deletion to admins and publishes their confirmed order, including empty", async () => {
    let items = [
      { id: "first", title: "Первый", text: "Первый текст" },
      { id: "second", title: "Второй", text: "Второй текст" },
    ];
    const original = structuredClone(items);
    const handlers = createHandlers({ tips: {
      list: async () => structuredClone(items),
      move: async (id, direction) => {
        const index = items.findIndex((tip) => tip.id === id);
        if (index < 0) return "not-found";
        const target = index + (direction === "up" ? -1 : 1);
        if (!items[target]) return "edge";
        [items[index], items[target]] = [items[target]!, items[index]!];
        return structuredClone(items);
      },
      delete: async (id) => {
        if (!items.some((tip) => tip.id === id)) return undefined;
        items = items.filter((tip) => tip.id !== id);
        return structuredClone(items);
      },
      create: async (body) => { const tip = { id: "new", ...body }; items.push(tip); return tip; },
    } });
    const move = { tipId: "first", body: { direction: "down" as const } };
    assert.equal((await handlers.move(move)).status, 401);
    assert.equal((await handlers.deleteTip({ tipId: "first" })).status, 401);
    const registration = await handlers.register({ body: { email: "sort@example.com", password: "123456", passwordConfirmation: "123456" } });
    assert.equal(registration.status, 201);
    const authorization = `Bearer ${registration.body.accessToken}`;
    assert.equal((await handlers.move({ ...move, authorization })).status, 403);
    assert.equal((await handlers.deleteTip({ tipId: "first", authorization })).status, 403);
    assert.deepEqual(items, original);
    handlers.accounts.grantRole(registration.body.account.id, "admin");
    for (const body of [null, {}, { direction: "sideways" }]) {
      assert.equal((await handlers.move({ ...move, authorization, body: body as ApiTypes.MoveLearningTipRequest })).status, 400);
    }
    assert.equal((await handlers.move({ ...move, authorization, tipId: "missing" })).status, 404);
    assert.equal((await handlers.move({ ...move, authorization, body: { direction: "up" } })).status, 400);
    assert.deepEqual(await handlers.move({ ...move, authorization }), { status: 200, body: { items: [original[1], original[0]] } });
    assert.deepEqual((await handlers.getTips({ authorization })).body, { items: [original[1], original[0]] });
    const created = await handlers.tips({ authorization, body: { title: "Новый", text: "Текст" } });
    assert.equal(created.status, 201);
    assert.deepEqual((await handlers.getTips({ authorization })).body, { items: [original[1], original[0], created.body] });
    assert.equal((await handlers.deleteTip({ authorization, tipId: "missing" })).status, 404);
    assert.deepEqual(await handlers.deleteTip({ authorization, tipId: "first" }), { status: 200, body: { items: [original[1], created.body] } });
    await handlers.deleteTip({ authorization, tipId: "second" });
    assert.deepEqual(await handlers.deleteTip({ authorization, tipId: "new" }), { status: 200, body: { items: [] } });
    assert.deepEqual(await handlers.getTips({ authorization }), { status: 200, body: { items: [] } });
  });
  test("validates both fields independently of the client without writing invalid input", async () => {
    const { authorization, handlers } = await createAdminHandlers();
    for (const body of [null, {}, { title: 1, text: "Текст" }, { title: "\n\t ", text: "Текст" },
      { title: "Совет", text: "\n\t " }, { title: "я".repeat(121), text: "Текст" },
      { title: "Совет", text: "я".repeat(2001) }]) {
      const request = { authorization, body: body as ApiTypes.SaveLearningTipRequest };
      assert.equal((await handlers.tips(request)).status, 400);
      assert.equal((await handlers.updateTip({ ...request, tipId: "old" })).status, 400);
    }
  });
  test("publishes complete Russian tips for common reading and restricts writes to admins", async () => {
    const items: ApiTypes.LearningTipDto[] = [{ id: "old", title: "Прежний", text: "Текст" }];
    const handlers = createHandlers({ tips: {
      list: async () => items,
      create: async (body) => { const tip = { id: "new", ...body }; items.push(tip); return tip; },
      update: async (id, body) => {
        const index = items.findIndex((tip) => tip.id === id);
        if (index < 0) return undefined;
        return items[index] = { id, ...body };
      },
    } });
    const body = { title: "  Совет  ", text: "  Строка\n\n<b>Обычный текст</b>  " };
    assert.equal((await handlers.tips({ body })).status, 401);
    assert.equal((await handlers.updateTip({ tipId: "old", body })).status, 401);
    const registration = await handlers.register({ body: { email: "editor@example.com", password: "123456", passwordConfirmation: "123456" } });
    assert.equal(registration.status, 201);
    const authorization = `Bearer ${registration.body.accessToken}`;
    assert.equal((await handlers.tips({ authorization, body })).status, 403);
    assert.equal((await handlers.updateTip({ authorization, tipId: "old", body })).status, 403);
    handlers.accounts.grantRole(registration.body.account.id, "admin");
    assert.deepEqual(await handlers.tips({ authorization, body }), {
      status: 201, body: { id: "new", title: "Совет", text: "Строка\n\n<b>Обычный текст</b>" },
    });
    assert.equal((await handlers.updateTip({ authorization, tipId: "old", body: { title: "Изменённый", text: "Новый текст" } })).status, 200);
    assert.deepEqual((await handlers.getTips({ authorization })).body, { items: [
      { id: "old", title: "Изменённый", text: "Новый текст" },
      { id: "new", title: "Совет", text: "Строка\n\n<b>Обычный текст</b>" },
    ] });
    assert.equal((await handlers.updateTip({ authorization, tipId: "missing", body })).status, 404);
  });
  test("requires a session and serves Russian tips to a non-admin, including an empty list", async () => {
    const locales: string[] = [];
    let items = [
      { id: "second", title: "Второй", text: "В серверном порядке" },
      { id: "first", title: "Первый", text: "Стабильные идентификаторы" },
    ];
    const handlers = createHandlers({ tips: { list: async (locale) => { locales.push(locale); return items; } } });
    assert.equal((await handlers.getTips({})).status, 401);
    assert.deepEqual(locales, []);
    const registration = await handlers.register({ body: { email: "tips@example.com", password: "123456", passwordConfirmation: "123456" } });
    assert.equal(registration.status, 201);
    assert.deepEqual(registration.body.account.roles, []);
    const authorization = `Bearer ${registration.body.accessToken}`;
    assert.deepEqual(await handlers.getTips({ authorization }), { status: 200, body: { items } });
    items = [];
    assert.deepEqual(await handlers.getTips({ authorization }), { status: 200, body: { items: [] } });
    assert.deepEqual(locales, ["ru", "ru"]);
  });
});
