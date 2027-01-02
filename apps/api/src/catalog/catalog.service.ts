import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { notFoundError, validationError } from "../auth/api-error.js";
import { DatabaseUnavailableError } from "../database/database.service.js";
import {
  CATALOG_REPOSITORY,
  CatalogConflictError,
  type CatalogRepository,
  type SourceChapterRecord,
  type SourcePartRecord,
  type SourceRecord,
  type ShlokaRecord,
} from "./catalog.repository.js";
import { formatShlokaDisplayTitle } from "./shloka-display-title.js";
import {
  derivePadasFromUnits,
  deriveTextFromPadas,
  parseSavedPadaUnits,
  type ShlokaPadaRecord,
} from "./shloka-units.js";

const catalogCacheFreshTtlMs = 30_000;
const catalogCacheStaleTtlMs = 5 * 60_000;
const shlokaPadaCount = 4;
const shlokaPadasRequiredMessage =
  "Заполните все четыре пады шлоки. Проверьте порядок, оба написания и русский перевод каждой единицы.";

export class ShlokaDataIntegrityError extends Error {
  constructor() {
    super("Detailed shloka data violates its structural invariant");
    this.name = "ShlokaDataIntegrityError";
  }
}

export interface LibraryShlokaDetails {
  code: string;
  displayTitle: string;
  sourceTitle: string;
  number: string;
  text: string;
  padas: string[];
  padaUnits: ApiTypes.ShlokaPadaDto[];
  fullTranslation?: string;
}

export interface LibraryShlokaForReading extends ApiTypes.LibraryShlokaDto {
  getPadaUnits(): ApiTypes.ShlokaPadaDto[];
}

interface CachedAdminCatalog {
  freshUntil: number;
  value: ApiTypes.AdminCatalogDto;
}

interface CachedLibraryShlokas {
  freshUntil: number;
  staleUntil: number;
  value: readonly ShlokaRecord[];
}

