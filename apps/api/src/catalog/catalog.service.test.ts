import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Logger } from "@nestjs/common";
import type { ApiTypes } from "@sanskrit-shloka-learning/api-contract";

import { DatabaseUnavailableError } from "../database/database.service.js";
import {
  type CatalogRepository,
  type CreateShlokaRecordInput,
  type CreateSourceRecordInput,
  type ShlokaRecord,
  type SourceRecord,
  type UpdateShlokaRecordInput,
  type UpdateSourceRecordInput,
} from "./catalog.repository.js";
import { CatalogService, ShlokaDataIntegrityError } from "./catalog.service.js";
import { buildPadaUnitsFromPadas } from "./shloka-units.js";

describe("CatalogService", () => {
  test("loads admin catalog sources and shlokas concurrently", async () => {
    const repository = new DeferredCatalogRepository();
    const service = new CatalogService(repository);

    const catalogPromise = service.getAdminCatalog();

    assert.deepEqual(repository.calls, ["listSources", "listLibraryShlokas"]);

    repository.sources.resolve([sourceRecord]);
    repository.shlokas.resolve([shlokaRecord]);

    assert.deepEqual(await catalogPromise, {
      sources: [
        {
          chapters: [{ code: "chapter-1", order: 1, title: "Chapter 1" }],
          code: "gita",
          description: "Source description",
          parts: [],
          shlokas: [
            {
              chapterCode: "chapter-1",
              code: "gita-chapter-1-1",
              number: "1",
              text: "first pada",
            },
          ],
          structureType: "chapters",
          title: "Gita",
        },
      ],
    });

    assert.deepEqual(await service.getAdminCatalog(), {
      sources: [
        {
          chapters: [{ code: "chapter-1", order: 1, title: "Chapter 1" }],
          code: "gita",
          description: "Source description",
          parts: [],
          shlokas: [
            {
              chapterCode: "chapter-1",
              code: "gita-chapter-1-1",
              number: "1",
              text: "first pada",
            },
          ],
          structureType: "chapters",
          title: "Gita",
        },
      ],
    });
    assert.deepEqual(repository.calls, ["listSources", "listLibraryShlokas"]);
  });

  test("fails closed for expired admin catalog data when database refresh fails", async () => {
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    assert.deepEqual(await service.getAdminCatalog(), {
      sources: [
        {
          chapters: [{ code: "chapter-1", order: 1, title: "Chapter 1" }],
          code: "gita",
          description: "Source description",
          parts: [],
          shlokas: [
            {
              chapterCode: "chapter-1",
              code: "gita-chapter-1-1",
              number: "1",
              text: "first pada",
            },
          ],
          structureType: "chapters",
          title: "Gita",
        },
      ],
    });

    const cached = adminCatalogCache(service);
    assert.ok(cached);
    cached.freshUntil = Date.now() - 1;
    const databaseError = new DatabaseUnavailableError();
    repository.listSourcesResult = Promise.reject(databaseError);
    repository.listLibraryShlokasResult = Promise.reject(databaseError);

    await assert.rejects(service.getAdminCatalog(), (error) => error === databaseError);
    assert.equal(repository.sourceReads, 2);
    assert.equal(repository.shlokaReads, 2);
  });

  test("uses cached library shlokas for fresh public library reads", async () => {
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    assert.deepEqual(await service.listLibraryShlokas(), [
      {
        code: "gita-chapter-1-1",
        displayTitle: "Gita, Chapter 1 1",
        number: "1",
        personalStatus: "available",
        sourceTitle: "Gita",
        text: "first pada",
      },
    ]);
    assert.deepEqual(await service.listLibraryShlokas(), [
      {
        code: "gita-chapter-1-1",
        displayTitle: "Gita, Chapter 1 1",
        number: "1",
        personalStatus: "available",
        sourceTitle: "Gita",
        text: "first pada",
      },
    ]);

    assert.equal(repository.shlokaReads, 1);
  });

  test("uses stale cached library shlokas when refresh fails with a transient error", async (t) => {
    const warn = t.mock.method(Logger.prototype, "warn", () => undefined);
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    const originalShlokas = await service.listLibraryShlokas();
    const cached = libraryShlokasCache(service);
    assert.ok(cached);
    cached.freshUntil = Date.now() - 1;
    cached.staleUntil = Date.now() + 60_000;
    repository.listLibraryShlokasResult = Promise.reject(new DatabaseUnavailableError());

    assert.deepEqual(await service.listLibraryShlokas(), originalShlokas);
    assert.equal(repository.shlokaReads, 2);
    assert.equal(warn.mock.calls.length, 1);
    const warning = warn.mock.calls[0]?.arguments[0];
    assert.equal(typeof warning, "string");
    assert.deepEqual(JSON.parse(warning), {
      category: "transient_connection",
      event: "catalog_public_stale_fallback",
      level: "warn",
    });
  });

  test("uses cached library shloka for item lookups while cache is fresh", async () => {
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    await service.listLibraryShlokas();
    repository.getShlokaError = new Error("Query read timeout");

    assert.deepEqual(await service.getLibraryShloka("gita-chapter-1-1"), {
      code: "gita-chapter-1-1",
      displayTitle: "Gita, Chapter 1 1",
      number: "1",
      personalStatus: "available",
      sourceTitle: "Gita",
      text: "first pada",
    });
    assert.equal(repository.shlokaRecordReads, 0);
  });

  test("returns the detailed shloka with four padas in canonical order", async () => {
    const repository = new ConfigurableCatalogRepository();
    repository.getShlokaResult = Promise.resolve(validDetailedShlokaRecord);
    const service = new CatalogService(repository);

    assert.deepEqual(await service.getLibraryShlokaDetails("gita-chapter-1-1"), {
      code: "gita-chapter-1-1",
      displayTitle: "Gita, Chapter 1 1",
      number: "1",
      padas: ["first pada", "second pada", "third pada", "fourth pada"],
      padaUnits: [
        {
          position: 1,
          leadingSeparator: "",
          units: [
            { position: 1, separator: " ", writing: "first" },
            { position: 2, separator: "", writing: "pada" },
          ],
        },
        {
          position: 2,
          leadingSeparator: "",
          units: [
            { position: 1, separator: " ", writing: "second" },
            { position: 2, separator: "", writing: "pada" },
          ],
        },
        {
          position: 3,
          leadingSeparator: "",
          units: [
            { position: 1, separator: " ", writing: "third" },
            { position: 2, separator: "", writing: "pada" },
          ],
        },
        {
          position: 4,
          leadingSeparator: "",
          units: [
            { position: 1, separator: " ", writing: "fourth" },
            { position: 2, separator: "", writing: "pada" },
          ],
        },
      ],
      sourceTitle: "Gita",
      text: "first pada\nsecond pada\nthird pada\nfourth pada",
    });
  });

  test("returns selected writing and optional translation in reading data and both spellings in admin reads", async () => {
    const repository = new ConfigurableCatalogRepository();
    const padaUnits = buildPadaUnitsFromPadas([
      "сарва-лока чаива",
      "пада два",
      "пада три",
      "пада четыре",
    ]);
    const firstPada = padaUnits[0];
    assert.ok(firstPada);
    const firstUnit = firstPada.units[0];
    assert.ok(firstUnit);
    firstUnit.spellingEn = "sarva-loka-manual";
    firstUnit.translationRu = "все миры";
    const record = {
      ...validDetailedShlokaRecord,
      text: "сарва-лока чаива\nпада два\nпада три\nпада четыре",
      padas: ["сарва-лока чаива", "пада два", "пада три", "пада четыре"],
      padaUnits,
    } satisfies ShlokaRecord;
    repository.getShlokaResult = Promise.resolve(record);
    repository.listLibraryShlokasResult = Promise.resolve([record]);
    const service = new CatalogService(repository);

    const details = await service.getLibraryShlokaDetails("gita-chapter-1-1");
    assert.equal(details?.padaUnits[0]?.units[0]?.writing, "сарва-лока");
    assert.equal(details?.padaUnits[0]?.units[0]?.translation, "все миры");
    assert.equal("translation" in (details?.padaUnits[0]?.units[1] ?? {}), false);
    const [reviewItem] = await service.listLibraryShlokasForReading();
    assert.deepEqual(reviewItem?.getPadaUnits(), details?.padaUnits);

    const admin = await service.getAdminShloka("gita-chapter-1-1");
    assert.equal(admin.status, 200);
    assert.equal(admin.body.padaUnits[0]?.units[0]?.transliterationRu, "сарва-лока");
    assert.equal(admin.body.padaUnits[0]?.units[0]?.transliterationEn, "sarva-loka-manual");
    assert.equal(admin.body.padaUnits[0]?.units[0]?.translationRu, "все миры");
    assert.equal("translationRu" in (admin.body.padaUnits[0]?.units[1] ?? {}), false);
  });

  test("rejects a legacy update without overwriting either translation", async () => {
    const repository = new ConfigurableCatalogRepository();
    const padaUnits = buildPadaUnitsFromPadas([
      "сарва-лока чаива",
      "пада два",
      "пада три",
      "пада четыре",
    ]);
    const firstPada = padaUnits[0];
    assert.ok(firstPada);
    const firstUnit = firstPada.units[0];
    assert.ok(firstUnit);
    firstUnit.spellingEn = "sarva-loka-manual";
    firstUnit.translationRu = "все миры";
    const record = {
      ...validDetailedShlokaRecord,
      text: "сарва-лока чаива\nпада два\nпада три\nпада четыре",
      padas: ["сарва-лока чаива", "пада два", "пада три", "пада четыре"],
      padaUnits,
      fullTranslation: "Сохранённый полный перевод",
    } satisfies ShlokaRecord;
    repository.getShlokaResult = Promise.resolve(record);
    repository.updateShlokaResult = Promise.resolve(record);
    const service = new CatalogService(repository);

    const updated = await service.updateShloka("gita-chapter-1-1", {
      padas: record.padas,
      fullTranslation: "Новый полный перевод",
    } as unknown as ApiTypes.UpdateShlokaRequest);

    assert.equal(updated.status, 400);
    assert.equal(repository.updateShlokaInput, undefined);
    const saved = await service.getAdminShloka(record.code);
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.padas, record.padas);
    assert.equal(saved.body.fullTranslation, "Сохранённый полный перевод");
    assert.equal(saved.body.padaUnits[0]?.units[0]?.transliterationEn, "sarva-loka-manual");
    assert.equal(saved.body.padaUnits[0]?.units[0]?.translationRu, "все миры");
  });

  test("rejects structurally invalid detailed shlokas", async () => {
    const invalidRecords = [
      { padas: ["first pada", "second pada", "third pada"] },
      { padas: ["first pada", " ", "third pada", "fourth pada"] },
      { padas: ["first pada", "second pada", "third pada", "fourth pada", "fifth pada"] },
      { text: "stored text does not match the padas" },
    ];

    for (const overrides of invalidRecords) {
      const repository = new ConfigurableCatalogRepository();
      repository.getShlokaResult = Promise.resolve({
        ...validDetailedShlokaRecord,
        ...overrides,
      });
      const service = new CatalogService(repository);

      await assert.rejects(
        service.getLibraryShlokaDetails("gita-chapter-1-1"),
        ShlokaDataIntegrityError,
      );
    }
  });

  test("rejects incomplete shloka padas before catalog reads", async () => {
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    const created = await service.createShloka({
      sourceCode: "gita",
      chapterCode: "chapter-1",
      number: "1",
      padaUnits: validShlokaWritePadas().map((pada, index) => index === 1 ? { ...pada, units: [] } : pada),
    });
    const updated = await service.updateShloka("gita-chapter-1-1", {
      padaUnits: validShlokaWritePadas().slice(0, 3),
    });

    assert.equal(created.status, 400);
    assert.ok(created.body.details?.some((detail) => detail.startsWith("Заполните все четыре пады шлоки")));
    assert.equal(updated.status, 400);
    assert.ok(updated.body.details?.some((detail) => detail.startsWith("Заполните все четыре пады шлоки")));
    assert.equal(repository.sourceReads, 0);
    assert.equal(repository.sourceRecordReads, 0);
    assert.equal(repository.shlokaRecordReads, 0);
  });

  test("loads only the selected source when creating a shloka", async () => {
    const repository = new ConfigurableCatalogRepository();
    const service = new CatalogService(repository);

    const created = await service.createShloka({
      sourceCode: "gita",
      chapterCode: "chapter-1",
      number: "1",
      padaUnits: validShlokaWritePadas(),
    });

    assert.equal(created.status, 201);
    assert.equal(repository.sourceRecordReads, 1);
    assert.equal(repository.sourceReads, 0);
  });
});

