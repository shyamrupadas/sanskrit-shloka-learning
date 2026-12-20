import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { normalizeForSearch } from "@/shared/lib/unicode";

export type LibraryCardAction =
  | { kind: "start-learning" }
  | { kind: "start-review" }
  | {
      kind: "add-to-learning" | "remove-from-learning";
      nextStatus: ApiTypes.UpdateLibraryShlokaStatus;
    };

export function getVisibleShlokas(
  tabId: ApiTypes.LibraryTab,
  shlokas: ApiTypes.LibraryShlokaDto[],
  searchQuery: string,
): ApiTypes.LibraryShlokaDto[] {
  if (tabId === "reviewing") {
    return shlokas.filter((shloka) => shloka.personalStatus === "reviewing");
  }

  if (tabId === "learning") {
    return shlokas.filter((shloka) => shloka.personalStatus === "learning");
  }

  if (tabId === "available") {
    return shlokas.filter((shloka) => shloka.personalStatus === "available");
  }

  const normalizedSearch = normalizeForSearch(searchQuery);
  if (!normalizedSearch) {
    return shlokas;
  }

  return shlokas.filter((shloka) =>
    normalizeForSearch(
      `${shloka.displayTitle} ${shloka.sourceTitle} ${shloka.number}`,
    ).includes(normalizedSearch),
  );
}

export function getLibraryCardActions(
  tabId: ApiTypes.LibraryTab,
  personalStatus: ApiTypes.LibraryShlokaStatus,
): LibraryCardAction[] {
  if (
    personalStatus === "reviewing" &&
    (tabId === "reviewing" || tabId === "all")
  ) {
    return [{ kind: "start-review" }];
  }

  if (
    personalStatus === "available" &&
    (tabId === "available" || tabId === "all")
  ) {
    return [{
      kind: "add-to-learning",
      nextStatus: "learning",
    }];
  }

  if (personalStatus === "learning") {
    const removeAction = {
      kind: "remove-from-learning",
      nextStatus: "available",
    } as const;

    return tabId === "learning" || tabId === "all"
      ? [{ kind: "start-learning" }, removeAction]
      : [removeAction];
  }

  return [];
}
