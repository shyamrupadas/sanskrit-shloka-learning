import type { ReactNode } from "react";

import { Typography, type TypographyAs } from "./typography";

export type SectionTitleProps = {
  action?: ReactNode;
  as?: Extract<TypographyAs, "h1" | "h2">;
  size?: "page" | "section";
  title: string;
};

export function SectionTitle({
  action,
  as = "h1",
  size = as === "h2" ? "section" : "page",
  title,
}: SectionTitleProps) {
  const sizing = size === "section"
    ? "min-h-[var(--component-page-header-section-height)] [--typography-h1-size:var(--component-page-header-section-size)]"
    : "min-h-[var(--component-page-header-height)]";

  return (
    <div className={`flex min-w-0 items-center justify-between gap-2 ${sizing}`}>
      <Typography
        as={as}
        className="[--typography-heading-line-height:var(--component-page-header-line-height)]"
        variant="h1"
      >
        {title}
      </Typography>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