function validShlokaWritePadas(): ApiTypes.SaveShlokaPadaRequest[] {
  return ["первая", "вторая", "третья", "четвёртая"].map((word, index) => ({
    position: index + 1,
    leadingSeparator: "",
    units: [{
      position: 1,
      separator: "",
      transliterationRu: word,
      transliterationEn: "pada",
      translationRu: "Перевод",
    }],
  }));
}

const sourceRecord = {
  chapters: [{ code: "chapter-1", order: 1, title: "Chapter 1" }],
  code: "gita",
  description: "Source description",
  parts: [],
  structureType: "chapters",
  title: "Gita",
} satisfies SourceRecord;

const shlokaRecord = {
  chapterCode: "chapter-1",
  code: "gita-chapter-1-1",
  displayTitle: "Gita, Chapter 1 1",
  number: "1",
  padas: ["first pada"],
  padaUnits: buildPadaUnitsFromPadas(["first pada"]),
  sortChapterOrder: 1,
  sortPartOrder: 0,
  sortSourceTitle: "Gita",
  sourceCode: "gita",
  sourceTitle: "Gita",
  text: "first pada",
} satisfies ShlokaRecord;

const validDetailedShlokaRecord = {
  ...shlokaRecord,
  padas: ["first pada", "second pada", "third pada", "fourth pada"],
  padaUnits: buildPadaUnitsFromPadas(["first pada", "second pada", "third pada", "fourth pada"]),
  text: "first pada\nsecond pada\nthird pada\nfourth pada",
} satisfies ShlokaRecord;

