import type { ReactElement, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { strings } from "@/shared/i18n";

import { SanskritTypography, Typography } from "./typography";

export type ShlokaContentProps = {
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
  stage,
  text,
  textLabel = strings.shloka.canonicalText,
  title,
  titleAs = "h1",
  translation,
}: ShlokaContentProps) {
  return (
    <article className="w-full min-w-0 space-y-8 [overflow-wrap:anywhere]">
      <div className={stage ? "space-y-4" : "space-y-8"}>
        {title ? (
          <SanskritTypography as={titleAs} variant="h2">
            {title}
          </SanskritTypography>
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
        {typeof text === "string" ? (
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
