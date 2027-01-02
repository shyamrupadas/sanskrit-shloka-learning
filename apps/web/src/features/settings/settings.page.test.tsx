import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { afterEach, describe, expect, it } from "vitest";

import {
  THEME_STORAGE_KEY,
  readStoredTheme,
  writeStoredTheme,
} from "@/shared/design-system/theme";
import { routePaths, routeSegments } from "@/shared/model/routes";
import {
  adminSession,
  expectPath,
  expectStoredSessionCleared,
  mockApi,
  renderWithTestProviders,
  session,
  storeTestSession,
  type MockApiRequest,
  type MockApiResponse,
} from "@/shared/test/harness";

import { SettingsPage } from "./settings.page";

const defaultSettings = {
  hardMode: false,
  syllableHighlighting: false,
  transliteration: "ru",
  wordByWordTranslation: false,
} satisfies ApiTypes.AccountSettingsDto;

describe("settings page", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-theme");
    document
      .querySelector('meta[name="theme-color"]')
      ?.remove();
  });

  it("loads and saves hard mode for a regular account", async () => {
    const user = userEvent.setup();
    let hardMode = false;
    let updateBody: unknown;
    const fetchMock = mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/account/settings") {
        return { status: 200, body: { ...defaultSettings, hardMode } };
      }

      if (
        request.method === "PATCH" &&
        request.path === "/api/account/settings"
      ) {
        updateBody = request.body;
        hardMode = (
          request.body as ApiTypes.UpdateAccountSettingsRequest
        ).hardMode ?? hardMode;
        return { status: 200, body: { ...defaultSettings, hardMode } };
      }

      return successfulSettingsApi(request);
    });
    storeTestSession(session);

    const settingsView = renderSettings();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Настройки",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "Управляйте предпочтениями и доступом к учетной записи.",
      ),
    ).not.toBeInTheDocument();
    expect(await screen.findByText(session.account.email)).toBeInTheDocument();
    const hardModeToggle = await screen.findByRole("switch", {
      name: "Интенсивное повторение",
    });
    expect(hardModeToggle).not.toBeChecked();
    expect(
      screen.queryByRole("link", { name: "Админка" }),
    ).not.toBeInTheDocument();

    await user.click(hardModeToggle);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Настройка сохранена",
    );
    expect(hardModeToggle).toBeChecked();
    expect(updateBody).toEqual({ hardMode: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account/settings",
      expect.objectContaining({ method: "PATCH" }),
    );

    settingsView.unmount();
    renderSettings();

    expect(
      await screen.findByRole("switch", {
        name: "Интенсивное повторение",
      }),
    ).toBeChecked();
  });

  it("saves Latin transliteration and restores the saved option when a later update fails", async () => {
    const user = userEvent.setup();
    let settings: ApiTypes.AccountSettingsDto = { ...defaultSettings };
    mockApi((request) => {
      if (request.path === "/api/account/settings") {
        if (request.method === "GET") {
          return { status: 200, body: settings };
        }
        if (request.method === "PATCH" && settings.transliteration === "ru") {
          expect(request.body).toEqual({ transliteration: "en" });
          settings = { ...settings, transliteration: "en" };
          return { status: 200, body: settings };
        }
        if (request.method === "PATCH") {
          expect(request.body).toEqual({ transliteration: "ru" });
          return { status: 500, body: { code: "UNAVAILABLE", message: "Сохранение недоступно" } };
        }
      }

      return successfulSettingsApi(request);
    });
    storeTestSession(session);
    const view = renderSettings();

    const group = await screen.findByRole("radiogroup", { name: "Транслитерация" });
    expect(within(group).getByRole("radio", { name: "ru", checked: true })).toBeEnabled();
    await user.click(within(group).getByRole("radio", { name: "en" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Настройка сохранена");
    expect(within(group).getByRole("radio", { name: "en", checked: true })).toBeEnabled();
    view.unmount();

    renderSettings();
    const restored = await screen.findByRole("radiogroup", { name: "Транслитерация" });
    expect(within(restored).getByRole("radio", { name: "en", checked: true })).toBeInTheDocument();
    await user.click(within(restored).getByRole("radio", { name: "ru" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Сохранение недоступно");
    expect(within(restored).getByRole("radio", { name: "en", checked: true })).toBeEnabled();
  });

  it("shows the theme switcher after hard mode and saves the selected theme", async () => {
    const user = userEvent.setup();
    mockApi(successfulSettingsApi);
    storeTestSession(session);
    renderSettings();

    const hardModeToggle = await screen.findByRole("switch", {
      name: "Интенсивное повторение",
    });
    const themeGroup = screen.getByRole("radiogroup", { name: "Тема" });
    const radios = within(themeGroup).getAllByRole("radio");

    expect(radios.map((radio) => radio.textContent)).toEqual([
      "Стандарт",
      "Литера",
      "Гербарий",
    ]);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    expect(radios[1]).toHaveAttribute("aria-checked", "false");
    expect(document.documentElement.dataset.theme).toBe("minimalism");
    expect(hardModeToggle.closest("section")?.nextElementSibling).toBe(
      themeGroup.closest("section"),
    );

    await user.click(radios[1]!);

    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(radios[0]).toHaveAttribute("aria-checked", "false");
    expect(document.documentElement.dataset.theme).toBe("litera");
    expect(readStoredTheme()).toBe("litera");
  });

  it("restores the stored theme and supports keyboard navigation", async () => {
    const user = userEvent.setup();
    mockApi(successfulSettingsApi);
    storeTestSession(session);
    writeStoredTheme("herbarium");
    renderSettings();

    const themeGroup = await screen.findByRole("radiogroup", {
      name: "Тема",
    });
    const radios = within(themeGroup).getAllByRole("radio");

    expect(radios[2]).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.dataset.theme).toBe("herbarium");

    radios[2]!.focus();
    await user.keyboard("{ArrowLeft}");

    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[1]);
    expect(document.documentElement.dataset.theme).toBe("litera");
    expect(readStoredTheme()).toBe("litera");

    await user.keyboard("{Home}");

    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[0]);

    await user.keyboard("{ArrowRight}");
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[1]);

    await user.keyboard("{ArrowDown}");
    expect(radios[2]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[2]);

    await user.keyboard("{ArrowUp}");
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[1]);

    await user.keyboard("{End}");
    expect(radios[2]).toHaveAttribute("aria-checked", "true");
    expect(document.activeElement).toBe(radios[2]);
  });

  it("falls back to Minimalism for an unknown stored theme", async () => {
    mockApi(successfulSettingsApi);
    storeTestSession(session);
    window.localStorage.setItem(THEME_STORAGE_KEY, "unknown");
    renderSettings();

    const themeGroup = await screen.findByRole("radiogroup", {
      name: "Тема",
    });
    const radios = within(themeGroup).getAllByRole("radio");

    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    expect(document.documentElement.dataset.theme).toBe("minimalism");
  });

  it("preserves the pending value and shows a save error", async () => {
    const user = userEvent.setup();
    let resolveUpdate!: (response: MockApiResponse) => void;
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/account/settings") {
        return { status: 200, body: defaultSettings };
      }

      if (
        request.method === "PATCH" &&
        request.path === "/api/account/settings"
      ) {
        return new Promise<MockApiResponse>((resolve) => {
          resolveUpdate = resolve;
        });
      }

      return successfulSettingsApi(request);
    });
    storeTestSession(session);
    renderSettings();

    const hardModeToggle = await screen.findByRole("switch", {
      name: "Интенсивное повторение",
    });
    await user.click(hardModeToggle);

    expect(hardModeToggle).toBeChecked();
    expect(hardModeToggle).toBeDisabled();

    resolveUpdate({
      status: 500,
      body: {
        code: "SETTINGS_UNAVAILABLE",
        message: "Настройки временно недоступны",
      },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Настройки временно недоступны",
    );
    expect(hardModeToggle).not.toBeChecked();
    expect(hardModeToggle).toBeEnabled();
  });

  it("shows the admin action only to an admin account", async () => {
    const user = userEvent.setup();
    mockApi(successfulSettingsApi);
    storeTestSession(adminSession);
    renderSettings();

    expect(
      await screen.findByText(adminSession.account.email),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Учётная запись" })).toBeVisible();
    expect(
      screen.queryByText(
        "Пополняйте и исправляйте общую библиотеку шлок.",
      ),
    ).not.toBeInTheDocument();
    const adminAction = screen.getByRole("link", { name: "Админка" });
    expect(adminAction).toHaveAttribute("href", routePaths.admin);

    await user.click(adminAction);

    await expectPath(routePaths.admin);
    expect(
      screen.getByRole("heading", { name: "Admin catalog" }),
    ).toBeInTheDocument();
  });

  it("logs out, clears the session, and opens the login route", async () => {
    const user = userEvent.setup();
    mockApi(successfulSettingsApi);
    storeTestSession(session);
    renderSettings();

    expect(await screen.findByText(session.account.email)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Выйти" }));

    await expectPath(routePaths.login);
    expectStoredSessionCleared();
    expect(screen.getByRole("heading", { name: "Login" })).toBeInTheDocument();
  });
});

