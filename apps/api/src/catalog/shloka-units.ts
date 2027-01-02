import { transliterateToIast } from "./transliterate-to-iast.js";

export interface ShlokaUnitRecord {
  position: number;
  separator: string;
  spellingRu: string;
  spellingEn: string;
  translationRu?: string;
}

export interface ShlokaPadaRecord {
  position: number;
  leadingSeparator: string;
  units: ShlokaUnitRecord[];
}

export interface ParsedPadaUnit {
  text: string;
  separator: string;
}

export interface ParsedPada {
  leadingSeparator: string;
  units: ParsedPadaUnit[];
}

export function parsePadaText(pada: string): ParsedPada {
  const units: ParsedPadaUnit[] = [];
  const tokenPattern = /(\S+)(\s*)/gu;
  let firstTokenIndex: number | undefined;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(pada)) !== null) {
    if (firstTokenIndex === undefined) {
      firstTokenIndex = match.index;
    }
    units.push({
      text: match[1] ?? "",
      separator: match[2] ?? "",
    });
  }

  if (units.length === 0) {
    throw new Error("Pada text must contain at least one word-by-word unit");
  }

  return {
    leadingSeparator: pada.slice(0, firstTokenIndex ?? 0),
    units,
  };
}

export function buildPadaUnitsFromPadas(padas: readonly string[]): ShlokaPadaRecord[] {
  return padas.map((pada, padaIndex) => {
    const parsed = parsePadaText(pada);
    return {
      position: padaIndex + 1,
      leadingSeparator: parsed.leadingSeparator,
      units: parsed.units.map((unit, unitIndex) => ({
        position: unitIndex + 1,
        separator: unit.separator,
        spellingRu: unit.text,
        spellingEn: transliterateToIast(unit.text),
      })),
    };
  });
}

const graphemes = new Intl.Segmenter();
const separatorPattern = /^[\s\p{P}\p{S}ʼ]*$/u;

export function parseSavedPadaUnits(value: unknown): ShlokaPadaRecord[] | undefined {
  if (!Array.isArray(value) || value.length !== 4) {
    return undefined;
  }

  const padas: ShlokaPadaRecord[] = [];
  for (const [padaIndex, pada] of value.entries()) {
    if (
      pada?.position !== padaIndex + 1 ||
      !isSeparator(pada.leadingSeparator) ||
      !Array.isArray(pada.units) ||
      pada.units.length === 0
    ) {
      return undefined;
    }

    const units: ShlokaUnitRecord[] = [];
    for (const [unitIndex, unit] of pada.units.entries()) {
      if (
        unit?.position !== unitIndex + 1 ||
        !isSeparator(unit.separator) ||
        !isWriting(unit.transliterationRu) ||
        !unit.transliterationRu.split(/\s+/u).every((word: string) => /(?!ʼ)[\p{L}\p{N}]/u.test(word)) ||
        !isWriting(unit.transliterationEn) ||
        typeof unit.translationRu !== "string" ||
        !unit.translationRu.trim() ||
        unit.translationRu.includes("\0")
      ) {
        return undefined;
      }

      const previous = units.at(-1);
      if (previous && !/\s/u.test(previous.separator)) {
        if (
          !/^\p{Pd}?$/u.test(previous.separator) ||
          (previous.separator === "" &&
            (/\p{Pd}$/u.test(previous.spellingRu) || /^\p{Pd}/u.test(unit.transliterationRu))) ||
          !hasGraphemeBoundary(previous.spellingRu, previous.separator, unit.transliterationRu) ||
          !hasGraphemeBoundary(previous.spellingEn, previous.separator, unit.transliterationEn)
        ) {
          return undefined;
        }
      }

      units.push({
        position: unit.position,
        separator: unit.separator,
        spellingRu: unit.transliterationRu,
        spellingEn: unit.transliterationEn,
        translationRu: unit.translationRu.trim(),
      });
    }

    padas.push({ position: pada.position, leadingSeparator: pada.leadingSeparator, units });
  }
  return padas;
}

function isSeparator(value: unknown): value is string {
  return typeof value === "string" && !/[|~]/u.test(value) && separatorPattern.test(value);
}

function isWriting(value: unknown): value is string {
  return typeof value === "string" && /^[^\s|~\0]+(?:[^\S\r\n\u2028\u2029]+[^\s|~\0]+)*$/u.test(value);
}

function hasGraphemeBoundary(left: string, separator: string, right: string): boolean {
  const segments = graphemes.segment(left + separator + right);
  return segments.containing(left.length)?.index === left.length &&
    segments.containing(left.length + separator.length)?.index === left.length + separator.length;
}

export function assemblePadaText(
  pada: ShlokaPadaRecord,
  writing: (unit: ShlokaUnitRecord) => string = (unit) => unit.spellingRu,
): string {
  return (
    pada.leadingSeparator +
    [...pada.units]
      .sort((left, right) => left.position - right.position)
      .map((unit) => writing(unit) + unit.separator)
      .join("")
  );
}

export function derivePadasFromUnits(
  padaUnits: readonly ShlokaPadaRecord[],
  transliteration: "ru" | "en" = "ru",
): string[] {
  const writing =
    transliteration === "en"
      ? (unit: ShlokaUnitRecord) => unit.spellingEn
      : (unit: ShlokaUnitRecord) => unit.spellingRu;

  return [...padaUnits]
    .sort((left, right) => left.position - right.position)
    .map((pada) => assemblePadaText(pada, writing));
}

export function deriveTextFromPadas(padas: readonly string[]): string {
  return padas.join("\n");
}
