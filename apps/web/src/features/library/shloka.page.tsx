import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";

import { ShlokaContent, useShlokaReadingModes } from "@/features/shloka-content";
import { getApiErrorMessage } from "@/shared/api/errors";
import {
  ScreenLayout,
  StatusCard,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { useSession, useUnauthorizedRedirect } from "@/shared/session";

export function ShlokaPage({ shlokaCode }: { shlokaCode: string }) {
  const auth = useSession();
  const reading = useShlokaReadingModes();
  const shlokaQuery = useQuery({
    queryFn: () => auth.apiClient.getItem(shlokaCode),
    queryKey: ["library", auth.account?.id, "shloka", shlokaCode],
  });

  useUnauthorizedRedirect(shlokaQuery.error);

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
          reading={reading}
          text={shlokaQuery.data.padaUnits?.length ? shlokaQuery.data.padaUnits : shlokaQuery.data.text}
          title={shlokaQuery.data.displayTitle}
          translation={shlokaQuery.data.fullTranslation}
        />
      )}
    </ScreenLayout>
  );
}
