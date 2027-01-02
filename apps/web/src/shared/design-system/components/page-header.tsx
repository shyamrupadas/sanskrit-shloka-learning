import { ArrowLeft } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { Typography } from "./typography";

export type PageHeaderBackAction = {
  label: string;
  onClick: () => void;
};

export type PageHeaderProps = {
  backAction?: PageHeaderBackAction;
  size?: "default" | "compact";
  title: string;
};

export function PageHeader({
  backAction,
  size = "default",
  title,
}: PageHeaderProps) {
  const titleElement = (
    <Typography
      as="h1"
      className="truncate text-center [--typography-heading-line-height:var(--component-page-header-line-height)]"
      variant={size === "compact" ? "h2" : "h1"}
    >
      {title}
    </Typography>
  );

  if (!backAction) {
    return (
      <header className="flex h-[var(--component-page-header-height)] items-center justify-center">
        {titleElement}
      </header>
    );
  }

  return (
    <header className="grid h-[var(--component-page-header-height)] grid-cols-[auto_minmax(0,1fr)_auto] items-center">
      <Button
        aria-label={backAction.label}
        className="size-[var(--component-page-header-action-size)] rounded-full text-foreground"
        onClick={backAction.onClick}
        size="icon-lg"
        type="button"
        variant="ghost"
      >
        <ArrowLeft
          aria-hidden="true"
          className="size-[var(--component-page-header-icon-size)]"
        />
      </Button>
      {titleElement}
      <span
        aria-hidden="true"
        className="size-[var(--component-page-header-action-size)]"
      />
    </header>
  );
}
