import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { describe, expect, it, vi } from "vitest";

import {
  parseLibrarySearch,
  routePaths,
  routeSegments,
} from "@/shared/model/routes";
import {
  expectPath,
  mockApi,
  renderWithTestProviders,
  session,
  storeTestSession,
  type MockApiRequest,
  type MockApiResponse,
} from "@/shared/test/harness";

import { LibraryPage } from "./library.page";
import { ShlokaPage } from "./shloka.page";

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

const sortedLibraryShlokas = [
  {
    code: "amrita-1",
    displayTitle: "Амрита 1",
    sourceTitle: "Амрита",
    number: "1",
    text: "первая кириллическая пада\nвторая кириллическая пада",
    personalStatus: "available",
  },
  {
    code: "gita-chapter-1-2",
    displayTitle: "Бхагавад-гита 1.2",
    sourceTitle: "Бхагавад-гита",
    number: "2",
    text: "дхарма-кшетре куру-кшетре\nсамавета юютсавах",
    personalStatus: "available",
  },
  {
    code: "gita-chapter-2-10",
    displayTitle: "Бхагавад-гита 2.10",
    sourceTitle: "Бхагавад-гита",
    number: "10",
    text: "там увача хришикешах\nпрахасанн ива бхарата",
    personalStatus: "learning",
    fullTranslation: "Так обратился Хришикеша.",
  },
] satisfies ApiTypes.LibraryShlokaDto[];

const shlokaDetail = {
  code: "gita-chapter-2-2-47",
  displayTitle: "Бхагавад-гита 2.47",
  sourceTitle: "Бхагавад-гита",
  number: "47",
  text: "карманй эвадхикарас те\nма пхалешу кадачана\nма кармапхалахетур бхур\nма те санго сту акармани",
  personalStatus: "learning",
  fullTranslation: "Только на действие у тебя право.",
} satisfies ApiTypes.LibraryShlokaDto;

const reviewingLibraryShloka = {
  code: "gita-chapter-2-12",
  displayTitle: "Бхагавад-гита 2.12",
  sourceTitle: "Бхагавад-гита",
  number: "12",
  text: "на тв эвахам джату насам",
  personalStatus: "reviewing",
} satisfies ApiTypes.LibraryShlokaDto;