@Injectable()
export class CatalogService {
  private adminCatalogCache: CachedAdminCatalog | undefined;
  private libraryShlokasCache: CachedLibraryShlokas | undefined;
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    @Inject(CATALOG_REPOSITORY)
    private readonly catalog: CatalogRepository,
  ) {}

  async createSource(request: ApiTypes.CreateSourceRequest): Promise<
    | { status: 201; body: ApiTypes.SourceOptionDto }
    | { status: 400; body: ApiTypes.ApiError }
    | { status: 409; body: ApiTypes.ApiError }
  > {
    const normalized = normalizeSourceRequest(request);
    const details = validateSourceRequest(normalized);

    if (details.length > 0) {
      return { status: 400, body: validationError(details) };
    }

    try {
      const source = await this.catalog.createSource({
        code: normalized.code,
        title: normalized.title,
        ...(normalized.description ? { description: normalized.description } : {}),
        structureType: normalized.structureType,
        chapters: normalized.chapters,
        parts: normalized.parts,
      });
      this.clearCatalogCaches();
      return { status: 201, body: toSourceOption(source) };
    } catch (error) {
      if (error instanceof CatalogConflictError) {
        return { status: 409, body: conflictError("Код источника уже используется") };
      }
      throw error;
    }
  }

  async getSourceOptions(): Promise<ApiTypes.AdminSourceOptionsDto> {
    return {
      sources: (await this.catalog.listSources()).map(toSourceOption),
    };
  }

  async getAdminCatalog(): Promise<ApiTypes.AdminCatalogDto> {
    const now = Date.now();
    if (this.adminCatalogCache && this.adminCatalogCache.freshUntil > now) {
      return this.adminCatalogCache.value;
    }

    const [sources, shlokas] = await Promise.all([
      this.catalog.listSources(),
      this.catalog.listLibraryShlokas(),
    ]);
    const sortedShlokas = shlokas.sort(compareShlokas);
    const catalog = {
      sources: sources.map((source) => ({
        ...toAdminSource(source),
        shlokas: sortedShlokas
          .filter((shloka) => shloka.sourceCode === source.code)
          .map(toAdminCatalogShloka),
      })),
    };

    this.setAdminCatalogCache(catalog);
    return catalog;
  }

  async getAdminSource(
    sourceCode: string,
  ): Promise<{ status: 200; body: ApiTypes.AdminSourceDto } | { status: 404; body: ApiTypes.ApiError }> {
    const source = await this.catalog.getSource(sourceCode);
    if (!source) {
      return { status: 404, body: notFoundError("Источник шлоки не найден") };
    }

    return { status: 200, body: toAdminSource(source) };
  }

  async updateSource(
    sourceCode: string,
    request: ApiTypes.UpdateSourceRequest,
  ): Promise<
    | { status: 200; body: ApiTypes.AdminSourceDto }
    | { status: 400; body: ApiTypes.ApiError }
    | { status: 404; body: ApiTypes.ApiError }
    | { status: 409; body: ApiTypes.ApiError }
  > {
    const source = await this.catalog.getSource(sourceCode);
    if (!source) {
      return { status: 404, body: notFoundError("Источник шлоки не найден") };
    }

    const normalized = normalizeUpdateSourceRequest(request, source);
    const details = validateUpdateSourceRequest(normalized, source);
    if (details.length > 0) {
      return { status: 400, body: validationError(details) };
    }

    try {
      const updated = await this.catalog.updateSource({
        code: source.code,
        title: normalized.title,
        ...(normalized.description ? { description: normalized.description } : {}),
        chapters: normalized.chapters ?? source.chapters,
        parts: normalized.parts ?? source.parts,
      });
      this.clearCatalogCaches();
      return { status: 200, body: toAdminSource(updated) };
    } catch (error) {
      if (error instanceof CatalogConflictError) {
        return { status: 409, body: conflictError("Коды или порядок структуры источника уже используются") };
      }
      throw error;
    }
  }

  async createShloka(request: ApiTypes.CreateShlokaRequest): Promise<
    | { status: 201; body: ApiTypes.LibraryShlokaDto }
    | { status: 400; body: ApiTypes.ApiError }
    | { status: 409; body: ApiTypes.ApiError }
  > {
    if (
      !isOptionalShlokaText(request?.sourceCode) ||
      !isOptionalShlokaText(request?.partCode) ||
      !isOptionalShlokaText(request?.chapterCode) ||
      !isOptionalShlokaText(request?.number)
    ) {
      return { status: 400, body: validationError(["Проверьте ссылку на шлоку"]) };
    }
    if (!isOptionalShlokaText(request?.fullTranslation)) {
      return { status: 400, body: validationError(["Проверьте полный перевод шлоки"]) };
    }
    const normalized = normalizeShlokaRequest(request);
    const requiredDetails: string[] = [];
    requireText(normalized.sourceCode, "Выберите источник шлоки", requiredDetails);
    requireText(normalized.number, "Номер шлоки обязателен", requiredDetails);
    const padaUnits = parseSavedPadaUnits(request?.padaUnits);
    if (!padaUnits) {
      requiredDetails.push(shlokaPadasRequiredMessage);
    }
    if (requiredDetails.length > 0 || !padaUnits) {
      return { status: 400, body: validationError(requiredDetails) };
    }

    const source = await this.catalog.getSource(normalized.sourceCode);
    const details = validateShlokaRequest(normalized, source);

    if (details.length > 0 || !source) {
      return { status: 400, body: validationError(details.length > 0 ? details : ["Источник шлоки обязателен"]) };
    }

    const reference = buildReference(source, normalized);

    try {
      const part = normalized.partCode
        ? source.parts.find((candidate) => candidate.code === normalized.partCode)
        : undefined;
      const chapter = normalized.chapterCode
        ? (part?.chapters ?? source.chapters).find((candidate) => candidate.code === normalized.chapterCode)
        : undefined;
      const shloka = await this.catalog.createShloka({
        code: reference.code,
        displayTitle: reference.displayTitle,
        sourceCode: normalized.sourceCode,
        sourceTitle: source.title,
        ...(normalized.partCode ? { partCode: normalized.partCode } : {}),
        ...(normalized.chapterCode ? { chapterCode: normalized.chapterCode } : {}),
        number: normalized.number,
        referenceKey: reference.referenceKey,
        padaUnits,
        ...(normalized.fullTranslation ? { fullTranslation: normalized.fullTranslation } : {}),
        sortPartOrder: part?.order ?? 0,
        sortChapterOrder: chapter?.order ?? 0,
      });

      this.clearCatalogCaches();
      return { status: 201, body: toLibraryShloka(shloka) };
    } catch (error) {
      if (error instanceof CatalogConflictError) {
        return { status: 409, body: conflictError("Шлока с такой ссылкой уже существует") };
      }
      throw error;
    }
  }

  async listLibraryShlokas(transliteration: ApiTypes.Transliteration = "ru"): Promise<ApiTypes.LibraryShlokaDto[]> {
    const shlokas = await this.listLibraryShlokaRecords();
    return shlokas.map((shloka) => toLibraryShloka(shloka, transliteration));
  }

  async listLibraryShlokasForReading(transliteration: ApiTypes.Transliteration = "ru"): Promise<LibraryShlokaForReading[]> {
    const shlokas = await this.listLibraryShlokaRecords();
    return shlokas.map((shloka) => ({
      ...toLibraryShloka(shloka, transliteration),
      getPadaUnits: () => toDetailedPadaUnits(shloka.padaUnits, transliteration),
    }));
  }

  private async listLibraryShlokaRecords(): Promise<readonly ShlokaRecord[]> {
    const now = Date.now();
    if (this.libraryShlokasCache && this.libraryShlokasCache.freshUntil > now) {
      return this.libraryShlokasCache.value;
    }

    try {
      const shlokas = await this.catalog.listLibraryShlokas();
      const libraryShlokas = shlokas.sort(compareShlokas);
      this.setLibraryShlokasCache(libraryShlokas);
      return libraryShlokas;
    } catch (error) {
      if (
        this.libraryShlokasCache &&
        this.libraryShlokasCache.staleUntil > Date.now() &&
        error instanceof DatabaseUnavailableError
      ) {
        this.warnPublicStaleFallback(error);
        return this.libraryShlokasCache.value;
      }

      throw error;
    }
  }

  async getLibraryShloka(
    shlokaCode: string,
    transliteration: ApiTypes.Transliteration = "ru",
  ): Promise<ApiTypes.LibraryShlokaDto | undefined> {
    const now = Date.now();
    const cachedShloka = this.libraryShlokasCache?.value.find((candidate) => candidate.code === shlokaCode);
    if (cachedShloka && this.libraryShlokasCache && this.libraryShlokasCache.freshUntil > now) {
      return toLibraryShloka(cachedShloka, transliteration);
    }

    try {
      const shloka = await this.catalog.getShloka(shlokaCode);
      return shloka ? toLibraryShloka(shloka, transliteration) : undefined;
    } catch (error) {
      if (
        cachedShloka &&
        this.libraryShlokasCache &&
        this.libraryShlokasCache.staleUntil > Date.now() &&
        error instanceof DatabaseUnavailableError
      ) {
        this.warnPublicStaleFallback(error);
        return toLibraryShloka(cachedShloka, transliteration);
      }

      throw error;
    }
  }

  async getLibraryShlokaDetails(
    shlokaCode: string,
    transliteration: ApiTypes.Transliteration = "ru",
  ): Promise<LibraryShlokaDetails | undefined> {
    const shloka = await this.catalog.getShloka(shlokaCode);
    if (!shloka) {
      return undefined;
    }
    if (!hasValidDetailedShlokaStructure(shloka)) {
      throw new ShlokaDataIntegrityError();
    }

    const padas = transliteration === "en"
      ? derivePadasFromUnits(shloka.padaUnits, transliteration)
      : [...shloka.padas];

    return {
      code: shloka.code,
      displayTitle: shloka.displayTitle,
      sourceTitle: shloka.sourceTitle,
      number: shloka.number,
      text: deriveTextFromPadas(padas),
      padas,
      padaUnits: toDetailedPadaUnits(shloka.padaUnits, transliteration),
      ...(shloka.fullTranslation ? { fullTranslation: shloka.fullTranslation } : {}),
    };
  }

  async getAdminShloka(
    shlokaCode: string,
  ): Promise<{ status: 200; body: ApiTypes.AdminShlokaDto } | { status: 404; body: ApiTypes.ApiError }> {
    const shloka = await this.catalog.getShloka(shlokaCode);
    if (!shloka) {
      return { status: 404, body: notFoundError("Шлока не найдена") };
    }

    const source = await this.catalog.getSource(shloka.sourceCode);
    if (!source) {
      return { status: 404, body: notFoundError("Источник шлоки не найден") };
    }

    return { status: 200, body: toAdminShloka(shloka, source) };
  }

  async updateShloka(
    shlokaCode: string,
    request: ApiTypes.UpdateShlokaRequest,
  ): Promise<
    | { status: 200; body: ApiTypes.AdminShlokaDto }
    | { status: 400; body: ApiTypes.ApiError }
    | { status: 404; body: ApiTypes.ApiError }
  > {
    if (!isOptionalShlokaText(request?.fullTranslation)) {
      return { status: 400, body: validationError(["Проверьте полный перевод шлоки"]) };
    }
    const padaUnits = parseSavedPadaUnits(request?.padaUnits);
    if (!padaUnits) {
      return { status: 400, body: validationError([shlokaPadasRequiredMessage]) };
    }

    const shloka = await this.catalog.getShloka(shlokaCode);
    if (!shloka) {
      return { status: 404, body: notFoundError("Шлока не найдена") };
    }

    const source = await this.catalog.getSource(shloka.sourceCode);
    if (!source) {
      return { status: 404, body: notFoundError("Источник шлоки не найден") };
    }

    const fullTranslation = optionalText(request.fullTranslation);
    const updated = await this.catalog.updateShloka({
      code: shloka.code,
      padaUnits,
      ...(fullTranslation ? { fullTranslation } : {}),
    });
    this.clearCatalogCaches();

    return { status: 200, body: toAdminShloka(updated, source) };
  }

  private setAdminCatalogCache(value: ApiTypes.AdminCatalogDto): void {
    const now = Date.now();
    this.adminCatalogCache = {
      freshUntil: now + catalogCacheFreshTtlMs,
      value,
    };
  }

  private setLibraryShlokasCache(value: readonly ShlokaRecord[]): void {
    const now = Date.now();
    this.libraryShlokasCache = {
      freshUntil: now + catalogCacheFreshTtlMs,
      staleUntil: now + catalogCacheStaleTtlMs,
      value,
    };
  }

  private clearCatalogCaches(): void {
    this.clearAdminCatalogCache();
    this.clearLibraryShlokasCache();
  }

  private clearAdminCatalogCache(): void {
    this.adminCatalogCache = undefined;
  }

  private clearLibraryShlokasCache(): void {
    this.libraryShlokasCache = undefined;
  }

  private warnPublicStaleFallback(error: DatabaseUnavailableError): void {
    this.logger.warn(JSON.stringify({
      category: error.category,
      event: "catalog_public_stale_fallback",
      level: "warn",
    }));
  }
}

