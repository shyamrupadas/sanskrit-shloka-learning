import type { FormEventHandler } from "react";

import { AdminFormLayout } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";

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
      isSubmitting={isSubmitting}
      noValidate
      onSubmit={onSubmit}
      submitLabel={submitLabel}
    >
      {showCanonicalWarning ? (
        <AdminMessage
          tone="warning"
          text={strings.admin.canonicalTextWarning}
        />
      ) : null}
      {form.validationError ? (
        <AdminMessage tone="danger" text={form.validationError} />
      ) : null}
      <FieldError error={error} fallback={strings.admin.saveError} />
      {wasSuccessful ? (
        <AdminMessage tone="success" text={successText} />
      ) : null}
      <ReferenceFields form={form} />
      <PadaFields form={form} />
      <TextareaField
        long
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
      <div className="mt-1 mb-1 space-y-4 border-b border-border pb-6">
        {form.referenceFields.map((field) => (
          <ReferenceField
            key={field.label}
            label={field.label}
            value={field.value}
          />
        ))}
      </div>
    );
  }

  return (
    <>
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

      {form.shouldShowPartField ? (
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
      ) : null}

      <div
        className={
          form.shouldShowChapterField
            ? "grid min-w-0 grid-cols-2 gap-3"
            : "min-w-0"
        }
      >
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

        <TextField
          label={strings.admin.shlokaNumber}
          onChange={form.setNumber}
          required
          value={form.number}
        />
      </div>
    </>
  );
}

function PadaFields<TRequest>({
  form,
}: {
  form: ShlokaEditorFormModel<TRequest>;
}) {
  return (
    <>
      {form.padas.map((pada, index) => (
        <TextField
          key={index}
          label={`${strings.admin.pada} ${index + 1}`}
          onChange={(value) => form.updatePada(index, value)}
          required
          value={pada}
        />
      ))}
    </>
  );
}
