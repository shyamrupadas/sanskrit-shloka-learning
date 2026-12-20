import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { describe, expect, it } from "vitest";

import { getLibraryCardActions, getVisibleShlokas } from "./library";

const shlokas = [
  {
    code: "amrita-1",
    displayTitle: "Амрита 1",
    sourceTitle: "Амрита",
    number: "1",
    text: "первая пада",
    personalStatus: "reviewing",
  },
  {
    code: "gita-chapter-1-2",
    displayTitle: "Бхагавад-гита, Глава 1 2",
    sourceTitle: "Бхагавад-гита",
    number: "2",
    text: "вторая пада",
    personalStatus: "available",
  },
  {
    code: "gita-chapter-2-10",
    displayTitle: "Бхагавад-гита, Глава 2 2.10",
    sourceTitle: "Бхагавад-гита",
    number: "2.10",
    text: "третья пада",
    personalStatus: "learning",
  },
] satisfies ApiTypes.LibraryShlokaDto[];

const diacriticShloka = {
  code: "bhagavata-1-1",
  displayTitle: "Бха̄гавата-пура̄н̣а 1.1",
  sourceTitle: "Бха̄гавата-пура̄н̣а",
  number: "1.1",
  text: "дхр̣тара̄шт̣ра ува̄ча",
  personalStatus: "available",
} satisfies ApiTypes.LibraryShlokaDto;

describe("library rules", () => {
  it.each([
    ["reviewing", ["amrita-1"]],
    ["learning", ["gita-chapter-2-10"]],
    ["available", ["gita-chapter-1-2"]],
  ] as const)("filters the %s tab by personal status", (tabId, expectedCodes) => {
    expect(
      getVisibleShlokas(tabId, shlokas, "").map((shloka) => shloka.code),
    ).toEqual(expectedCodes);
  });

  it.each([
    [" амРИТА ", ["amrita-1"]],
    ["бхагавад-ГИТА", ["gita-chapter-1-2", "gita-chapter-2-10"]],
    ["2.10", ["gita-chapter-2-10"]],
    ["нет совпадений", []],
  ] as const)("searches all shlokas by %s", (searchQuery, expectedCodes) => {
    expect(
      getVisibleShlokas("all", shlokas, searchQuery).map(
        (shloka) => shloka.code,
      ),
    ).toEqual(expectedCodes);
  });

  it.each([
    "бхагавата-пурана",
    "БХАГАВАТА-ПУРАНА",
    "Бха̄гавата-пура̄н̣а",
  ])("matches titles by %s without changing the result", (searchQuery) => {
    const result = getVisibleShlokas("all", [diacriticShloka], searchQuery);

    expect(result).toEqual([diacriticShloka]);
    expect(result[0]).toBe(diacriticShloka);
    expect(result[0]?.displayTitle).toBe("Бха̄гавата-пура̄н̣а 1.1");
  });

  it("returns the add action for an available shloka on the available and all tabs", () => {
    expect(getLibraryCardActions("available", "available")).toEqual([{
      kind: "add-to-learning",
      nextStatus: "learning",
    }]);
    expect(getLibraryCardActions("all", "available")).toEqual([{
      kind: "add-to-learning",
      nextStatus: "learning",
    }]);
    expect(getLibraryCardActions("learning", "available")).toEqual([]);
    expect(getLibraryCardActions("reviewing", "available")).toEqual([]);
  });

  it("adds the learn exception before remove on the to-learn tab", () => {
    expect(getLibraryCardActions("learning", "learning")).toEqual([
      { kind: "start-learning" },
      { kind: "remove-from-learning", nextStatus: "available" },
    ]);
    expect(getLibraryCardActions("all", "learning")).toEqual([
      { kind: "start-learning" },
      { kind: "remove-from-learning", nextStatus: "available" },
    ]);
  });

  it("offers repeat for a reviewing shloka on the reviewing and all tabs", () => {
    expect(getLibraryCardActions("reviewing", "reviewing")).toEqual([
      { kind: "start-review" },
    ]);
    expect(getLibraryCardActions("learning", "reviewing")).toEqual([]);
    expect(getLibraryCardActions("all", "reviewing")).toEqual([
      { kind: "start-review" },
    ]);
  });
});
