import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  BottomNavigation,
  EmptyState,
  ScreenLayout,
  SectionTitle,
  ShlokaCard,
  StatusCard,
  StreakIndicator,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { getBrowserTimeZone } from "@/shared/lib/time-zone";
import { learnShlokaReturnTo, routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";

const initialReviewLimit = 5;
const initialLearningLimit = 3;

export function DashboardPage() {
  return (
    <ScreenLayout
      contentClassName="px-[var(--screen-gutter)] py-[var(--space-4)]"
      footer={<BottomNavigation activeSection="dashboard" fixed={false} />}
    >
      <DashboardContent />
    </ScreenLayout>
  );
}

function DashboardContent() {
  const auth = useSession();
  const timeZone = getBrowserTimeZone();
  const reviewQuery = useQuery({
    queryFn: () =>
      auth.apiClient.getReviewShlokas(timeZone, initialReviewLimit),
    queryKey: [
      "dashboard",
      "review-shlokas",
      auth.account?.id,
      timeZone,
      initialReviewLimit,
    ],
  });
  const learningQuery = useQuery({
    queryFn: () => auth.apiClient.getLearningShlokas(initialLearningLimit),
    queryKey: [
      "dashboard",
      "learning-shlokas",
      auth.account?.id,
      initialLearningLimit,
    ],
  });
  const streakQuery = useQuery({
    queryFn: () => auth.apiClient.getStreak(timeZone),
    queryKey: ["dashboard", "streak", auth.account?.id, timeZone],
  });
  const reviewExpansion = useMutation({
    mutationFn: () => auth.apiClient.getReviewShlokas(timeZone),
  });
  const learningExpansion = useMutation({
    mutationFn: () => auth.apiClient.getLearningShlokas(),
  });
  const authorizationError =
    reviewQuery.error ??
    learningQuery.error ??
    streakQuery.error ??
    reviewExpansion.error ??
    learningExpansion.error;

  useUnauthorizedRedirect(authorizationError);

  if (
    reviewQuery.isPending ||
    learningQuery.isPending ||
    streakQuery.isPending
  ) {
    return <DashboardStatus title={strings.common.loading} />;
  }
  if (reviewQuery.error || learningQuery.error || streakQuery.error) {
    return (
      <DashboardStatus
        description={getApiErrorMessage(
          reviewQuery.error ?? learningQuery.error ?? streakQuery.error,
          strings.dashboard.loadError,
        )}
        title={strings.common.error}
      />
    );
  }

  const reviewList = reviewExpansion.data ?? reviewQuery.data;
  const learningList = learningExpansion.data ?? learningQuery.data;
  const hasPersonalShlokas =
    reviewList.hasReviewingShlokas || learningList.hasLearningShlokas;

  return (
    <section className="space-y-[var(--screen-section-gap)]">
      {hasPersonalShlokas ? (
        <>
          <ReviewBlock
            action={
              <StreakIndicator
                continuedToday={streakQuery.data.continuedToday}
                days={streakQuery.data.days}
              />
            }
            isExpanded={Boolean(reviewExpansion.data)}
            isExpanding={reviewExpansion.isPending}
            list={reviewList}
            onExpand={() => reviewExpansion.mutate()}
          />
          <LearningBlock
            isExpanded={Boolean(learningExpansion.data)}
            isExpanding={learningExpansion.isPending}
            list={learningList}
            onExpand={() => learningExpansion.mutate()}
          />
        </>
      ) : (
        <LearningEmptyState
          action={
            <StreakIndicator
              continuedToday={streakQuery.data.continuedToday}
              days={streakQuery.data.days}
            />
          }
        />
      )}
    </section>
  );
}

function ReviewBlock({
  action,
  isExpanded,
  isExpanding,
  list,
  onExpand,
}: {
  action?: ReactNode;
  isExpanded: boolean;
  isExpanding: boolean;
  list: ApiTypes.DashboardReviewShlokaListDto;
  onExpand: () => void;
}) {
  return (
    <section className="[&>:first-child]:mb-[var(--component-page-header-content-gap)]">
      <SectionTitle
        action={action}
        size="section"
        title={strings.dashboard.reviewTitle}
      />
      {list.state === "completed" ? (
        <div className="flex flex-col gap-2.5 rounded-xl bg-[var(--success-background)] p-4">
          <Typography as="h2" tone="success" variant="h1">
            {strings.dashboard.reviewCompletedTitle}
          </Typography>
          <Typography variant="p2">
            {strings.dashboard.reviewCompletedDescription}
          </Typography>
        </div>
      ) : list.items.length === 0 ? (
        <EmptyState
          description={strings.dashboard.reviewEmptyDescription}
          title={strings.dashboard.reviewEmptyTitle}
        />
      ) : (
        <DashboardShlokaList
          items={list.items}
          openLabel={strings.library.startReview}
          openTo={routePaths.reviewShloka}
        />
      )}
      <ExpansionActionSlot
        isExpanded={isExpanded}
        isExpanding={isExpanding}
        label={`${strings.dashboard.showMore} ${list.remainingCount}`}
        onExpand={onExpand}
        showAction={list.remainingCount > 0}
      />
    </section>
  );
}

function LearningBlock({
  isExpanded,
  isExpanding,
  list,
  onExpand,
}: {
  isExpanded: boolean;
  isExpanding: boolean;
  list: ApiTypes.DashboardLearningShlokaListDto;
  onExpand: () => void;
}) {
  return (
    <section className="[&>:first-child]:mb-[var(--component-page-header-content-gap)]">
      <SectionTitle size="section" title={strings.dashboard.wantToLearnTitle} />
      {list.items.length > 0 ? (
        <DashboardShlokaList
          items={list.items}
          openLabel={strings.library.startLearning}
          openTo={routePaths.learnShloka}
        />
      ) : (
        <LearningEmptyState showSectionTitle={false} />
      )}
      <ExpansionActionSlot
        isExpanded={isExpanded}
        isExpanding={isExpanding}
        label={strings.dashboard.showAll}
        onExpand={onExpand}
        showAction={list.remainingCount > 0}
      />
    </section>
  );
}

function DashboardShlokaList({
  items,
  openLabel = strings.library.openShloka,
  openTo = routePaths.libraryShloka,
}: {
  items: ApiTypes.DashboardShlokaDto[];
  openLabel?: string;
  openTo?:
    | typeof routePaths.libraryShloka
    | typeof routePaths.learnShloka
    | typeof routePaths.reviewShloka;
}) {
  return (
    <div>
      {items.map((shloka) => (
        <ShlokaCard
          key={shloka.code}
          openLabel={`${openLabel} ${shloka.displayTitle}`}
          openSearch={
            openTo === routePaths.learnShloka
              ? { returnTo: learnShlokaReturnTo.dashboard }
              : undefined
          }
          openTo={openTo}
          shlokaCode={shloka.code}
          title={shloka.displayTitle}
        />
      ))}
    </div>
  );
}

function ExpansionActionSlot({
  isExpanded,
  isExpanding,
  label,
  onExpand,
  showAction,
}: {
  isExpanded: boolean;
  isExpanding: boolean;
  label: string;
  onExpand: () => void;
  showAction: boolean;
}) {
  if (!showAction || isExpanded) {
    return null;
  }

  return (
    <button
      className="mt-[var(--space-1)] flex min-h-11 items-center gap-2 rounded-md py-2 text-[length:var(--button-font-sm)] font-medium text-primary outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-60"
      disabled={isExpanding}
      onClick={onExpand}
      type="button"
    >
      {label}
      <ChevronDown aria-hidden="true" className="size-5" />
    </button>
  );
}

function LearningEmptyState({
  action,
  showSectionTitle = true,
}: {
  action?: ReactNode;
  showSectionTitle?: boolean;
}) {
  return (
    <section className="space-y-[var(--component-page-header-content-gap)]">
      {showSectionTitle ? (
        <SectionTitle
          action={action}
          size="section"
          title={strings.dashboard.wantToLearnTitle}
        />
      ) : null}
      <EmptyState
        action={<Link to={routePaths.library}>{strings.dashboard.add}</Link>}
        description={strings.dashboard.emptyDescription}
        title={strings.dashboard.emptyTitle}
      />
    </section>
  );
}

function DashboardStatus({
  description,
  title,
}: {
  description?: string;
  title: string;
}) {
  return (
    <section className="space-y-[var(--component-page-header-content-gap)]">
      <SectionTitle title={strings.dashboard.title} />
      <StatusCard description={description} title={title} />
    </section>
  );
}
