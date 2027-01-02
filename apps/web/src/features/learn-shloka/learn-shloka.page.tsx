import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, EyeOff, ListChecks } from "lucide-react";
import {
  ApiClientError,
  type ApiTypes,
} from "@sanskrit-shloka-learning/api-contract";

import { ShlokaContent, useShlokaReadingModes, type ShlokaReadingModes } from "@/features/shloka-content";
import {
  ScreenLayout,
  ShlokaAction,
  ShlokaActions,
  ShlokaResult,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { getBrowserTimeZone } from "@/shared/lib/time-zone";
import {
  routePaths,
  type LearnShlokaReturnTo,
  type LibraryTabRoute,
} from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";
import { Button } from "@/shared/ui/button";

import {
  LearnShlokaAdviceDialog,
} from "./learn-shloka-advice";
import { clearLearnShlokaAdviceAttempt } from "./learn-shloka-advice-history";

type CompletionRecovery = "idle" | "checking" | "retry" | "unknown";
type HelperPhase = "check" | "read" | "recall";

type HelperState = {
  fragmentIndex: number;
  phase: HelperPhase;
  shlokaCode: string;
};

const attemptStateTitleTypography = {
  "--typography-h1-size":
    "var(--component-learning-attempt-state-title-size)",
  "--typography-heading-line-height":
    "var(--component-learning-attempt-title-line-height)",
} as CSSProperties;

const attemptRecoveryBannerTypography = {
  "--typography-p2-size":
    "var(--component-learning-attempt-recovery-banner-text-size)",
} as CSSProperties;

const disabledCompletionAction = {
  backgroundColor: "var(--disabled-background)",
  color: "var(--disabled-foreground)",
  opacity: 0.8,
} as CSSProperties;

export function LearnShlokaPage({
  returnTo,
  shlokaCode,
}: {
  returnTo: LearnShlokaReturnTo;
  shlokaCode: string;
}) {
  const auth = useSession();
  const reading = useShlokaReadingModes();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const timeZone = getBrowserTimeZone();
  const [completionRecovery, setCompletionRecovery] =
    useState<CompletionRecovery>("idle");
  const [completionResult, setCompletionResult] =
    useState<ApiTypes.CompleteLearningDto>();
  const [verificationError, setVerificationError] = useState<unknown>();
  const [helperState, setHelperState] = useState<HelperState>();
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);
  const libraryQueryKey = ["library", auth.account?.id] as const;
  const shlokaQueryKey = [...libraryQueryKey, "shloka", shlokaCode] as const;
  const shlokaQuery = useQuery({
    queryFn: () => auth.apiClient.getItem(shlokaCode),
    queryKey: shlokaQueryKey,
    refetchOnMount: "always",
  });
  const completeMutation = useMutation({
    mutationFn: () =>
      auth.apiClient.completeLearning(shlokaCode, { timeZone }),
    onError: (error) => {
      if (isConfirmedCompletionError(error)) {
        if (isMounted.current) {
          setCompletionRecovery("retry");
        }
        return;
      }

      void checkCompletionStatus();
    },
    onSuccess: acceptCompletion,
  });

  useUnauthorizedRedirect(
    shlokaQuery.error ?? completeMutation.error ?? verificationError,
  );

  function acceptCompletion(result: ApiTypes.CompleteLearningDto): void {
    void queryClient.invalidateQueries({
      exact: true,
      queryKey: libraryQueryKey,
    });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    if (!isMounted.current) {
      return;
    }

    setCompletionResult(result);
    clearLearnShlokaAdviceAttempt();
  }

  async function checkCompletionStatus(): Promise<void> {
    if (isMounted.current) {
      setCompletionRecovery("checking");
      setVerificationError(undefined);
    }

    try {
      const currentShloka = await auth.apiClient.getItem(shlokaCode);

      if (currentShloka.personalStatus === "reviewing") {
        const library = await auth.apiClient.getLibrary();
        queryClient.setQueryData(libraryQueryKey, library);
        acceptCompletion({
          remainingLearningShlokas: library.allShlokas.filter(
            (candidate) => candidate.personalStatus === "learning",
          ),
          shloka: currentShloka,
        });
        queryClient.setQueryData(
          shlokaQueryKey,
          currentShloka,
        );
        return;
      }

      queryClient.setQueryData(
        shlokaQueryKey,
        currentShloka,
      );
      if (currentShloka.personalStatus === "learning") {
        if (isMounted.current) {
          setCompletionRecovery("retry");
        }
        return;
      }

      if (isMounted.current) {
        setCompletionRecovery("idle");
      }
    } catch (error) {
      if (isMounted.current) {
        setVerificationError(error);
        setCompletionRecovery("unknown");
      }
    }
  }

  const completeLearning = (): void => {
    setCompletionRecovery("idle");
    setVerificationError(undefined);
    completeMutation.reset();
    completeMutation.mutate();
  };

  useEffect(() => {
    if (completionResult) {
      return;
    }

    if (!shlokaQuery.isFetchedAfterMount) {
      return;
    }

    const status = shlokaQuery.data?.personalStatus;
    if (!status || status === "learning" || status === "reviewing") {
      return;
    }

    clearLearnShlokaAdviceAttempt();
    void navigateToReturnTo(navigate, returnTo);
  }, [
    completionResult,
    navigate,
    returnTo,
    shlokaQuery.data?.personalStatus,
    shlokaQuery.isFetchedAfterMount,
  ]);

  const cancel = () => {
    clearLearnShlokaAdviceAttempt();
    void navigateToReturnTo(navigate, returnTo);
  };

  if (
    shlokaQuery.isPending ||
    shlokaQuery.isFetching ||
    !shlokaQuery.isFetchedAfterMount
  ) {
    return <LearnShlokaSkeleton onCancel={cancel} />;
  }
  if (completionResult) {
    return (
      <CompletedLearning
        completedShloka={completionResult.shloka}
        remainingLearningShlokas={completionResult.remainingLearningShlokas}
        returnTo={returnTo}
      />
    );
  }
  if (shlokaQuery.error) {
    return (
      <LearnShlokaLoadError
        onCancel={cancel}
        onRetry={() => {
          void shlokaQuery.refetch();
        }}
      />
    );
  }
  if (shlokaQuery.data.personalStatus === "reviewing") {
    return <LearnShlokaStatusGuard onReturn={cancel} />;
  }
  if (shlokaQuery.data.personalStatus !== "learning") {
    return null;
  }

  const activeHelperState =
    helperState?.shlokaCode === shlokaCode ? helperState : undefined;

  if (activeHelperState) {
    return (
      <LearnShlokaHelper
        onChange={(nextState) => {
          setHelperState({ ...nextState, shlokaCode });
        }}
        onReturn={() => {
          setHelperState(undefined);
        }}
        reading={reading}
        shloka={shlokaQuery.data}
        state={activeHelperState}
      />
    );
  }

  const actionsDisabled =
    completeMutation.isPending || completionRecovery === "checking";
  const completionAction = getCompletionAction(
    completeMutation.isPending,
    completionRecovery,
  );

  return (
    <ScreenLayout
      contentClassName="px-[var(--screen-gutter)] pt-12 pb-4"
      footer={
        <ShlokaActions>
          <ShlokaAction
            disabled={actionsDisabled}
            onClick={
              completionRecovery === "unknown"
                ? () => {
                    void checkCompletionStatus();
                  }
                : completeLearning
            }
            style={actionsDisabled ? disabledCompletionAction : undefined}
          >
            {completionAction}
          </ShlokaAction>
          <ShlokaAction
            disabled={actionsDisabled}
            onClick={() => {
              setHelperState({
                fragmentIndex: 0,
                phase: "read",
                shlokaCode,
              });
            }}
            variant="outline"
          >
            {strings.learnShloka.helper}
          </ShlokaAction>
        </ShlokaActions>
      }
      header={
        <LearnShlokaHeader
          adviceShlokaCode={shlokaCode}
          actionsDisabled={actionsDisabled}
          onCancel={cancel}
        />
      }
    >
      <div className="min-w-0 space-y-6">
        <ShlokaContent
          reading={reading}
          text={shlokaQuery.data.padaUnits?.length ? shlokaQuery.data.padaUnits : shlokaQuery.data.text}
          title={shlokaQuery.data.displayTitle}
          translation={shlokaQuery.data.fullTranslation}
        />

        {completionRecovery === "retry" ? (
          <Typography
            className="rounded-xl border px-3 py-[var(--component-learning-attempt-recovery-banner-padding-y)] [border-color:var(--danger-border)] bg-[var(--danger-background)]"
            role="alert"
            style={attemptRecoveryBannerTypography}
            tone="danger"
            variant="p2"
          >
            {strings.learnShloka.completionConfirmedError}
          </Typography>
        ) : null}
        {completionRecovery === "unknown" ? (
          <Typography
            className="rounded-xl border px-3 py-[var(--component-learning-attempt-recovery-banner-padding-y)] [border-color:var(--warning-border)] bg-[var(--warning-background)]"
            role="alert"
            style={attemptRecoveryBannerTypography}
            tone="warning"
            variant="p2"
          >
            {strings.learnShloka.completionUnknown}
          </Typography>
        ) : null}
      </div>
    </ScreenLayout>
  );
}

