import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import { Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";
import { Button } from "@/shared/ui/button";

import {
  AdminShell,
  FieldError,
  StatusCard,
} from "../ui/admin-page";
import {
  useCreateShlokaForm,
  useEditShlokaForm,
} from "./model/shloka-form";
import { ShlokaEditorForm } from "./ui/shloka-editor-form";

export function AdminShlokaPage() {
  const auth = useSession();
  const optionsQuery = useQuery({
    queryFn: () => auth.apiClient.getOptions(),
    queryKey: ["admin", "sources", "options"],
  });

  useUnauthorizedRedirect(optionsQuery.error);

  return (
    <AdminShell
      subtitle={strings.admin.shlokaSubtitle}
      title={strings.admin.shlokaTitle}
      wide
    >
      {optionsQuery.isPending ? (
        <StatusCard title={strings.common.loading} />
      ) : optionsQuery.error ? (
        <FieldError
          error={optionsQuery.error}
          fallback={strings.admin.loadSourcesError}
        />
      ) : optionsQuery.data.sources.length === 0 ? (
        <EmptySources />
      ) : (
        <AdminShlokaCreateForm sources={optionsQuery.data.sources} />
      )}
    </AdminShell>
  );
}

export function AdminShlokaEditPage({ shlokaCode }: { shlokaCode: string }) {
  const auth = useSession();
  const shlokaQuery = useQuery({
    queryFn: () => auth.apiClient.getShloka(shlokaCode),
    queryKey: ["admin", "shlokas", shlokaCode],
  });

  useUnauthorizedRedirect(shlokaQuery.error);

  return (
    <AdminShell title={strings.admin.editShlokaTitle} wide>
      {shlokaQuery.isPending ? (
        <StatusCard title={strings.common.loading} />
      ) : shlokaQuery.error ? (
        <StatusCard
          description={getApiErrorMessage(
            shlokaQuery.error,
            strings.admin.loadShlokaError,
          )}
          title={strings.common.error}
        />
      ) : (
        <AdminShlokaEditForm
          key={shlokaQuery.data.code}
          shloka={shlokaQuery.data}
        />
      )}
    </AdminShell>
  );
}

function AdminShlokaCreateForm({
  sources,
}: {
  sources: ApiTypes.SourceOptionDto[];
}) {
  const auth = useSession();
  const queryClient = useQueryClient();
  const returnAfterSave = useReturnAfterShlokaSave();
  const form = useCreateShlokaForm(sources);
  const mutation = useMutation({
    mutationFn: (request: ApiTypes.CreateShlokaRequest) =>
      auth.apiClient.shlokas(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["library"] });
    },
  });

  useUnauthorizedRedirect(mutation.error);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    mutation.reset();
    try {
      await form.submit(event, (request) =>
        mutation.mutateAsync(request, { onSuccess: returnAfterSave }),
      );
    } catch {
      // useMutation exposes the error state rendered by ShlokaEditorForm.
    }
  }

  return (
    <ShlokaEditorForm
      error={mutation.error}
      form={form}
      isSubmitting={mutation.isPending}
      onSubmit={handleSubmit}
      submitLabel={strings.admin.createShloka}
    />
  );
}

function AdminShlokaEditForm({
  shloka,
}: {
  shloka: ApiTypes.AdminShlokaDto;
}) {
  const auth = useSession();
  const queryClient = useQueryClient();
  const returnAfterSave = useReturnAfterShlokaSave();
  const form = useEditShlokaForm(shloka);
  const mutation = useMutation({
    mutationFn: (request: ApiTypes.UpdateShlokaRequest) =>
      auth.apiClient.updateShloka(shloka.code, request),
    onSuccess: (savedShloka) => {
      queryClient.setQueryData(["admin", "shlokas", shloka.code], savedShloka);
      void queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["library"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  useUnauthorizedRedirect(mutation.error);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    mutation.reset();
    try {
      await form.submit(event, (request) =>
        mutation.mutateAsync(request, { onSuccess: returnAfterSave }),
      );
    } catch {
      // useMutation exposes the error state rendered by ShlokaEditorForm.
    }
  }

  return (
    <ShlokaEditorForm
      error={mutation.error}
      form={form}
      isSubmitting={mutation.isPending}
      onSubmit={handleSubmit}
      submitLabel={strings.admin.saveShloka}
    />
  );
}

function useReturnAfterShlokaSave() {
  const navigate = useNavigate();

  return async () => {
    await navigate({ replace: true, to: routePaths.adminCatalog });
    toast.success(strings.admin.shlokaSaved);
  };
}

function EmptySources() {
  return (
    <div className="space-y-4">
      <Typography tone="muted" variant="p2">
        {strings.admin.noSources}
      </Typography>
      <Button asChild className="h-10">
        <Link to={routePaths.adminSourceNew}>
          <Plus />
          {strings.admin.createSource}
        </Link>
      </Button>
    </div>
  );
}
