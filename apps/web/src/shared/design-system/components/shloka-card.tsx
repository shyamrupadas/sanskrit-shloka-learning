import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";

import {
  routePaths,
  type LearnShlokaReturnTo,
} from "@/shared/model/routes";
import { Button } from "@/shared/ui/button";

import { SanskritTypography } from "./typography";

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
      className="flex min-w-0 flex-col gap-[var(--component-card-gap)] rounded-xl border border-border bg-card p-[var(--component-card-padding)] text-card-foreground shadow-[var(--shadow-low)]"
    >
      <div className="flex min-w-0 items-center gap-[var(--component-card-gap)]">
        <Link
          className="min-w-0 flex-1 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          params={{ shlokaCode }}
          {...searchProps}
          to={openTo}
        >
          <SanskritTypography
            as="h3"
            className="block break-words [overflow-wrap:anywhere]"
            variant="p2"
            weight="bold"
          >
            {title}
          </SanskritTypography>
        </Link>
        <Link
          aria-label={openLabel}
          className="flex size-[var(--component-card-indicator-size)] shrink-0 items-center justify-center rounded-full text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          params={{ shlokaCode }}
          {...searchProps}
          to={openTo}
        >
          <ChevronRight aria-hidden="true" className="size-full" />
        </Link>
      </div>

      {status || actions.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {status ? (
            <span
              aria-label={`Статус: ${status}`}
              className="w-fit rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground"
            >
              {status}
            </span>
          ) : null}
          {actions.length > 0 ? (
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {actions.map((action) => {
                const ActionIcon = action.Icon;

                return (
                  <Button
                    className="h-9 px-3"
                    disabled={action.disabled}
                    key={action.label}
                    onClick={action.onClick}
                    type="button"
                    variant={action.variant ?? "outline"}
                  >
                    {ActionIcon ? <ActionIcon aria-hidden="true" /> : null}
                    {action.label}
                  </Button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