function normalizeSourceRequest(request: ApiTypes.CreateSourceRequest) {
  const structureType = request.structureType;

  return {
    code: normalizeCode(request.code),
    title: normalizeText(request.title),
    description: optionalText(request.description),
    structureType,
    chapters:
      structureType === "chapters"
        ? normalizeChapters(request.chapters ?? [])
        : [],
    parts:
      structureType === "parts"
        ? (request.parts ?? []).map((part) => ({
            code: normalizeLocationCode(part.code),
            title: normalizeText(part.title),
            order: normalizeOrder(part.order),
            chapters: normalizeChapters(part.chapters),
          }))
        : [],
  };
}

type ShlokaReferenceRequest = Omit<ApiTypes.CreateShlokaRequest, "padaUnits">;

function isOptionalShlokaText(value: unknown): boolean {
  return value === undefined || (typeof value === "string" && !value.includes("\0"));
}

function normalizeShlokaRequest(request: ApiTypes.CreateShlokaRequest): ShlokaReferenceRequest {
  const partCode = optionalLocationCode(request?.partCode);
  const chapterCode = optionalLocationCode(request?.chapterCode);
  const fullTranslation = optionalText(request?.fullTranslation);

  return {
    sourceCode: normalizeCode(request?.sourceCode),
    ...(partCode ? { partCode } : {}),
    ...(chapterCode ? { chapterCode } : {}),
    number: normalizeText(request?.number),
    ...(fullTranslation ? { fullTranslation } : {}),
  };
}

