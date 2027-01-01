const graphemeSegmenter = new Intl.Segmenter("ru", {
  granularity: "grapheme",
});

const legacyDiphthong = lookupForm("ай");
const cyrillicConsonant = /^[бвгджзклмнпрстфхцчшщ]\p{M}*$/u;

const spellings = new Map(
  Object.entries({
    а: "a", и: "i", у: "u", е: "e", о: "o", э: "e",
    я: "ya", ю: "yu", ё: "yo", "я̄": "yā", "ю̄": "yū", ай: "ai",
    "а̄": "ā", ӣ: "ī", ӯ: "ū",
    "р̣": "ṛ", "р̣̄": "ṝ", "л̣": "ḷ", "л̣̄": "ḹ",
    к: "k", г: "g", ч: "c", т: "t", д: "d", н: "n", п: "p", б: "b",
    м: "m", й: "y", р: "r", л: "l", в: "v", с: "s", х: "h",
    "н̇": "ṅ", "н̃": "ñ", "т̣": "ṭ", "д̣": "ḍ", "н̣": "ṇ", "х̣": "ḥ",
    "м̇": "ṁ", "м̣": "ṃ", ш: "ṣ", "ш̣": "ṣ", "ш́": "ś", щ: "ś",
    джх: "jh", дж: "j", кх: "kh", гх: "gh", чх: "ch", тх: "th", дх: "dh",
    "т̣х": "ṭh", "д̣х": "ḍh", пх: "ph", бх: "bh",
  }).map(([source, iast]) => [lookupForm(source), iast]),
);

/**
 * Transliterates already delimited text. Call once per word-by-word unit.
 * Mirrors apps/web/src/features/admin/shloka-editor/model/transliterate-to-iast.ts
 * so legacy data migration produces the same IAST as the admin editor.
 */
export function transliterateToIast(cyrillic: string): string {
  const graphemes = segmentGraphemes(cyrillic);
  const normalized = graphemes.map(lookupForm);
  let iast = "";

  for (let index = 0; index < graphemes.length;) {
    // The longest table entry, джх, consists of three graphemes.
    let length = Math.min(3, graphemes.length - index);
    let spelling: string | undefined;
    for (; length > 0; length--) {
      const key = normalized.slice(index, index + length).join("");
      if (key === legacyDiphthong && !canFollowDiphthong(normalized[index + length])) {
        continue;
      }
      spelling = spellings.get(key);
      if (spelling !== undefined) break;
    }

    if (spelling === undefined) {
      iast += graphemes[index];
      index++;
      continue;
    }

    const source = graphemes.slice(index, index + length).join("");
    iast += matchCase(source, spelling, length, graphemes[index + length]);
    index += length;
  }

  return iast;
}

export function segmentGraphemes(value: string): string[] {
  return Array.from(graphemeSegmenter.segment(value), ({ segment }) => segment);
}

function lookupForm(grapheme: string): string {
  return grapheme.toLowerCase().normalize("NFD");
}

function canFollowDiphthong(next: string | undefined): boolean {
  if (next === undefined) return true;
  // U+02BC is an apostrophe, though Unicode classifies it as a letter.
  return /^ʼ/u.test(next) || !/^\p{L}/u.test(next) || cyrillicConsonant.test(next);
}

function matchCase(
  source: string,
  spelling: string,
  graphemeCount: number,
  next: string | undefined,
): string {
  if (!/^\p{Lu}/u.test(source)) return spelling;

  // A single Cyrillic capital can expand to two Latin letters in a title-cased word.
  const startsTitle = graphemeCount === 1 && next !== undefined && /^\p{Ll}/u.test(next);
  if (!startsTitle && source === source.toUpperCase()) return spelling.toUpperCase();
  return spelling.charAt(0).toUpperCase() + spelling.slice(1);
}
