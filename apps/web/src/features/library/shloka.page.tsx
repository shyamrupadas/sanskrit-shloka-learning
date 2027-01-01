import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  ScreenLayout,
  ShlokaContent,
  StatusCard,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useAccountSettings, useSession, useUnauthorizedRedirect } from "@/shared/session";

export function ShlokaPage({ shlokaCode }: { shlokaCode: string }) {
  const auth = useSession();
  const { query: settingsQuery, settings, isSaving, saveError, update } = useAccountSettings();
  const shlokaQuery = useQuery({
    queryFn: () => auth.apiClient.getItem(shlokaCode),
    queryKey: ["library", "shloka", shlokaCode],
  });

  useUnauthorizedRedirect(shlokaQuery.error);
  const settingsError = saveError ? strings.settings.saveError :
    settingsQuery.error && !settings ? strings.settings.loadError : undefined;

  return (
    <ScreenLayout
      contentClassName="px-[var(--screen-gutter)] pt-12 pb-6"
      header={
        <header className="flex h-13 items-center px-[var(--screen-gutter)]">
          <Link
            activeOptions={{ exact: true }}
            className="inline-flex min-h-11 items-center gap-1 rounded-md text-base font-medium text-primary outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
            to={routePaths.library}
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
            {strings.shloka.backToLibrary}
          </Link>
        </header>
      }
    >
      {shlokaQuery.isPending ? (
        <StatusCard title={strings.common.loading} />
      ) : shlokaQuery.error ? (
        <StatusCard
          description={getApiErrorMessage(
            shlokaQuery.error,
            strings.shloka.loadError,
          )}
          title={strings.common.error}
        />
      ) : (
        <ShlokaContent
          reading={{
            padas: shlokaQuery.data.padaUnits,
            syllableHighlighting: {
              pressed: settings?.syllableHighlighting ?? false,
              disabled: !settings || isSaving("syllableHighlighting"),
              onToggle: () => update({ syllableHighlighting: !settings?.syllableHighlighting }),
            },
            wordByWordTranslation: {
              pressed: settings?.wordByWordTranslation ?? false,
              disabled: !settings || isSaving("wordByWordTranslation"),
              onToggle: () => update({ wordByWordTranslation: !settings?.wordByWordTranslation }),
            },
            error: settingsError,
          }}
          text={shlokaQuery.data.text}
          title={shlokaQuery.data.displayTitle}
          translation={shlokaQuery.data.fullTranslation}
        />
      )}
    </ScreenLayout>
  );
}
