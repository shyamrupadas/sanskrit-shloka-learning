import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { BookOpen, EyeOff, Lightbulb, ListChecks } from "lucide-react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { ShlokaContent, ShlokaRecall } from "@/features/shloka-content";
import { getApiErrorMessage } from "@/shared/api/errors";
import {
  PageHeader,
  ScreenLayout,
  ShlokaAction,
  ShlokaActions,
  ShlokaResult,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { getBrowserTimeZone } from "@/shared/lib/time-zone";
import { segmentGraphemes } from "@/shared/lib/unicode";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";
import { Card, CardHeader } from "@/shared/ui/card";
import { Tooltip } from "@/shared/ui/tooltip";

type ReviewStage = "hidden" | "hint-one" | "hint-two" | "full" | "completed";
type FullTextOutcome = "self" | "hint" | "forgot";

interface ReviewFlow {
  currentIndex: number;
  items: ApiTypes.DashboardShlokaDto[];
}

export function ReviewShlokaPage({ shlokaCode }: { shlokaCode: string }) {
  const auth = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const timeZone = getBrowserTimeZone();
  const [activeFlow, setActiveFlow] = useState<ReviewFlow>();
  const initialFlow = useRef<ReviewFlow | undefined>(undefined);
  const [stage, setStage] = useState<ReviewStage>("hidden");
  const [fullTextOutcome, setFullTextOutcome] =
    useState<FullTextOutcome>();
  const shlokaQuery = useQuery({
    enabled: !activeFlow,
    queryFn: () => auth.apiClient.getItem(shlokaCode),
    queryKey: ["library", "shloka", shlokaCode],
  });
  const candidatesQuery = useQuery({
    enabled: !activeFlow,
    queryFn: () => auth.apiClient.getReviewShlokas(timeZone),
    queryKey: [
      "review-flow",
      "candidates",
      auth.account?.id,
      timeZone,
      shlokaCode,
    ],
  });
  const completionMutation = useMutation({
    mutationFn: ({
      result,
      shlokaCode: completedShlokaCode,
    }: {
      result: ApiTypes.ReviewResult;
      shlokaCode: string;
    }) =>
      auth.apiClient.completeReview(completedShlokaCode, {
        result,
        timeZone,
      }),
  });

  useUnauthorizedRedirect(
    shlokaQuery.error ?? candidatesQuery.error ?? completionMutation.error,
  );

  useEffect(() => {
    if (activeFlow || !shlokaQuery.data) {
      return;
    }
    if (shlokaQuery.data.personalStatus !== "reviewing") {
      void navigate({
        replace: true,
        search: {
          tab:
            shlokaQuery.data.personalStatus === "learning"
              ? "learning"
              : "all",
        },
        to: routePaths.library,
      });
    }
  }, [activeFlow, navigate, shlokaQuery.data]);

  const initialShloka = shlokaQuery.data;
  if (
    !initialFlow.current &&
    initialShloka?.personalStatus === "reviewing" &&
    candidatesQuery.data
  ) {
    initialFlow.current = {
      currentIndex: 0,
      items: [
        toDashboardShloka(initialShloka),
        ...candidatesQuery.data.items.filter(
          (candidate) => candidate.code !== initialShloka.code,
        ),
      ],
    };
  }

  const flow = activeFlow ?? initialFlow.current;

  if (!flow) {
    if (shlokaQuery.error || candidatesQuery.error) {
      return (
        <ReviewLayout contentClassName="px-[var(--screen-gutter)] py-5">
          <ReviewStatus
            description={getApiErrorMessage(
              shlokaQuery.error ?? candidatesQuery.error,
              strings.reviewShloka.loadError,
            )}
            title={strings.reviewShloka.loadErrorTitle}
          />
        </ReviewLayout>
      );
    }

    return (
      <ReviewLayout contentClassName="px-[var(--screen-gutter)] py-5">
        <ReviewSkeleton />
      </ReviewLayout>
    );
  }

  const currentFlow = flow;
  const currentShloka = currentFlow.items[currentFlow.currentIndex];
  if (!currentShloka) {
    return null;
  }

  const completeReview = (result: ApiTypes.ReviewResult): void => {
    completionMutation.mutate(
      { result, shlokaCode: currentShloka.code },
      {
        onSuccess: () => {
          markReviewQueriesStale();
          finishReview();
        },
      },
    );
  };
  const revealAfterFailure = (): void => {
    completionMutation.mutate(
      { result: "forgot", shlokaCode: currentShloka.code },
      {
        onSuccess: () => {
          markReviewQueriesStale();
          setFullTextOutcome("forgot");
          setStage("full");
        },
      },
    );
  };

  function markReviewQueriesStale(): void {
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  }

  function finishReview(): void {
    if (currentFlow.currentIndex + 1 < currentFlow.items.length) {
      setStage("completed");
    } else {
      void navigate({ replace: true, to: routePaths.dashboard });
    }
  }

  function advance(): void {
    markReviewQueriesStale();
    const nextIndex = currentFlow.currentIndex + 1;
    const nextShloka = currentFlow.items[nextIndex];

    if (!nextShloka) {
      void navigate({ to: routePaths.dashboard });
      return;
    }

    completionMutation.reset();
    setActiveFlow({ ...currentFlow, currentIndex: nextIndex });
    setFullTextOutcome(undefined);
    setStage("hidden");
    void navigate({
      params: { shlokaCode: nextShloka.code },
      replace: true,
      to: routePaths.reviewShloka,
    });
  }

  if (stage === "completed") {
    return (
      <CompletedReview
        displayTitle={currentShloka.displayTitle}
        onNext={advance}
      />
    );
  }

  const showAssessment = stage === "full" && fullTextOutcome === "self";

  return (
    <ReviewLayout
      scrollResetKey={stage}
      contentClassName="space-y-6 px-[var(--screen-gutter)] pt-12 pb-4"
      footer={
        <ShlokaActions>
          {stage === "hidden" ? (
            <>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={() => {
                  setFullTextOutcome("self");
                  setStage("full");
                }}
              >
                {strings.reviewShloka.recall}
              </ShlokaAction>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={() => setStage("hint-one")}
                variant="outline"
              >
                {strings.reviewShloka.needHint}
              </ShlokaAction>
            </>
          ) : null}
          {stage === "hint-one" || stage === "hint-two" ? (
            <>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={() => {
                  setFullTextOutcome("hint");
                  setStage("full");
                }}
              >
                {strings.reviewShloka.recall}
              </ShlokaAction>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={
                  stage === "hint-one"
                    ? () => setStage("hint-two")
                    : revealAfterFailure
                }
                variant="outline"
              >
                {completionMutation.isPending
                  ? strings.reviewShloka.completing
                  : stage === "hint-one"
                    ? strings.reviewShloka.nextHint
                    : strings.reviewShloka.forgot}
              </ShlokaAction>
            </>
          ) : null}
          {showAssessment ? (
            <>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={() => completeReview("remembered_without_error")}
              >
                {completionMutation.isPending
                  ? strings.reviewShloka.completing
                  : strings.reviewShloka.recallCorrect}
              </ShlokaAction>
              <ShlokaAction
                disabled={completionMutation.isPending}
                onClick={() => completeReview("remembered_with_error")}
                variant="outline"
              >
                {strings.reviewShloka.recallWithError}
              </ShlokaAction>
            </>
          ) : null}
          {stage === "full" && fullTextOutcome === "hint" ? (
            <ShlokaAction
              disabled={completionMutation.isPending}
              onClick={() => completeReview("remembered_with_hint")}
            >
              {completionMutation.isPending
                ? strings.reviewShloka.completing
                : strings.reviewShloka.complete}
            </ShlokaAction>
          ) : null}
          {stage === "full" && fullTextOutcome === "forgot" ? (
            <ShlokaAction
              disabled={completionMutation.isPending}
              onClick={finishReview}
            >
              {strings.reviewShloka.complete}
            </ShlokaAction>
          ) : null}
        </ShlokaActions>
      }
    >
      <ShlokaContent
        stage={reviewStage(stage, showAssessment)}
        text={
          stage === "full" ? (
            currentShloka.text
          ) : (
            <ReviewPrompt stage={stage} text={currentShloka.text} />
          )
        }
        title={currentShloka.displayTitle}
        titleAs="h2"
        translation={stage === "full" ? currentShloka.fullTranslation : undefined}
      />

      {completionMutation.error ? (
        <Typography role="alert" tone="danger" variant="p2">
          {getApiErrorMessage(
            completionMutation.error,
            strings.reviewShloka.saveError,
          )}
        </Typography>
      ) : null}
    </ReviewLayout>
  );
}

function ReviewPrompt({
  text,
  stage,
}: {
  text: string;
  stage: "hidden" | "hint-one" | "hint-two";
}) {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (stage === "hidden") {
    return (
      <ShlokaRecall
        lineCount={lines.length}
        prompt={strings.reviewShloka.selfRecall}
      />
    );
  }

  const firstLine = lines[0] ?? "";
  const partial = stage === "hint-one";
  const graphemes = segmentGraphemes(firstLine);
  const hint = partial
    ? graphemes.slice(0, Math.ceil(graphemes.length / 2)).join("").trimEnd()
    : firstLine;

  return (
    <ShlokaRecall
      hint={{ text: hint, partial }}
      lineCount={lines.length}
    />
  );
}

function reviewStage(
  stage: Exclude<ReviewStage, "completed">,
  showAssessment: boolean,
) {
  if (showAssessment) {
    return {
      icon: ListChecks,
      label: strings.reviewShloka.resultTitle,
      help: (
        <Tooltip
          content={strings.reviewShloka.resultDescription}
          label={strings.reviewShloka.resultHelp}
        />
      ),
    };
  }

  return {
    hidden: { icon: EyeOff, label: strings.reviewShloka.textHidden },
    "hint-one": { icon: Lightbulb, label: strings.reviewShloka.hintOne },
    "hint-two": { icon: Lightbulb, label: strings.reviewShloka.hintTwo },
    full: { icon: BookOpen, label: strings.shloka.fullText },
  }[stage];
}

function ReviewLayout({
  children,
  contentClassName,
  footer,
  scrollResetKey,
}: {
  children: React.ReactNode;
  contentClassName?: string;
  footer?: React.ReactNode;
  scrollResetKey?: string;
}) {
  const canGoBack = useCanGoBack();
  const navigate = useNavigate();
  const router = useRouter();

  return (
    <ScreenLayout
      {...(contentClassName ? { contentClassName } : {})}
      footer={footer}
      scrollResetKey={scrollResetKey}
      header={
        <div className="px-[var(--screen-gutter)] py-1">
          <PageHeader
            backAction={{
              label: strings.common.back,
              onClick: () => {
                if (canGoBack) {
                  router.history.back();
                } else {
                  void navigate({ replace: true, to: routePaths.dashboard });
                }
              },
            }}
            size="compact"
            title={strings.reviewShloka.title}
          />
        </div>
      }
    >
      {children}
    </ScreenLayout>
  );
}

function CompletedReview({
  displayTitle,
  onNext,
}: {
  displayTitle: string;
  onNext: () => void;
}) {
  const navigate = useNavigate();

  return (
    <ReviewLayout
      footer={
        <ShlokaActions>
          <ShlokaAction onClick={onNext}>
            {strings.reviewShloka.reviewNext}
          </ShlokaAction>
          <ShlokaAction
            onClick={() => {
              void navigate({ replace: true, to: routePaths.dashboard });
            }}
            variant="outline"
          >
            {strings.reviewShloka.finish}
          </ShlokaAction>
        </ShlokaActions>
      }
    >
      <ShlokaResult
        heading={strings.reviewShloka.completedTitle}
        headingAs="h2"
        title={displayTitle}
      />
    </ReviewLayout>
  );
}

function ReviewSkeleton() {
  return (
    <section
      aria-label={strings.reviewShloka.loading}
      className="w-full animate-pulse space-y-4"
      role="status"
    >
      <Typography as="span" className="sr-only" variant="p2">
        {strings.reviewShloka.loading}
      </Typography>
      <div aria-hidden="true" className="h-8 w-1/2 rounded bg-muted" />
      <div aria-hidden="true" className="h-4 w-1/3 rounded bg-muted" />
      <div aria-hidden="true" className="h-40 rounded-xl bg-muted" />
    </section>
  );
}

function ReviewStatus({
  description,
  title,
}: {
  description?: string;
  title: string;
}) {
  return (
    <div>
      <Card className="w-full rounded-lg">
        <CardHeader>
          <Typography as="div" variant="h3">
            {title}
          </Typography>
          {description ? (
            <Typography tone="muted" variant="p2">
              {description}
            </Typography>
          ) : null}
        </CardHeader>
      </Card>
    </div>
  );
}

function toDashboardShloka(
  shloka: ApiTypes.LibraryShlokaDto,
): ApiTypes.DashboardShlokaDto {
  return {
    code: shloka.code,
    displayTitle: shloka.displayTitle,
    text: shloka.text,
    ...(shloka.fullTranslation ? { fullTranslation: shloka.fullTranslation } : {}),
  };
}
