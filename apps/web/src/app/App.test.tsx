import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { afterEach, describe, expect, it, vi } from "vitest";

import { writeStoredTheme } from "@/shared/design-system/theme";
import {
  expectPath,
  expectStoredSessionCleared,
  mockApi,
  storeTestSession,
  type MockApiRequest,
  type MockApiResponse,
} from "@/shared/test/harness";

import { App } from "./App";

const session = {
  account: {
    id: "account-1",
    email: "learner@example.com",
    roles: [],
  },
  accessToken: "access-token-1",
} satisfies ApiTypes.AuthSessionDto;

const adminSession = {
  account: {
    id: "account-2",
    email: "admin@example.com",
    roles: ["admin"],
  },
  accessToken: "access-token-2",
} satisfies ApiTypes.AuthSessionDto;

const emptyDashboard = {
  hasPersonalShlokas: false,
  showStreak: false,
  showReviewBlock: false,
  primaryAction: {
    label: "Добавить",
    target: "/library",
  },
} satisfies ApiTypes.EmptyDashboardDto;

const emptyDashboardReviewList = {
  hasReviewingShlokas: false,
  items: [],
  remainingCount: 0,
  state: "empty",
} satisfies ApiTypes.DashboardReviewShlokaListDto;

const emptyDashboardLearningList = {
  hasLearningShlokas: false,
  items: [],
  remainingCount: 0,
} satisfies ApiTypes.DashboardLearningShlokaListDto;

const defaultSettings = {
  hardMode: false,
  syllableHighlighting: false,
  transliteration: "ru",
  wordByWordTranslation: false,
} satisfies ApiTypes.AccountSettingsDto;

const emptyLibrary = {
  defaultTab: "reviewing",
  allShlokas: [],
  tabs: [
    {
      id: "reviewing",
      label: "Повторяю",
      emptyTitle: "Пока нет шлок в повторении",
      emptyDescription:
        "Добавьте первую шлоку из общей библиотеки, чтобы начать повторение.",
    },
    {
      id: "learning",
      label: "Буду учить",
      emptyTitle: "Пока нет шлок для заучивания",
      emptyDescription:
        "Выберите шлоку из общего списка и добавьте ее в личную библиотеку.",
    },
    {
      id: "available",
      label: "Доступные",
      emptyTitle: "Вы взяли в работу все шлоки из библиотеки.",
      emptyDescription:
        "Все доступные шлоки уже добавлены в списки «Буду учить» или «Повторяю».",
    },
    {
      id: "all",
      label: "Все",
      emptyTitle: "Библиотека пока пуста",
      emptyDescription:
        "Опубликованные шлоки появятся здесь после наполнения каталога.",
    },
  ],
} satisfies ApiTypes.LibraryResponseDto;

const shlokaDetail = {
  code: "gita-chapter-2-2-47",
  displayTitle: "Бхагавад-гита, Глава 2 2.47",
  sourceTitle: "Бхагавад-гита",
  number: "2.47",
  text: "карманй эвадхикарас те\nма пхалешу кадачана\nма кармапхалахетур бхур\nма те санго сту акармани",
  personalStatus: "learning",
  fullTranslation: "Только на действие у тебя право.",
} satisfies ApiTypes.LibraryShlokaDto;

