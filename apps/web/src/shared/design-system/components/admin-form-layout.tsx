import type { FormEventHandler, ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";

export type AdminFormLayoutProps = {
  children: ReactNode;
  disableSubmit?: boolean;
  isSubmitting: boolean;
  noValidate?: boolean | undefined;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitClassName?: string;
  submitLabel: string;
  wide?: boolean;
};

export function AdminFormLayout({
  children,
  disableSubmit,
  isSubmitting,
  noValidate,
  onSubmit,
  submitClassName,
  submitLabel,
  wide,
}: AdminFormLayoutProps) {
  return (
    <form
      className={cn(
        "flex min-w-0 flex-col",
        wide ? "gap-6" : "gap-[var(--component-admin-form-section-gap)]",
      )}
      noValidate={noValidate}
      onSubmit={onSubmit}
    >
      <div className={cn(
        "flex min-w-0 flex-col",
        wide ? "gap-6" : "gap-[var(--component-admin-form-field-gap)]",
      )}>
        {children}
      </div>
      <Button
        className={cn(
          "h-13 w-full rounded-xl px-4 text-[length:var(--button-font-size)]",
          wide && "font-medium disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100 md:self-end",
          submitClassName,
        )}
        disabled={isSubmitting || disableSubmit}
        type="submit"
      >
        {submitLabel}
      </Button>
    </form>
  );
}
