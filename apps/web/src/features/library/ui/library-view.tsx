import { Search } from "lucide-react";
import { useState } from "react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  EmptyState,
  LibraryTabs,
  SectionTitle,
  ShlokaCard,
  StatusCard,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { Input } from "@/shared/ui/input";

import {
  getLibraryCardActions,
  getVisibleShlokas,
  type LibraryCardAction,
} from "../lib/library";
import type { LibraryModel } from "../model/use-library";
import { learnShlokaReturnTo, routePaths } from "@/shared/model/routes";

export function LibraryView({ model }: { model: LibraryModel }) {
  return (
    <section className="space-y-5">
      <SectionTitle title={strings.library.title} />

      {model.isLoading ? (
        <StatusCard title={strings.common.loading} />
      ) : model.loadError ? (
        <StatusCard
          description={getApiErrorMessage(
            model.loadError,
            strings.library.loadError,
          )}
          title={strings.common.error}
        />
      ) : model.data ? (
        <LibraryTabs
          activeTab={model.activeTab}
          onTabChange={model.setActiveTab}
          renderPanel={(tabId) => {
            const tab = model.data?.tabs.find(
              (candidate) => candidate.id === tabId,
            );

            return tab ? (
              <LibraryTabPanel
                key={tab.id}
                mutationError={model.updateError}
                onSearchChange={model.setSearchQuery}
                onStatusChange={model.updateStatus}
                searchQuery={model.searchQuery}
                shlokas={model.data?.allShlokas ?? []}
                tab={tab}
                updatingShlokaCode={model.updatingShlokaCode}
              />
            ) : null;
          }}
          tabs={model.data.tabs}
        />
      ) : null}
    </section>
  );
}

function LibraryTabPanel({
  mutationError,
  onSearchChange,
  onStatusChange,
  searchQuery,
  shlokas,
  tab,
  updatingShlokaCode,
}: {
  mutationError: Error | null;
  onSearchChange: (value: string) => void;
  onStatusChange: (
    shlokaCode: string,
    personalStatus: ApiTypes.UpdateLibraryShlokaStatus,
  ) => void;
  searchQuery: string;
  shlokas: ApiTypes.LibraryShlokaDto[];
  tab: ApiTypes.LibraryTabDto;
  updatingShlokaCode: string | undefined;
}) {
  const [expandedShlokaCode, setExpandedShlokaCode] = useState<string | null>(
    null,
  );
  const visibleShlokas = getVisibleShlokas(tab.id, shlokas, searchQuery);
  const isSearchEmpty =
    tab.id === "all" && shlokas.length > 0 && visibleShlokas.length === 0;

  return (
    <div className="space-y-5">
      {tab.id === "all" && shlokas.length > 0 ? (
        <div className="relative">
          <label className="sr-only" htmlFor="library-search">
            {strings.library.searchLabel}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="h-[var(--input-height)] rounded-[var(--input-radius)] bg-card pr-[var(--input-padding-x)] pl-10 text-[length:var(--input-text-size)] placeholder:text-[color:var(--color-text-tertiary)]"
            id="library-search"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={strings.library.searchPlaceholder}
            type="search"
            value={searchQuery}
          />
        </div>
      ) : null}
      {mutationError ? (
        <Typography role="alert" tone="danger" variant="p2">
          {getApiErrorMessage(mutationError, strings.library.saveError)}
        </Typography>
      ) : null}
      {visibleShlokas.length > 0 ? (
        <div>
          {visibleShlokas.map((shloka) => (
            <LibraryShlokaCard
              expanded={expandedShlokaCode === shloka.code}
              isUpdating={updatingShlokaCode === shloka.code}
              key={shloka.code}
              onExpandedChange={(expanded) => {
                setExpandedShlokaCode(expanded ? shloka.code : null);
              }}
              onStatusChange={onStatusChange}
              shloka={shloka}
              tabId={tab.id}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          description={
            tab.id === "available"
              ? undefined
              : isSearchEmpty
                ? strings.library.noSearchResultsDescription
                : tab.emptyDescription
          }
          title={
            isSearchEmpty
              ? strings.library.noSearchResultsTitle
              : tab.emptyTitle
          }
        />
      )}
    </div>
  );
}

function LibraryShlokaCard({
  expanded,
  isUpdating,
  onExpandedChange,
  onStatusChange,
  shloka,
  tabId,
}: {
  expanded: boolean;
  isUpdating: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onStatusChange: (
    shlokaCode: string,
    personalStatus: ApiTypes.UpdateLibraryShlokaStatus,
  ) => void;
  shloka: ApiTypes.LibraryShlokaDto;
  tabId: ApiTypes.LibraryTab;
}) {
  const actions = getLibraryCardActions(tabId, shloka.personalStatus);

  return (
    <ShlokaCard
      actions={actions.map((action) => {
        const presentation = cardActionPresentations[action.kind];

        if (action.kind === "start-learning") {
          return {
            label: presentation.label,
            params: { shlokaCode: shloka.code },
            search: { returnTo: learnShlokaReturnTo.library(tabId) },
            to: routePaths.learnShloka,
            variant: presentation.variant,
          };
        }

        if (action.kind === "start-review") {
          return {
            label: presentation.label,
            params: { shlokaCode: shloka.code },
            to: routePaths.reviewShloka,
            variant: presentation.variant,
          };
        }

        return {
          disabled: isUpdating,
          label: isUpdating ? strings.library.saving : presentation.label,
          onClick: () => onStatusChange(shloka.code, action.nextStatus),
          variant: presentation.variant,
        };
      })}
      actionsPosition="body"
      collapseLabel={`${strings.library.collapseCard} ${shloka.displayTitle}`}
      expandLabel={`${strings.library.expandCard} ${shloka.displayTitle}`}
      expandable
      expanded={expanded}
      onExpandedChange={onExpandedChange}
      openLabel={`${strings.library.openShloka} ${shloka.displayTitle}`}
      preview={shloka.text}
      shlokaCode={shloka.code}
      status={
        tabId === "all" ? statusLabel(shloka.personalStatus) : undefined
      }
      title={shloka.displayTitle}
    />
  );
}

function statusLabel(
  status: ApiTypes.LibraryShlokaStatus,
): string | undefined {
  switch (status) {
    case "learning":
      return strings.library.statusLearning;
    case "reviewing":
      return strings.library.statusReviewing;
    case "available":
      return undefined;
    default:
      return undefined;
  }
}

const cardActionPresentations: Record<
  LibraryCardAction["kind"],
  {
    label: string;
    variant: "primary" | "secondary-link";
  }
> = {
  "add-to-learning": {
    label: strings.library.addToLearning,
    variant: "primary",
  },
  "start-learning": {
    label: strings.library.startLearning,
    variant: "primary",
  },
  "remove-from-learning": {
    label: strings.library.removeFromLearning,
    variant: "secondary-link",
  },
  "start-review": {
    label: strings.library.startReview,
    variant: "primary",
  },
};
