import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { useSession } from "./session-context";
import { useUnauthorizedRedirect } from "./use-unauthorized-redirect";

export function useAccountSettings() {
  const { account, apiClient } = useSession();
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<Error | null>(null);
  const queryKey = ["account", account?.id, "settings"] as const;
  const mutationKey = [...queryKey, "update"] as const;
  const query = useQuery({
    enabled: Boolean(account),
    queryFn: () => apiClient.getSettings(),
    queryKey,
    refetchOnMount: "always",
  });
  const mutation = useMutation({
    mutationKey,
    scope: { id: JSON.stringify(mutationKey) },
    mutationFn: (change: ApiTypes.UpdateAccountSettingsRequest) => apiClient.updateSettings(change),
    onError: setSaveError,
    onSuccess: async (settings, change) => {
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, settings);

      if (change.transliteration !== undefined) {
        await Promise.all([
          queryClient.resetQueries({ queryKey: ["library", account?.id] }),
          queryClient.resetQueries({ queryKey: ["dashboard", "learning-shlokas", account?.id] }),
          queryClient.resetQueries({ queryKey: ["dashboard", "review-shlokas", account?.id] }),
          queryClient.resetQueries({ queryKey: ["review-flow", "candidates", account?.id] }),
        ]);
      }
    },
  });
  const pending = useMutationState({
    filters: { mutationKey, status: "pending", exact: true },
    select: (entry) => entry.state.variables as ApiTypes.UpdateAccountSettingsRequest,
  });

  useUnauthorizedRedirect(query.error);
  useUnauthorizedRedirect(saveError);

  return {
    query,
    isSaved: mutation.isSuccess,
    saveError,
    update: (change: ApiTypes.UpdateAccountSettingsRequest) => {
      setSaveError(null);
      mutation.mutate(change);
    },
    settings: query.data && pending.reduce<ApiTypes.AccountSettingsDto>(
      (settings, change) => ({ ...settings, ...change }),
      query.data,
    ),
    isSaving: (setting: keyof ApiTypes.AccountSettingsDto) =>
      pending.some((change) => change[setting] !== undefined),
  };
}