describe("App auth and empty shell", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-theme");
  });

  it("restores the stored theme on startup before login", async () => {
    mockApi(successfulApi);
    writeStoredTheme("herbarium");

    renderAppAt("/login");

    expect(
      await screen.findByRole("heading", { name: "Вход" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("herbarium");
  });

  it("redirects the root route by session state", async () => {
    mockApi(successfulApi);

    const unauthenticatedView = renderAppAt("/");

    await expectPath("/login");

    unauthenticatedView.unmount();
    storeTestSession(session);

    renderAppAt("/");

    await expectPath("/dashboard");
    const navigation = await screen.findByRole("navigation");
    expect(
      within(navigation).getByRole("link", { name: "Главная" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each(["/login", "/register"])(
    "redirects authenticated auth route %s to the dashboard",
    async (path) => {
      mockApi(successfulApi);
      storeTestSession(session);

      renderAppAt(path);

      await expectPath("/dashboard");
      const navigation = await screen.findByRole("navigation");
      expect(
        within(navigation).getByRole("link", { name: "Главная" }),
      ).toHaveAttribute("aria-current", "page");
    },
  );

  it("navigates between the product sections", async () => {
    const user = userEvent.setup();
    mockApi(successfulApi);
    storeTestSession(session);

    renderAppAt("/dashboard");

    const navigation = await screen.findByRole("navigation", {
      name: "Основная навигация",
    });
    const dashboardLink = within(navigation).getByRole("link", {
      name: "Главная",
    });
    const libraryLink = within(navigation).getByRole("link", {
      name: "Библиотека",
    });
    const learningLink = within(navigation).getByRole("link", {
      name: "Обучение",
    });
    const settingsLink = within(navigation).getByRole("link", {
      name: "Еще",
    });

    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(libraryLink).toHaveAttribute("href", "/library");
    expect(learningLink).toHaveAttribute("href", "/learning");
    expect(settingsLink).toHaveAttribute("href", "/settings");
    expect(within(navigation).getAllByRole("link")).toHaveLength(4);
    await expectActiveNavigationLink(dashboardLink);

    await user.click(learningLink);
    await expectPath("/learning");
    const learningNavigation = await screen.findByRole("navigation", {
      name: "Основная навигация",
    });
    await expectActiveNavigationLink(
      within(learningNavigation).getByRole("link", { name: "Обучение" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Советы" }),
    ).toBeInTheDocument();

    await user.click(
      within(screen.getByRole("navigation", { name: "Основная навигация" }))
        .getByRole("link", { name: "Библиотека" }),
    );
    await expectPath("/library");
    await screen.findByRole("heading", { name: "Библиотека" });
    const libraryNavigation = screen.getByRole("navigation", {
      name: "Основная навигация",
    });
    await expectActiveNavigationLink(
      within(libraryNavigation).getByRole("link", { name: "Библиотека" }),
    );

    await user.click(
      within(libraryNavigation).getByRole("link", { name: "Еще" }),
    );
    await expectPath("/settings");
    await screen.findByRole("heading", { name: "Настройки" });
    const settingsNavigation = screen.getByRole("navigation", {
      name: "Основная навигация",
    });
    await expectActiveNavigationLink(
      within(settingsNavigation).getByRole("link", { name: "Еще" }),
    );

    await user.click(
      within(settingsNavigation).getByRole("link", { name: "Главная" }),
    );
    await expectPath("/dashboard");
    const dashboardNavigation = await screen.findByRole("navigation", {
      name: "Основная навигация",
    });
    await expectActiveNavigationLink(
      within(dashboardNavigation).getByRole("link", { name: "Главная" }),
    );
  });

  it("refreshes a previously opened library after changing transliteration", async () => {
    const user = userEvent.setup();
    let settings: ApiTypes.AccountSettingsDto = { ...defaultSettings };
    mockApi((request) => {
      if (request.path === "/api/account/settings" && request.method === "PATCH") {
        expect(request.body).toEqual({ transliteration: "en" });
        settings = { ...settings, transliteration: "en" };
        return { status: 200, body: settings };
      }
      if (request.path === "/api/library" && request.method === "GET") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            defaultTab: "learning",
            allShlokas: [{
              ...shlokaDetail,
              text: settings.transliteration === "en" ? "dharma-kṣetraṃ" : "дхарма-кшетрам",
            }],
          } satisfies ApiTypes.LibraryResponseDto,
        };
      }
      return successfulApi(request);
    });
    storeTestSession(session);
    renderAppAt("/library");

    const expandCard = () => screen.findByRole("button", { name: `Развернуть ${shlokaDetail.displayTitle}` });
    await user.click(await expandCard());
    expect(screen.getByText("дхарма-кшетрам")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Еще" }));
    const group = await screen.findByRole("radiogroup", { name: "Транслитерация" });
    await user.click(within(group).getByRole("radio", { name: "en" }));
    await screen.findByText("Настройка сохранена");

    await user.click(screen.getByRole("link", { name: "Библиотека" }));
    await user.click(await expandCard());
    expect(screen.getByText("dharma-kṣetraṃ")).toBeInTheDocument();
  });

  it("clears an invalid saved session and redirects to login", async () => {
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/auth/session") {
        return {
          status: 401,
          body: { code: "UNAUTHORIZED", message: "Сессия недействительна" },
        };
      }

      return successfulApi(request);
    });
    storeTestSession(session);

    renderAppAt("/dashboard");

    await expectPath("/login");
    expectStoredSessionCleared();
  });

  it("rechecks an expired session when opening another protected route", async () => {
    let sessionRequests = 0;
    const now = vi.spyOn(Date, "now");
    now.mockReturnValue(1_000);
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/auth/session") {
        sessionRequests += 1;
        return sessionRequests === 1
          ? { status: 200, body: session }
          : {
              status: 401,
              body: { code: "UNAUTHORIZED", message: "Сессия истекла" },
            };
      }
      return successfulApi(request);
    });
    storeTestSession(session);

    try {
      renderAppAt("/dashboard");
      const libraryLink = await screen.findByRole("link", {
        name: "Библиотека",
      });
      now.mockReturnValue(32_000);
      await userEvent.click(libraryLink);

      await expectPath("/login");
      expectStoredSessionCleared();
      expect(sessionRequests).toBe(2);
    } finally {
      now.mockRestore();
    }
  });

  it.each([
    "/dashboard",
    "/streak",
    "/library",
    "/library/shlokas/gita-chapter-2-2-47/learn",
    "/library/shlokas/gita-chapter-2-2-47/review",
    "/learning",
    "/settings",
    "/admin",
  ])(
    "redirects unauthenticated %s visits to login",
    async (path) => {
      mockApi(successfulApi);

      renderAppAt(path);

      await expectPath("/login");
    },
  );

  it("opens the library inside the authenticated layout", async () => {
    mockApi(successfulApi);
    storeTestSession(session);

    renderAppAt("/library");

    const libraryNavigation = await screen.findByRole("navigation");
    expect(
      within(libraryNavigation).getByRole("link", {
        name: "Библиотека",
      }),
    ).toHaveAttribute("aria-current", "page");
  });

  it.each(["/admin", "/admin/sources/gita/edit", "/admin/shlokas/gita-chapter-2-2-47/edit", "/admin/sources/new"])(
    "redirects regular users away from direct admin route %s",
    async (path) => {
      mockApi(successfulApi);
      storeTestSession(session);

      renderAppAt(path);

      await expectPath("/dashboard");
      const navigation = await screen.findByRole("navigation");
      expect(
        within(navigation).getByRole("link", { name: "Главная" }),
      ).toHaveAttribute("aria-current", "page");
    },
  );

  it("opens the admin sections and catalog inside the existing guard and layout", async () => {
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/auth/session") {
        return { status: 200, body: adminSession };
      }
      if (
        request.method === "GET" &&
        request.path === "/api/admin/catalog"
      ) {
        return { status: 200, body: { sources: [] } };
      }

      return successfulApi(request);
    });
    storeTestSession(adminSession);

    renderAppAt("/admin");

    expect(await screen.findByRole("link", { name: /Обучение/ })).toBeVisible();
    await userEvent.click(screen.getByRole("link", { name: /Каталог шлок/ }));
    await expectPath("/admin/catalog");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Каталог шлок" }),
    ).toBeVisible();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("uses the server role when a saved admin role is stale", async () => {
    mockApi(successfulApi);
    storeTestSession({
      ...session,
      account: { ...session.account, roles: ["admin"] },
    });

    renderAppAt("/admin");

    await expectPath("/dashboard");
    expect(await screen.findByRole("navigation", {
      name: "Основная навигация",
    })).toBeInTheDocument();
  });

  it("uses a newly verified admin role on a direct admin visit", async () => {
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/auth/session") {
        return { status: 200, body: adminSession };
      }
      return successfulApi(request);
    });
    storeTestSession({
      ...adminSession,
      account: { ...adminSession.account, roles: [] },
    });

    renderAppAt("/admin");

    expect(await screen.findByRole("link", { name: /Каталог шлок/ })).toBeVisible();
  });

  it("checks the server again before entering admin after a role is revoked", async () => {
    let sessionRequests = 0;
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/auth/session") {
        sessionRequests += 1;
        return {
          status: 200,
          body: sessionRequests === 1 ? adminSession : session,
        };
      }
      return successfulApi(request);
    });
    storeTestSession(adminSession);

    renderAppAt("/settings");
    await userEvent.click(await screen.findByRole("link", { name: "Админка" }));

    await expectPath("/dashboard");
    expect(sessionRequests).toBeGreaterThanOrEqual(2);
  });
});

