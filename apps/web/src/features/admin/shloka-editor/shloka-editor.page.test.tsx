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
import { toast } from "sonner";
import { beforeEach, describe, expect, it } from "vitest";

import { AdminShlokaEditPage, AdminShlokaPage } from "@/features/admin";
import { routePaths, routeSegments } from "@/shared/model/routes";
import {
  adminSession,
  expectPath,
  mockApi,
  renderWithTestProviders,
  storeTestSession,
  type MockApiRequest,
  type MockApiResponse,
} from "@/shared/test/harness";
import { Toaster } from "@/shared/ui/sonner";

const sourceOptions = {
  sources: [
    {
      code: "plain",
      title: "Без глав",
      structureType: "none",
      chapters: [],
      parts: [],
    },
    {
      code: "gita",
      title: "Бхагавад-гита",
      structureType: "chapters",
      chapters: [{ code: "chapter-2", title: "Глава 2", order: 1 }],
      parts: [],
    },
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

describe("admin shloka editor pages", () => {
  beforeEach(() => {
    toast.dismiss();
  });

  it("creates a shloka with chapter source through the public admin page", async () => {
    const user = userEvent.setup();
    let createBody: unknown;
    mockApi((request) => {
      if (request.method === "POST" && request.path === "/api/admin/shlokas") {
        createBody = request.body;
      }

      return successfulShlokaEditorApi(request);
    });
    storeTestSession(adminSession);
    renderShlokaEditor(routePaths.adminShlokaNew);

    expect(
      await screen.findByRole("link", { name: "Каталог шлок" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Новая шлока" }),
    ).toBeInTheDocument();
    await user.selectOptions(await screen.findByLabelText("Источник"), "gita");
    await user.selectOptions(screen.getByLabelText("Глава"), "chapter-2");
    await user.type(screen.getByLabelText("Номер шлоки"), "2.47");
    const firstPada = screen.getByRole("textbox", { name: "Пада 1" });
    await user.click(firstPada);
    await user.paste(" сарва-лока чаива ");
    const table = screen.getByRole("table", { name: /Пада 1/ });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    await user.type(within(table).getByLabelText("Пословный перевод — сарва-лока"), "всех");
    await user.type(within(table).getByLabelText("Пословный перевод — чаива"), "и");

    await replacePada(user, firstPada, " сарва|-лока ча|ива ");
    expect(within(table).getAllByRole("row")).toHaveLength(5);
    expect(within(table).getByLabelText("Пословный перевод — сарва")).toHaveValue("всех");
    expect(within(table).getByLabelText("Пословный перевод — ча")).toHaveValue("и");
    expect(within(table).getByLabelText("Пословный перевод — лока")).toHaveValue("");
    expect(within(table).getByLabelText("Латиница (IAST) — ива")).toHaveValue("iva");
    await user.type(within(table).getByLabelText("Пословный перевод — лока"), "мир, пространство");
    await user.type(within(table).getByLabelText("Пословный перевод — ива"), "словно");

    for (const [index, text] of ["харих̣", "пада", "дева"].entries()) {
      await user.type(screen.getByLabelText(`Пада ${index + 2}`), text);
      await user.type(screen.getByLabelText(`Пословный перевод — ${text}`), "Перевод");
    }
    expect(screen.getByLabelText("Полный перевод (необязательно)").tagName).toBe("TEXTAREA");
    await user.click(screen.getByRole("button", { name: "Создать шлоку" }));

    await expectPath(routePaths.adminCatalog);
    expect(await screen.findByText("Шлока сохранена")).toBeInTheDocument();
    expect(createBody).toEqual({
      sourceCode: "gita",
      chapterCode: "chapter-2",
      number: "2.47",
      padaUnits: [
        {
          position: 1,
          leadingSeparator: " ",
          units: [
            savedUnit(1, "сарва", "sarva", "всех", "-"),
            savedUnit(2, "лока", "loka", "мир, пространство", " "),
            savedUnit(3, "ча", "ca", "и"),
            savedUnit(4, "ива", "iva", "словно", " "),
          ],
        },
        savedPada(2, "харих̣", "hariḥ"),
        savedPada(3, "пада", "pada"),
        savedPada(4, "дева", "deva"),
      ],
    });
  });

  it("follows source structure while selecting source, part, and chapter", async () => {
    const user = userEvent.setup();
    let createBody: unknown;
    mockApi((request) => {
      if (request.method === "POST" && request.path === "/api/admin/shlokas") {
        createBody = request.body;
      }

      return successfulShlokaEditorApi(request);
    });
    storeTestSession(adminSession);
    renderShlokaEditor(routePaths.adminShlokaNew);

    await user.selectOptions(await screen.findByLabelText("Источник"), "plain");
    expect(screen.queryByLabelText("Часть")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Глава")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Источник"), "mahabharata");
    await user.selectOptions(screen.getByLabelText("Часть"), "bhishma-parva");
    const chapter = screen.getByLabelText("Глава");
    expect(
      within(chapter).getByRole("option", { name: "Глава 1" }),
    ).toBeInTheDocument();

    await user.selectOptions(chapter, "chapter-1");
    await user.type(screen.getByLabelText("Номер шлоки"), "1");
    await fillPadas(user);
    await user.click(screen.getByRole("button", { name: "Создать шлоку" }));

    await expectPath(routePaths.adminCatalog);
    expect(await screen.findByText("Шлока сохранена")).toBeInTheDocument();
    expect(createBody).toMatchObject({
      sourceCode: "mahabharata",
      partCode: "bhishma-parva",
      chapterCode: "chapter-1",
      number: "1",
    });
  });

  it("blocks shloka creation when any normalized pada is blank", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi(successfulShlokaEditorApi);
    storeTestSession(adminSession);
    renderShlokaEditor(routePaths.adminShlokaNew);

    await user.selectOptions(await screen.findByLabelText("Источник"), "gita");
    await user.selectOptions(screen.getByLabelText("Глава"), "chapter-2");
    await user.type(screen.getByLabelText("Номер шлоки"), "2.47");
    await user.type(screen.getByLabelText("Пада 1"), "дхармакшетре курукшетре");
    await user.type(screen.getByLabelText("Пада 2"), "   ");
    await user.type(screen.getByLabelText("Пада 3"), "мамаках пандаваш чайва");
    await user.type(screen.getByLabelText("Пада 4"), "ким акурвата санджая");
    await user.click(screen.getByRole("button", { name: "Создать шлоку" }));

    expect(screen.getByRole("textbox", { name: "Пада 2" })).toHaveAccessibleDescription(
      expect.stringContaining("Введите текст пады."),
    );
    expect(fetchMock).not.toHaveBeenCalledWith(
      "/api/admin/shlokas",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("requires the first full analysis and reopens the saved markup and manual IAST", async () => {
    const user = userEvent.setup();
    let savedShloka: ApiTypes.AdminShlokaDto = adminShloka;
    let updateBody: ApiTypes.UpdateShlokaRequest | undefined;
    const shlokaPath = "/api/admin/shlokas/mahabharata-bhishma-1-1";
    mockApi((request) => {
      if (request.method === "GET" && request.path === shlokaPath) {
        return { status: 200, body: savedShloka };
      }
      if (request.method === "PATCH" && request.path === shlokaPath) {
        updateBody = request.body as ApiTypes.UpdateShlokaRequest;
        savedShloka = { ...savedShloka, ...updateBody };
        return { status: 200, body: savedShloka };
      }
      throw new Error(`Unhandled test API request: ${request.method} ${request.path}`);
    });
    storeTestSession(adminSession);
    const path = "/admin/shlokas/mahabharata-bhishma-1-1/edit";
    const view = renderShlokaEditor(path);

    expect(await screen.findByLabelText("Код шлоки")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    for (const label of ["Код шлоки", "Источник", "Часть", "Глава", "Номер шлоки"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("readonly");
    }

    const fullTranslation = screen.getByLabelText("Полный перевод (необязательно)");
    expect(fullTranslation).toHaveValue(adminShloka.fullTranslation);
    const firstTranslation = screen.getByLabelText("Пословный перевод — дхармакшетре");
    expect(firstTranslation).toHaveValue("");
    await user.clear(fullTranslation);
    await user.type(fullTranslation, "Новый перевод");
    await user.type(firstTranslation, "  ");
    const save = screen.getByRole("button", { name: "Сохранить изменения" });
    await user.click(save);
    expect(firstTranslation).toHaveAccessibleDescription("Введите перевод.");
    expect(updateBody).toBeUndefined();

    const firstPada = screen.getByRole("textbox", { name: "Пада 1" });
    await replacePada(user, firstPada, "сарва|-|лока ча|ива");
    expect(firstPada).toHaveAttribute("aria-invalid", "true");
    expect(save).toBeDisabled();
    expect(updateBody).toBeUndefined();

    await replacePada(user, firstPada, "сарва|-лока ча|ива");
    await fillTranslations(user);
    const iast = screen.getByLabelText("Латиница (IAST) — ча");
    await user.clear(iast);
    await user.type(iast, " ");
    expect(iast).toHaveAccessibleDescription("Заполните IAST.");
    expect(save).toBeDisabled();
    expect(updateBody).toBeUndefined();
    await user.clear(iast);
    await user.type(iast, "cā");
    const translation = screen.getByLabelText("Пословный перевод — ча");
    await user.clear(translation);
    await user.type(translation, "и, также");
    await user.click(save);

    await expectPath(routePaths.adminCatalog);
    expect(await screen.findByText("Шлока сохранена")).toBeInTheDocument();
    expect(updateBody?.fullTranslation).toBe("Новый перевод");
    expect(updateBody?.padaUnits[0]?.units).toEqual([
      savedUnit(1, "сарва", "sarva", "Перевод", "-"),
      savedUnit(2, "лока", "loka", "Перевод", " "),
      savedUnit(3, "ча", "cā", "и, также"),
      savedUnit(4, "ива", "iva", "Перевод"),
    ]);

    view.unmount();
    renderShlokaEditor(path);
    expect(await screen.findByRole("textbox", { name: "Пада 1" })).toHaveValue("сарва-|лока ча|ива");
    expect(screen.getByLabelText("Латиница (IAST) — ча")).toHaveValue("cā");
    expect(screen.getByLabelText("Пословный перевод — ча")).toHaveValue("и, также");
  });

  it("shows loading and save API errors", async () => {
    const user = userEvent.setup();
    mockApi(({ method, path }) => {
      if (
        method === "GET" &&
        path === "/api/admin/shlokas/mahabharata-bhishma-1-1"
      ) {
        return {
          status: 500,
          body: {
            code: "VALIDATION_ERROR",
            message: "Шлока временно недоступна",
          },
        };
      }

      throw new Error(`Unhandled test API request: ${method} ${path}`);
    });
    storeTestSession(adminSession);

    const errorView = renderShlokaEditor(
      "/admin/shlokas/mahabharata-bhishma-1-1/edit",
    );

    expect(
      await screen.findByText("Шлока временно недоступна"),
    ).toBeInTheDocument();

    errorView.unmount();
    mockApi((request) => {
      if (request.method === "POST" && request.path === "/api/admin/shlokas") {
        return {
          status: 409,
          body: {
            code: "VALIDATION_ERROR",
            message: "Ссылка на шлоку уже используется",
          },
        };
      }

      return successfulShlokaEditorApi(request);
    });
    renderShlokaEditor(routePaths.adminShlokaNew);

    await user.selectOptions(await screen.findByLabelText("Источник"), "gita");
    await user.selectOptions(screen.getByLabelText("Глава"), "chapter-2");
    await user.type(screen.getByLabelText("Номер шлоки"), "2.47");
    await fillPadas(user);
    await user.click(screen.getByRole("button", { name: "Создать шлоку" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Ссылка на шлоку уже используется",
    );
    expect(screen.getByLabelText("Пословный перевод — дхармакшетре")).toHaveValue("Перевод");
    await expectPath(routePaths.adminShlokaNew);
    expect(screen.queryByText("Шлока сохранена")).not.toBeInTheDocument();
  });
});

async function replacePada(
  user: ReturnType<typeof userEvent.setup>,
  field: HTMLElement,
  text: string,
) {
  await user.click(field);
  (field as HTMLInputElement).select();
  await user.paste(text);
}

async function fillPadas(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Пада 1"), "дхармакшетре курукшетре");
  await user.type(screen.getByLabelText("Пада 2"), "самавета юютсавах");
  await user.type(screen.getByLabelText("Пада 3"), "мамаках пандаваш чайва");
  await user.type(screen.getByLabelText("Пада 4"), "ким акурвата санджая");
  await fillTranslations(user);
}

async function fillTranslations(user: ReturnType<typeof userEvent.setup>) {
  for (const field of screen.getAllByRole("textbox", { name: /^Пословный перевод — / })) {
    await user.type(field, "Перевод");
  }
}

function savedUnit(
  position: number,
  transliterationRu: string,
  transliterationEn: string,
  translationRu: string,
  separator = "",
): ApiTypes.SaveShlokaUnitRequest {
  return { position, separator, transliterationRu, transliterationEn, translationRu };
}

function savedPada(position: number, word: string, iast: string): ApiTypes.SaveShlokaPadaRequest {
  return { position, leadingSeparator: "", units: [savedUnit(1, word, iast, "Перевод")] };
}

function renderShlokaEditor(path: string) {
  window.history.pushState({}, "", path);
  const router = createShlokaEditorTestRouter();

  return renderWithTestProviders(
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>,
  );
}

function createShlokaEditorTestRouter() {
  const rootRoute = createRootRoute({
    component: Outlet,
  });
  const adminRoute = createRoute({
    component: () => <h1>Admin catalog</h1>,
    getParentRoute: () => rootRoute,
    path: routeSegments.adminCatalog,
  });
  const shlokaNewRoute = createRoute({
    component: AdminShlokaPage,
    getParentRoute: () => rootRoute,
    path: routeSegments.adminShlokaNew,
  });
  const shlokaEditRoute = createRoute({
    component: ShlokaEditRoute,
    getParentRoute: () => rootRoute,
    path: routeSegments.adminShlokaEdit,
  });

  function ShlokaEditRoute() {
    const { shlokaCode } = shlokaEditRoute.useParams();

    return <AdminShlokaEditPage shlokaCode={shlokaCode} />;
  }

  return createRouter({
    routeTree: rootRoute.addChildren([
      adminRoute,
      shlokaNewRoute,
      shlokaEditRoute,
    ]),
  });
}

function successfulShlokaEditorApi({
  method,
  path,
}: MockApiRequest): MockApiResponse {
  if (method === "GET" && path === "/api/admin/sources/options") {
    return { status: 200, body: sourceOptions };
  }

  if (method === "POST" && path === "/api/admin/shlokas") {
    return {
      status: 201,
      body: {
        code: "mahabharata-bhishma-1-1",
        displayTitle: "Махабхарата, Бхишма-парва Глава 1 1",
        sourceTitle: "Махабхарата",
        number: "1",
        text: adminShloka.text,
        personalStatus: "available",
      },
    };
  }

  if (
    method === "GET" &&
    path === "/api/admin/shlokas/mahabharata-bhishma-1-1"
  ) {
    return { status: 200, body: adminShloka };
  }

  throw new Error(`Unhandled test API request: ${method} ${path}`);
}