function normalizeUpdateSourceRequest(request: ApiTypes.UpdateSourceRequest, source: SourceRecord) {
  const description = optionalText(request.description);

  return {
    title: normalizeText(request.title),
    ...(description ? { description } : {}),
    chapters:
      request.chapters === undefined
        ? undefined
        : normalizeChapters(request.chapters),
    parts:
      request.parts === undefined
        ? undefined
        : request.parts.map((part) => ({
            code: normalizeLocationCode(part.code),
            title: normalizeText(part.title),
            order: normalizeOrder(part.order),
            chapters: normalizeChapters(part.chapters),
          })),
    structureType: source.structureType,
  };
}

function normalizeChapters(chapters: ApiTypes.CreateSourceChapterRequest[]): SourceChapterRecord[] {
  return chapters.map((chapter) => ({
    code: normalizeLocationCode(chapter.code),
    title: normalizeText(chapter.title),
    order: normalizeOrder(chapter.order),
  }));
}

function validateSourceRequest(request: ReturnType<typeof normalizeSourceRequest>): string[] {
  const details: string[] = [];

  validateCode(request.code, "Код источника", details);
  requireText(request.title, "Название источника обязательно", details);

  if (request.structureType === "none") {
    return details;
  }

  if (request.structureType === "chapters") {
    validateChapters(request.chapters, details);
    return details;
  }

  if (request.parts.length === 0) {
    details.push("Добавьте хотя бы одну часть");
  }

  validateUniqueCodes(request.parts, "Коды частей должны быть уникальны", details);
  validateUniqueOrders(request.parts, "Порядок частей должен быть уникален", details);

  for (const part of request.parts) {
    validateLocationCode(part.code, "Код части", details);
    requireText(part.title, "Название части обязательно", details);
    if (part.chapters.length === 0) {
      details.push("В каждой части должна быть хотя бы одна глава");
    }
    validateChapters(part.chapters, details);
  }

  return details;
}

