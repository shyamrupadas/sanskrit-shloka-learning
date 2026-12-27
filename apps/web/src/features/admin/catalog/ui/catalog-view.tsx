import { Link } from "@tanstack/react-router";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { getApiErrorMessage } from "@/shared/api/errors";
import {
  SanskritTypography,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";
import { Button } from "@/shared/ui/button";

import { AdminShell, StatusCard } from "../../ui/admin-page";
import {
  getShlokaExcerpt,
  getShlokaLocation,
  getSourceCaption,
} from "../lib/catalog-formatters";

interface CatalogViewProps {
  catalog: ApiTypes.AdminCatalogDto | undefined;
  error: unknown;
  isPending: boolean;
}

export function CatalogView({ catalog, error, isPending }: CatalogViewProps) {
  return (
    <AdminShell
      backTo={routePaths.admin}
      backLabel={strings.admin.adminTitle}
      title={strings.admin.catalogTitle}
    >
      <div
        aria-label={strings.admin.catalogActions}
        className="flex flex-col"
        role="group"
      >
        <AdminActionLink
          label={strings.admin.newShloka}
          to={routePaths.adminShlokaNew}
        />
        <AdminActionLink
          label={strings.admin.newSource}
          to={routePaths.adminSourceNew}
        />
      </div>

      {isPending ? (
        <StatusCard title={strings.common.loading} />
      ) : error ? (
        <StatusCard
          description={getApiErrorMessage(
            error,
            strings.admin.loadCatalogError,
          )}
          title={strings.common.error}
        />
      ) : (
        <section className="min-w-0 space-y-4">
          <Typography variant="h2">{strings.admin.catalogListTitle}</Typography>
          <div className="min-w-0 space-y-4">
            {catalog?.sources.map((source) => (
              <SourceSection key={source.code} source={source} />
            ))}
          </div>
        </section>
      )}
    </AdminShell>
  );
}

function AdminActionLink({
  label,
  to,
}: {
  label: string;
  to: typeof routePaths.adminShlokaNew | typeof routePaths.adminSourceNew;
}) {
  return (
    <Link
      className="relative flex min-h-14 items-center gap-3 text-primary after:absolute after:right-0 after:bottom-0 after:left-8 after:h-px after:bg-border last:after:hidden"
      to={to}
    >
      <Plus aria-hidden="true" className="size-5" />
      <Typography
        as="span"
        className="flex-1"
        tone="brand"
        variant="p3"
        weight="medium"
      >
        {label}
      </Typography>
      <ChevronRight
        aria-hidden="true"
        className="size-4.5 text-[color:var(--color-text-tertiary)]"
      />
    </Link>
  );
}

function SourceSection({ source }: { source: ApiTypes.AdminCatalogSourceDto }) {
  return (
    <section className="min-w-0">
      <div className="flex min-h-19 min-w-0 items-center justify-between gap-3 border-b border-border py-3">
        <div className="min-w-0 space-y-1">
          <SanskritTypography
            className="break-words [overflow-wrap:anywhere]"
            as="h3"
            variant="h2"
          >
            {source.title}
          </SanskritTypography>
          <Typography
            className="break-words [overflow-wrap:anywhere]"
            tone="muted"
            variant="p2"
          >
            {source.code} · {getSourceCaption(source)}
          </Typography>
        </div>
        <Button
          asChild
          aria-label={`${strings.admin.editSource} ${source.title}`}
          className="-mr-3 size-11 shrink-0 text-primary"
          size="icon"
          variant="ghost"
        >
          <Link
            params={{ sourceCode: source.code }}
            to={routePaths.adminSourceEdit}
          >
            <Pencil aria-hidden="true" className="size-4.5" />
          </Link>
        </Button>
      </div>
      {source.shlokas.length > 0 ? (
        <div className="min-w-0">
          {source.shlokas.map((shloka) => (
            <div
              className="relative flex min-h-13 min-w-0 items-center gap-2.5 after:absolute after:right-0 after:bottom-0 after:left-13 after:h-px after:bg-border last:after:hidden"
              key={shloka.code}
            >
              <SanskritTypography
                className="min-w-10.5 max-w-1/3 shrink-0 [overflow-wrap:anywhere]"
                variant="p3"
              >
                {getShlokaLocation(shloka)}
              </SanskritTypography>
              <SanskritTypography
                className="min-w-0 flex-1 truncate"
                tone="muted"
                variant="p2"
              >
                {getShlokaExcerpt(shloka.text)}
              </SanskritTypography>
              <Button
                asChild
                aria-label={`${strings.admin.editShloka} ${shloka.number}`}
                className="-mr-3 size-11 shrink-0 text-primary"
                size="icon"
                variant="ghost"
              >
                <Link
                  params={{ shlokaCode: shloka.code }}
                  to={routePaths.adminShlokaEdit}
                >
                  <Pencil aria-hidden="true" className="size-4.5" />
                </Link>
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