describe("library pages", () => {
  it("shows the loading and load error states", async () => {
    mockApi(({ method, path }) => {
      if (method === "GET" && path === "/api/library") {
        return new Promise<MockApiResponse>(() => undefined);
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    storeTestSession(session);

    const loadingView = renderLibraryAt(routePaths.library);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Библиотека",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Загрузка...")).toBeInTheDocument();

    loadingView.unmount();
    mockApi(({ method, path }) => {
      if (method === "GET" && path === "/api/library") {
        return {
          status: 500,
          body: {
            code: "LIBRARY_UNAVAILABLE",
            message: "Библиотека временно недоступна",
          },
        };
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    renderLibraryAt(routePaths.library);

    expect(
      await screen.findByText("Библиотека временно недоступна"),
    ).toBeInTheDocument();
    expect(screen.getByText("Не удалось загрузить данные")).toBeInTheDocument();
  });

  it("supports tabs, search, empty states, and status changes", async () => {
    const user = userEvent.setup();
    const libraryShlokas: ApiTypes.LibraryShlokaDto[] =
      sortedLibraryShlokas.map((shloka) => ({ ...shloka }));
    const updateRequests: Array<{ body: unknown; path: string }> = [];
    let libraryRequestCount = 0;
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/library") {
        libraryRequestCount += 1;
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: libraryShlokas,
          },
        };
      }

      const itemMatch = request.path.match(/^\/api\/library\/items\/([^/]+)$/);
      if (request.method === "PATCH" && itemMatch) {
        updateRequests.push({ body: request.body, path: request.path });
        const shlokaCode = itemMatch[1];
        if (!shlokaCode) {
          throw new Error(
            `Missing shloka code in request path: ${request.path}`,
          );
        }
        const shloka = libraryShlokas.find(
          (candidate) => candidate.code === decodeURIComponent(shlokaCode),
        );
        if (!shloka) {
          return {
            status: 404,
            body: { code: "NOT_FOUND", message: "Шлока не найдена" },
          };
        }
        shloka.personalStatus = (
          request.body as ApiTypes.UpdateLibraryItemRequest
        ).personalStatus;
        return { status: 200, body: shloka };
      }

      return successfulLibraryApi(request);
    });
    storeTestSession(session);
    renderLibraryAt(routePaths.library);

    expect(
      await screen.findByRole("tab", { name: "Повторяю" }),
    ).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText("Пока нет шлок в повторении"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Добавьте первую шлоку из общей библиотеки, чтобы начать повторение.",
      ),
    ).toBeInTheDocument();

    const learningTab = screen.getByRole("tab", { name: "Буду учить" });
    await user.click(learningTab);
    expect(learningTab).toHaveAttribute("aria-selected", "true");
    expect(
      await screen.findByText("Бхагавад-гита 2.10"),
    ).toBeInTheDocument();
    const learningTabCard = cardForText("Бхагавад-гита 2.10");
    expect(
      within(learningTabCard).getByRole("link", { name: "Учить" }),
    ).toBeInTheDocument();
    expect(
      within(learningTabCard).queryByRole("button", {
        name: "Убрать из списка",
      }),
    ).not.toBeInTheDocument();
    await user.click(
      within(learningTabCard).getByRole("button", {
        name: "Развернуть Бхагавад-гита 2.10",
      }),
    );
    expect(
      within(learningTabCard).getByRole("button", {
        name: "Свернуть Бхагавад-гита 2.10",
      }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      within(learningTabCard).getByText(/там увача хришикешах/),
    ).toBeInTheDocument();
    expect(
      within(learningTabCard).getByRole("link", { name: "Учить" }),
    ).toBeInTheDocument();
    expect(
      within(learningTabCard).getByRole("button", {
        name: "Убрать из списка",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Так обратился Хришикеша."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Пока нет шлок для заучивания"),
    ).not.toBeInTheDocument();

    const allTab = screen.getByRole("tab", { name: "Все" });
    await user.click(allTab);
    expect(allTab).toHaveAttribute("aria-selected", "true");
    const first = await screen.findByText("Амрита 1");
    const second = screen.getByText("Бхагавад-гита 1.2");
    const third = screen.getByText("Бхагавад-гита 2.10");
    expect(
      first.compareDocumentPosition(second) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      second.compareDocumentPosition(third) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.queryByText("первая кириллическая пада"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("вторая кириллическая пада"),
    ).not.toBeInTheDocument();

    const amritaCard = cardForText("Амрита 1");
    expect(
      within(amritaCard).queryByLabelText(/^Статус:/),
    ).not.toBeInTheDocument();
    expect(
      within(amritaCard).getByRole("button", { name: "Буду учить" }),
    ).toBeInTheDocument();
    await user.click(
      within(amritaCard).getByRole("button", { name: "Развернуть Амрита 1" }),
    );
    expect(
      within(amritaCard).getByText(/первая кириллическая пада/),
    ).toBeInTheDocument();
    expect(
      within(amritaCard).getByRole("button", { name: "Буду учить" }),
    ).toBeInTheDocument();
    const learningCard = cardForText("Бхагавад-гита 2.10");
    expect(
      within(learningCard).getByLabelText("Статус: Буду учить"),
    ).toBeInTheDocument();
    expect(
      within(learningCard).getByRole("link", { name: "Учить" }),
    ).toBeInTheDocument();
    expect(
      within(learningCard).queryByRole("button", {
        name: "Убрать из списка",
      }),
    ).not.toBeInTheDocument();
    await user.click(
      within(learningCard).getByRole("button", {
        name: "Развернуть Бхагавад-гита 2.10",
      }),
    );
    expect(
      within(learningCard).getByRole("button", {
        name: "Убрать из списка",
      }),
    ).toBeInTheDocument();

    const search = screen.getByRole("searchbox", { name: "Поиск" });
    await user.type(search, "Амрита");
    expect(screen.getByText("Амрита 1")).toBeInTheDocument();
    expect(
      screen.queryByText("Бхагавад-гита 1.2"),
    ).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "2.10");
    expect(
      screen.getByText("Бхагавад-гита 2.10"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Амрита 1")).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, "нет совпадений");
    expect(await screen.findByText("Шлоки не найдены")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "В библиотеку" }),
    ).not.toBeInTheDocument();

    await user.clear(search);
    await user.click(
      within(cardForText("Амрита 1")).getByRole("button", {
        name: "Развернуть Амрита 1",
      }),
    );
    await user.click(
      within(cardForText("Амрита 1")).getByRole("button", {
        name: "Буду учить",
      }),
    );

    await waitFor(() => {
      expect(updateRequests).toContainEqual({
        body: { personalStatus: "learning" },
        path: "/api/library/items/amrita-1",
      });
    });
    await user.click(screen.getByRole("tab", { name: "Буду учить" }));
    expect(await screen.findByText("Амрита 1")).toBeInTheDocument();

    await user.click(
      within(cardForText("Амрита 1")).getByRole("button", {
        name: "Развернуть Амрита 1",
      }),
    );
    await user.click(
      within(cardForText("Амрита 1")).getByRole("button", {
        name: "Убрать из списка",
      }),
    );

    await waitFor(() => {
      expect(updateRequests).toContainEqual({
        body: { personalStatus: "available" },
        path: "/api/library/items/amrita-1",
      });
    });
    await user.click(
      within(cardForText("Бхагавад-гита 2.10")).getByRole("button", {
        name: "Развернуть Бхагавад-гита 2.10",
      }),
    );
    await user.click(
      within(cardForText("Бхагавад-гита 2.10")).getByRole("button", {
        name: "Убрать из списка",
      }),
    );
    expect(
      await screen.findByText("Пока нет шлок для заучивания"),
    ).toBeInTheDocument();
    expect(libraryRequestCount).toBeGreaterThanOrEqual(4);
  });

  it("keeps only one expanded library card open at a time", async () => {
    const user = userEvent.setup();
    mockApi(({ method, path }) => {
      if (method === "GET" && path === "/api/library") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: sortedLibraryShlokas.map((shloka) => ({
              ...shloka,
            })),
          },
        };
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    storeTestSession(session);
    renderLibraryAt(routePaths.library);

    await user.click(await screen.findByRole("tab", { name: "Все" }));
    const amritaCard = cardForText("Амрита 1");
    await user.click(
      within(amritaCard).getByRole("button", { name: "Развернуть Амрита 1" }),
    );
    expect(
      within(amritaCard).getByText(/первая кириллическая пада/),
    ).toBeInTheDocument();

    const learningCard = cardForText("Бхагавад-гита 2.10");
    await user.click(
      within(learningCard).getByRole("button", {
        name: "Развернуть Бхагавад-гита 2.10",
      }),
    );
    expect(
      within(learningCard).getByText(/там увача хришикешах/),
    ).toBeInTheDocument();
    expect(
      within(amritaCard).queryByText(/первая кириллическая пада/),
    ).not.toBeInTheDocument();
    expect(
      within(amritaCard).getByRole("button", { name: "Развернуть Амрита 1" }),
    ).toBeInTheDocument();
    expect(
      within(learningCard).getByRole("button", {
        name: "Свернуть Бхагавад-гита 2.10",
      }),
    ).toBeInTheDocument();
  });

  it("shows learning and reviewing captions without available status in all tab", async () => {
    const user = userEvent.setup();
    mockApi(({ method, path }) => {
      if (method === "GET" && path === "/api/library") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: [
              sortedLibraryShlokas[0],
              sortedLibraryShlokas[2],
              reviewingLibraryShloka,
            ],
          },
        };
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    storeTestSession(session);
    renderLibraryAt(routePaths.library);

    await user.click(await screen.findByRole("tab", { name: "Все" }));

    expect(
      within(cardForText("Амрита 1")).queryByLabelText(/^Статус:/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Не начата")).not.toBeInTheDocument();
    expect(
      within(cardForText("Бхагавад-гита 2.10")).getByLabelText(
        "Статус: Буду учить",
      ),
    ).toBeInTheDocument();
    expect(
      within(cardForText("Бхагавад-гита 2.12")).getByLabelText(
        "Статус: Повторяю",
      ),
    ).toBeInTheDocument();
  });

  it("opens the available tab from the URL and adds the last available shloka without leaving the tab", async () => {
    const user = userEvent.setup();
    const libraryShlokas: ApiTypes.LibraryShlokaDto[] = [
      { ...sortedLibraryShlokas[0]! },
    ];
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/library") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: libraryShlokas,
          },
        };
      }

      const itemMatch = request.path.match(/^\/api\/library\/items\/([^/]+)$/);
      if (request.method === "PATCH" && itemMatch) {
        expect(itemMatch[1]).toBe("amrita-1");
        const body = request.body as ApiTypes.UpdateLibraryItemRequest;
        expect(body).toEqual({ personalStatus: "learning" });
        libraryShlokas[0]!.personalStatus = body.personalStatus;
        return { status: 200, body: libraryShlokas[0] };
      }

      throw new Error(
        `Unhandled test API request: ${request.method} ${request.path}`,
      );
    });
    storeTestSession(session);
    renderLibraryAt("/library?tab=available");

    const availableTab = await screen.findByRole("tab", {
      name: "Доступные",
    });
    expect(availableTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getAllByRole("tab").map((tab) => tab.textContent),
    ).toEqual(["Повторяю", "Буду учить", "Доступные", "Все"]);
    expect(
      screen.queryByRole("searchbox", { name: "Поиск" }),
    ).not.toBeInTheDocument();

    const card = cardForText("Амрита 1");
    expect(
      within(card).queryByLabelText(/^Статус:/),
    ).not.toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "Буду учить" }),
    ).toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", { name: "Развернуть Амрита 1" }),
    );
    expect(
      within(card).getByRole("button", { name: "Буду учить" }),
    ).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Убрать из списка" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", { name: "Буду учить" }),
    );
    await waitFor(() => {
      expect(screen.queryByText("Амрита 1")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("tab", { name: "Доступные" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByText(
        "Вы взяли в работу все шлоки из библиотеки.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "Все доступные шлоки уже добавлены в списки «Буду учить» или «Повторяю».",
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "В библиотеку" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the available tab visible with a placeholder when the list is empty", async () => {
    mockApi(({ method, path }) => {
      if (method === "GET" && path === "/api/library") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: [{ ...sortedLibraryShlokas[2]! }],
          },
        };
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    storeTestSession(session);
    renderLibraryAt("/library?tab=available");

    const availableTab = await screen.findByRole("tab", {
      name: "Доступные",
    });
    expect(availableTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "Вы взяли в работу все шлоки из библиотеки.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "Все доступные шлоки уже добавлены в списки «Буду учить» или «Повторяю».",
      ),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Буду учить" }),
    ).not.toBeInTheDocument();
  });

  it("disables the available action while updating and shows the error message", async () => {
    const user = userEvent.setup();
    let resolvePatch: ((response: MockApiResponse) => void) | undefined;
    const patchResponse = new Promise<MockApiResponse>((resolve) => {
      resolvePatch = resolve;
    });
    mockApi((request) => {
      if (request.method === "GET" && request.path === "/api/library") {
        return {
          status: 200,
          body: {
            ...emptyLibrary,
            allShlokas: [{ ...sortedLibraryShlokas[0]! }],
          },
        };
      }

      if (request.method === "PATCH") {
        return patchResponse;
      }

      throw new Error(
        `Unhandled test API request: ${request.method} ${request.path}`,
      );
    });
    storeTestSession(session);
    renderLibraryAt("/library?tab=available");

    const card = await screen.findByRole("article", { name: "Амрита 1" });
    await user.click(
      within(card).getByRole("button", { name: "Буду учить" }),
    );
    expect(
      within(card).getByRole("button", { name: "Сохраняем..." }),
    ).toBeDisabled();

    resolvePatch!({
      status: 500,
      body: { message: "Не удалось изменить статус шлоки" },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось изменить статус шлоки",
    );
    expect(screen.getByRole("tab", { name: "Доступные" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(cardForText("Амрита 1")).toBeInTheDocument();
  });

  it("opens the shloka text and translation from the card body and arrow", async () => {
    const user = userEvent.setup();
    mockApi(successfulLibraryApi);
    storeTestSession(session);
    renderLibraryAt(routePaths.library);

    await user.click(await screen.findByRole("tab", { name: "Все" }));
    await user.click(
      screen.getByRole("link", {
        name: "Бхагавад-гита 2.47",
      }),
    );

    await expectPath("/library/shlokas/gita-chapter-2-2-47");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Бхагавад-гита 2.47",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText("Канонический текст шлоки"),
    ).toHaveTextContent(
      /карманй эвадхикарас те\s+ма пхалешу кадачана\s+ма кармапхалахетур бхур\s+ма те санго сту акармани/,
    );
    expect(
      within(screen.getByRole("region", { name: "Перевод" })).getByText(
        "Только на действие у тебя право.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Библиотека" }));
    await expectPath(routePaths.library);
    await user.click(await screen.findByRole("tab", { name: "Все" }));
    const expandedCard = cardForText("Бхагавад-гита 2.47");
    await user.click(
      within(expandedCard).getByRole("button", {
        name: "Развернуть Бхагавад-гита 2.47",
      }),
    );
    expect(
      within(expandedCard).getByText(/карманй эвадхикарас те/),
    ).toBeInTheDocument();
    await user.click(
      within(expandedCard).getByRole("button", {
        name: "Свернуть Бхагавад-гита 2.47",
      }),
    );
    expect(
      within(expandedCard).queryByText(/карманй эвадхикарас те/),
    ).not.toBeInTheDocument();
    await user.click(
      within(expandedCard).getByRole("link", {
        name: "Бхагавад-гита 2.47",
      }),
    );

    await expectPath("/library/shlokas/gita-chapter-2-2-47");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Бхагавад-гита 2.47",
      }),
    ).toBeInTheDocument();
  });
});