function validateUpdateSourceRequest(
  request: ReturnType<typeof normalizeUpdateSourceRequest>,
  source: SourceRecord,
): string[] {
  const details: string[] = [];

  requireText(request.title, "Название источника обязательно", details);

  if (source.structureType === "none") {
    if ((request.chapters?.length ?? 0) > 0 || (request.parts?.length ?? 0) > 0) {
      details.push("Для источника без глав нельзя добавить части или главы");
    }
    return details;
  }

  if (source.structureType === "chapters") {
    if ((request.parts?.length ?? 0) > 0) {
      details.push("Для источника с главами нельзя добавить части");
    }
    if (request.chapters) {
      validateEditableChapters(source.chapters, request.chapters, details);
    }
    return details;
  }

  if ((request.chapters?.length ?? 0) > 0) {
    details.push("Для источника с частями главы должны находиться внутри частей");
  }

  if (request.parts) {
    validateEditableParts(source.parts, request.parts, details);
  }

  return details;
}

function validateEditableParts(
  existingParts: SourcePartRecord[],
  nextParts: SourcePartRecord[],
  details: string[],
): void {
  if (nextParts.length === 0 && existingParts.length > 0) {
    details.push("Нельзя удалять существующие части");
  }

  validateUniqueCodes(nextParts, "Коды частей должны быть уникальны", details);
  validateUniqueOrders(nextParts, "Порядок частей должен быть уникален", details);

  for (const existingPart of existingParts) {
    const nextPart = nextParts.find((part) => part.code === existingPart.code);
    if (!nextPart) {
      details.push("Нельзя удалять существующие части");
      continue;
    }
    if (nextPart.order !== existingPart.order) {
      details.push("Нельзя менять порядок существующих частей");
    }
  }

  for (const part of nextParts) {
    validateLocationCode(part.code, "Код части", details);
    requireText(part.title, "Название части обязательно", details);
    if (part.chapters.length === 0) {
      details.push("В каждой части должна быть хотя бы одна глава");
    }
    const existingPart = existingParts.find((candidate) => candidate.code === part.code);
    validateEditableChapters(existingPart?.chapters ?? [], part.chapters, details);
  }
}

