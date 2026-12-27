import type { ComponentProps, ReactNode } from "react";
import { Check } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

import { SanskritTypography, Typography } from "./typography";

export function ShlokaActions({
  children,
  label,
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div
      aria-label={label}
      className="flex flex-col gap-2.5 px-[var(--screen-gutter)] py-3"
      role={label ? "group" : undefined}
    >
      {children}
    </div>
  );
}

export function ShlokaAction({
  variant,
  ...props
}: Pick<ComponentProps<typeof Button>, "children" | "disabled" | "onClick" | "style"> & {
  variant?: "outline" | "ghost" | undefined;
}) {
  return (
    <Button
      className={cn(
        "h-13 w-full rounded-xl text-[length:var(--button-font-size)] font-medium",
        variant ? "text-primary" : "border-none",
      )}
      type="button"
      variant={variant}
      {...props}
    />
  );
}

export function ShlokaResult({
  heading,
  headingAs,
  title,
  note,
}: {
  heading: string;
  headingAs: "h1" | "h2";
  title: string;
  note?: string | undefined;
}) {
  return (
    <div className="flex h-full flex-col items-center px-[var(--screen-gutter)] pb-5 text-center [overflow-wrap:anywhere] before:h-[var(--component-shloka-result-offset)] before:content-['']">
      <div className="mb-6.5 flex size-17 shrink-0 items-center justify-center rounded-full bg-[var(--success-background)] text-[color:var(--success)]">
        <Check aria-hidden="true" className="size-8.5" />
      </div>
      <Typography
        as={headingAs}
        className="text-balance [--typography-h1-size:var(--component-learning-attempt-state-title-size)] [--typography-heading-line-height:var(--component-learning-attempt-title-line-height)]"
        variant="h1"
        weight="medium"
      >
        {heading}
      </Typography>
      <SanskritTypography as="p" className="mt-3" tone="muted" variant="h2" weight="normal">
        {title}
      </SanskritTypography>
      {note ? (
        <Typography
          className="mt-8 [--typography-p2-size:var(--component-shloka-result-note-size)]"
          tone="muted"
        >
          {note}
        </Typography>
      ) : null}
    </div>
  );
}
