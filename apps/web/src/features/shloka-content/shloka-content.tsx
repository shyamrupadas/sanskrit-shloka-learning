import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Languages, type LucideIcon } from "lucide-react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { SanskritTypography, Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";

type ReadingToggle = {
  pressed: boolean;
  disabled: boolean;
  onToggle: () => void;
};

export type ShlokaReadingModes = {
  syllableHighlighting: ReadingToggle;
  wordByWordTranslation: ReadingToggle;
  error?: string | undefined;
};

export type ShlokaContentProps = {
  reading?: ShlokaReadingModes | "hidden";
  recall?: ShlokaRecallState | undefined;
  stage?: {
    icon: LucideIcon;
    label: string;
    help?: ReactNode;
  } | undefined;
  text: string | readonly ApiTypes.ShlokaPadaDto[];
  textLabel?: string;
  title?: string;
  titleAs?: "h1" | "h2";
  translation?: string | undefined;
};

export type ShlokaRecallState = {
  lineCount: number;
  hint?: { text: string; partial: boolean };
  prompt?: string;
};

const contentTypography = {
  "--typography-body-line-height": "var(--component-shloka-content-line-height)",
} as CSSProperties;

const padaTypography = {
  "--typography-body-line-height": "var(--component-shloka-pada-line-height)",
} as CSSProperties;

const glossTypography = {
  "--typography-body-line-height": "var(--component-shloka-gloss-line-height)",
  "--typography-font-family": "var(--font-family-sans-token)",
  "--typography-p1-size": "var(--component-shloka-gloss-size)",
} as CSSProperties;

const syllableIconTypography = {
  "--typography-heading-line-height": "1.15",
} as CSSProperties;

export function ShlokaContent({
  reading,
  recall,
  stage,
  text,
  textLabel = strings.shloka.canonicalText,
  title,
  titleAs = "h1",
  translation,
}: ShlokaContentProps) {
  const hasReadingHeader = reading !== undefined;
  const readingModes = reading === "hidden" ? undefined : reading;
  const padas = typeof text === "string" ? undefined : text;
  const hasWordByWordTranslation = Boolean(padas?.some((pada) =>
    pada.units.some((unit) => unit.translation?.trim()),
  ));
  const showWordByWord = hasWordByWordTranslation && Boolean(readingModes?.wordByWordTranslation.pressed);

  return (
    <article className="w-full min-w-0 space-y-8 [overflow-wrap:anywhere]">
      <div className={hasReadingHeader ? undefined : stage ? "space-y-4" : "space-y-8"}>
        {title ? (
          <div className={hasReadingHeader ? "flex min-h-11 items-center justify-between gap-2" : undefined}>
            <SanskritTypography as={titleAs} variant="h2" weight={hasReadingHeader ? "medium" : "bold"}>
              {title}
            </SanskritTypography>
            {readingModes ? <ReadingModes reading={readingModes} hasWordByWordTranslation={hasWordByWordTranslation} /> : null}
          </div>
        ) : null}
        {readingModes?.error ? (
          <Typography className="mt-2" role="alert" tone="danger" variant="p2">
            {readingModes.error}
          </Typography>
        ) : null}
        {stage ? (
          <div className={`flex items-center gap-2 text-muted-foreground${hasReadingHeader ? " pt-2" : ""}`}>
            <stage.icon aria-hidden="true" className="size-4.5 shrink-0" />
            <Typography
              aria-label={stage.label}
              as="p"
              role="status"
              tone="muted"
              variant="h3"
              weight="medium"
            >
              {stage.label}
            </Typography>
            {stage.help}
          </div>
        ) : null}
        {recall ? (
          <div className={hasReadingHeader ? "pt-4" : undefined}>
            <ShlokaRecall {...recall} firstPada={padas?.[0]} showTranslation={showWordByWord} />
          </div>
        ) : typeof text === "string" ? (
          <ShlokaLines label={textLabel} text={text} withReadingHeader={hasReadingHeader} />
        ) : (
          <ShlokaPadas label={textLabel} padas={text} showTranslation={showWordByWord} />
        )}
      </div>
      {translation?.trim() ? (
        <section aria-label={strings.shloka.translation}>
          <div
            aria-hidden="true"
            className="mb-8 h-0.5 w-11 rounded-full bg-primary/40"
          />
          <Typography
            as={titleAs === "h1" ? "h2" : "h3"}
            tone="muted"
            variant="h3"
          >
            {strings.shloka.translation}
          </Typography>
          <Typography
            className="mt-4 whitespace-pre-wrap"
            style={contentTypography}
            variant="p3"
          >
            {translation}
          </Typography>
        </section>
      ) : null}
    </article>
  );
}

