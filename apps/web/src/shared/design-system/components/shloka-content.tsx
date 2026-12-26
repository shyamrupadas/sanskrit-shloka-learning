import { strings } from "@/shared/i18n";

import { SanskritTypography, Typography } from "./typography";

export type ShlokaContentProps = {
  text: string;
  textLabel?: string;
  title?: string;
  titleAs?: "h1" | "h2";
  translation?: string | undefined;
};

export function ShlokaContent({
  text,
  textLabel = strings.shloka.canonicalText,
  title,
  titleAs = "h1",
  translation,
}: ShlokaContentProps) {
  return (
    <article className="w-full min-w-0 space-y-8 [overflow-wrap:anywhere]">
      {title ? (
        <SanskritTypography as={titleAs} variant="h2">
          {title}
        </SanskritTypography>
      ) : null}
      <ShlokaLines label={textLabel} text={text} />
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
