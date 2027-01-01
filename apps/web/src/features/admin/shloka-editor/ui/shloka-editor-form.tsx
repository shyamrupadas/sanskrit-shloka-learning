import { useId, type FormEventHandler } from "react";

import {
  AdminFormLayout,
  SanskritTypography,
  Typography,
} from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { Input } from "@/shared/ui/input";

import {
  FieldError,
  AdminMessage,
  ReferenceField,
  SelectField,
  TextareaField,
  TextField,
} from "../../ui/admin-page";
import type { ShlokaEditorForm as ShlokaEditorFormModel } from "../model/shloka-form";

interface ShlokaEditorFormProps<TRequest> {
  error: unknown;
  form: ShlokaEditorFormModel<TRequest>;
  isSubmitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  showCanonicalWarning?: boolean;
  submitLabel: string;
  successText: string;
  wasSuccessful: boolean;
}

export function ShlokaEditorForm<TRequest>({
  error,
  form,
  isSubmitting,
  onSubmit,
  showCanonicalWarning = false,
  submitLabel,
  successText,
  wasSuccessful,
}: ShlokaEditorFormProps<TRequest>) {
  return (
    <AdminFormLayout
      disableSubmit={form.blockSave}
      isSubmitting={isSubmitting}
      noValidate
      onSubmit={onSubmit}
      submitClassName="md:w-[232px]"
      submitLabel={submitLabel}
      wide
    >
      {showCanonicalWarning ? (
        <AdminMessage
          tone="warning"
          text={strings.admin.canonicalTextWarning}
        />
      ) : null}
      <FieldError error={error} fallback={strings.admin.saveError} />
      {wasSuccessful ? (
        <AdminMessage tone="success" text={successText} />
      ) : null}
      <ReferenceFields form={form} />
      <PadaFields form={form} />
      <TextareaField
        className="min-h-28 border-[var(--border-strong)]"
        label={strings.admin.fullTranslation}
        onChange={form.setFullTranslation}
        value={form.fullTranslation}
      />
    </AdminFormLayout>
  );
}

