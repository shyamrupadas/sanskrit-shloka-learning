import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { matchSpellings } from "./match-spellings";
import { transliterateToIast } from "./transliterate-to-iast";

type Unit = ApiTypes.SaveShlokaUnitRequest;
type UnitText = Pick<Unit, "separator" | "transliterationRu">;
type PadaText = { leadingSeparator: string; units: UnitText[] };
type WordPart = UnitText & { unitIndex: number | undefined };

export interface PadaDraft {
  text: string;
  leadingSeparator: string;
  units: Unit[];
  markupError: false | "marker" | "duplicate-marker";
}

const graphemes = new Intl.Segmenter();
const wordCharacter = /(?!ʼ)[\p{L}\p{N}]/u;
const singleHyphen = /^\p{Pd}$/u;
const joinMarker = "~";
const wordSpacing = /^[^\S\r\n\u2028\u2029]+$/u;
const wordWithSpacing = /(\S+)(\s*)/gu;

export function openPada(pada?: ApiTypes.AdminShlokaPadaDto): PadaDraft {
  const draft: PadaDraft = {
    text: "",
    leadingSeparator: pada?.leadingSeparator ?? "",
    units: [],
    markupError: false,
  };

  for (const unit of pada?.units ?? []) {
    if (wordCharacter.test(unit.transliterationRu)) {
      draft.units.push({
        ...unit,
        position: draft.units.length + 1,
        translationRu: unit.translationRu ?? "",
      });
    } else {
      // The migration preserved standalone punctuation as separate tokens.
      appendSeparator(draft, unit.transliterationRu + unit.separator);
    }
  }

  draft.text = draft.leadingSeparator + draft.units.map((unit, index) => {
    const marker = index < draft.units.length - 1 && !/\s/u.test(unit.separator) ? "|" : "";
    return unit.transliterationRu.replace(/\s+/gu, (spacing) => spacing + joinMarker) + unit.separator + marker;
  }).join("");
  return draft;
}

export function editPada(previous: PadaDraft, text: string): PadaDraft {
  const parsed = parseMarkup(text);
  if (!parsed) {
    return {
      ...previous,
      text,
      markupError: /\|\p{Pd}?\|/u.test(text) ? "duplicate-marker" : "marker",
    };
  }

  const oldWords = groupUnitsByWord(previous.units);
  const newWords = groupUnitsByWord(parsed.units);
  const matches = matchSpellings(oldWords.map(wordSpelling), newWords.map(wordSpelling));
  const oldUnits = new Map<number, Unit>();
  newWords.forEach((word, index) => {
    const oldIndex = matches[index];
    if (oldIndex === undefined) return;

    const oldParts = matchWordParts(oldWords[oldIndex]!, word);
    word.forEach((part, partIndex) => {
      const oldUnitIndex = oldParts[partIndex]?.unitIndex;
      if (part.unitIndex !== undefined && oldUnitIndex !== undefined) {
        oldUnits.set(part.unitIndex, previous.units[oldUnitIndex]!);
      }
    });
  });

  return {
    text,
    leadingSeparator: parsed.leadingSeparator,
    markupError: false,
    units: parsed.units.map((unit, index) => {
      const old = oldUnits.get(index);
      return {
        ...unit,
        position: index + 1,
        transliterationEn: old?.transliterationRu === unit.transliterationRu
          ? old.transliterationEn
          : transliterateToIast(unit.transliterationRu),
        translationRu: old?.translationRu ?? "",
      };
    }),
  };
}