it.each([undefined, "", "   "])("omits the translation section when translation is %j", async (fullTranslation) => {
  mockApi(({ method, path }) => {
    if (method === "GET" && path === "/api/account/settings") {
      return { status: 200, body: defaultSettings };
    }
    if (method === "GET" && path === "/api/library/items/gita-chapter-2-2-47") {
      return { status: 200, body: { ...shlokaDetail, fullTranslation } };
    }
    throw new Error(`Unhandled test API request: ${method} ${path}`);
  });
  storeTestSession(session);
  renderLibraryAt("/library/shlokas/gita-chapter-2-2-47");

  await screen.findByRole("heading", { name: shlokaDetail.displayTitle });
  expect(screen.queryByRole("region", { name: "Перевод" })).not.toBeInTheDocument();
});

const defaultSettings = {
  hardMode: false,
  syllableHighlighting: false,
  transliteration: "ru",
  wordByWordTranslation: false,
} satisfies ApiTypes.AccountSettingsDto;

it("updates reading modes independently, rolls back a failed change and restores the saved settings", async () => {
  vi.stubGlobal("ResizeObserver", class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  });
  const user = userEvent.setup();
  const padas = ["сарва-лока  чаива", ...shlokaDetail.text.split("\n").slice(1)];
  const padaUnits: ApiTypes.ShlokaPadaDto[] = padas.map((writing, index) => ({
    position: index + 1,
    leadingSeparator: "",
    units: index === 0 ? [
      { position: 1, writing: "сарва", separator: "-", translation: "всех" },
      { position: 2, writing: "лока", separator: "  ", translation: "миров" },
      { position: 3, writing: "ча", separator: "", translation: "и" },
      { position: 4, writing: "ива", separator: "", translation: "словно" },
    ] : [...writing.matchAll(/(\S+)( *)/g)].map(([, word, separator], unitIndex) => ({
      position: unitIndex + 1,
      writing: word ?? "",
      separator: separator ?? "",
    })),
  }));
  const translatedShloka = {
    ...shlokaDetail,
    padas,
    padaUnits,
    text: padas.join("\n"),
  } satisfies ApiTypes.LibraryShlokaDetailsDto;
  const saved = { ...defaultSettings, hardMode: true };
  const patch = vi.fn<(body: ApiTypes.UpdateAccountSettingsRequest) => void>();
  let rejectSave: (response: MockApiResponse) => void = () => undefined;

  mockApi(({ method, path, body }) => {
    if (method === "GET" && path === "/api/account/settings") {
      return { status: 200, body: saved };
    }
    if (method === "PATCH" && path === "/api/account/settings") {
      const update = body as ApiTypes.UpdateAccountSettingsRequest;
      patch(update);
      if (update.wordByWordTranslation === false) {
        return new Promise((resolve) => { rejectSave = resolve; });
      }
      Object.assign(saved, update);
      return { status: 200, body: saved };
    }
    if (method === "GET" && path === `/api/library/items/${shlokaDetail.code}`) {
      return { status: 200, body: translatedShloka };
    }
    if (method === "GET" && path === "/api/library/items/old") {
      return { status: 200, body: { ...translatedShloka, code: "old", padaUnits: padaUnits.map((pada) => ({
        ...pada,
        units: pada.units.map(({ position, writing, separator }) => ({ position, writing, separator })),
      })) } };
    }
    throw new Error(`Unhandled test API request: ${method} ${path}`);
  });

  storeTestSession(session);
  const detailPath = `/library/shlokas/${shlokaDetail.code}`;
  const page = renderLibraryAt(detailPath);
  const highlightName = "Подсветка слогов";
  const translationName = "Пословный перевод";
  const highlight = await screen.findByRole("button", { name: highlightName, pressed: false });
  const translation = screen.getByRole("button", { name: translationName, pressed: false });
  expect(screen.getByLabelText("Канонический текст шлоки").textContent).toBe(padas.join("\n"));
  await waitFor(() => expect(translation).toBeEnabled());

  await user.click(translation);
  expect(await screen.findByText("словно")).toBeVisible();
  expect(highlight).toHaveAttribute("aria-pressed", "false");
  await user.click(highlight);
  expect(highlight).toHaveAttribute("aria-pressed", "true");
  expect(translation).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(shlokaDetail.fullTranslation)).toBeVisible();

  await waitFor(() => expect(translation).toBeEnabled());
  await user.click(translation);
  expect(screen.queryByText("словно")).not.toBeInTheDocument();
  expect(highlight).toHaveAttribute("aria-pressed", "true");
  await waitFor(() => expect(patch).toHaveBeenLastCalledWith({ wordByWordTranslation: false }));
  rejectSave({ status: 500 });
  expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось сохранить настройку");
  expect(screen.getByText("словно")).toBeVisible();
  expect(patch.mock.calls).toEqual([
    [{ wordByWordTranslation: true }],
    [{ syllableHighlighting: true }],
    [{ wordByWordTranslation: false }],
  ]);

  page.unmount();
  const oldPage = renderLibraryAt("/library/shlokas/old");
  const unavailable = await screen.findByRole("button", { name: translationName });
  expect(unavailable).toHaveAttribute("aria-disabled", "true");
  await user.hover(unavailable);
  expect(await screen.findByRole("tooltip")).toHaveTextContent("Пословный перевод не добавлен");
  await user.click(unavailable);
  expect(patch).toHaveBeenCalledTimes(3);

  oldPage.unmount();
  renderLibraryAt(detailPath);
  expect(await screen.findByText("словно")).toBeVisible();
  expect(screen.getByRole("button", { name: highlightName, pressed: true })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: translationName, pressed: true })).toBeInTheDocument();
});