function LearnShlokaHelper({
  onChange,
  onReturn,
  reading,
  shloka,
  state,
}: {
  onChange: (state: Pick<HelperState, "fragmentIndex" | "phase">) => void;
  onReturn: () => void;
  reading: ShlokaReadingModes;
  shloka: ApiTypes.LibraryShlokaDetailsDto;
  state: HelperState;
}) {
  const fragments = [
    {
      label: strings.learnShloka.helperPada(1),
      range: [0, 1],
    },
    {
      label: strings.learnShloka.helperPada(2),
      range: [1, 2],
    },
    {
      label: strings.learnShloka.helperPadas(1, 2),
      range: [0, 2],
    },
    {
      label: strings.learnShloka.helperPada(3),
      range: [2, 3],
    },
    {
      label: strings.learnShloka.helperPada(4),
      range: [3, 4],
    },
    {
      label: strings.learnShloka.helperPadas(3, 4),
      range: [2, 4],
    },
    { label: strings.learnShloka.helperWholeShloka, range: [0, shloka.padas.length] },
  ] as const;
  const fragment = fragments[state.fragmentIndex] ?? fragments[0];
  const [start, end] = fragment.range;
  const isRecalling = state.phase === "recall";
  const position = state.fragmentIndex + 1;
  const isLastFragment = position === fragments.length;
  const stage = {
    check: { icon: ListChecks, label: strings.learnShloka.helperPhaseCheck },
    read: { icon: BookOpen, label: strings.learnShloka.helperPhaseRead },
    recall: { icon: EyeOff, label: strings.learnShloka.helperPhaseRecall },
  }[state.phase];
  const actionLabel =
    state.phase === "read"
      ? strings.learnShloka.helperHide
      : state.phase === "recall"
        ? strings.learnShloka.helperShow
        : isLastFragment
          ? strings.learnShloka.helperReturn
          : strings.learnShloka.helperNext;

  const advance = (): void => {
    if (state.phase === "read") {
      onChange({ fragmentIndex: state.fragmentIndex, phase: "recall" });
      return;
    }
    if (state.phase === "recall") {
      onChange({ fragmentIndex: state.fragmentIndex, phase: "check" });
      return;
    }
    if (isLastFragment) {
      onReturn();
      return;
    }

    onChange({ fragmentIndex: state.fragmentIndex + 1, phase: "read" });
  };

  return (
    <ScreenLayout
      contentClassName="px-[var(--screen-gutter)] pt-[21px] pb-[18px]"
      footer={
        <ShlokaActions label={strings.learnShloka.helperAction}>
          <ShlokaAction onClick={advance}>{actionLabel}</ShlokaAction>
        </ShlokaActions>
      }
      header={
        <>
          <header className="grid h-[52px] grid-cols-[1fr_auto_1fr] items-center px-[var(--screen-gutter)]">
            <button
              className="w-fit rounded-sm text-[18px] font-medium text-primary outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={onReturn}
              type="button"
            >
              {strings.learnShloka.helperBack}
            </button>
            <Typography
              as="h1"
              className="text-center"
              id="learn-shloka-helper-title"
              variant="h2"
              weight="bold"
            >
              {strings.learnShloka.helper}
            </Typography>
            <span aria-hidden="true" />
          </header>
          <div className="flex h-[22px] items-center justify-between px-[var(--screen-gutter)]">
            <Typography tone="muted" variant="p1" weight="bold">
              {fragment.label}
            </Typography>
            <Typography tone="muted" variant="p1" weight="bold">
              {position} / {fragments.length}
            </Typography>
          </div>
          <div
            aria-label={strings.learnShloka.helperProgress}
            aria-valuemax={fragments.length}
            aria-valuemin={1}
            aria-valuenow={position}
            aria-valuetext={`${fragment.label}, ${position} / ${fragments.length}`}
            className="mx-[var(--screen-gutter)] flex h-[5px] gap-[5px]"
            role="progressbar"
          >
            {fragments.map((candidate, index) => (
              <span
                aria-hidden="true"
                className={`h-[5px] min-w-0 flex-1 rounded-full ${
                  index <= state.fragmentIndex ? "bg-primary" : "bg-border"
                }`}
                key={candidate.label}
              />
            ))}
          </div>
        </>
      }
      labelledBy="learn-shloka-helper-title"
      scrollResetKey={`${position}-${state.phase}`}
    >
      <ShlokaContent
        reading={isRecalling ? "hidden" : reading}
        recall={isRecalling ? { lineCount: end - start, prompt: strings.learnShloka.helperMemoryPrompt } : undefined}
        stage={stage}
        text={
          shloka.padaUnits?.length ? shloka.padaUnits.slice(start, end) : shloka.padas.slice(start, end).join("\n")
        }
        textLabel={strings.learnShloka.helperCurrentFragment}
        title={shloka.displayTitle}
        titleAs="h2"
      />
    </ScreenLayout>
  );
}