function renderSettings() {
  window.history.pushState({}, "", routePaths.settings);
  const router = createSettingsTestRouter();

  return renderWithTestProviders(<RouterProvider router={router} />);
}

function createSettingsTestRouter() {
  const rootRoute = createRootRoute({
    component: Outlet,
  });
  const settingsRoute = createRoute({
    component: SettingsPage,
    getParentRoute: () => rootRoute,
    path: routeSegments.settings,
  });
  const adminRoute = createRoute({
    component: AdminStub,
    getParentRoute: () => rootRoute,
    path: routeSegments.admin,
  });
  const loginRoute = createRoute({
    component: LoginStub,
    getParentRoute: () => rootRoute,
    path: routeSegments.login,
  });

  return createRouter({
    routeTree: rootRoute.addChildren([settingsRoute, adminRoute, loginRoute]),
  });
}

function AdminStub() {
  return <h1>Admin catalog</h1>;
}

function LoginStub() {
  return <h1>Login</h1>;
}

function successfulSettingsApi({
  method,
  path,
}: MockApiRequest): MockApiResponse {
  if (method === "GET" && path === "/api/account/settings") {
    return { status: 200, body: defaultSettings };
  }

  if (method === "POST" && path === "/api/auth/logout") {
    return { status: 204 };
  }

  throw new Error(`Unhandled test API request: ${method} ${path}`);
}
