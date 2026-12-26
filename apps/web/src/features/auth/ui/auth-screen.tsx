import type { ReactNode } from "react";

import { PageHeader, ScreenLayout, Typography } from "@/shared/design-system/components";
import { cn } from "@/shared/lib/utils";
import { Card } from "@/shared/ui/card";

export function AuthScreen({
  children,
  footer,
  title,
  variant,
}: {
  children: ReactNode;
  footer: ReactNode;
  title: string;
  variant: "login" | "register";
}) {
  return (
    <ScreenLayout>
      <div className="flex min-h-full flex-col items-center justify-center px-[var(--screen-gutter)] pt-7 pb-10">
        <Card
          className={cn(
            "w-full max-w-[350px] gap-4.5 overflow-visible bg-card px-6 py-6 ring-0",
            variant === "register"
              ? "rounded-[28px] border-0 pb-7 shadow-none"
              : "rounded-xl border border-border shadow-none",
          )}
        >
          <PageHeader title={title} />
          {children}
          <Typography
            className="flex flex-wrap items-center justify-center gap-[5px]"
            tone="muted"
            variant="p2"
          >
            {footer}
          </Typography>
        </Card>
      </div>
    </ScreenLayout>
  );
}