function renderAppAt(path: string) {
  window.history.pushState({}, "", path);
  return render(<App />);
}

async function expectActiveNavigationLink(
  expectedLink: HTMLElement,
) {
  await waitFor(() => {
    const currentNavigation = screen.getByRole("navigation", {
      name: "Основная навигация",
    });
    expect(
      screen.getAllByRole("navigation", { name: "Основная навигация" }),
    ).toHaveLength(1);
    expect(currentNavigation.closest("footer")).not.toBeNull();
    const activeLinks = within(currentNavigation)
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");

    expect(activeLinks).toHaveLength(1);
    expect(activeLinks[0]).toHaveAttribute("href", expectedLink.getAttribute("href"));
  });
}

function successfulApi({ method, path }: MockApiRequest): MockApiResponse {
  if (method === "GET" && path === "/api/learning/tips") return { status: 200, body: { items: [] } };
  if (method === "POST" && path === "/api/auth/register") {
    return { status: 201, body: session };
  }

  if (method === "POST" && path === "/api/auth/login") {
    return { status: 200, body: session };
  }

  if (method === "GET" && path === "/api/auth/session") {
    return { status: 200, body: session };
  }

  if (method === "POST" && path === "/api/auth/logout") {
    return { status: 204 };
  }

  if (method === "GET" && path === "/api/dashboard") {
    return { status: 200, body: emptyDashboard };
  }

  if (method === "GET" && path === "/api/dashboard/review-shlokas") {
    return { status: 200, body: emptyDashboardReviewList };
  }

  if (method === "GET" && path === "/api/dashboard/learning-shlokas") {
    return { status: 200, body: emptyDashboardLearningList };
  }

  if (method === "GET" && path === "/api/dashboard/streak") {
    return {
      status: 200,
      body: {
        continuedToday: false,
        days: 0,
        history: [
          { hasActivity: false, userDay: "2026-07-08" },
          { hasActivity: false, userDay: "2026-07-09" },
          { hasActivity: false, userDay: "2026-07-10" },
          { hasActivity: false, userDay: "2026-07-11" },
          { hasActivity: false, userDay: "2026-07-12" },
        ],
      } satisfies ApiTypes.DashboardStreakDto,
    };
  }

  if (method === "GET" && path === "/api/account/settings") {
    return { status: 200, body: defaultSettings };
  }

  if (method === "PATCH" && path === "/api/account/settings") {
    return { status: 200, body: defaultSettings };
  }

  if (method === "GET" && path === "/api/library") {
    return {
      status: 200,
      body: {
        ...emptyLibrary,
        allShlokas: [
          {
            code: "gita-chapter-2-2-47",
            displayTitle: "Бхагавад-гита, Глава 2 2.47",
            sourceTitle: "Бхагавад-гита",
            number: "2.47",
            text: "карманй эвадхикарас те\nма пхалешу кадачана",
            personalStatus: "available",
          },
        ],
      },
    };
  }

  if (method === "GET" && path === "/api/library/items/gita-chapter-2-2-47") {
    return { status: 200, body: shlokaDetail };
  }

  return {
    status: 404,
    body: {
      code: "UNEXPECTED_TEST_REQUEST",
      message: `Unexpected test request: ${method} ${path}`,
    },
  };
}