function ReadingModes({ reading, hasWordByWordTranslation }: {
  reading: ShlokaReadingModes;
  hasWordByWordTranslation: boolean;
}) {
  const { syllableHighlighting, wordByWordTranslation } = reading;
  const translationButton = (
    <Button
      aria-disabled={!hasWordByWordTranslation || undefined}
      aria-label={strings.shloka.wordByWordTranslation}
      aria-pressed={hasWordByWordTranslation && wordByWordTranslation.pressed}
      className="size-10 rounded-xl text-muted-foreground aria-pressed:border-[var(--brand-border)] aria-pressed:bg-accent aria-pressed:text-accent-foreground aria-disabled:opacity-50"
      disabled={hasWordByWordTranslation && wordByWordTranslation.disabled}
      onClick={hasWordByWordTranslation ? wordByWordTranslation.onToggle : undefined}
      size="icon"
      type="button"
      variant="outline"
    >
      <Languages aria-hidden="true" className="size-6" />
    </Button>
  );

  return (
    <div className="flex shrink-0 gap-2">
      <Button
        aria-label={strings.shloka.syllableHighlighting}
        aria-pressed={syllableHighlighting.pressed}
        className="size-10 rounded-xl text-[color:var(--color-chandas-long)] hover:text-[color:var(--color-chandas-long)] aria-pressed:border-[var(--color-chandas-long-border)] aria-pressed:bg-[var(--color-chandas-long-soft)]"
        disabled={syllableHighlighting.disabled}
        onClick={syllableHighlighting.onToggle}
        size="icon"
        type="button"
        variant="outline"
      >
        <SanskritTypography aria-hidden="true" as="span" style={syllableIconTypography} tone="inherit" variant="h1">
          ā
        </SanskritTypography>
      </Button>
      {hasWordByWordTranslation ? translationButton : (
        <Tooltip content={strings.shloka.wordByWordUnavailable} trigger={translationButton} />
      )}
    </div>
  );
}

function ShlokaPadas({ label, padas, showTranslation }: {
  label: string;
  padas: readonly ApiTypes.ShlokaPadaDto[];
  showTranslation: boolean;
}) {
  return (
    <SanskritTypography
      aria-label={label}
      as="div"
      className={showTranslation
        ? "grid gap-1.5 pt-[var(--component-shloka-interlinear-top)]"
        : "grid gap-[var(--component-shloka-pada-gap)] pt-4"}
      style={padaTypography}
      variant="p4"
    >
      {padas.map((pada, index) => (
        <Fragment key={pada.position}>
          {index > 0 ? "\n" : null}
          <div className="min-w-0 whitespace-pre-wrap [word-spacing:0.25em]">
            <ShlokaWords pada={pada} showTranslation={showTranslation} />
          </div>
        </Fragment>
      ))}
    </SanskritTypography>
  );
}

function ShlokaWords({ pada, showTranslation, hintText }: {
  pada: ApiTypes.ShlokaPadaDto;
  showTranslation: boolean;
  hintText?: string;
}) {
  const words = groupWordUnits(pada.units);
  const { leadingSeparator, visibleWords, remainingText } = hintText === undefined
    ? { leadingSeparator: pada.leadingSeparator, visibleWords: words, remainingText: "" }
    : visibleHintWords(pada.leadingSeparator, words, hintText);

  return (
    <>
      {leadingSeparator}
      {visibleWords.map(({ position, units, separator }) => (
        <Fragment key={position}>
          <span className="inline-block max-w-full align-top">
            {units.map((unit) => {
              const translation = showTranslation ? unit.translation?.trim() : undefined;
              return (
                <Fragment key={unit.position}>
                  {translation ? (
                    <TranslatedShlokaUnit writing={unit.writing} translation={translation} />
                  ) : (
                    <span className="inline-block max-w-full align-top">{unit.writing}</span>
                  )}
                  {unit.separator}
                </Fragment>
              );
            })}
          </span>
          {separator}
        </Fragment>
      ))}
      {remainingText}
    </>
  );
}

function visibleHintWords(
  padaLeadingSeparator: string,
  words: ReturnType<typeof groupWordUnits>,
  hintText: string,
) {
  const leadingSeparator = padaLeadingSeparator.trimStart().slice(0, hintText.length);
  let offset = leadingSeparator.length;
  const visibleWords: typeof words = [];
  for (const word of words) {
    // A compound may carry multiple glosses, but its entire spelling must be visible.
    const wordText = word.units.map((unit) => unit.writing + unit.separator).join("");
    if (!hintText.startsWith(wordText, offset)) break;

    const end = offset + wordText.length;
    const separator = word.separator.slice(0, hintText.length - end);
    visibleWords.push({ ...word, separator });
    offset = end + separator.length;
  }
  return { leadingSeparator, visibleWords, remainingText: hintText.slice(offset) };
}

