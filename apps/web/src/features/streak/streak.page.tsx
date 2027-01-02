import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  PageHeader,
  ScreenLayout,
  StatusCard,
  StreakCounter,
  StreakFire,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { getBrowserTimeZone } from "@/shared/lib/time-zone";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";

const weekdayLetters = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"] as const;
const accessibleDateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
const accessibleWeekdayFormatter = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC",
  weekday: "long",
});

export function StreakPage() {
  const auth = useSession();
  const navigate = useNavigate();
  const timeZone = getBrowserTimeZone();
  const streakQuery = useQuery({
    queryFn: () => auth.apiClient.getStreak(timeZone),
    queryKey: ["dashboard", "streak", auth.account?.id, timeZone],
  });

  useUnauthorizedRedirect(streakQuery.error);

  return (
    <ScreenLayout
      contentClassName="flex flex-col px-[var(--screen-gutter)] pb-4"
      header={
        <div className="px-[var(--screen-gutter)]">
          <PageHeader
            backAction={{
              label: strings.streak.backToDashboard,
              onClick: () => {
                void navigate({ to: routePaths.dashboard });
              },
            }}
            title={strings.streak.title}
          />
        </div>
      }
    >
      {streakQuery.isPending ? (
        <div className="pt-5">
          <StatusCard title={strings.common.loading} />
        </div>
      ) : streakQuery.error ? (
        <div className="pt-5">
          <StatusCard
            description={getApiErrorMessage(
              streakQuery.error,
              strings.streak.loadError,
            )}
            title={strings.common.error}
          />
        </div>
      ) : (
        <StreakContent streak={streakQuery.data} />
      )}
    </ScreenLayout>
  );
}

function StreakContent({ streak }: { streak: ApiTypes.DashboardStreakDto }) {
  const message =
    streak.days === 0
      ? strings.streak.startMessage
      : streak.continuedToday
        ? strings.streak.continuedMessage
        : strings.streak.continueMessage;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-7">
      <div className="flex w-full flex-col items-center gap-5">
        <StreakFire />
        <StreakCounter days={streak.days} />
      </div>
      <StreakHistory history={streak.history} />
      <Typography className="w-full max-w-80 text-center" variant="p3">
        {message}
      </Typography>
    </div>
  );
}

function StreakHistory({
  history,
}: {
  history: ApiTypes.DashboardStreakHistoryDayDto[];
}) {
  return (
    <ul aria-label={strings.streak.historyLabel} className="streak-history">
      {history.map((day, index) => {
        const calendarDay = parseUserDay(day.userDay);
        const isToday = index === history.length - 1;
        const activityLabel = day.hasActivity
          ? "активность была"
          : "активности не было";

        return (
          <li
            aria-label={`${accessibleDateFormatter.format(calendarDay)}, ${accessibleWeekdayFormatter.format(calendarDay)}: ${activityLabel}`}
            className="streak-history-day"
            key={day.userDay}
          >
            <Typography
              as="span"
              tone={isToday ? "brand" : "muted"}
              variant="h3"
              weight="medium"
            >
              {weekdayLetters[calendarDay.getUTCDay()]}
            </Typography>
            <span
              aria-hidden="true"
              className="streak-day"
              data-completed={day.hasActivity ? "true" : undefined}
              data-today={isToday ? "true" : undefined}
            >
              {day.hasActivity ? (
                <svg
                  className="shrink-0"
                  fill="none"
                  height="38"
                  viewBox="0 0 38 38"
                  width="38"
                >
                  <path
                    d="M11.8 19.6l4.6 4.6 9.8-9.8"
                    stroke="currentColor"
                    strokeWidth="3.2"
                  />
                </svg>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function parseUserDay(userDay: string): Date {
  return new Date(`${userDay}T00:00:00.000Z`);
}
