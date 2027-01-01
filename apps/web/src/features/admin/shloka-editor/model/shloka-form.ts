import { useMemo, useState, type FormEvent } from "react";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { strings } from "@/shared/i18n";

import { editPada, openPada, type PadaDraft } from "./pada";

const shlokaPadaCount = 4;

export interface ReferenceField {
  label: string;
  value: string;
}

export interface ShlokaEditorForm<TRequest> {
  availableChapters: ApiTypes.SourceChapterOptionDto[];
  blockSave: boolean;
  chapterCode: string;
  fullTranslation: string;
  number: string;
  padas: PadaDraft[];
  partCode: string;
  partOptions: ApiTypes.SourcePartOptionDto[];
  referenceFields: ReferenceField[];
  setChapterCode: (chapterCode: string) => void;
  setFullTranslation: (fullTranslation: string) => void;
  setNumber: (number: string) => void;
  setPartCode: (partCode: string) => void;
  setSourceCode: (sourceCode: string) => void;
  shouldShowChapterField: boolean;
  shouldShowPartField: boolean;
  sourceCode: string;
  sourceOptions: ApiTypes.SourceOptionDto[];
  submit: (
    event: FormEvent<HTMLFormElement>,
    save: (request: TRequest) => Promise<unknown>,
  ) => Promise<void>;
  updatePada: (index: number, value: string) => void;
  updateUnit: (padaIndex: number, unitIndex: number, field: EditableUnitField, value: string) => void;
  showRequiredErrors: boolean;
}

type EditableUnitField = "transliterationEn" | "translationRu";

interface ShlokaFormState {
  chapterCode: string;
  fullTranslation: string;
  number: string;
  partCode: string;
  sourceCode: string;
}

interface ShlokaFormConfig<TRequest> {
  buildRequest: (
    state: ShlokaFormState,
    padaUnits: ApiTypes.SaveShlokaPadaRequest[],
  ) => TRequest;
  initialState: ShlokaFormState;
  savedPadas?: ApiTypes.AdminShlokaPadaDto[];
  referenceFields?: ReferenceField[];
  sourceOptions?: ApiTypes.SourceOptionDto[];
}

export function useCreateShlokaForm(
  sourceOptions: ApiTypes.SourceOptionDto[],
): ShlokaEditorForm<ApiTypes.CreateShlokaRequest> {
  return useShlokaForm({
    buildRequest: buildCreateShlokaRequest,
    initialState: {
      chapterCode: "",
      fullTranslation: "",
      number: "",
      partCode: "",
      sourceCode: "",
    },
    sourceOptions,
  });
}

export function useEditShlokaForm(
  shloka: ApiTypes.AdminShlokaDto,
): ShlokaEditorForm<ApiTypes.UpdateShlokaRequest> {
  return useShlokaForm({
    buildRequest: buildUpdateShlokaRequest,
    initialState: {
      chapterCode: shloka.chapterCode ?? "",
      fullTranslation: shloka.fullTranslation ?? "",
      number: shloka.number,
      partCode: shloka.partCode ?? "",
      sourceCode: shloka.sourceCode,
    },
    referenceFields: toReferenceFields(shloka),
    savedPadas: shloka.padaUnits,
  });
}

