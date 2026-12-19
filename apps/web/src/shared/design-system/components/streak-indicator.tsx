import { Link } from "@tanstack/react-router";
import { Zap } from "lucide-react";

import { strings } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { routePaths } from "@/shared/model/routes";

import { Typography } from "./typography";

export type StreakIndicatorProps = {
  continuedToday: boolean;
  days: number;
};

export type StreakIconProps = {
  muted?: boolean;
  size?: "button" | "hero";
};

export function StreakIndicator({ continuedToday, days }: StreakIndicatorProps) {
  const formattedDays = formatStreakDays(days);
  const isMuted = days === 0 || !continuedToday;

  return (
    <Link
      aria-label={`${strings.streak.openLabel}: ${formattedDays}`}
      className={cn(
        "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full px-3 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        isMuted
          ? "bg-muted text-muted-foreground"
          : "bg-accent text-primary",
      )}
      to={routePaths.streak}
    >
      <StreakIcon muted={isMuted} />
      <Typography as="span" tone="inherit" variant="h3" weight="bold">
        {days}
      </Typography>
    </Link>
  );
}

export function StreakIcon({
  muted = false,
  size = "button",
}: StreakIconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "hero" ? "size-16" : "size-4.5",
        muted
          ? "text-[color:var(--color-text-tertiary)]"
          : "text-primary",
      )}
    >
      <Zap
        className={size === "hero" ? "size-6" : "size-4.5"}
        fill={muted ? "none" : "currentColor"}
      />
    </span>
  );
}

export function StreakCounter({ days }: { days: number }) {
  return (
    <Typography
      as="p"
      style={{ fontSize: "var(--component-streak-counter-size)" }}
      variant="h1"
    >
      {formatStreakDays(days)}
    </Typography>
  );
}

function formatStreakDays(days: number): string {
  const lastTwoDigits = days % 100;
  const lastDigit = days % 10;
  const dayForm =
    lastTwoDigits >= 11 && lastTwoDigits <= 14
      ? strings.dashboard.streakDaysMany
      : lastDigit === 1
        ? strings.dashboard.streakDay
        : lastDigit >= 2 && lastDigit <= 4
          ? strings.dashboard.streakDaysFew
          : strings.dashboard.streakDaysMany;

  return `${days} ${dayForm} ${strings.dashboard.streakConsecutive}`;
}
