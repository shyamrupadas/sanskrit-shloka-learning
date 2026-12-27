import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link, useBlocker, useParams, useRouter } from "@tanstack/react-router";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { Dialog } from "radix-ui";

import { ModalContent, Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";

import { AdminMessage, AdminShell } from "./ui/admin-page";
import { TipListState, tipButtonClass } from "./ui/tip-list-state";

export function AdminTipEditorPage() {
  const { tipId } = useParams({ strict: false });
  const { apiClient, accessToken } = useSession();
  const query = useQuery({
    queryKey: ["admin", "tip", accessToken, tipId],
    queryFn: () => apiClient.getTips(),
    enabled: !!tipId,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  useUnauthorizedRedirect(query.error);
  const tip = query.data?.items.find((item) => item.id === tipId);

  return (
    <AdminShell
      backTo={routePaths.adminLearning}
      backLabel={strings.learning.title}
      title={tipId ? strings.adminTips.editTitle : strings.adminTips.newTitle}
      subtitle={strings.adminTips.publishDescription}
    >
      {!tipId ? (
        <TipForm />
      ) : query.isPending ? (
        <TipListState state="loading" />
      ) : query.isError ? (
        <TipListState state="error" onRetry={() => void query.refetch()} />
      ) : tip ? (
        <TipForm key={tip.id} tip={tip} />
      ) : (
        <Typography role="alert">{strings.adminTips.missing}</Typography>
      )}
    </AdminShell>
  );
}

function TipForm({ tip }: { tip?: ApiTypes.LearningTipDto }) {
  const { apiClient } = useSession();
  const router = useRouter();
  const [title, setTitle] = useState(tip?.title ?? "");
  const [text, setText] = useState(tip?.text ?? "");
  const [submitted, setSubmitted] = useState(false);
  const saved = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const dirty = title !== (tip?.title ?? "") || text !== (tip?.text ?? "");
  const blocker = useBlocker({
    shouldBlockFn: () => dirty && !saved.current,
    enableBeforeUnload: () => dirty && !saved.current,
    withResolver: true,
  });
  const mutation = useMutation({
    mutationFn: (body: ApiTypes.SaveLearningTipRequest) =>
      tip ? apiClient.updateTip(tip.id, body) : apiClient.tips(body),
  });
  useUnauthorizedRedirect(mutation.error);
  const titleError = !title.trim()
    ? strings.adminTips.titleRequired
    : [...title.trim()].length > 120
      ? strings.adminTips.titleLimit
      : undefined;
  const textError = !text.trim()
    ? strings.adminTips.textRequired
    : [...text.trim()].length > 2000
      ? strings.adminTips.textLimit
      : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    setSubmitted(true);
    if (titleError || textError) return;
    try {
      await mutation.mutateAsync({ title: title.trim(), text: text.trim() });
      if (!mounted.current) return;
      saved.current = true;
      await router.navigate({
        to: routePaths.adminLearning,
        search: { published: true },
        ignoreBlocker: true,
      });
    } catch {
      // The mutation error is shown with the unchanged form values.
    }
  }

  return (
    <>
      <form className="space-y-6" noValidate onSubmit={submit}>
        <TipField
          id="tip-title"
          label={strings.adminTips.title}
          value={title}
          onChange={setTitle}
          placeholder={strings.adminTips.titlePlaceholder}
          disabled={mutation.isPending}
          error={submitted ? titleError : undefined}
        />
        <TipField
          id="tip-text"
          label={strings.adminTips.text}
          value={text}
          onChange={setText}
          placeholder={strings.adminTips.textPlaceholder}
          disabled={mutation.isPending}
          error={submitted ? textError : undefined}
        />
        {mutation.isError ? (
          <AdminMessage tone="danger" text={strings.adminTips.saveError} />
        ) : null}
        <div className="flex flex-col gap-2 pt-4">
          <Button
            className={`${tipButtonClass} text-[length:var(--button-font-size)] disabled:bg-[var(--disabled-background)] disabled:text-[var(--disabled-foreground)] disabled:opacity-100`}
            disabled={mutation.isPending}
            type="submit"
          >
            {mutation.isPending
              ? strings.adminTips.saving
              : strings.adminTips.save}
          </Button>
          <Button
            asChild
            className="h-11 text-[length:var(--button-font-size)]"
            variant="link"
          >
            <Link to={routePaths.adminLearning}>
              {strings.adminTips.cancel}
            </Link>
          </Button>
        </div>
      </form>
      <Dialog.Root
        open={blocker.status === "blocked"}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
      >
        <ModalContent>
          <div className="space-y-4">
            <Dialog.Title asChild>
              <Typography as="h1" variant="p4" weight="bold">
                {strings.adminTips.leaveTitle}
              </Typography>
            </Dialog.Title>
            <Dialog.Description asChild>
              <Typography tone="muted" variant="p2">
                {strings.adminTips.leaveDescription}
              </Typography>
            </Dialog.Description>
            <div className="flex flex-col gap-2">
              <Button
                className={`${tipButtonClass} text-[length:var(--button-font-size)] w-full`}
                onClick={() => blocker.reset?.()}
              >
                {strings.adminTips.stay}
              </Button>
              <Button
                className={`${tipButtonClass} text-[length:var(--button-font-size)] w-full bg-card text-primary`}
                onClick={() => blocker.proceed?.()}
                variant="outline"
              >
                {strings.adminTips.leave}
              </Button>
            </div>
          </div>
        </ModalContent>
      </Dialog.Root>
    </>
  );
}

function TipField({
  id,
  label,
  value,
  onChange,
  placeholder,
  disabled,
  error,
}: {
  id: "tip-title" | "tip-text";
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  disabled: boolean;
  error: string | undefined;
}) {
  const title = id === "tip-title";
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label className="leading-5" htmlFor={id}>
          {label}
        </Label>
        <Typography id={`${id}-count`} tone="muted" variant="p1">
          {[...value].length} / {title ? 120 : 2000}
        </Typography>
      </div>
      <Textarea
        aria-describedby={error ? `${id}-count ${id}-error` : `${id}-count`}
        aria-invalid={!!error}
        className={`${title ? "min-h-12" : "min-h-64"} resize-none rounded-xl px-[var(--input-padding-x)] py-3 text-[length:var(--input-text-size)] leading-[var(--typography-body-line-height)] placeholder:text-[color:var(--color-text-tertiary)] disabled:bg-muted disabled:opacity-100 aria-invalid:not-focus-visible:ring-0 md:text-[length:var(--input-text-size)]`}
        disabled={disabled}
        id={id}
        onChange={(event) =>
          onChange(
            title
              ? event.target.value.replace(/[\r\n]/g, "")
              : event.target.value,
          )
        }
        onKeyDown={(event) => {
          if (
            title &&
            event.key === "Enter" &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder={placeholder}
        required
        rows={1}
        value={value}
      />
      {error ? (
        <Typography id={`${id}-error`} tone="danger" variant="p2">
          {error}
        </Typography>
      ) : null}
    </div>
  );
}