function TranslatedShlokaUnit({ writing, translation }: { writing: string; translation: string }) {
  const captionRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);

  useEffect(() => {
    const caption = captionRef.current;
    if (!caption || typeof ResizeObserver === "undefined") return;

    const measure = () => setIsTruncated(caption.scrollWidth > caption.clientWidth);
    const observer = new ResizeObserver(measure);
    observer.observe(caption);
    document.fonts?.addEventListener("loadingdone", measure);

    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [isTruncated, translation, writing]);

  const content = (
    <>
      {writing}
      <Typography
        as="span"
        className="absolute inset-x-0 bottom-0 text-center select-none [word-spacing:normal]"
        style={glossTypography}
        tone="muted"
        variant="p1"
      >
        <span className="block truncate" ref={captionRef}>{translation}</span>
      </Typography>
    </>
  );
  const unitClass = "relative inline-block max-w-full pb-[calc(var(--component-shloka-gloss-line-height)+var(--spacing)*0.25)] text-left align-top";

  if (!isTruncated) return <span className={unitClass}>{content}</span>;

  return (
    <Tooltip
      autoCloseDelay={2000}
      content={translation}
      side="bottom"
      trigger={(
        <button
          aria-label={writing}
          className={`${unitClass} cursor-pointer select-text focus-visible:outline-2 focus-visible:outline-ring`}
          type="button"
        >
          {content}
        </button>
      )}
    />
  );
}

function groupWordUnits(units: readonly ApiTypes.ShlokaUnitDto[]) {
  const words: { position: number; units: ApiTypes.ShlokaUnitDto[]; separator: string }[] = [];
  let word: ApiTypes.ShlokaUnitDto[] = [];
  for (const [index, unit] of units.entries()) {
    if (/\s/u.test(unit.separator) || index === units.length - 1) {
      word.push({ ...unit, separator: "" });
      words.push({ position: unit.position, units: word, separator: unit.separator });
      word = [];
    } else {
      word.push(unit);
    }
  }
  return words;
}

function ShlokaLines({ label, text, withReadingHeader }: {
  label: string;
  text: string;
  withReadingHeader: boolean;
}) {
  return (
    <SanskritTypography
      aria-label={label}
      as="div"
      className={`w-full whitespace-pre-wrap [overflow-wrap:anywhere]${withReadingHeader ? " pt-4" : ""}`}
      style={contentTypography}
      variant="p4"
    >
      {text}
    </SanskritTypography>
  );
}

function ShlokaRecall({
  firstPada,
  lineCount,
  hint,
  prompt,
  showTranslation,
}: ShlokaRecallState & {
  firstPada: ApiTypes.ShlokaPadaDto | undefined;
  showTranslation: boolean;
}) {
  const hiddenCount = hint ? lineCount - 1 : lineCount;

  return (
    <div>
      {hint ? (
        <SanskritTypography
          aria-label={strings.shloka.canonicalText}
          as="div"
          className="flex items-baseline-last gap-3"
          style={hint.partial ? { ...contentTypography, maxWidth: maskWidth } : contentTypography}
          variant="p4"
        >
          <span className="min-w-0 whitespace-pre-wrap">
            {firstPada ? (
              <ShlokaWords hintText={hint.text} pada={firstPada} showTranslation={showTranslation} />
            ) : hint.text}
          </span>
          {hint.partial ? (
            <span className="min-w-6 flex-1 [&>svg]:inline-block [&>svg]:align-middle">
              <HiddenLine />
            </span>
          ) : null}
        </SanskritTypography>
      ) : null}
      {hiddenCount > 0 ? (
        <div aria-label={strings.shloka.hiddenLines(hiddenCount)} role="img">
          {Array.from({ length: hiddenCount }, (_, index) => (
            <HiddenLine key={index} />
          ))}
        </div>
      ) : null}
      {prompt ? (
        <Typography as="p" className="mt-2" variant="h2" weight="normal">
          {prompt}
        </Typography>
      ) : null}
    </div>
  );
}

// 33 dots at a pitch of 9 with a diameter of 3.4 (M6fBeF).
const maskWidth = 32 * 9 + 3.4;

function HiddenLine() {
  return (
    <svg
      aria-hidden="true"
      className="block max-w-full text-muted-foreground opacity-40"
      height="39"
      width={maskWidth}
    >
      <line
        stroke="currentColor"
        strokeDasharray="0 9"
        strokeLinecap="round"
        strokeWidth="3.4"
        x1="1.7"
        x2="100%"
        y1="50%"
        y2="50%"
      />
    </svg>
  );
}