function validateEditableChapters(
  existingChapters: SourceChapterRecord[],
  nextChapters: SourceChapterRecord[],
  details: string[],
): void {
  validateChapters(nextChapters, details);

  for (const existingChapter of existingChapters) {
    const nextChapter = nextChapters.find((chapter) => chapter.code === existingChapter.code);
    if (!nextChapter) {
      details.push("Нельзя удалять существующие главы");
      continue;
    }
    if (nextChapter.order !== existingChapter.order) {
      details.push("Нельзя менять порядок существующих глав");
    }
  }
}

function validateChapters(chapters: SourceChapterRecord[], details: string[]): void {
  if (chapters.length === 0) {
    details.push("Добавьте хотя бы одну главу");
  }

  validateUniqueCodes(chapters, "Коды глав должны быть уникальны", details);
  validateUniqueOrders(chapters, "Порядок глав должен быть уникален", details);

  for (const chapter of chapters) {
    validateLocationCode(chapter.code, "Код главы", details);
    requireText(chapter.title, "Название главы обязательно", details);
  }
}

function validateShlokaRequest(request: ShlokaReferenceRequest, source: SourceRecord | undefined): string[] {
  const details: string[] = [];

  if (!source) {
    details.push("Выберите источник шлоки");
    return details;
  }

  if (source.structureType === "none") {
    if (request.partCode || request.chapterCode) {
      details.push("Для источника без глав нельзя выбрать часть или главу");
    }
    return details;
  }

  if (source.structureType === "chapters") {
    if (!request.chapterCode) {
      details.push("Выберите главу");
    } else if (!source.chapters.some((chapter) => chapter.code === request.chapterCode)) {
      details.push("Выбранная глава не найдена");
    }
    if (request.partCode) {
      details.push("Для источника с главами нельзя выбрать часть");
    }
    return details;
  }

  const part = source.parts.find((candidate) => candidate.code === request.partCode);
  if (!part) {
    details.push("Выберите часть");
    return details;
  }

  if (!request.chapterCode) {
    details.push("Выберите главу");
  } else if (!part.chapters.some((chapter) => chapter.code === request.chapterCode)) {
    details.push("Выбранная глава не найдена в выбранной части");
  }

  return details;
}

function hasFourNonEmptyPadas(padas: unknown): padas is string[] {
  return Array.isArray(padas) &&
    padas.length === shlokaPadaCount &&
    padas.every((pada) => typeof pada === "string" && pada.trim().length > 0);
}

function buildReference(source: SourceRecord, request: ShlokaReferenceRequest) {
  const segments = [source.code];
  let partCode: string | undefined;
  let chapterCode: string | undefined;

  if (request.partCode) {
    const part = source.parts.find((candidate) => candidate.code === request.partCode);
    if (part) {
      segments.push(part.code);
      partCode = part.code;
    }
  }

  if (request.chapterCode) {
    const chapters = request.partCode
      ? source.parts.find((part) => part.code === request.partCode)?.chapters ?? []
      : source.chapters;
    const chapter = chapters.find((candidate) => candidate.code === request.chapterCode);
    if (chapter) {
      segments.push(chapter.code);
      chapterCode = chapter.code;
    }
  }

  const numberCode = normalizeCode(request.number);
  segments.push(numberCode);

  return {
    code: segments.join("-"),
    displayTitle: formatShlokaDisplayTitle({
      chapterCode,
      number: request.number,
      partCode,
      sourceTitle: source.title,
    }),
    referenceKey: segments.join("/"),
  };
}