function renderLibraryAt(path: string) {
  window.history.pushState({}, "", path);
  const router = createLibraryTestRouter();

  return renderWithTestProviders(<RouterProvider router={router} />);
}

function createLibraryTestRouter() {
  const rootRoute = createRootRoute({
    component: Outlet,
  });
  const libraryRoute = createRoute({
    component: LibraryTestRoute,
    getParentRoute: () => rootRoute,
    path: routeSegments.library,
    validateSearch: parseLibrarySearch,
  });
  const shlokaRoute = createRoute({
    component: ShlokaTestRoute,
    getParentRoute: () => rootRoute,
    path: routeSegments.libraryShloka,
  });

  function LibraryTestRoute() {
    const { tab } = libraryRoute.useSearch();

    return <LibraryPage initialTab={tab} />;
  }

  function ShlokaTestRoute() {
    const { shlokaCode } = shlokaRoute.useParams();

    return <ShlokaPage shlokaCode={shlokaCode} />;
  }

  return createRouter({
    routeTree: rootRoute.addChildren([libraryRoute, shlokaRoute]),
  });
}

function cardForText(text: string): HTMLElement {
  return screen.getByRole("article", { name: text });
}

function successfulLibraryApi({
  method,
  path,
}: MockApiRequest): MockApiResponse {
  if (method === "GET" && path === "/api/account/settings") {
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
            displayTitle: "Бхагавад-гита 2.47",
            sourceTitle: "Бхагавад-гита",
            number: "47",
            text: "карманй эвадхикарас те\nма пхалешу кадачана",
            personalStatus: "available",
          },
        ],
      },
    };
  }

  if (
    method === "GET" &&
    path === "/api/library/items/gita-chapter-2-2-47"
  ) {
    return { status: 200, body: shlokaDetail };
  }

  throw new Error(`Unhandled test API request: ${method} ${path}`);
}
