import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";

import {
  routePaths,
  type LearnShlokaReturnTo,
} from "@/shared/model/routes";
import { Button } from "@/shared/ui/button";

import { SanskritTypography, Typography } from "./typography";

export type ShlokaCardAction = {
  disabled?: boolean | undefined;
  Icon?: LucideIcon | undefined;
  label: string;
  onClick: () => void;
  variant?: "default" | "outline" | undefined;
};

export type ShlokaCardProps = {
  actions?: readonly ShlokaCardAction[] | undefined;
  openLabel: string;
  openSearch?: { returnTo: LearnShlokaReturnTo } | undefined;
  openTo?:
    | typeof routePaths.libraryShloka
    | typeof routePaths.learnShloka
    | typeof routePaths.reviewShloka
    | undefined;
  shlokaCode: string;
  status?: string | undefined;
  title: string;
};

export function ShlokaCard({
  actions = [],
  openLabel,
  openSearch,
  openTo = routePaths.libraryShloka,
  shlokaCode,
  status,
  title,
}: ShlokaCardProps) {
  const searchProps = openSearch ? { search: openSearch } : {};

  return (
    <article
      aria-label={title}
      className="flex min-w-0 flex-col border-b border-border bg-card text-card-foreground"
    >
      <div className="flex min-w-0 items-start gap-[var(--component-card-gap)] py-[var(--component-card-padding)]">
        <div className="min-w-0 flex-1">
          <Link
            aria-label={title}
            className="block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ shlokaCode }}
            {...searchProps}
            to={openTo}
          >
            <SanskritTypography
              as="h3"
              className="block break-words [overflow-wrap:anywhere]"
              variant="h2"
              weight="medium"
            >
              {title}
            </SanskritTypography>
          </Link>
          {status ? (
            <Typography
              aria-label={`Статус: ${status}`}
              className="mt-0.5"
              tone="muted"
              variant="p2"
            >
              {status}
            </Typography>
          ) : null}
        </div>
        <Link
          aria-label={openLabel}
          className="flex size-[var(--component-card-indicator-size)] shrink-0 items-center justify-center rounded-md text-[color:var(--color-text-tertiary)] outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
          params={{ shlokaCode }}
          {...searchProps}
          to={openTo}
        >
          <ChevronRight aria-hidden="true" className="size-full" />
        </Link>
      </div>

      {actions.length > 0 ? (
        <div className="flex flex-wrap justify-end gap-[var(--space-2)] pb-[var(--space-3)]">
          {actions.map((action) => {
            const ActionIcon = action.Icon;

            return (
              <Button
                className={
                  action.variant === "outline"
                    ? "h-9 border-transparent bg-transparent px-2 text-[length:var(--button-font-size)] font-medium text-secondary hover:bg-muted"
                    : "h-11 px-4 text-[length:var(--button-font-size)] font-semibold"
                }
                disabled={action.disabled}
                key={action.label}
                onClick={action.onClick}
                type="button"
                variant={action.variant ?? "outline"}
              >
                {ActionIcon ? (
                  <ActionIcon aria-hidden="true" className="size-4" />
                ) : null}
                {action.label}
              </Button>
            );
          })}
        </div>
      ) : null}
    </article>
  );
}
