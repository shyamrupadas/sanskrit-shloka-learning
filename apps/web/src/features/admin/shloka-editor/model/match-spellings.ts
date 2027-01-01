// Preserve an exact match only when every longest, order-preserving alignment
// assigns that occurrence to the same old position.
export function matchSpellings(before: string[], after: string[]): (number | undefined)[] {
  if (before.length === after.length && after.every((word, index) => word === before[index])) {
    return after.map((_, index) => index);
  }
  const prefix = commonLengths(before, after);
  const suffix = commonLengths([...before].reverse(), [...after].reverse());
  const longest = prefix[before.length]![after.length]!;
  const matches: (number | undefined)[] = [];
  let previousAnchor = { before: -1, after: -1 };

  for (let next = 0; next < after.length; next += 1) {
    const afterRemaining = after.length - next - 1;
    const candidates: number[] = [];
    let canOmit = false;
    for (let old = 0; old <= before.length; old += 1) {
      const left = prefix[old]![next]!;
      if (left + suffix[before.length - old]![afterRemaining]! === longest) {
        canOmit = true;
      }
      if (
        old < before.length && before[old] === after[next] &&
        left + 1 + suffix[before.length - old - 1]![afterRemaining]! === longest
      ) {
        candidates.push(old);
      }
    }

    matches.push(candidates.length === 1 && !canOmit ? candidates[0] : undefined);
    const match = matches[next];
    if (match !== undefined) {
      preserveCorrection(match, next);
    }
  }

  preserveCorrection(before.length, after.length);
  return matches;

  function preserveCorrection(old: number, next: number): void {
    // One replaced word between unambiguous anchors is a spelling correction.
    if (
      old - previousAnchor.before === 2 &&
      next - previousAnchor.after === 2 &&
      looksLikeCorrection(before[old - 1]!, after[next - 1]!)
    ) {
      matches[next - 1] = old - 1;
    }
    previousAnchor = { before: old, after: next };
  }
}

const graphemes = new Intl.Segmenter();

function looksLikeCorrection(before: string, after: string): boolean {
  const oldLetters = spellingLetters(before);
  const newLetters = spellingLetters(after);
  const longestWord = Math.max(oldLetters.length, newLetters.length);
  const common = commonLengths(oldLetters, newLetters)[oldLetters.length]![newLetters.length]!;
  return common > 0 && longestWord - common <= Math.max(1, Math.floor(longestWord / 3));
}

function spellingLetters(value: string): string[] {
  const baseLetters = value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return [...graphemes.segment(baseLetters)].map(({ segment }) => segment);
}

function commonLengths(before: string[], after: string[]): number[][] {
  const rows: number[][] = [Array<number>(after.length + 1).fill(0)];
  for (let old = 0; old < before.length; old += 1) {
    const previous = rows[old]!;
    const row = [0];
    for (let next = 0; next < after.length; next += 1) {
      row.push(before[old] === after[next]
        ? previous[next]! + 1
        : Math.max(previous[next + 1]!, row[next]!));
    }
    rows.push(row);
  }
  return rows;
}
