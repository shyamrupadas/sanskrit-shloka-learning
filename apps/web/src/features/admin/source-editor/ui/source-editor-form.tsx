import type { FormEventHandler } from "react";
import { Plus } from "lucide-react";

import { AdminFormLayout, Typography } from "@/shared/design-system/components";
import { strings } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";
import { Label } from "@/shared/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";

import {
  FieldError,
  AdminMessage,
  ReferenceField,
  TextareaField,
  TextField,
} from "../../ui/admin-page";
import type {
  ChapterFormState,
  SourceEditorForm as SourceEditorFormModel,
  SourceStructureType,
} from "../model/source-form";

interface SourceEditorFormProps<TRequest> {
  error: unknown;
  form: SourceEditorFormModel<TRequest>;
  isSubmitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  submitLabel: string;
  successText: string;
  wasSuccessful: boolean;
}

export function SourceEditorForm<TRequest>({
  error,
  form,
  isSubmitting,
  onSubmit,
  submitLabel,
  successText,
  wasSuccessful,
}: SourceEditorFormProps<TRequest>) {
  return (
    <AdminFormLayout
      isSubmitting={isSubmitting}
      onSubmit={onSubmit}
      submitLabel={submitLabel}
    >
      <FieldError error={error} fallback={strings.admin.saveError} />
      {wasSuccessful ? (
        <AdminMessage tone="success" text={successText} />
      ) : null}
      {form.sourceCodeReadOnly ? (
        <ReferenceField
          label={strings.admin.sourceCode}
          value={form.sourceCode}
        />
      ) : (
        <TextField
          label={strings.admin.sourceCode}
          onChange={form.setSourceCode}
          required
          value={form.sourceCode}
        />
      )}
      <TextField
        label={strings.admin.title}
        onChange={form.setTitle}
        required
        value={form.title}
      />
      <TextareaField
        label={strings.admin.description}
        onChange={form.setDescription}
        value={form.description}
      />
      <StructureField form={form} />

      {form.structureType === "chapters" ? (
        <ChapterFields
          chapters={form.chapters}
          isCodeReadOnly={form.isRootChapterCodeReadOnly}
          onAdd={form.addRootChapter}
          onChange={form.updateRootChapter}
        />
      ) : null}

      {form.structureType === "parts" ? <PartFields form={form} /> : null}
    </AdminFormLayout>
  );
}

function StructureField<TRequest>({
  form,
}: {
  form: SourceEditorFormModel<TRequest>;
}) {
  if (form.structureTypeReadOnly) {
    return (
      <ReferenceField
        label={strings.admin.structure}
        value={structureLabel(form.structureType)}
      />
    );
  }

  return (
    <div className="min-w-0 space-y-2">
      <Label className="leading-5">{strings.admin.structure}</Label>
      <Tabs
        onValueChange={(value) =>
          form.setStructureType(value as SourceStructureType)
        }
        value={form.structureType}
      >
        <TabsList
          aria-label={strings.admin.structure}
          className="flex w-full items-center justify-start gap-1 rounded-none bg-transparent p-0 group-data-horizontal/tabs:h-10"
        >
          {structureTabs.map((tab) => (
            <TabsTrigger
              className="h-10 min-w-0 flex-none rounded-full border-0 px-4 text-[length:var(--typography-p2-size)] font-normal text-muted-foreground shadow-none after:hidden hover:text-muted-foreground data-active:bg-accent data-active:font-medium data-active:text-accent-foreground group-data-[variant=default]/tabs-list:data-active:shadow-none"
              key={tab.value}
              value={tab.value}
            >
              <span className="truncate">{tab.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

function ChapterFields({
  chapters,
  isCodeReadOnly,
  onAdd,
  onChange,
}: {
  chapters: ChapterFormState[];
  isCodeReadOnly: (chapter: ChapterFormState) => boolean;
  onAdd: () => void;
  onChange: (chapterIndex: number, patch: Partial<ChapterFormState>) => void;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <Typography as="h2" variant="h3">
        {strings.admin.chaptersHeading}
      </Typography>
      <div className="space-y-4">
        {chapters.map((chapter, index) => (
          <div className="grid min-w-0 gap-4" key={index}>
            <TextField
              inputMode="numeric"
              label={`${strings.admin.chapterCode} ${index + 1}`}
              onChange={(code) => onChange(index, { code })}
              pattern="[0-9]+"
              readOnly={isCodeReadOnly(chapter)}
              required
              value={chapter.code}
            />
            <TextField
              label={`${strings.admin.chapterTitle} ${index + 1}`}
              onChange={(title) => onChange(index, { title })}
              required
              value={chapter.title}
            />
          </div>
        ))}
      </div>
      <Button
        className="h-11 gap-1 px-0 text-[length:var(--button-font-size)]"
        onClick={onAdd}
        type="button"
        variant="link"
      >
        <Plus className="size-4.5" />
        {strings.admin.addChapter}
      </Button>
    </section>
  );
}

function PartFields<TRequest>({
  form,
}: {
  form: SourceEditorFormModel<TRequest>;
}) {
  return (
    <section className="min-w-0 space-y-4">
      <Typography as="h2" variant="h3">
        {strings.admin.partsHeading}
      </Typography>
      <div className="space-y-4">
        {form.parts.map((part, partIndex) => (
          <section
            aria-label={`${strings.admin.part} ${partIndex + 1}`}
            className="min-w-0 space-y-4 border-t border-border pt-[var(--component-admin-form-field-gap)] first:border-t-0 first:pt-0"
            key={partIndex}
          >
            <div className="grid min-w-0 gap-4">
              <TextField
                inputMode="numeric"
                label={`${strings.admin.partCode} ${partIndex + 1}`}
                onChange={(code) => form.updatePart(partIndex, { code })}
                pattern="[0-9]+"
                readOnly={form.isPartCodeReadOnly(part)}
                required
                value={part.code}
              />
              <TextField
                label={`${strings.admin.partTitle} ${partIndex + 1}`}
                onChange={(title) => form.updatePart(partIndex, { title })}
                required
                value={part.title}
              />
            </div>
            <div className="min-w-0 border-l border-border pl-[var(--component-admin-form-nested-inset)]">
              <ChapterFields
                chapters={part.chapters}
                isCodeReadOnly={(chapter) =>
                  form.isPartChapterCodeReadOnly(part, chapter)
                }
                onAdd={() => form.addPartChapter(partIndex)}
                onChange={(chapterIndex, patch) =>
                  form.updatePartChapter(partIndex, chapterIndex, patch)
                }
              />
            </div>
          </section>
        ))}
      </div>
      <Button
        className="h-11 gap-1 px-0 text-[length:var(--button-font-size)]"
        onClick={form.addPart}
        type="button"
        variant="link"
      >
        <Plus className="size-4.5" />
        {strings.admin.addPart}
      </Button>
    </section>
  );
}

const structureTabs = [
  { label: strings.admin.structureNoneTab, value: "none" },
  { label: strings.admin.structureChaptersTab, value: "chapters" },
  { label: strings.admin.structurePartsTab, value: "parts" },
] as const satisfies readonly {
  label: string;
  value: SourceStructureType;
}[];

function structureLabel(structureType: SourceStructureType): string {
  if (structureType === "chapters") {
    return strings.admin.structureChapters;
  }
  if (structureType === "parts") {
    return strings.admin.structureParts;
  }
  return strings.admin.structureNone;
}