function LearnShlokaHeader({
  actionsDisabled = false,
  adviceShlokaCode,
  onCancel,
}: {
  actionsDisabled?: boolean;
  adviceShlokaCode?: string;
  onCancel: () => void;
}) {
  return (
    <header className="grid h-[52px] shrink-0 grid-cols-[1fr_auto_1fr] items-center px-[var(--screen-gutter)]">
      <button
        className="w-fit rounded-sm text-[18px] font-medium text-primary outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:text-[var(--disabled-foreground)]"
        disabled={actionsDisabled}
        onClick={onCancel}
        type="button"
      >
        {strings.learnShloka.cancel}
      </button>
      <Typography as="span" className="text-center" variant="h2" weight="bold">
        {strings.learnShloka.title}
      </Typography>
      {adviceShlokaCode ? (
        <LearnShlokaAdviceDialog
          disabled={actionsDisabled}
          shlokaCode={adviceShlokaCode}
        />
      ) : null}
    </header>
  );
}

function getCompletionAction(
  isPending: boolean,
  recovery: CompletionRecovery,
): string {
  if (isPending) {
    return strings.learnShloka.completing;
  }
  if (recovery === "checking") {
    return strings.learnShloka.checkingStatus;
  }
  if (recovery === "retry") {
    return strings.learnShloka.retryCompletion;
  }
  if (recovery === "unknown") {
    return strings.learnShloka.checkStatus;
  }

  return strings.learnShloka.complete;
}

