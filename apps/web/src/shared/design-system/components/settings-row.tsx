import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import {
  Typography,
  type TypographyVariant,
  type TypographyWeight,
} from "./typography";

export type SettingsRowProps = {
  action?: ReactNode | undefined;
  actionLayout?: "fill" | "hug" | undefined;
  description?: ReactNode | undefined;
  feedback?: ReactNode | undefined;
  title: string;
  titleId?: string | undefined;
  titleVariant?: TypographyVariant | undefined;
  titleWeight?: TypographyWeight | undefined;
};

export function SettingsRow({
  action,
  actionLayout = "hug",
  description,
  feedback,
  title,
  titleId,
  titleVariant = "h3",
  titleWeight,
}: SettingsRowProps) {
  const isFillAction = actionLayout === "fill";

  return (
    <section className="flex min-w-0 flex-col gap-[var(--component-settings-row-gap)] rounded-[var(--component-settings-row-radius)] border border-border bg-card p-[var(--component-settings-row-padding)] text-card-foreground shadow-[var(--shadow-low)]">
      <div
        className={cn(
          "flex min-w-0 items-center justify-between gap-[var(--component-settings-row-gap)]",
          !isFillAction && "flex-wrap",
        )}
      >
        <div className={cn("min-w-0", isFillAction ? "shrink-0" : "flex-1")}>
          <Typography
            className="break-words [overflow-wrap:anywhere]"
            id={titleId}
            {...(titleWeight === undefined ? {} : { weight: titleWeight })}
            variant={titleVariant}
          >
            {title}
          </Typography>
          {description ? (
            <Typography
              className="mt-1 break-words [overflow-wrap:anywhere]"
              tone="muted"
              variant="p2"
            >
              {description}
            </Typography>
          ) : null}
        </div>
        {action ? (
          <div className={cn(isFillAction ? "min-w-0 flex-1" : "shrink-0")}>
            {action}
          </div>
        ) : null}
      </div>
      {feedback ? <div>{feedback}</div> : null}
    </section>
  );
}
