import { describe, expect, it } from "vitest";

import { editPada, openPada } from "./pada";

describe("editing pada markup", () => {
  it("treats either side of a hyphen as the same boundary and restores the marker after it", () => {
    const text = "  сарва-лока|-махеш́варам ча|ива,  чаʼива ʼ । ";
    const parsed = editPada(openPada(), text);

    expect(parsed.markupError).toBe(false);
    expect(parsed.leadingSeparator).toBe("  ");
    expect(parsed.units.map(({ transliterationRu, separator }) => [transliterationRu, separator])).toEqual([
      ["сарва-лока", "-"],
      ["махеш́варам", " "],
      ["ча", ""],
      ["ива,", "  "],
      ["чаʼива", " ʼ । "],
    ]);
    expect(openPada({ position: 1, ...parsed }).text).toBe(text.replace("|-", "-|"));
  });

  it.each(["|сарва", "сарва|", "сарва||лока", "сарва|-|лока", "сарва | лока", "ш|́анти", "сарва|ʼ"])(
    "rejects invalid markup %s",
    (text) => {
      expect(editPada(openPada(), text).markupError).toBeTruthy();
    },
  );

  it("preserves manual spellings and translations around insertions, corrections, splits and merges", () => {
    const original = fillPada("сарва-лока-|махеш́варам ча|ива");
    const split = editPada(original, "дева сарва-|лока-|махеш́варам ча|ива");
    expect(values(split)).toEqual([
      ["deva", ""],
      ["sarva", "Значение 1"],
      ["loka", ""],
      ["manual-2", "Значение 2"],
      ["manual-3", "Значение 3"],
      ["manual-4", "Значение 4"],
    ]);

    expect(values(editPada(split, "сарва-лока-|махеш́варам чаива"))).toEqual([
      ["sarva-loka", "Значение 1"],
      ["manual-2", "Значение 2"],
      ["caiva", "Значение 3"],
    ]);
    expect(values(editPada(original, "сарва-лока-|махеш́варам ча|ива̄"))).toEqual([
      ["manual-1", "Значение 1"],
      ["manual-2", "Значение 2"],
      ["manual-3", "Значение 3"],
      ["ivā", "Значение 4"],
    ]);
  });

  it("uses the surrounding words to identify a repeated occurrence", () => {
    expect(values(editPada(fillPada("ча слово ча"), "слово ча"))).toEqual([
      ["manual-2", "Значение 2"],
      ["manual-3", "Значение 3"],
    ]);
    expect(values(editPada(fillPada("ча ча слово"), "ча слово"))).toEqual([
      ["ca", ""],
      ["manual-3", "Значение 3"],
    ]);
  });

  it("does not transfer the meaning of a word replaced with a different word", () => {
    expect(values(editPada(fillPada("сарва ча ива"), "сарва локах ива"))).toEqual([
      ["manual-1", "Значение 1"],
      ["lokah", ""],
      ["manual-3", "Значение 3"],
    ]);
  });
});

function fillPada(text: string) {
  const draft = editPada(openPada(), text);
  return {
    ...draft,
    units: draft.units.map((unit) => ({
      ...unit,
      transliterationEn: `manual-${unit.position}`,
      translationRu: `Значение ${unit.position}`,
    })),
  };
}

function values(draft: ReturnType<typeof openPada>) {
  return draft.units.map(({ transliterationEn, translationRu }) => [transliterationEn, translationRu]);
}
