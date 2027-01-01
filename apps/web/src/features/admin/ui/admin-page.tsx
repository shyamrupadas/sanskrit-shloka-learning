import { useId, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
} from "lucide-react";

import { getApiErrorMessage } from "@/shared/api/errors";
import { ScreenLayout, Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";
import { routePaths } from "@/shared/model/routes";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";

export function AdminShell({
  backTo = routePaths.adminCatalog,
  backLabel = strings.admin.catalogTitle,
  children,
  subtitle,
  title,
  wide,
}: {
  backTo?:
    | typeof routePaths.admin
    | typeof routePaths.settings
    | typeof routePaths.adminCatalog
    | typeof routePaths.adminLearning;
  backLabel?: string;
  children: ReactNode;
  subtitle?: string;
  title: string;
  wide?: boolean;
}) {
  return (
    <ScreenLayout
      className={wide ? "max-w-[1088px]" : undefined}
      contentClassName={wide ? "px-[var(--screen-gutter)] pt-6 pb-12" : "px-[var(--screen-gutter)] pb-6"}
    >
      <section className={wide ? "min-w-0 space-y-4" : "min-w-0 space-y-6"}>
        <header className={wide ? "space-y-3" : "space-y-4"}>
          <Link
            className="flex min-h-11 w-fit items-center gap-1 rounded-md text-primary outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
            to={backTo}
          >
            <ChevronLeft aria-hidden="true" className="size-4.5" />
            <Typography as="span" tone="brand" variant="p3">
              {backLabel}
            </Typography>
          </Link>
          <Typography variant="h1">{title}</Typography>
        </header>
        {subtitle ? (
          <Typography
            className="[overflow-wrap:anywhere]"
            tone="muted"
            variant="p3"
          >
            {subtitle}
          </Typography>
        ) : null}
        {children}
      </section>
    </ScreenLayout>
  );
}

export function StatusCard({
  description,
  title,
}: {
  description?: string;
  title: string;
}) {
  return (
    <section className="space-y-4">
      <Typography variant="h2">{title}</Typography>
      {description ? (
        <Typography tone="muted" variant="p3">
          {description}
        </Typography>
      ) : null}
    </section>
  );
}

export function AdminMessage({
  text,
  tone,
}: {
  text: string;
  tone: "warning" | "danger" | "success";
}) {
  const background = {
    warning: "bg-[var(--warning-background)]",
    danger: "bg-[var(--danger-background)]",
    success: "bg-[var(--success-background)]",
  }[tone];
  const Icon = tone === "success" ? CircleCheck : CircleAlert;
  return (
    <Typography
      className={`flex gap-2.5 rounded-xl p-3.5 ${background}`}
      role={
        tone === "danger" ? "alert" : tone === "success" ? "status" : undefined
      }
      tone={tone}
      variant="p2"
    >
      <Icon aria-hidden="true" className="size-4.5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
    </Typography>
  );
}

export function FieldError({
  error,
  fallback,
}: {
  error: unknown;
  fallback: string;
}) {
  return error ? (
    <AdminMessage tone="danger" text={getApiErrorMessage(error, fallback)} />
  ) : null;
}

export function ReferenceField({
  label,
  stacked = false,
  value,
}: {
  label: string;
  stacked?: boolean;
  value: string;
}) {
  const id = useFieldId(label);
  return (
    <div className={stacked ? "grid min-w-0 gap-1" : "grid min-w-0 grid-cols-[min(40%,7rem)_minmax(0,1fr)] items-start gap-3"}>
      <Label
        className="font-normal text-muted-foreground leading-5"
        htmlFor={id}
      >
        {label}
      </Label>
      <Textarea
        className="min-h-0 resize-none rounded-none border-0 p-0 text-[length:var(--input-text-size)] leading-[var(--typography-body-line-height)] [overflow-wrap:anywhere] md:text-[length:var(--input-text-size)]"
        id={id}
        readOnly
        rows={1}
        value={value}
      />
    </div>
  );
}

export function TextField({
  inputMode,
  label,
  onChange,
  pattern,
  readOnly,
  required,
  value,
}: {
  inputMode?: "numeric";
  label: string;
  onChange: (value: string) => void;
  pattern?: string;
  readOnly?: boolean;
  required?: boolean;
  value: string;
}) {
  const id = useFieldId(label);

  return (
    <div className="min-w-0 space-y-2">
      <Label className="leading-5" htmlFor={id}>
        {label}
      </Label>
      <Input
        className="h-[var(--input-height)] rounded-xl bg-card px-[var(--input-padding-x)] text-[length:var(--input-text-size)] read-only:bg-muted md:text-[length:var(--input-text-size)]"
        id={id}
        inputMode={inputMode}
        onChange={(event) => onChange(event.currentTarget.value)}
        pattern={pattern}
        readOnly={readOnly}
        required={required}
        value={value}
      />
    </div>
  );
}

export function TextareaField({
  className,
  label,
  onChange,
  required,
  value,
}: {
  className?: string;
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  value: string;
}) {
  const id = useFieldId(label);

  return (
    <div className="min-w-0 space-y-2">
      <Label className="leading-5" htmlFor={id}>
        {label}
      </Label>
      <Textarea
        className={cn(
          "min-h-29 resize-none rounded-xl px-[var(--input-padding-x)] py-3 text-[length:var(--input-text-size)] leading-[var(--typography-body-line-height)] md:text-[length:var(--input-text-size)]",
          className,
        )}
        id={id}
        onChange={(event) => onChange(event.currentTarget.value)}
        required={required}
        value={value}
      />
    </div>
  );
}

export function SelectField({
  label,
  onChange,
  options,
  required,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: Array<{ label: string; value: string }>;
  required?: boolean;
  value: string;
}) {
  const id = useFieldId(label);

  return (
    <div className="min-w-0 space-y-2">
      <Label className="leading-5" htmlFor={id}>
        {label}
      </Label>
      <div className="relative min-w-0">
        <select
          className="h-[var(--input-height)] w-full min-w-0 appearance-none rounded-xl border border-input bg-card px-[var(--input-padding-x)] pr-10 text-[length:var(--input-text-size)] outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          id={id}
          onChange={(event) => onChange(event.currentTarget.value)}
          required={required}
          value={value}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 size-4.5 -translate-y-1/2 text-muted-foreground"
        />
      </div>
    </div>
  );
}

function useFieldId(label: string): string {
  return `${label.toLowerCase().replaceAll(" ", "-")}-${useId()}`;
}
