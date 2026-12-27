import type { ReactElement } from "react";
import { BookOpen } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { Typography } from "./typography";

export type EmptyStateProps = {
  action?: ReactElement | undefined;
  actionFullWidth?: boolean;
  showIcon?: boolean;
  variant?: "card" | "plain";
  description?: string | undefined;
  title: string;
};

export function EmptyState({
  action,
  actionFullWidth = false,
  showIcon = true,
  description,
  title,
  variant = "card",
}: EmptyStateProps) {
  const plain = variant === "plain";
  return (
    <section
      className={
        plain
          ? "flex min-w-0 flex-col gap-3 py-3"
          : "flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-[var(--component-empty-padding)] text-card-foreground"
      }
    >
      {showIcon ? (
        <span className="flex size-[var(--component-empty-icon-size)] items-center justify-center rounded-full bg-accent text-primary">
          <BookOpen aria-hidden="true" className="size-5" />
        </span>
      ) : null}
      <Typography
        className="break-words [overflow-wrap:anywhere]"
        variant={plain ? "h2" : "h3"}
      >
        {title}
      </Typography>
      {description ? (
        <Typography
          className="break-words [overflow-wrap:anywhere]"
          tone="muted"
          variant={plain ? "p3" : "p2"}
        >
          {description}
        </Typography>
      ) : null}
      {action ? (
        <Button
          asChild
          className={`${plain ? "h-11" : "h-[var(--button-height)]"} ${actionFullWidth ? "w-full" : "w-fit"} px-4 text-[length:var(--button-font-size)]`}
        >
          {action}
        </Button>
      ) : null}
    </section>
  );
}
