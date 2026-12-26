import { useId, useSyncExternalStore } from "react";
import { Link } from "@tanstack/react-router";

import { strings } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { routePaths } from "@/shared/model/routes";

import {
  readStoredTheme,
  resolveTheme,
  type ThemeName,
} from "../theme";
import fire from "./streak-fire.json";
import { Typography } from "./typography";

export type StreakVisualState = "active" | "pending";

export type StreakIndicatorProps = {
  continuedToday: boolean;
  days: number;
};

export type StreakIconProps = {
  className?: string;
  state?: StreakVisualState;
  theme?: ThemeName;
};

export type StreakFireProps = StreakIconProps;

const sparkPath =
  "M0 -1.45 Q.22 -.2 1.1 0 Q.2 .2 0 1.45 Q-.2 .2 -1.1 0 Q-.2 -.2 0 -1.45Z";

// Keyframes from design/references/streak-page/streak-fire.svg.
const fireTiming = { dur: fire.duration, repeatCount: "indefinite" };
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const media = window.matchMedia?.(reducedMotionQuery);
  media?.addEventListener("change", onChange);
  return () => media?.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return window.matchMedia?.(reducedMotionQuery).matches ?? false;
}

export function StreakIndicator({ continuedToday, days }: StreakIndicatorProps) {
  const formattedDays = formatStreakDays(days);
  const state: StreakVisualState =
    days === 0 || !continuedToday ? "pending" : "active";

  return (
    <Link
      aria-label={`${strings.streak.openLabel}: ${formattedDays}`}
      className="streak-indicator outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      data-state={state}
      to={routePaths.streak}
    >
      <StreakIcon state={state} />
      <Typography as="span" tone="inherit" variant="p2" weight="medium">
        {days}
      </Typography>
    </Link>
  );
}

export function StreakIcon({
  className,
  state = "active",
  theme,
}: StreakIconProps) {
  const resolvedTheme = theme ?? currentTheme();

  return (
    <svg
      aria-hidden="true"
      className={cn("streak-ember", className)}
      data-state={state}
      data-theme={resolvedTheme}
      height="20"
      viewBox="0 0 20 20"
      width="20"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        className="ember-flame"
        d="M11.4 .23C11.66 .09 11.97 .29 11.88 .59C10.54 6.25 17.97 7.08 17.97 12.05C17.97 16.5 14.48 19.34 10.02 19.34C5.51 19.34 2.04 16.3 2.04 12.22C2.04 9.88 3.19 7.66 4.89 6.35C5.18 6.13 5.45 6.27 5.45 6.53C5.46 7.81 5.99 8.7 6.77 9.1C6.36 5.79 8.21 2.15 11.4 .23Z"
      />
      <path
        className="ember-core"
        d="M10.08 6.16C10.65 9.36 15.17 10.8 14.94 14.48C14.73 17.37 12.67 19.33 10 19.33C7.32 19.33 5.22 17.22 5.22 14.75C5.22 11.52 8.8 10.83 10.08 6.16Z"
      />
      <path
        className="ember-light"
        d="M10.7 12.18C10.7 13.83 12.45 15.15 12.45 16.7C12.45 18.24 11.5 19.33 10 19.33C8.57 19.33 7.58 18.12 7.58 16.87C7.58 14.52 9.83 14.06 10.7 12.18Z"
      />
    </svg>
  );
}

export function StreakFire({
  className,
  state = "active",
  theme,
}: StreakFireProps) {
  const resolvedTheme = theme ?? currentTheme();
  const reduceMotion = useSyncExternalStore(
    subscribeToMotion,
    prefersReducedMotion,
    () => true,
  );
  const gradientId = `streak-fire-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className={cn("streak-fire", className)}
      data-state={state}
      data-theme={resolvedTheme}
      height="300"
      viewBox="0 0 300 300"
      width="300"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={gradientId}>
          <stop className="fire-shadow" offset="0" stopOpacity="0.19" />
          <stop className="fire-shadow" offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx="150"
        cy="229"
        fill={`url(#${gradientId})`}
        rx="58"
        ry="7"
      />
      <g transform="translate(73.5 70.049) scale(7.65)">
        {fire.flames.map(({ className, frames }) => (
          <path key={className} className={className} d={frames[0]}>
            {!reduceMotion && (
              <animate
                {...fireTiming}
                attributeName="d"
                values={frames.join(";")}
              />
            )}
          </path>
        ))}
      </g>
      {fire.sparks.map(({ className, scale, position, opacity }) => (
        <g
          key={position}
          transform={`translate(${position.split(";", 1)[0]})`}
          opacity={opacity.split(";", 1)[0]}
        >
          {!reduceMotion && (
            <>
              <animate {...fireTiming} attributeName="opacity" values={opacity} />
              <animateTransform
                {...fireTiming}
                attributeName="transform"
                type="translate"
                values={position}
              />
            </>
          )}
          <path className={className} transform={scale} d={sparkPath} />
        </g>
      ))}
    </svg>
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

function currentTheme(): ThemeName {
  if (typeof document !== "undefined") {
    const explicitTheme = document.documentElement.dataset.theme;
    if (explicitTheme) {
      return resolveTheme(explicitTheme);
    }
  }

  return readStoredTheme();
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