function compareShlokas(left: ShlokaRecord, right: ShlokaRecord): number {
  return (
    left.sortSourceTitle.localeCompare(right.sortSourceTitle, "ru") ||
    left.sortPartOrder - right.sortPartOrder ||
    left.sortChapterOrder - right.sortChapterOrder ||
    compareShlokaNumber(left.number, right.number) ||
    left.code.localeCompare(right.code)
  );
}

function compareShlokaNumber(left: string, right: string): number {
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }
  return left.localeCompare(right, "ru", { numeric: true });
}

function toSourceOption(source: SourceRecord): ApiTypes.SourceOptionDto {
  return {
    code: source.code,
    title: source.title,
    structureType: source.structureType,
    chapters: source.chapters.map(toChapterOption),
    parts: source.parts.map((part) => ({
      code: part.code,
      title: part.title,
      order: part.order,
      chapters: part.chapters.map(toChapterOption),
    })),
  };
}

function toAdminSource(source: SourceRecord): ApiTypes.AdminSourceDto {
  return {
    ...toSourceOption(source),
    ...(source.description ? { description: source.description } : {}),
  };
}

function toChapterOption(chapter: SourceChapterRecord): ApiTypes.SourceChapterOptionDto {
  return {
    code: chapter.code,
    title: chapter.title,
    order: chapter.order,
  };
}

function toAdminCatalogShloka(shloka: ShlokaRecord): ApiTypes.AdminCatalogShlokaDto {
  return {
    code: shloka.code,
    ...(shloka.partCode ? { partCode: shloka.partCode } : {}),
    ...(shloka.chapterCode ? { chapterCode: shloka.chapterCode } : {}),
    number: shloka.number,
    text: shloka.text,
    ...(shloka.fullTranslation ? { fullTranslation: shloka.fullTranslation } : {}),
  };
}

function toLibraryShloka(
  shloka: ShlokaRecord,
  transliteration: ApiTypes.Transliteration = "ru",
): ApiTypes.LibraryShlokaDto {
  return {
    code: shloka.code,
    displayTitle: shloka.displayTitle,
    sourceTitle: shloka.sourceTitle,
    number: shloka.number,
    text: transliteration === "en"
      ? deriveTextFromPadas(derivePadasFromUnits(shloka.padaUnits, transliteration))
      : shloka.text,
    personalStatus: "available",
    ...(shloka.fullTranslation ? { fullTranslation: shloka.fullTranslation } : {}),
  };
}

function hasValidDetailedShlokaStructure(shloka: ShlokaRecord): boolean {
  return hasFourNonEmptyPadas(shloka.padas) &&
    shloka.text === shloka.padas.join("\n") &&
    hasValidPadaUnits(shloka.padaUnits);
}

function hasValidPadaUnits(padaUnits: readonly ShlokaPadaRecord[]): boolean {
  if (padaUnits.length !== shlokaPadaCount) {
    return false;
  }
  return padaUnits.every((pada, padaIndex) =>
    pada.position === padaIndex + 1 &&
    pada.units.length > 0 &&
    pada.units.every((unit, unitIndex) =>
      unit.position === unitIndex + 1 &&
      unit.spellingRu.trim().length > 0 &&
      unit.spellingEn.trim().length > 0,
    ),
  );
}

