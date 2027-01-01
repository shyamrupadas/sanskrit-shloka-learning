import { Fragment, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Languages, type LucideIcon } from "lucide-react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { strings } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { Tooltip } from "@/shared/ui/tooltip";

import { SanskritTypography, Typography } from "./typography";

type ReadingToggle = {
  pressed: boolean;
  disabled: boolean;
  onToggle: () => void;
};

export type ShlokaContentProps = {
  reading?: {
    padas?: readonly ApiTypes.ShlokaPadaDto[];
    syllableHighlighting: ReadingToggle;
    wordByWordTranslation: ReadingToggle;
    error?: string | undefined;
  };
  stage?: {
    icon: LucideIcon;
    label: string;
    help?: ReactNode;
  };
  text: string | ReactElement;
  textLabel?: string;
  title?: string;
  titleAs?: "h1" | "h2";
  translation?: string | undefined;
};

export function ShlokaContent({
  reading,
  stage,
  text,
  textLabel = strings.shloka.canonicalText,
  title,
  titleAs = "h1",
  translation,
}: ShlokaContentProps) {
  const hasWordByWordTranslation = Boolean(reading?.padas?.some((pada) =>
    pada.units.some((unit) => unit.translation?.trim()),
  ));
  const showWordByWord = hasWordByWordTranslation && Boolean(reading?.wordByWordTranslation.pressed);

  return (
    <article className="w-full min-w-0 space-y-8 [overflow-wrap:anywhere]">
      <div className={reading ? undefined : stage ? "space-y-4" : "space-y-8"}>
        {title ? (
          <div className={reading ? "flex min-h-11 items-center justify-between gap-2" : undefined}>
            <SanskritTypography as={titleAs} variant="h2" weight={reading ? "medium" : "bold"}>
              {title}
            </SanskritTypography>
            {reading ? <ReadingModes reading={reading} hasWordByWordTranslation={hasWordByWordTranslation} /> : null}
          </div>
        ) : null}
        {reading?.error ? (
          <Typography className="mt-2" role="alert" tone="danger" variant="p2">
            {reading.error}
          </Typography>
        ) : null}
        {stage ? (
          <div className="flex items-center gap-2 text-muted-foreground">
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
        {reading?.padas?.length ? (
          <ShlokaPadas label={textLabel} padas={reading.padas} showTranslation={showWordByWord} />
        ) : typeof text === "string" ? (
          <ShlokaLines label={textLabel} text={text} />
        ) : (
          text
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
            className="mt-4 whitespace-pre-wrap [--typography-body-line-height:var(--component-shloka-content-line-height)]"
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
  reading: NonNullable<ShlokaContentProps["reading"]>;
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
        <SanskritTypography aria-hidden="true" as="span" className="[--typography-heading-line-height:1.15]" tone="inherit" variant="h1">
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
        ? "grid gap-1.5 pt-[var(--component-shloka-interlinear-top)] [--typography-body-line-height:var(--component-shloka-pada-line-height)]"
        : "grid gap-[var(--component-shloka-pada-gap)] pt-4 [--typography-body-line-height:var(--component-shloka-pada-line-height)]"}
      variant="p4"
    >
      {padas.map((pada, index) => (
        <Fragment key={pada.position}>
          {index > 0 ? "\n" : null}
          <div className="min-w-0 whitespace-pre-wrap [word-spacing:0.25em]">
            {pada.leadingSeparator}
            {groupWordUnits(pada.units).map(({ position, units, separator }) => (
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
          </div>
        </Fragment>
      ))}
    </SanskritTypography>
  );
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
        className="absolute inset-x-0 bottom-0 text-center select-none [--typography-body-line-height:var(--component-shloka-gloss-line-height)] [--typography-font-family:var(--font-family-sans-token)] [--typography-p1-size:var(--component-shloka-gloss-size)] [word-spacing:normal]"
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
      autoCloseDelay={1000}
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

export function ShlokaLines({ label, text }: { label: string; text: string }) {
  return (
    <SanskritTypography
      aria-label={label}
      as="div"
      className="w-full whitespace-pre-wrap [overflow-wrap:anywhere] [--typography-body-line-height:var(--component-shloka-content-line-height)]"
      variant="p4"
    >
      {text}
    </SanskritTypography>
  );
}

export function ShlokaRecall({
  lineCount,
  hint,
  prompt,
}: {
  lineCount: number;
  hint?: { text: string; partial: boolean };
  prompt?: string;
}) {
  const hiddenCount = hint ? lineCount - 1 : lineCount;

  return (
    <div>
      {hint ? (
        <SanskritTypography
          aria-label={strings.shloka.canonicalText}
          as="div"
          className="flex items-center gap-3 [--typography-body-line-height:var(--component-shloka-content-line-height)]"
          style={hint.partial ? { maxWidth: maskWidth } : undefined}
          variant="p4"
        >
          <span className="min-w-0 whitespace-pre-wrap">{hint.text}</span>
          {hint.partial ? (
            <span className="min-w-6 flex-1 self-end">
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