class DeferredCatalogRepository implements CatalogRepository {
  readonly calls: string[] = [];
  readonly sources = new Deferred<SourceRecord[]>();
  readonly shlokas = new Deferred<ShlokaRecord[]>();

  async createSource(_input: CreateSourceRecordInput): Promise<SourceRecord> {
    throw new Error("Not implemented");
  }

  async createShloka(_input: CreateShlokaRecordInput): Promise<ShlokaRecord> {
    throw new Error("Not implemented");
  }

  async getSource(_code: string): Promise<SourceRecord | undefined> {
    throw new Error("Not implemented");
  }

  async getShloka(_code: string): Promise<ShlokaRecord | undefined> {
    throw new Error("Not implemented");
  }

  async listSources(): Promise<SourceRecord[]> {
    this.calls.push("listSources");
    return this.sources.promise;
  }

  async listLibraryShlokas(): Promise<ShlokaRecord[]> {
    this.calls.push("listLibraryShlokas");
    return this.shlokas.promise;
  }

  async updateSource(_input: UpdateSourceRecordInput): Promise<SourceRecord> {
    throw new Error("Not implemented");
  }

  async updateShloka(_input: UpdateShlokaRecordInput): Promise<ShlokaRecord> {
    throw new Error("Not implemented");
  }
}