function toAdminShloka(shloka: ShlokaRecord, source: SourceRecord): ApiTypes.AdminShlokaDto {
  const part = shloka.partCode
    ? source.parts.find((candidate) => candidate.code === shloka.partCode)
    : undefined;
  const chapter = shloka.chapterCode
    ? (part?.chapters ?? source.chapters).find((candidate) => candidate.code === shloka.chapterCode)
    : undefined;

  return {
    code: shloka.code,
    sourceCode: shloka.sourceCode,
    sourceTitle: source.title,
    ...(part ? { partCode: part.code, partTitle: part.title } : {}),
    ...(chapter ? { chapterCode: chapter.code, chapterTitle: chapter.title } : {}),
    number: shloka.number,
    text: shloka.text,
    padas: [...shloka.padas],
    padaUnits: toAdminPadaUnits(shloka.padaUnits),
    ...(shloka.fullTranslation ? { fullTranslation: shloka.fullTranslation } : {}),
  };
}

function toDetailedPadaUnits(
  padaUnits: readonly ShlokaPadaRecord[],
  transliteration: ApiTypes.Transliteration,
): ApiTypes.ShlokaPadaDto[] {
  return [...padaUnits]
    .sort((left, right) => left.position - right.position)
    .map((pada) => ({
      position: pada.position,
      leadingSeparator: pada.leadingSeparator,
      units: [...pada.units]
        .sort((left, right) => left.position - right.position)
        .map((unit) => ({
          position: unit.position,
          separator: unit.separator,
          writing: transliteration === "en" ? unit.spellingEn : unit.spellingRu,
          ...(unit.translationRu !== undefined ? { translation: unit.translationRu } : {}),
        })),
    }));
}

function toAdminPadaUnits(padaUnits: readonly ShlokaPadaRecord[]): ApiTypes.AdminShlokaPadaDto[] {
  return [...padaUnits]
    .sort((left, right) => left.position - right.position)
    .map((pada) => ({
      position: pada.position,
      leadingSeparator: pada.leadingSeparator,
      units: [...pada.units]
        .sort((left, right) => left.position - right.position)
        .map((unit) => ({
          position: unit.position,
          separator: unit.separator,
          transliterationRu: unit.spellingRu,
          transliterationEn: unit.spellingEn,
          ...(unit.translationRu !== undefined ? { translationRu: unit.translationRu } : {}),
        })),
    }));
}

function normalizeCode(value: string | undefined): string {
  return normalizeText(value)
    .toLowerCase()
    .replaceAll(".", "-")
    .replaceAll("/", "-")
    .replaceAll(" ", "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function normalizeLocationCode(value: string | undefined): string {
  return normalizeText(value);
}

function optionalLocationCode(value: string | undefined): string | undefined {
  const normalized = normalizeLocationCode(value);
  return normalized || undefined;
}

function normalizeText(value: string | undefined): string {
  return (value ?? "").trim();
}

function optionalText(value: string | undefined): string | undefined {
  const normalized = normalizeText(value);
  return normalized || undefined;
}

function normalizeOrder(order: number): number {
  return Number.isInteger(order) ? order : 0;
}

function validateCode(code: string, label: string, details: string[]): void {
  if (!code) {
    details.push(`${label} обязателен`);
    return;
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code)) {
    details.push(`${label} должен содержать только латинские буквы, цифры и дефисы`);
  }
}

function validateLocationCode(code: string, label: string, details: string[]): void {
  if (!code) {
    details.push(`${label} обязателен`);
    return;
  }

  if (!/^\d+$/u.test(code)) {
    details.push(`${label} должен содержать только цифры`);
  }
}

function requireText(value: string | undefined, message: string, details: string[]): void {
  if (!value) {
    details.push(message);
  }
}

function validateUniqueCodes(items: Array<{ code: string }>, message: string, details: string[]): void {
  if (new Set(items.map((item) => item.code)).size !== items.length) {
    details.push(message);
  }
}

function validateUniqueOrders(items: Array<{ order: number }>, message: string, details: string[]): void {
  if (new Set(items.map((item) => item.order)).size !== items.length) {
    details.push(message);
  }
}

function conflictError(message: string): ApiTypes.ApiError {
  return {
    code: "VALIDATION_ERROR",
    message,
  };
}
