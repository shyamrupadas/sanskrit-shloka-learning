import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import {
  ApiClientError,
  type ApiTypes,
} from "@sanskrit-shloka-learning/api-contract";

import {
  SanskritTypography,
  ScreenLayout,
  ShlokaTranslation,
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

const helperMemoryPromptTypography = {
  "--typography-h1-size":
    "var(--component-learning-helper-memory-prompt-size)",
  "--typography-heading-line-height":
    "var(--component-learning-helper-memory-prompt-line-height)",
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
  const shlokaQuery = useQuery({
    queryFn: () => auth.apiClient.getItem(shlokaCode),
    queryKey: ["library", "shloka", shlokaCode],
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
      queryKey: ["library"],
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
        queryClient.setQueryData(["library"], library);
        acceptCompletion({
          remainingLearningShlokas: library.allShlokas.filter(
            (candidate) => candidate.personalStatus === "learning",
          ),
          shloka: currentShloka,
        });
        queryClient.setQueryData(
          ["library", "shloka", shlokaCode],
          currentShloka,
        );
        return;
      }

      queryClient.setQueryData(
        ["library", "shloka", shlokaCode],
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
        padas={shlokaQuery.data.padas}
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
      contentClassName="px-5 pt-6 pb-4"
      footer={
        <div className="flex flex-col items-center gap-3.5 px-5 pt-4 pb-5">
          <Button
            className="h-14 w-full text-[16px] font-semibold"
            disabled={actionsDisabled}
            onClick={
              completionRecovery === "unknown"
                ? () => {
                    void checkCompletionStatus();
                  }
                : completeLearning
            }
            style={actionsDisabled ? disabledCompletionAction : undefined}
            type="button"
          >
            {completionAction}
          </Button>
          <Button
            className="h-12 w-[144px] text-[16px] font-semibold text-primary"
            disabled={actionsDisabled}
            onClick={() => {
              setHelperState({
                fragmentIndex: 0,
                phase: "read",
                shlokaCode,
              });
            }}
            type="button"
            variant="outline"
          >
            {strings.learnShloka.helper}
          </Button>
        </div>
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
        <div className="space-y-2">
          <Typography
            as="p"
            className="tracking-[0.09em] uppercase"
            tone="brand"
            variant="p1"
            weight="bold"
          >
            {strings.learnShloka.eyebrow}
          </Typography>
          <SanskritTypography
            className="break-words [overflow-wrap:anywhere]"
            tone="default"
            variant="h1"
          >
            {shlokaQuery.data.displayTitle}
          </SanskritTypography>
        </div>

        <SanskritTypography
          aria-label={strings.shloka.canonicalText}
          as="div"
          className="break-words whitespace-pre-wrap [overflow-wrap:anywhere]"
          variant="p4"
          weight="medium"
        >
          {shlokaQuery.data.text}
        </SanskritTypography>

        <ShlokaTranslation text={shlokaQuery.data.fullTranslation} />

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
  padas,
  state,
}: {
  onChange: (state: Pick<HelperState, "fragmentIndex" | "phase">) => void;
  onReturn: () => void;
  padas: string[];
  state: HelperState;
}) {
  const fragments = [
    {
      label: strings.learnShloka.helperPada(1),
      text: padas.slice(0, 1).join("\n"),
    },
    {
      label: strings.learnShloka.helperPada(2),
      text: padas.slice(1, 2).join("\n"),
    },
    {
      label: strings.learnShloka.helperPadas(1, 2),
      text: padas.slice(0, 2).join("\n"),
    },
    {
      label: strings.learnShloka.helperPada(3),
      text: padas.slice(2, 3).join("\n"),
    },
    {
      label: strings.learnShloka.helperPada(4),
      text: padas.slice(3, 4).join("\n"),
    },
    {
      label: strings.learnShloka.helperPadas(3, 4),
      text: padas.slice(2, 4).join("\n"),
    },
    { label: strings.learnShloka.helperWholeShloka, text: padas.join("\n") },
  ] as const;
  const fragment = fragments[state.fragmentIndex] ?? fragments[0];
  const position = state.fragmentIndex + 1;
  const isLastFragment = position === fragments.length;
  const phaseLabel = {
    check: strings.learnShloka.helperPhaseCheck,
    read: strings.learnShloka.helperPhaseRead,
    recall: strings.learnShloka.helperPhaseRecall,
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
      contentClassName="px-5 pb-[18px]"
      footer={
        <div
          aria-label={strings.learnShloka.helperAction}
          className="px-5 py-3"
          role="group"
        >
          <Button
            className="h-[52px] w-full text-[16px] font-bold"
            onClick={advance}
            type="button"
          >
            {actionLabel}
          </Button>
        </div>
      }
      header={
        <>
          <header className="grid h-[52px] grid-cols-[100px_1fr_100px] items-center px-5">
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
          <div className="flex h-[22px] items-center justify-between px-5">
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
            className="mx-5 flex h-[5px] gap-[5px]"
            role="progressbar"
          >
            {fragments.map((candidate, index) => (
              <span
                aria-hidden="true"
                className={`h-[5px] min-w-0 flex-1 rounded-full ${
                  index < state.fragmentIndex
                    ? "bg-primary"
                    : index === state.fragmentIndex
                      ? "bg-[var(--brand-border)]"
                      : "bg-border"
                }`}
                key={candidate.label}
              />
            ))}
          </div>
        </>
      }
      labelledBy="learn-shloka-helper-title"
    >
      <div className="flex min-h-full min-w-0 flex-col items-center justify-center gap-4 py-4 text-center">
        <Typography
          aria-live="polite"
          className="tracking-[0.09em] uppercase"
          role="status"
          tone="brand"
          variant="p1"
          weight="bold"
        >
          {phaseLabel}
        </Typography>
        {state.phase === "recall" ? (
          <SanskritTypography
            as="p"
            className="w-full"
            style={helperMemoryPromptTypography}
            variant="h1"
          >
            {strings.learnShloka.helperMemoryPrompt}
          </SanskritTypography>
        ) : (
          <SanskritTypography
            aria-label={strings.learnShloka.helperCurrentFragment}
            as="div"
            className="w-full break-words whitespace-pre-wrap [overflow-wrap:anywhere]"
            variant="p4"
            weight="medium"
          >
            {fragment.text}
          </SanskritTypography>
        )}
      </div>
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
    <header className="grid h-[52px] shrink-0 grid-cols-[110px_1fr_110px] items-center px-5">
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
      contentClassName="flex flex-col justify-center gap-4 px-5 py-6"
      footer={
        <div className="space-y-2.5 px-5 py-3">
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
      contentClassName="flex flex-col justify-center gap-4 px-5 py-6"
      footer={
        <div className="px-5 py-3">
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
      contentClassName="flex flex-col justify-between px-5 pt-[34px] pb-5"
      footer={
        <div className="px-5 py-3">
          <Button
            className="h-[52px] w-full text-[16px] font-bold"
            onClick={() => {
              void navigateToReturnTo(navigate, returnTo);
            }}
            type="button"
          >
            {strings.learnShloka.finish}
          </Button>
        </div>
      }
    >
      <div className="min-w-0 space-y-6">
        <div className="flex size-[60px] items-center justify-center rounded-full bg-[var(--success-background)] text-success">
          <Check aria-hidden="true" className="size-7" />
        </div>

        <div className="space-y-2.5">
          <Typography
            as="p"
            className="tracking-[0.09em] uppercase"
            tone="brand"
            variant="p1"
            weight="bold"
          >
            {strings.learnShloka.completedEyebrow}
          </Typography>
          <Typography
            className="break-words [overflow-wrap:anywhere]"
            style={attemptStateTitleTypography}
            variant="h1"
          >
            {strings.learnShloka.completedTitle}
          </Typography>
          <Typography tone="muted" variant="p2">
            {strings.learnShloka.completedDescription(
              completedShloka.displayTitle,
            )}
          </Typography>
        </div>

        <div className="space-y-2.5 border-t border-border pt-[18px]">
          <Typography variant="p3" weight="bold">
            {strings.learnShloka.continueTitle}
          </Typography>
          {nextShloka ? (
            <Button
              className="h-[52px] w-full text-[15px] font-medium text-primary"
              onClick={() => {
                void navigate({
                  params: { shlokaCode: nextShloka.code },
                  replace: true,
                  search: { returnTo },
                  to: routePaths.learnShloka,
                });
              }}
              type="button"
              variant="outline"
            >
              {strings.learnShloka.learnNext}
            </Button>
          ) : (
            <Typography tone="muted" variant="p2">
              {strings.learnShloka.noNextShloka}
            </Typography>
          )}
          <Button
            className={
              nextShloka
                ? "h-10 w-full text-[14px] font-bold text-primary"
                : "h-[52px] w-full text-[15px] font-medium text-primary"
            }
            onClick={() => {
              void navigate({
                replace: true,
                search: { tab: "all" },
                to: routePaths.library,
              });
            }}
            type="button"
            variant={nextShloka ? "ghost" : "outline"}
          >
            {strings.learnShloka.chooseAnother}
          </Button>
        </div>
      </div>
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
    <ScreenLayout contentClassName="px-5 py-6" header={<LearnShlokaHeader onCancel={onCancel} />}>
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