function isConfirmedCompletionError(error: unknown): boolean {
  return (
    error instanceof ApiClientError &&
    (error.status === 400 || error.status === 401 || error.status === 404)
  );
}

function LearnShlokaLoadError({
  onCancel,
  onRetry,
}: {
  onCancel: () => void;
  onRetry: () => void;
}) {
  return (
    <ScreenLayout
      contentClassName="flex flex-col justify-center gap-4 px-[var(--screen-gutter)] py-6"
      footer={
        <div className="space-y-2.5 px-[var(--screen-gutter)] py-3">
          <Button className="h-[52px] w-full" onClick={onRetry} type="button">
            {strings.learnShloka.retryLoad}
          </Button>
          <Button
            className="h-[52px] w-full text-primary"
            onClick={onCancel}
            type="button"
            variant="outline"
          >
            {strings.learnShloka.cancelAndReturn}
          </Button>
        </div>
      }
      role="alert"
    >
      <div className="flex size-[58px] items-center justify-center rounded-2xl bg-[var(--danger-background)]">
        <Typography
          as="span"
          style={attemptStateTitleTypography}
          tone="danger"
          variant="h1"
        >
          !
        </Typography>
      </div>
      <Typography style={attemptStateTitleTypography} variant="h1">
        {strings.learnShloka.loadErrorTitle}
      </Typography>
      <Typography tone="muted" variant="p2">
        {strings.learnShloka.loadErrorDescription}
      </Typography>
    </ScreenLayout>
  );
}