function useShlokaForm<TRequest>({
  buildRequest,
  initialState,
  referenceFields = [],
  savedPadas,
  sourceOptions = [],
}: ShlokaFormConfig<TRequest>): ShlokaEditorForm<TRequest> {
  const [sourceCode, setSourceCodeState] = useState(initialState.sourceCode);
  const [partCode, setPartCodeState] = useState(initialState.partCode);
  const [chapterCode, setChapterCode] = useState(initialState.chapterCode);
  const [number, setNumber] = useState(initialState.number);
  const [padas, setPadas] = useState(() => openShlokaPadas(savedPadas));
  const [fullTranslation, setFullTranslation] = useState(
    initialState.fullTranslation,
  );
  const [showRequiredErrors, setShowRequiredErrors] = useState(false);
  const hasInvalidPadas = padas.some((pada) =>
    pada.markupError || pada.units.length === 0 ||
    pada.units.some((unit) => !unit.transliterationEn.trim() || !unit.translationRu.trim()),
  );

  const source = sourceOptions.find(
    (candidate) => candidate.code === sourceCode,
  );
  const partOptions = source?.parts ?? [];
  const availableChapters = useMemo(() => {
    if (!source) {
      return [];
    }
    if (source.structureType === "chapters") {
      return source.chapters;
    }
    return source.parts.find((part) => part.code === partCode)?.chapters ?? [];
  }, [partCode, source]);

  const state: ShlokaFormState = {
    chapterCode,
    fullTranslation,
    number,
    partCode,
    sourceCode,
  };

  async function submit(
    event: FormEvent<HTMLFormElement>,
    save: (request: TRequest) => Promise<unknown>,
  ) {
    event.preventDefault();
    setShowRequiredErrors(true);

    if (hasInvalidPadas) {
      const form = event.currentTarget;
      requestAnimationFrame(() => form.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!event.currentTarget.reportValidity()) {
      return;
    }

    const padaUnits = padas.map((pada, index) => ({
      position: index + 1,
      leadingSeparator: pada.leadingSeparator,
      units: pada.units.map((unit) => ({
        ...unit,
        transliterationEn: unit.transliterationEn.trim(),
        translationRu: unit.translationRu.trim(),
      })),
    }));
    await save(buildRequest(state, padaUnits));
  }

  return {
    availableChapters,
    blockSave: showRequiredErrors && hasInvalidPadas,
    chapterCode,
    fullTranslation,
    number,
    padas,
    partCode,
    partOptions,
    referenceFields,
    setChapterCode,
    setFullTranslation,
    setNumber,
    setPartCode: (nextPartCode) => {
      setPartCodeState(nextPartCode);
      setChapterCode("");
    },
    setSourceCode: (nextSourceCode) => {
      setSourceCodeState(nextSourceCode);
      setPartCodeState("");
      setChapterCode("");
    },
    shouldShowChapterField: Boolean(source && source.structureType !== "none"),
    shouldShowPartField: source?.structureType === "parts",
    sourceCode,
    sourceOptions,
    submit,
    updatePada: (index, value) =>
      setPadas((current) =>
        current.map((pada, itemIndex) =>
          itemIndex === index ? editPada(pada, value) : pada,
        ),
      ),
    updateUnit: (padaIndex, unitIndex, field, value) =>
      setPadas((current) => current.map((pada, index) =>
        index === padaIndex
          ? {
            ...pada,
            units: pada.units.map((unit, index) =>
              index === unitIndex ? { ...unit, [field]: value } : unit,
            ),
          }
          : pada,
      )),
    showRequiredErrors,
  };
}

function buildCreateShlokaRequest(
  {
    chapterCode,
    fullTranslation,
    number,
    partCode,
    sourceCode,
  }: ShlokaFormState,
  padaUnits: ApiTypes.SaveShlokaPadaRequest[],
): ApiTypes.CreateShlokaRequest {
  return {
    sourceCode,
    ...(partCode ? { partCode } : {}),
    ...(chapterCode ? { chapterCode } : {}),
    number,
    padaUnits,
    ...(fullTranslation ? { fullTranslation } : {}),
  };
}

function buildUpdateShlokaRequest(
  { fullTranslation }: ShlokaFormState,
  padaUnits: ApiTypes.SaveShlokaPadaRequest[],
): ApiTypes.UpdateShlokaRequest {
  return {
    padaUnits,
    ...(fullTranslation ? { fullTranslation } : {}),
  };
}

function toReferenceFields(shloka: ApiTypes.AdminShlokaDto): ReferenceField[] {
  return [
    { label: strings.admin.shlokaCode, value: shloka.code },
    { label: strings.admin.source, value: shloka.sourceTitle },
    ...(shloka.partTitle
      ? [{ label: strings.admin.part, value: shloka.partTitle }]
      : []),
    ...(shloka.chapterTitle
      ? [{ label: strings.admin.chapter, value: shloka.chapterTitle }]
      : []),
    { label: strings.admin.shlokaNumber, value: shloka.number },
  ];
}

function openShlokaPadas(padas: ApiTypes.AdminShlokaPadaDto[] = []): PadaDraft[] {
  return Array.from({ length: shlokaPadaCount }, (_, index) => openPada(padas[index]));
}
