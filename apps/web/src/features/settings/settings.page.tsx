import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ChevronRight, Shield } from "lucide-react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  BottomNavigation,
  ScreenLayout,
  SettingsRow,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";
import { Button } from "@/shared/ui/button";
import { Switch } from "@/shared/ui/switch";

import { ThemeSwitcher } from "@/features/settings/theme-switcher";

export function SettingsPage() {
  const auth = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const queryKey = ["account", auth.account?.id, "settings"] as const;
  const settingsQuery = useQuery({
    queryFn: () => auth.apiClient.getSettings(),
    queryKey,
  });
  const settingsMutation = useMutation({
    mutationFn: (request: ApiTypes.UpdateAccountSettingsRequest) =>
      auth.apiClient.updateSettings(request),
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKey, settings);
    },
  });

  useUnauthorizedRedirect(settingsQuery.error);
  useUnauthorizedRedirect(settingsMutation.error);

  const hardMode = settingsMutation.isPending
    ? settingsMutation.variables.hardMode
    : (settingsQuery.data?.hardMode ?? false);

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      await auth.logout();
      await router.navigate({ replace: true, to: routePaths.login });
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <ScreenLayout
      contentClassName="px-[var(--screen-gutter)] pt-3 pb-5"
      footer={<BottomNavigation activeSection="settings" fixed={false} />}
    >
      <section className="min-w-0">
        <Typography className="mb-5" variant="h1">
          {strings.settings.title}
        </Typography>

        {settingsQuery.isPending ? (
          <StatusCard title={strings.common.loading} />
        ) : settingsQuery.error ? (
          <StatusCard
            description={getApiErrorMessage(
              settingsQuery.error,
              strings.settings.loadError,
            )}
            title={strings.common.error}
          />
        ) : (
          <SettingsRow
            action={
              <div className="flex items-center justify-center">
                <Switch
                  aria-labelledby="hard-mode-title"
                  className="data-[size=lg]:data-unchecked:bg-border"
                  checked={hardMode}
                  disabled={settingsMutation.isPending}
                  onCheckedChange={(checked) =>
                    settingsMutation.mutate({ hardMode: checked })
                  }
                  size="lg"
                />
              </div>
            }
            feedback={
              settingsMutation.isSuccess || settingsMutation.error ? (
                <>
                  {settingsMutation.isSuccess ? (
                    <Typography role="status" tone="muted" variant="p2">
                      {strings.settings.saved}
                    </Typography>
                  ) : null}
                  {settingsMutation.error ? (
                    <Typography role="alert" tone="danger" variant="p2">
                      {getApiErrorMessage(
                        settingsMutation.error,
                        strings.settings.saveError,
                      )}
                    </Typography>
                  ) : null}
                </>
              ) : null
            }
            title={strings.settings.hardMode}
            titleId="hard-mode-title"
          />
        )}

        <ThemeSwitcher />

        {auth.account?.roles.includes("admin") ? (
          <Link
            className="flex min-h-20 items-center gap-3.5 border-b border-border"
            to={routePaths.admin}
          >
            <Shield
              aria-hidden="true"
              className="size-5 text-muted-foreground"
            />
            <Typography as="span" className="flex-1" variant="p3">
              {strings.settings.adminAction}
            </Typography>
            <ChevronRight
              aria-hidden="true"
              className="size-4.5 text-[color:var(--color-text-tertiary)]"
            />
          </Link>
        ) : null}

        <section className="mt-8 space-y-1">
          <Typography as="h2" tone="muted" variant="p2" weight="medium">
            {strings.settings.accountTitle}
          </Typography>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <Typography
              className="min-w-0 [overflow-wrap:anywhere]"
              variant="p3"
            >
              {auth.account?.email}
            </Typography>
            <Button
              className="h-11 px-0 text-[length:var(--button-font-size)] text-destructive"
              disabled={isLoggingOut}
              onClick={handleLogout}
              type="button"
              variant="link"
            >
              {strings.auth.logout}
            </Button>
          </div>
        </section>
      </section>
    </ScreenLayout>
  );
}

function StatusCard({
  description,
  title,
}: {
  description?: string;
  title: string;
}) {
  return <SettingsRow description={description} title={title} />;
}
