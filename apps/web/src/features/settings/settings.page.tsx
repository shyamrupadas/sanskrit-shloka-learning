import { useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { ChevronRight, Shield } from "lucide-react";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  BottomNavigation,
  ScreenLayout,
  SettingsRow,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useAccountSettings, useSession } from "@/shared/session";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Switch } from "@/shared/ui/switch";

import { ThemeSwitcher } from "@/features/settings/theme-switcher";

export function SettingsPage() {
  const auth = useSession();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { query: settingsQuery, settings, isSaving, isSaved, saveError, update } = useAccountSettings();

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
                  checked={settings?.hardMode ?? false}
                  disabled={isSaving("hardMode")}
                  onCheckedChange={(checked) =>
                    update({ hardMode: checked })
                  }
                  size="lg"
                />
              </div>
            }
            title={strings.settings.hardMode}
            titleId="hard-mode-title"
          />
        )}

        <ThemeSwitcher />

        {settings && !settingsQuery.error ? (
          <SettingsRow
            action={
              <div
                aria-labelledby="transliteration-title"
                className="flex h-10 items-center rounded-full bg-accent p-1"
                role="radiogroup"
              >
                {(["ru", "en"] as const).map((value) => (
                  <Label
                    className="relative h-full w-11 text-[length:var(--typography-p2-size)]"
                    key={value}
                  >
                    <input
                      checked={(settings.transliteration ?? "ru") === value}
                      className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                      disabled={isSaving("transliteration")}
                      name="transliteration"
                      onChange={() => update({ transliteration: value })}
                      type="radio"
                      value={value}
                    />
                    <span className="flex size-full items-center justify-center rounded-full text-muted-foreground peer-checked:bg-[var(--color-surface-elevated)] peer-checked:text-primary peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 peer-disabled:opacity-50">
                      {value}
                    </span>
                  </Label>
                ))}
              </div>
            }
            title={strings.settings.transliteration}
            titleId="transliteration-title"
          />
        ) : null}

        {isSaved ? (
          <Typography className="mt-2" role="status" tone="muted" variant="p2">
            {strings.settings.saved}
          </Typography>
        ) : null}
        {saveError ? (
          <Typography className="mt-2" role="alert" tone="danger" variant="p2">
            {getApiErrorMessage(saveError, strings.settings.saveError)}
          </Typography>
        ) : null}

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
