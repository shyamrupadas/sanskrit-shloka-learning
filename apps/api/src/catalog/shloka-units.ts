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

export function reconcilePadaUnitsFromLegacyPadas(
  existing: readonly ShlokaPadaRecord[],
  padas: readonly string[],
): ShlokaPadaRecord[] {
  return padas.map((pada, padaIndex) => {
    const position = padaIndex + 1;
    const existingPada = existing.find((candidate) => candidate.position === position);
    const parsed = parsePadaText(pada);
    const usedUnits = new Set<number>();

    return {
      position,
      leadingSeparator: parsed.leadingSeparator,
      units: parsed.units.map((unit, unitIndex) => {
        const matchIndex = existingPada?.units.findIndex(
          (candidate, candidateIndex) =>
            !usedUnits.has(candidateIndex) && candidate.spellingRu === unit.text,
        );
        if (matchIndex !== undefined && matchIndex >= 0 && existingPada) {
          usedUnits.add(matchIndex);
          const matched = existingPada.units[matchIndex];
          if (matched) {
            return {
              position: unitIndex + 1,
              separator: unit.separator,
              spellingRu: unit.text,
              spellingEn: matched.spellingEn,
              ...(matched.translationRu !== undefined
                ? { translationRu: matched.translationRu }
                : {}),
            };
          }
        }

        return {
          position: unitIndex + 1,
          separator: unit.separator,
          spellingRu: unit.text,
          spellingEn: transliterateToIast(unit.text),
        };
      }),
    };
  });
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