function ReferenceFields<TRequest>({
  form,
}: {
  form: ShlokaEditorFormModel<TRequest>;
}) {
  if (form.referenceFields.length > 0) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 md:flex md:[&>*]:basis-36 md:[&>*:nth-child(2)]:basis-50 md:[&>*:nth-last-child(2)]:grow">
        {form.referenceFields.map((field) => (
          <ReferenceField
            key={field.label}
            label={field.label}
            stacked
            value={field.value}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-2 gap-4 md:flex md:[&>*:not(:last-child)]:flex-1 [&_label]:after:ml-1 [&_label]:after:content-['*']">
      <div className="col-span-2 min-w-0">
        <SelectField
          label={strings.admin.source}
          onChange={form.setSourceCode}
          options={[
            { label: "Выберите источник", value: "" },
            ...form.sourceOptions.map((source) => ({
              label: source.title,
              value: source.code,
            })),
          ]}
          required
          value={form.sourceCode}
        />
      </div>

      {form.shouldShowPartField ? (
        <div className="col-span-2 min-w-0">
          <SelectField
            label={strings.admin.part}
            onChange={form.setPartCode}
            options={[
              { label: "Выберите часть", value: "" },
              ...form.partOptions.map((part) => ({
                label: part.title,
                value: part.code,
              })),
            ]}
            required
            value={form.partCode}
          />
        </div>
      ) : null}

      {form.shouldShowChapterField ? (
        <SelectField
          label={strings.admin.chapter}
          onChange={form.setChapterCode}
          options={[
            { label: "Выберите главу", value: "" },
            ...form.availableChapters.map((chapter) => ({
              label: chapter.title,
              value: chapter.code,
            })),
          ]}
          required
          value={form.chapterCode}
        />
      ) : null}

      <div className="min-w-0 md:w-42 md:shrink-0">
        <TextField
          label={strings.admin.shlokaNumber}
          onChange={form.setNumber}
          pattern={String.raw`.*\S.*`}
          required
          value={form.number}
        />
      </div>
    </div>
  );
}

function PadaFields<TRequest>({ form }: { form: ShlokaEditorFormModel<TRequest> }) {
  return form.padas.map((pada, index) => (
    <PadaFieldsSection
      key={index}
      number={index + 1}
      pada={pada}
      showRequiredErrors={form.showRequiredErrors}
      onChange={(value) => form.updatePada(index, value)}
      onUnitChange={(unitIndex, field, value) => form.updateUnit(index, unitIndex, field, value)}
    />
  ));
}

type PadaModel = ShlokaEditorFormModel<unknown>;

function PadaFieldsSection({
  number,
  pada,
  showRequiredErrors,
  onChange,
  onUnitChange,
}: {
  number: number;
  pada: PadaModel["padas"][number];
  showRequiredErrors: boolean;
  onChange: (value: string) => void;
  onUnitChange: (unitIndex: number, field: "transliterationEn" | "translationRu", value: string) => void;
}) {
  const id = useId();
  const label = `${strings.admin.pada} ${number}`;
  const errors = {
    marker: strings.admin.padaMarkupError,
    "duplicate-marker": strings.admin.padaDuplicateMarker,
  };
  const error = pada.markupError ? errors[pada.markupError]
    : showRequiredErrors && pada.units.length === 0 ? strings.admin.padaRequired
    : undefined;
  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0 space-y-4 rounded-2xl border border-border p-3 md:p-6">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-col gap-1 lg:flex-row lg:items-baseline lg:justify-between lg:gap-4">
          <Typography id={`${id}-heading`} variant="h2">
            <label htmlFor={id}>{label}<span aria-hidden="true"> *</span></label>
          </Typography>
          <Typography id={`${id}-hint`} tone="muted" variant="p2">
            {strings.admin.padaMarkupHint}
          </Typography>
        </div>
        <Input
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          aria-invalid={Boolean(error)}
          aria-label={label}
          className="h-[var(--input-height)] border-[var(--border-strong)] px-[var(--input-padding-x)] font-[family-name:var(--font-family-sanskrit-token)] text-[length:var(--typography-h2-size)] aria-invalid:border-destructive aria-invalid:ring-0 md:text-[length:var(--typography-h2-size)]"
          id={id}
          onChange={(event) => onChange(event.currentTarget.value)}
          required
          value={pada.text}
        />
        {error ? <InputError id={`${id}-error`} text={error} /> : null}
      </div>

      {!pada.markupError && pada.units.length > 0 ? (
        <table aria-labelledby={`${id}-heading`} className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-2 -my-2 text-left">
          <colgroup>
            <col className="w-[25.8%]" />
            <col className="w-[29.8%]" />
            <col />
          </colgroup>
          <thead>
            <tr>
              <ColumnHeading text={strings.admin.padaCyrillic} />
              <ColumnHeading text={strings.admin.padaIast} required />
              <ColumnHeading text={strings.admin.padaTranslation} required />
            </tr>
          </thead>
          <tbody>
            {pada.units.map((unit, index) => (
              <tr key={unit.position}>
                <td className="pr-2 py-2 align-top md:pr-4">
                  <SanskritTypography variant="p3" weight="medium" className="[overflow-wrap:anywhere]">
                    {unit.transliterationRu}
                  </SanskritTypography>
                </td>
                <td className="pr-2 align-top md:pr-4">
                  <UnitInput
                    label={`${strings.admin.padaIast} — ${unit.transliterationRu}`}
                    onChange={(value) => onUnitChange(index, "transliterationEn", value)}
                    requiredMessage={strings.admin.padaIastRequired}
                    showRequiredErrors={showRequiredErrors}
                    value={unit.transliterationEn}
                  />
                </td>
                <td className="align-top">
                  <UnitInput
                    label={`${strings.admin.padaTranslation} — ${unit.transliterationRu}`}
                    onChange={(value) => onUnitChange(index, "translationRu", value)}
                    requiredMessage={strings.admin.padaTranslationRequired}
                    showRequiredErrors={showRequiredErrors}
                    value={unit.translationRu}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </section>
  );
}

function ColumnHeading({ text, required }: { text: string; required?: boolean }) {
  return (
    <th scope="col" className="pr-2 align-top md:pr-4">
      <Typography as="span" tone="muted" variant="p2" weight="medium" className="[overflow-wrap:anywhere]">
        {text}{required ? <span aria-hidden="true"> *</span> : null}
      </Typography>
    </th>
  );
}

function UnitInput({
  label,
  onChange,
  requiredMessage,
  showRequiredErrors,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  requiredMessage: string;
  showRequiredErrors: boolean;
  value: string;
}) {
  const errorId = useId();
  const invalid = showRequiredErrors && !value.trim();

  return (
    <div className="space-y-1">
      <Input
        aria-describedby={invalid ? errorId : undefined}
        aria-invalid={invalid}
        aria-label={label}
        className="h-10 border-[var(--border-strong)] px-[var(--input-padding-x)] text-[length:var(--input-text-size)] aria-invalid:border-destructive aria-invalid:ring-0 md:text-[length:var(--input-text-size)]"
        onChange={(event) => onChange(event.currentTarget.value)}
        required
        value={value}
      />
      {invalid ? <InputError id={errorId} text={requiredMessage} /> : null}
    </div>
  );
}

function InputError({ id, text }: { id: string; text: string }) {
  return <Typography id={id} role="alert" tone="danger" variant="p2">{text}</Typography>;
}