function parseMarkup(text: string): PadaText | undefined {
  const parsed: PadaText = { leadingSeparator: text.match(/^\s*/u)?.[0] ?? "", units: [] };
  for (const match of text.matchAll(wordWithSpacing)) {
    const [, markedWord = "", spacing = ""] = match;
    if (!/[|~]/u.test(markedWord) && !wordCharacter.test(markedWord)) {
      appendSeparator(parsed, markedWord + spacing);
      continue;
    }

    const joinPrevious = markedWord.startsWith(joinMarker);
    const word = joinPrevious ? markedWord.slice(joinMarker.length) : markedWord;
    if (word.includes(joinMarker)) return undefined;

    const units = parseWord(word, spacing);
    if (!units) return undefined;

    if (joinPrevious) {
      const previous = parsed.units.at(-1);
      if (!previous || !wordSpacing.test(previous.separator)) return undefined;

      const first = units.shift()!;
      previous.transliterationRu += previous.separator + first.transliterationRu;
      previous.separator = first.separator;
    }
    parsed.units.push(...units);
  }
  return parsed;
}

function appendSeparator(pada: PadaText, separator: string): void {
  const previous = pada.units.at(-1);
  if (previous) {
    previous.separator += separator;
  } else {
    pada.leadingSeparator += separator;
  }
}

function parseWord(markedWord: string, spacing: string): UnitText[] | undefined {
  const parts = markedWord.split("|");
  const word = parts.join("");
  const segments = graphemes.segment(word);
  const units: UnitText[] = [];
  let start = 0;
  let boundary = 0;

  for (const part of parts.slice(0, -1)) {
    boundary += part.length;
    if (
      boundary === 0 || boundary >= word.length ||
      segments.containing(boundary)?.index !== boundary
    ) {
      return undefined;
    }

    const right = segments.containing(boundary)?.segment ?? "";
    const left = segments.containing(boundary - 1)?.segment ?? "";
    const separator = singleHyphen.test(left) ? left : singleHyphen.test(right) ? right : "";
    const end = boundary - (separator === left ? separator.length : 0);
    const nextStart = end + separator.length;
    const spelling = word.slice(start, end);
    if (end <= start || nextStart >= word.length || !wordCharacter.test(spelling)) {
      return undefined;
    }
    units.push({ transliterationRu: spelling, separator });
    start = nextStart;
  }

  const spelling = word.slice(start);
  if (!wordCharacter.test(spelling)) {
    return undefined;
  }
  units.push({ transliterationRu: spelling, separator: spacing });
  return units;
}

function groupUnitsByWord(units: UnitText[]): WordPart[][] {
  const words: WordPart[][] = [];
  let word: WordPart[] = [];
  for (const [unitIndex, unit] of units.entries()) {
    // Align by words even when the translation boundaries change.
    for (const match of unit.transliterationRu.matchAll(wordWithSpacing)) {
      const [, transliterationRu = "", spacing = ""] = match;
      const separator = spacing || unit.separator;
      word.push({ transliterationRu, separator, unitIndex: match.index === 0 ? unitIndex : undefined });
      if (/\s/u.test(separator)) {
        words.push(word);
        word = [];
      }
    }
  }
  if (word.length > 0) {
    words.push(word);
  }
  return words;
}

function wordSpelling(word: UnitText[]): string {
  return word.map((unit, index) =>
    unit.transliterationRu + (index < word.length - 1 ? unit.separator : ""),
  ).join("");
}

function matchWordParts(oldWord: WordPart[], newWord: WordPart[]): (WordPart | undefined)[] {
  if (wordSpelling(oldWord) !== wordSpelling(newWord)) {
    return matchSpellings(
      oldWord.map((unit) => unit.transliterationRu),
      newWord.map((unit) => unit.transliterationRu),
    ).map((index) => index === undefined ? undefined : oldWord[index]);
  }

  // For a split or merge, only the part starting at the old unit's boundary inherits its values.
  const partsByStart = new Map<number, WordPart>();
  let offset = 0;
  for (const unit of oldWord) {
    partsByStart.set(offset, unit);
    offset += unit.transliterationRu.length + unit.separator.length;
  }
  offset = 0;
  return newWord.map((unit) => {
    const old = partsByStart.get(offset);
    offset += unit.transliterationRu.length + unit.separator.length;
    return old;
  });
}