class ConfigurableCatalogRepository implements CatalogRepository {
  getShlokaError: Error | undefined;
  getShlokaResult: Promise<ShlokaRecord | undefined> = Promise.resolve(shlokaRecord);
  listLibraryShlokasResult: Promise<ShlokaRecord[]> = Promise.resolve([shlokaRecord]);
  listSourcesResult: Promise<SourceRecord[]> = Promise.resolve([sourceRecord]);
  updateShlokaInput: UpdateShlokaRecordInput | undefined;
  updateShlokaResult: Promise<ShlokaRecord> = Promise.resolve(shlokaRecord);
  shlokaReads = 0;
  shlokaRecordReads = 0;
  sourceRecordReads = 0;
  sourceReads = 0;

  async createSource(_input: CreateSourceRecordInput): Promise<SourceRecord> {
    throw new Error("Not implemented");
  }

  async createShloka(_input: CreateShlokaRecordInput): Promise<ShlokaRecord> {
    return shlokaRecord;
  }

  async getSource(_code: string): Promise<SourceRecord | undefined> {
    this.sourceRecordReads += 1;
    return sourceRecord;
  }

  async getShloka(_code: string): Promise<ShlokaRecord | undefined> {
    this.shlokaRecordReads += 1;
    if (this.getShlokaError) {
      throw this.getShlokaError;
    }
    return this.getShlokaResult;
  }

  async listSources(): Promise<SourceRecord[]> {
    this.sourceReads += 1;
    return this.listSourcesResult;
  }

  async listLibraryShlokas(): Promise<ShlokaRecord[]> {
    this.shlokaReads += 1;
    return this.listLibraryShlokasResult;
  }

  async updateSource(_input: UpdateSourceRecordInput): Promise<SourceRecord> {
    throw new Error("Not implemented");
  }

  async updateShloka(input: UpdateShlokaRecordInput): Promise<ShlokaRecord> {
    this.updateShlokaInput = input;
    return this.updateShlokaResult;
  }
}

class Deferred<T> {
  readonly promise: Promise<T>;
  reject!: (error: unknown) => void;
  resolve!: (value: T) => void;

  constructor() {
    this.promise = new Promise<T>((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
  }
}

function adminCatalogCache(service: CatalogService):
  | {
      freshUntil: number;
      value: {
        sources: unknown[];
      };
    }
  | undefined {
  return (service as unknown as {
    adminCatalogCache:
      | {
          freshUntil: number;
          value: {
            sources: unknown[];
          };
        }
      | undefined;
  }).adminCatalogCache;
}

function libraryShlokasCache(service: CatalogService):
  | {
      freshUntil: number;
      staleUntil: number;
      value: unknown[];
    }
  | undefined {
  return (service as unknown as {
    libraryShlokasCache:
      | {
          freshUntil: number;
          staleUntil: number;
          value: unknown[];
        }
      | undefined;
  }).libraryShlokasCache;
}
