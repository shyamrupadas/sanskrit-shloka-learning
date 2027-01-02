import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useState, type ComponentProps } from "react";

import {
  routePaths,
  type LearnShlokaReturnTo,
} from "@/shared/model/routes";
import { Button } from "@/shared/ui/button";

import { SanskritTypography, Typography } from "./typography";

export type ShlokaCardActionVariant =
  | "default"
  | "outline"
  | "primary"
  | "link"
  | "secondary-link";

type ShlokaCardActionBase = {
  disabled?: boolean | undefined;
  label: string;
  variant?: ShlokaCardActionVariant | undefined;
};

export type ShlokaCardAction =
  | (ShlokaCardActionBase & {
      onClick: () => void;
      params?: undefined;
      search?: undefined;
      to?: undefined;
    })
  | (ShlokaCardActionBase & {
      onClick?: undefined;
      params: { shlokaCode: string };
      search?: { returnTo: LearnShlokaReturnTo } | undefined;
      to:
        | typeof routePaths.libraryShloka
        | typeof routePaths.learnShloka
        | typeof routePaths.reviewShloka;
    });

export type ShlokaCardProps = {
  actions?: readonly ShlokaCardAction[] | undefined;
  actionsPosition?: "body" | "footer" | "header" | undefined;
  collapseLabel?: string | undefined;
  expandable?: boolean | undefined;
  expanded?: boolean | undefined;
  expandLabel?: string | undefined;
  onExpandedChange?: ((expanded: boolean) => void) | undefined;
  openLabel: string;
  openSearch?: { returnTo: LearnShlokaReturnTo } | undefined;
  openTo?:
    | typeof routePaths.libraryShloka
    | typeof routePaths.learnShloka
    | typeof routePaths.reviewShloka
    | undefined;
  preview?: string | undefined;
  shlokaCode: string;
  status?: string | undefined;
  title: string;
};

export function ShlokaCard({
  actions = [],
  actionsPosition = "footer",
  collapseLabel,
  expandable = false,
  expanded: controlledExpanded,
  expandLabel,
  onExpandedChange,
  openLabel,
  openSearch,
  openTo = routePaths.libraryShloka,
  preview,
  shlokaCode,
  status,
  title,
}: ShlokaCardProps) {
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(false);
  const expanded = controlledExpanded ?? uncontrolledExpanded;
  const searchProps = openSearch ? { search: openSearch } : {};
  const headerActions =
    actionsPosition === "header"
      ? expandable && expanded
        ? []
        : actions
      : expandable && !expanded
        ? actions.slice(0, 1)
        : [];
  const showHeaderActions = headerActions.length > 0;
  const showBodyActions = expandable && expanded && actions.length > 0;
  const showFooterActions =
    actionsPosition === "footer" && actions.length > 0;

  return (
    <article
      aria-label={title}
      className={
        expandable
          ? "relative flex min-w-0 flex-col after:absolute after:right-0 after:bottom-0 after:left-6.5 after:h-px after:bg-border last:after:hidden"
          : "relative flex min-w-0 flex-col after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-border last:after:hidden"
      }
    >
      <div
        className={
          expandable
            ? `flex min-w-0 items-center gap-2.5 ${status ? "min-h-17" : "min-h-12"}`
            : "flex min-w-0 items-start gap-[var(--component-card-gap)] py-[var(--component-card-row-padding)]"
        }
      >
        {expandable ? (
          <button
            aria-expanded={expanded}
            aria-label={expanded ? collapseLabel : expandLabel}
            className="flex size-4 shrink-0 items-center justify-center rounded-md text-[color:var(--color-text-tertiary)] outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            onClick={() => {
              const nextExpanded = !expanded;

              if (controlledExpanded === undefined) {
                setUncontrolledExpanded(nextExpanded);
              }
              onExpandedChange?.(nextExpanded);
            }}
            type="button"
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-full transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </button>
        ) : null}
        <div className={expandable ? "min-w-0 flex-1 py-2" : "min-w-0 flex-1"}>
          <Link
            aria-label={title}
            className="block rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ shlokaCode }}
            {...searchProps}
            to={openTo}
          >
            <SanskritTypography
              className="block break-words [overflow-wrap:anywhere] [--typography-body-line-height:var(--component-card-title-line-height)]"
              variant="p3"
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
        {showHeaderActions ? (
          <ShlokaCardActionList
            actions={headerActions}
            collapsed={expandable && !expanded}
          />
        ) : null}
        {!expandable ? (
          <Link
            aria-label={openLabel}
            className="flex size-[var(--component-card-indicator-size)] shrink-0 items-center justify-center rounded-md text-[color:var(--color-text-tertiary)] outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
            params={{ shlokaCode }}
            {...searchProps}
            to={openTo}
          >
            <ChevronRight aria-hidden="true" className="size-full" />
          </Link>
        ) : null}
      </div>

      {expandable && expanded ? (
        <div className="flex flex-col gap-4 pt-2.5 pb-[var(--space-3)] ps-6.5">
          {preview ? (
            <SanskritTypography
              as="p"
              className="block whitespace-pre-line"
              style={{ lineHeight: "var(--typography-body-line-height)" }}
              variant="h2"
              weight="normal"
            >
              {preview}
            </SanskritTypography>
          ) : null}
          {showBodyActions ? (
            <div className="flex flex-wrap items-center gap-4">
              <ShlokaCardActionList actions={actions} />
            </div>
          ) : null}
        </div>
      ) : null}

      {showFooterActions ? (
        <div className="flex flex-wrap justify-end gap-4 pb-[var(--space-3)]">
          <ShlokaCardActionList actions={actions} />
        </div>
      ) : null}
    </article>
  );
}

function ShlokaCardActionList({
  actions,
  collapsed = false,
}: {
  actions: readonly ShlokaCardAction[];
  collapsed?: boolean;
}) {
  return actions.map((action) => {
    const buttonProps = actionButtonProps(action.variant, collapsed);

    if (action.to) {
      const searchProps = action.search ? { search: action.search } : {};

      return (
        <Button asChild key={action.label} {...buttonProps}>
          <Link params={action.params} {...searchProps} to={action.to}>
            {action.label}
          </Link>
        </Button>
      );
    }

    return (
      <Button
        disabled={action.disabled}
        key={action.label}
        onClick={action.onClick}
        type="button"
        {...buttonProps}
      >
        {action.label}
      </Button>
    );
  });
}

function actionButtonProps(
  variant: ShlokaCardActionVariant | undefined,
  collapsed: boolean,
): Pick<ComponentProps<typeof Button>, "className" | "variant" | "weight"> {
  if (variant === "secondary-link") {
    return { variant: "ghost", className: "px-0 text-muted-foreground" };
  }

  if (collapsed || variant === "link") {
    return {
      variant: "ghost",
      weight: collapsed ? "normal" : "medium",
      className: "px-0",
    };
  }

  if (variant === "primary") {
    return {
      className:
        "h-[var(--component-study-button-height)] min-w-[var(--component-study-button-min-width)] rounded-xl text-[length:var(--button-font-size)]",
    };
  }

  return {
    variant: "ghost",
    className: "rounded-md px-4 text-foreground",
  };
}