function LearnShlokaStatusGuard({ onReturn }: { onReturn: () => void }) {
  return (
    <ScreenLayout
      contentClassName="flex flex-col justify-center gap-4 px-[var(--screen-gutter)] py-6"
      footer={
        <div className="px-[var(--screen-gutter)] py-3">
          <Button className="h-[52px] w-full" onClick={onReturn} type="button">
            {strings.learnShloka.returnAction}
          </Button>
        </div>
      }
      role="status"
    >
      <div className="flex size-[58px] items-center justify-center rounded-2xl bg-[var(--success-background)]">
        <Typography
          as="span"
          style={attemptStateTitleTypography}
          tone="success"
          variant="h1"
        >
          ✓
        </Typography>
      </div>
      <Typography style={attemptStateTitleTypography} variant="h1">
        {strings.learnShloka.alreadyReviewing}
      </Typography>
    </ScreenLayout>
  );
}

function CompletedLearning({
  completedShloka,
  remainingLearningShlokas,
  returnTo,
}: {
  completedShloka: ApiTypes.LibraryShlokaDto;
  remainingLearningShlokas: ApiTypes.LibraryShlokaDto[];
  returnTo: LearnShlokaReturnTo;
}) {
  const navigate = useNavigate();
  const nextShloka = remainingLearningShlokas[0];

  return (
    <ScreenLayout
      header={
        <header className="flex h-[52px] items-center justify-center">
          <Typography as="span" variant="h2">
            {strings.learnShloka.title}
          </Typography>
        </header>
      }
      footer={
        <ShlokaActions>
          {nextShloka ? (
            <ShlokaAction
              onClick={() => {
                void navigate({
                  params: { shlokaCode: nextShloka.code },
                  replace: true,
                  search: { returnTo },
                  to: routePaths.learnShloka,
                });
              }}
            >
              {strings.learnShloka.learnNext}
            </ShlokaAction>
          ) : null}
          <ShlokaAction
            onClick={() => {
              void navigate({
                replace: true,
                search: { tab: "all" },
                to: routePaths.library,
              });
            }}
            variant={nextShloka ? "ghost" : undefined}
          >
            {strings.learnShloka.chooseAnother}
          </ShlokaAction>
          <ShlokaAction
            onClick={() => {
              void navigateToReturnTo(navigate, returnTo);
            }}
            variant={nextShloka ? "outline" : "ghost"}
          >
            {strings.learnShloka.finish}
          </ShlokaAction>
        </ShlokaActions>
      }
    >
      <ShlokaResult
        heading={strings.learnShloka.completedTitle}
        headingAs="h1"
        note={nextShloka ? undefined : strings.learnShloka.noNextShloka}
        title={completedShloka.displayTitle}
      />
    </ScreenLayout>
  );
}

async function navigateToReturnTo(
  navigate: ReturnType<typeof useNavigate>,
  returnTo: LearnShlokaReturnTo,
): Promise<void> {
  if (returnTo === routePaths.dashboard) {
    await navigate({ replace: true, search: {}, to: routePaths.dashboard });
    return;
  }

  if (returnTo === routePaths.library) {
    await navigate({ replace: true, search: {}, to: routePaths.library });
    return;
  }

  const tab = returnTo.slice(
    `${routePaths.library}?tab=`.length,
  ) as LibraryTabRoute;
  await navigate({
    replace: true,
    search: { tab },
    to: routePaths.library,
  });
}

function LearnShlokaSkeleton({ onCancel }: { onCancel: () => void }) {
  return (
    <ScreenLayout contentClassName="px-[var(--screen-gutter)] py-6" header={<LearnShlokaHeader onCancel={onCancel} />}>
      <div
        aria-label={strings.learnShloka.loading}
        className="min-w-0 animate-pulse space-y-4"
        role="status"
      >
        <Typography as="span" className="sr-only" variant="p2">
          {strings.learnShloka.loading}
        </Typography>
        <div aria-hidden="true" className="h-3 w-[150px] rounded-md bg-border" />
        <div aria-hidden="true" className="h-8 w-[230px] rounded-lg bg-border" />
        <div aria-hidden="true" className="h-[18px] w-full rounded-md bg-border" />
        <div aria-hidden="true" className="h-[150px] w-full rounded-xl bg-border" />
      </div>
    </ScreenLayout>
  );
}
