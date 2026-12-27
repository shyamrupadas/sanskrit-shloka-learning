import { Link } from "@tanstack/react-router";
import { BookOpen, ChevronRight, GraduationCap } from "lucide-react";

import { Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { routePaths } from "@/shared/model/routes";

import { AdminShell } from "./ui/admin-page";

export function AdminHomePage() {
  return (
    <AdminShell
      backTo={routePaths.settings}
      backLabel={strings.admin.backToSettings}
      title={strings.admin.adminTitle}
    >
      <div>
        {[
          {
            to: routePaths.adminCatalog,
            title: strings.admin.catalogTitle,
            description: strings.admin.catalogDescription,
            Icon: BookOpen,
          },
          {
            to: routePaths.adminLearning,
            title: strings.nav.learning,
            description: strings.admin.learningDescription,
            Icon: GraduationCap,
          },
        ].map(({ to, title, description, Icon }) => (
          <Link
            className="relative flex min-h-25 items-center gap-4 py-4 after:absolute after:right-0 after:bottom-0 after:left-9.5 after:h-px after:bg-border last:after:hidden"
            key={to}
            to={to}
          >
            <Icon
              aria-hidden="true"
              className="size-5.5 shrink-0 text-primary"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <Typography variant="h2">{title}</Typography>
              <Typography tone="muted" variant="p2">
                {description}
              </Typography>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4.5 shrink-0 text-[color:var(--color-text-tertiary)]"
            />
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}
