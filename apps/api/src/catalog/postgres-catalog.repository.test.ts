import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type pg from "pg";

import type { DatabaseExecutor, DatabaseService } from "../database/database.service.js";
import { PostgresCatalogRepository } from "./postgres-catalog.repository.js";
import type { ShlokaPadaRecord } from "./shloka-units.js";
import { buildPadaUnitsFromPadas } from "./shloka-units.js";

describe("PostgresCatalogRepository", () => {
  test("runs catalog writes as single database statements", async () => {
    const database = new TransactionTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [
        { code: "chapter-1", title: "Chapter 1", order: 1 },
        { code: "chapter-2", title: "Chapter 2", order: 2 },
        { code: "chapter-3", title: "Chapter 3", order: 3 },
        { code: "chapter-4", title: "Chapter 4", order: 4 },
      ],
      parts: [],
    });
    await repository.createShloka({
      code: "gita-chapter-1-1",
      displayTitle: "Gita / Chapter 1 / 1",
      sourceCode: "gita",
      sourceTitle: "Gita",
      chapterCode: "chapter-1",
      number: "1",
      referenceKey: "gita:chapter-1:1",
      padaUnits: buildPadaUnitsFromPadas(["first pada", "second pada", "third pada", "fourth pada"]),
      sortPartOrder: 0,
      sortChapterOrder: 1,
    });

    assert.equal(database.transactionCount, 0);
    assert.equal(database.directQueries.length, 2);
    assert.ok(database.directQueries[0]?.includes("insert into shloka_sources"));
    assert.ok(database.directQueries[0]?.includes("insert into source_parts"));
    assert.ok(database.directQueries[0]?.includes("insert into source_chapters"));
    assert.ok(database.directQueries[1]?.includes("insert into shlokas"));
    assert.ok(database.directQueries[1]?.includes("insert into shloka_padas"));
    assert.ok(database.directQueries[1]?.includes("insert into shloka_units"));
  });

  test("updates catalog records and materialized shloka titles in one transaction", async () => {
    const database = new TransactionTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [{ code: "1", title: "Chapter 1", order: 1 }],
      parts: [],
    });
    await repository.createShloka({
      code: "gita-1-1",
      displayTitle: "Persisted display title",
      sourceCode: "gita",
      sourceTitle: "Gita",
      chapterCode: "1",
      number: "1",
      referenceKey: "gita/1/1",
      padaUnits: buildPadaUnitsFromPadas(["first pada"]),
      sortPartOrder: 0,
      sortChapterOrder: 1,
    });

    const updatedSource = await repository.updateSource({
      code: "gita",
      title: "Bhagavad Gita",
      description: "Updated source",
      chapters: [
        { code: "1", title: "First Chapter", order: 1 },
        { code: "2", title: "Second Chapter", order: 2 },
      ],
      parts: [],
    });
    const updatedPadaUnits = buildPadaUnitsFromPadas(["updated first", "updated second"]);
    const updatedUnit = updatedPadaUnits[0]?.units[0];
    assert.ok(updatedUnit);
    updatedUnit.translationRu = "первое слово";
    const updatedShloka = await repository.updateShloka({
      code: "gita-1-1",
      padaUnits: updatedPadaUnits,
      fullTranslation: "Updated translation",
    });

    assert.equal(database.transactionCount, 2);
    assert.equal(updatedSource.title, "Bhagavad Gita");
    assert.deepEqual(
      updatedSource.chapters.map((chapter) => chapter.title),
      ["First Chapter", "Second Chapter"],
    );
    assert.equal(updatedShloka.sourceTitle, "Bhagavad Gita");
    assert.equal(updatedShloka.displayTitle, "Bhagavad Gita 1.1");
    assert.deepEqual(updatedShloka.padas, ["updated first", "updated second"]);
    assert.equal(updatedShloka.text, "updated first\nupdated second");
    assert.equal(updatedShloka.fullTranslation, "Updated translation");
    assert.equal(updatedShloka.padaUnits[0]?.units[0]?.translationRu, "первое слово");
    assert.ok(database.transactionQueries.some((query) => query.includes("update shloka_sources")));
    assert.ok(database.transactionQueries.some((query) => query.includes("set display_title")));
    assert.ok(database.transactionQueries.some((query) => query.includes("update shlokas")));
    assert.ok(
      database.transactionQueries.some((query) =>
        query.includes("on conflict (source_code, part_code, code) where part_code is not null"),
      ),
    );
    assert.ok(database.transactionQueries.every((query) => !query.includes("delete from shlokas")));
    assert.ok(database.transactionQueries.every((query) => !query.includes("delete from shloka_sources")));
  });

  test("scopes chapter codes by source part when reading shlokas", async () => {
    const database = new TransactionTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "sb",
      title: "Srimad Bhagavatam",
      structureType: "parts",
      chapters: [],
      parts: [
        {
          code: "1",
          title: "Canto 1",
          order: 1,
          chapters: [
            { code: "1", title: "Chapter 1", order: 1 },
            { code: "2", title: "Chapter 2", order: 2 },
          ],
        },
        {
          code: "2",
          title: "Canto 2",
          order: 2,
          chapters: [{ code: "1", title: "Chapter 1", order: 1 }],
        },
      ],
    });
    await repository.createShloka({
      code: "sb-1-1-1",
      displayTitle: "Srimad Bhagavatam 1.1.1",
      sourceCode: "sb",
      sourceTitle: "Srimad Bhagavatam",
      partCode: "1",
      chapterCode: "1",
      number: "1",
      referenceKey: "sb/1/1/1",
      padaUnits: buildPadaUnitsFromPadas(["first canto"]),
      sortPartOrder: 1,
      sortChapterOrder: 1,
    });
    await repository.createShloka({
      code: "sb-2-1-1",
      displayTitle: "Srimad Bhagavatam 2.1.1",
      sourceCode: "sb",
      sourceTitle: "Srimad Bhagavatam",
      partCode: "2",
      chapterCode: "1",
      number: "1",
      referenceKey: "sb/2/1/1",
      padaUnits: buildPadaUnitsFromPadas(["second canto"]),
      sortPartOrder: 2,
      sortChapterOrder: 1,
    });

    const shlokas = await repository.listLibraryShlokas();

    assert.deepEqual(
      shlokas.map((shloka) => shloka.code),
      ["sb-1-1-1", "sb-2-1-1"],
    );
    assert.deepEqual(
      shlokas.map((shloka) => shloka.displayTitle),
      [
        "Srimad Bhagavatam 1.1.1",
        "Srimad Bhagavatam 2.1.1",
      ],
    );
    assert.ok(
      database.directQueries.some((query) => query.includes("source_chapters.part_code = shlokas.part_code")),
    );
    assert.ok(
      database.directQueries
        .filter((query) => query.includes("from shlokas"))
        .every((query) => !query.includes("concat_ws(")),
    );
  });

  test("reads source hierarchy with set-based aggregates", async () => {
    const database = new TransactionTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "sb",
      title: "Srimad Bhagavatam",
      structureType: "parts",
      chapters: [],
      parts: [
        {
          code: "1",
          title: "Canto 1",
          order: 1,
          chapters: [
            { code: "1", title: "Chapter 1", order: 1 },
            { code: "2", title: "Chapter 2", order: 2 },
          ],
        },
      ],
    });

    const sources = await repository.listSources();

    assert.deepEqual(sources, [
      {
        code: "sb",
        title: "Srimad Bhagavatam",
        structureType: "parts",
        chapters: [],
        parts: [
          {
            code: "1",
            title: "Canto 1",
            order: 1,
            chapters: [
              { code: "1", title: "Chapter 1", order: 1 },
              { code: "2", title: "Chapter 2", order: 2 },
            ],
          },
        ],
      },
    ]);

    const sourceReadQuery = database.directQueries.find((query) => query.includes("from shloka_sources"));
    assert.ok(sourceReadQuery);
    assert.ok(sourceReadQuery.includes("with root_chapters as"));
    assert.ok(sourceReadQuery.includes("part_chapters as"));
    assert.ok(sourceReadQuery.includes("parts as"));
    assert.equal(sourceReadQuery.includes("where source_chapters.source_code = shloka_sources.code"), false);
    assert.equal(sourceReadQuery.includes("where source_parts.source_code = shloka_sources.code"), false);
  });

  test("loads one source hierarchy through a targeted parameterized read query", async () => {
    const database = new ReadTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [{ code: "chapter-1", title: "Chapter 1", order: 1 }],
      parts: [],
    });
    await repository.createSource({
      code: "sb",
      title: "Srimad Bhagavatam",
      structureType: "parts",
      chapters: [],
      parts: [
        {
          code: "1",
          title: "Canto 1",
          order: 1,
          chapters: [
            { code: "1", title: "Chapter 1", order: 1 },
            { code: "2", title: "Chapter 2", order: 2 },
          ],
        },
      ],
    });

    const source = await repository.getSource("sb");

    assert.equal(source?.code, "sb");
    assert.deepEqual(
      source?.parts[0]?.chapters.map((chapter) => chapter.code),
      ["1", "2"],
    );
    assert.equal(database.readQueryAttempts, 1);

    const sourceReadQuery = database.directQueries.at(-1);
    assert.ok(sourceReadQuery);
    assert.match(sourceReadQuery, /where shloka_sources\.code = \$1/);
    assert.ok(sourceReadQuery.includes("order by source_chapters.sort_order, source_chapters.code"));
    assert.ok(sourceReadQuery.includes("order by source_parts.sort_order, source_parts.code"));
    assert.deepEqual(database.directQueryValues.at(-1), ["sb"]);
  });

  test("loads source hierarchy through safe read queries", async () => {
    const database = new ReadTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [{ code: "chapter-1", title: "Chapter 1", order: 1 }],
      parts: [],
    });

    const sources = await repository.listSources();

    assert.deepEqual(
      sources.map((source) => source.code),
      ["gita"],
    );
    assert.equal(database.readQueryAttempts, 1);
  });

  test("loads library shlokas through safe read queries", async () => {
    const database = new ReadTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [{ code: "chapter-1", title: "Chapter 1", order: 1 }],
      parts: [],
    });
    await repository.createShloka({
      code: "gita-chapter-1-1",
      displayTitle: "Gita, Chapter 1 1",
      sourceCode: "gita",
      sourceTitle: "Gita",
      chapterCode: "chapter-1",
      number: "1",
      referenceKey: "gita/chapter-1/1",
      padaUnits: buildPadaUnitsFromPadas(["first pada"]),
      sortPartOrder: 0,
      sortChapterOrder: 1,
    });

    const shlokas = await repository.listLibraryShlokas();

    assert.deepEqual(
      shlokas.map((shloka) => shloka.code),
      ["gita-chapter-1-1"],
    );
    assert.equal(database.readQueryAttempts, 1);
  });

  test("loads one shloka through a targeted safe read query", async () => {
    const database = new ReadTrackingDatabase();
    const repository = new PostgresCatalogRepository(database as unknown as DatabaseService);

    await repository.createSource({
      code: "gita",
      title: "Gita",
      structureType: "chapters",
      chapters: [{ code: "chapter-1", title: "Chapter 1", order: 1 }],
      parts: [],
    });
    await repository.createShloka({
      code: "gita-chapter-1-1",
      displayTitle: "Persisted display title",
      sourceCode: "gita",
      sourceTitle: "Gita",
      chapterCode: "chapter-1",
      number: "1",
      referenceKey: "gita/chapter-1/1",
      padaUnits: buildPadaUnitsFromPadas(["first pada"]),
      sortPartOrder: 0,
      sortChapterOrder: 1,
    });

    const shloka = await repository.getShloka("gita-chapter-1-1");

    assert.equal(shloka?.code, "gita-chapter-1-1");
    assert.equal(shloka?.displayTitle, "Persisted display title");
    assert.equal(shloka?.padaUnits[0]?.units[1]?.spellingEn, "pada");
    assert.equal(database.readQueryAttempts, 1);
    assert.ok(database.directQueries.some((query) => query.includes("where shlokas.code = $1")));
  });
});

class TransactionTrackingDatabase {
  transactionCount = 0;
  readonly directQueries: string[] = [];
  readonly directQueryValues: (readonly unknown[])[] = [];
  readonly transactionQueries: string[] = [];

  private readonly sources: SourceRowSeed[] = [];
  private readonly chapters: ChapterRow[] = [];
  private readonly parts: PartRow[] = [];
  private readonly shlokas = new Map<string, ShlokaRowSeed>();
  private readonly padas = new Map<string, ShlokaPadaRecord[]>();

  async writeQuery<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<pg.QueryResult<Row>> {
    const query = normalizeQuery(text);
    this.directQueries.push(query);
    this.directQueryValues.push([...values]);

    if (query.includes("insert into shloka_sources")) {
      this.applyCreateSource(values);
      return result<Row>([]);
    }
    if (query.includes("insert into shlokas")) {
      this.applyCreateShloka(values);
      return result<Row>([]);
    }
    if (query.includes("from shloka_sources")) {
      const sources = query.includes("where shloka_sources.code = $1")
        ? this.sources.filter((source) => source.code === values[0])
        : this.sources;
      return result(sources.map((source) => this.toSourceRow(source)) as unknown as Row[]);
    }
    if (query.includes("from shlokas")) {
      return result([...this.shlokas.values()].map((shloka) => this.toShlokaRow(shloka)) as unknown as Row[]);
    }

    throw new Error(`Unexpected direct query: ${query}`);
  }

  async readQuery<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<pg.QueryResult<Row>> {
    return this.writeQuery<Row>(text, values);
  }

  async transaction<T>(operation: (client: DatabaseExecutor) => Promise<T>): Promise<T> {
    this.transactionCount += 1;
    return operation({
      query: async <Row extends pg.QueryResultRow = pg.QueryResultRow>(
        text: string,
        values: readonly unknown[] = [],
      ): Promise<pg.QueryResult<Row>> => {
        const query = normalizeQuery(text);
        this.transactionQueries.push(query);

        if (query.includes("select code, part_code, chapter_code, number from shlokas")) {
          const sourceCode = String(values[0]);
          return result(
            [...this.shlokas.values()].filter((shloka) => shloka.source_code === sourceCode),
          ) as unknown as pg.QueryResult<Row>;
        }

        this.applyWrite(query, values);
        return result<Row>([]);
      },
    });
  }

  private applyCreateSource(values: readonly unknown[]): void {
    this.sources.push({
      code: String(values[0]),
      title: String(values[1]),
      description: values[2] === null ? null : String(values[2]),
      structure_type: values[3] as SourceRowSeed["structure_type"],
    });

    for (const row of jsonRows<PartJsonRow>(values[4])) {
      this.parts.push({
        source_code: String(values[0]),
        code: row.code,
        title: row.title,
        sort_order: row.sort_order,
      });
    }

    for (const row of jsonRows<ChapterJsonRow>(values[5])) {
      this.chapters.push({
        source_code: String(values[0]),
        part_code: row.part_code,
        code: row.code,
        title: row.title,
        sort_order: row.sort_order,
      });
    }
  }

  private applyCreateShloka(values: readonly unknown[]): void {
    const code = String(values[0]);
    this.shlokas.set(code, {
      code,
      source_code: String(values[1]),
      part_code: values[2] === null ? null : String(values[2]),
      chapter_code: values[3] === null ? null : String(values[3]),
      number: String(values[4]),
      display_title: String(values[6]),
      full_translation: values[7] === null ? null : String(values[7]),
    });

    const padas: ShlokaPadaRecord[] = [];
    for (const row of jsonRows<PadaMetaJsonRow>(values[8])) {
      padas[row.position - 1] = {
        position: row.position,
        leadingSeparator: row.leading_separator,
        units: [],
      };
    }
    for (const row of jsonRows<UnitJsonRow>(values[9])) {
      const pada = this.ensurePada(padas, Number(row.pada_position));
      pada.units[row.position - 1] = {
        position: row.position,
        separator: row.separator,
        spellingRu: row.spelling_ru,
        spellingEn: row.spelling_en,
        ...(row.translation_ru === null ? {} : { translationRu: row.translation_ru }),
      };
    }
    this.padas.set(code, padas);
  }

  private applyWrite(query: string, values: readonly unknown[]): void {
    if (query.includes("insert into shloka_sources")) {
      this.applyCreateSource(values);
      return;
    }
    if (query.includes("insert into shlokas")) {
      this.applyCreateShloka(values);
      return;
    }
    if (query.includes("update shloka_sources")) {
      this.applyUpdateSource(values);
      return;
    }
    if (query.includes("insert into source_parts")) {
      this.applyUpsertParts(values);
      return;
    }
    if (query.includes("insert into source_chapters")) {
      this.applyUpsertChapters(values);
      return;
    }
    if (query.includes("set display_title")) {
      this.applyRefreshDisplayTitles(values);
      return;
    }
    if (query.includes("update shlokas")) {
      this.applyUpdateShloka(values);
      return;
    }
    if (query.includes("delete from shloka_units")) {
      this.clearUnits(String(values[0]));
      return;
    }
    if (query.includes("delete from shloka_padas")) {
      this.padas.delete(String(values[0]));
      return;
    }
    if (query.includes("insert into shloka_padas")) {
      this.applyInsertPadas(values);
      return;
    }
    if (query.includes("insert into shloka_units")) {
      this.applyInsertUnits(values);
    }
  }

  private applyUpdateSource(values: readonly unknown[]): void {
    const source = this.sources.find((candidate) => candidate.code === String(values[0]));
    if (!source) {
      return;
    }

    source.title = String(values[1]);
    source.description = values[2] === null ? null : String(values[2]);
  }

  private applyUpsertParts(values: readonly unknown[]): void {
    const sourceCode = String(values[0]);

    for (const row of jsonRows<PartJsonRow>(values[1])) {
      const existing = this.parts.find((part) => part.source_code === sourceCode && part.code === row.code);
      if (existing) {
        existing.title = row.title;
        existing.sort_order = row.sort_order;
      } else {
        this.parts.push({
          source_code: sourceCode,
          code: row.code,
          title: row.title,
          sort_order: row.sort_order,
        });
      }
    }
  }

  private applyUpsertChapters(values: readonly unknown[]): void {
    const sourceCode = String(values[0]);

    for (const row of jsonRows<ChapterJsonRow>(values[1])) {
      const existing = this.chapters.find(
        (chapter) =>
          chapter.source_code === sourceCode &&
          chapter.part_code === row.part_code &&
          chapter.code === row.code,
      );
      if (existing) {
        existing.title = row.title;
        existing.sort_order = row.sort_order;
      } else {
        this.chapters.push({
          source_code: sourceCode,
          part_code: row.part_code,
          code: row.code,
          title: row.title,
          sort_order: row.sort_order,
        });
      }
    }
  }

  private applyUpdateShloka(values: readonly unknown[]): void {
    const shloka = this.shlokas.get(String(values[0]));
    if (shloka) {
      shloka.full_translation = values[1] === null ? null : String(values[1]);
    }
  }

  private applyRefreshDisplayTitles(values: readonly unknown[]): void {
    for (const row of jsonRows<DisplayTitleJsonRow>(values[0])) {
      const shloka = this.shlokas.get(row.code);
      if (shloka) {
        shloka.display_title = row.display_title;
      }
    }
  }

  private clearUnits(code: string): void {
    const padas = this.padas.get(code);
    if (padas) {
      this.padas.set(
        code,
        padas.map((pada) => ({ ...pada, units: [] })),
      );
    }
  }

  private applyInsertPadas(values: readonly unknown[]): void {
    const code = String(values[0]);
    const padas = this.padas.get(code) ?? [];
    for (const row of jsonRows<PadaMetaJsonRow>(values[1])) {
      const pada = this.ensurePada(padas, row.position);
      pada.leadingSeparator = row.leading_separator;
    }
    this.padas.set(code, padas);
  }

  private applyInsertUnits(values: readonly unknown[]): void {
    const code = String(values[0]);
    const padas = this.padas.get(code) ?? [];
    for (const row of jsonRows<UnitJsonRow>(values[1])) {
      const pada = this.ensurePada(padas, Number(row.pada_position));
      pada.units[row.position - 1] = {
        position: row.position,
        separator: row.separator,
        spellingRu: row.spelling_ru,
        spellingEn: row.spelling_en,
        ...(row.translation_ru === null ? {} : { translationRu: row.translation_ru }),
      };
    }
    this.padas.set(code, padas);
  }

  private ensurePada(padas: ShlokaPadaRecord[], position: number): ShlokaPadaRecord {
    let pada = padas[position - 1];
    if (!pada) {
      pada = { position, leadingSeparator: "", units: [] };
      padas[position - 1] = pada;
    }
    return pada;
  }

  private toShlokaRow(seed: ShlokaRowSeed): ShlokaRow {
    const source = this.sources.find((candidate) => candidate.code === seed.source_code);
    const part = this.parts.find(
      (candidate) => candidate.source_code === seed.source_code && candidate.code === seed.part_code,
    );
    const chapter = this.chapters.find(
      (candidate) =>
        candidate.source_code === seed.source_code &&
        candidate.part_code === seed.part_code &&
        candidate.code === seed.chapter_code,
    );

    const padaUnits = this.padas.get(seed.code) ?? [];
    return {
      ...seed,
      source_title: source?.title ?? seed.source_code,
      part_title: part?.title ?? null,
      chapter_title: chapter?.title ?? null,
      pada_units: padaUnits.map((pada) => ({
        position: pada.position,
        leadingSeparator: pada.leadingSeparator,
        units: pada.units.map((unit) => ({
          position: unit.position,
          separator: unit.separator,
          spellingRu: unit.spellingRu,
          spellingEn: unit.spellingEn,
          translationRu: unit.translationRu ?? null,
        })),
      })),
      sort_source_title: source?.title ?? seed.source_code,
      sort_part_order: part?.sort_order ?? null,
      sort_chapter_order: chapter?.sort_order ?? null,
    };
  }

  private toSourceRow(source: SourceRowSeed): SourceRow {
    return {
      ...source,
      chapters: this.chapters
        .filter((chapter) => chapter.source_code === source.code && chapter.part_code === null)
        .map(toSourceChapterRecord),
      parts: this.parts
        .filter((part) => part.source_code === source.code)
        .map((part) => ({
          code: part.code,
          title: part.title,
          order: part.sort_order,
          chapters: this.chapters
            .filter((chapter) => chapter.source_code === source.code && chapter.part_code === part.code)
            .map(toSourceChapterRecord),
        })),
    };
  }
}

class ReadTrackingDatabase extends TransactionTrackingDatabase {
  readQueryAttempts = 0;

  override async readQuery<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<pg.QueryResult<Row>> {
    this.readQueryAttempts += 1;
    return super.readQuery<Row>(text, values);
  }
}

interface SourceRowSeed extends pg.QueryResultRow {
  code: string;
  title: string;
  description: string | null;
  structure_type: "none" | "chapters" | "parts";
}

interface SourceRow extends SourceRowSeed {
  chapters: SourceChapterRecord[];
  parts: SourcePartRecord[];
}

interface SourceChapterRecord {
  code: string;
  title: string;
  order: number;
}

interface SourcePartRecord {
  code: string;
  title: string;
  order: number;
  chapters: SourceChapterRecord[];
}

interface ChapterRow extends pg.QueryResultRow {
  source_code: string;
  part_code: string | null;
  code: string;
  title: string;
  sort_order: number;
}

interface PartRow extends pg.QueryResultRow {
  source_code: string;
  code: string;
  title: string;
  sort_order: number;
}

interface ShlokaRowSeed extends pg.QueryResultRow {
  code: string;
  source_code: string;
  part_code: string | null;
  chapter_code: string | null;
  number: string;
  display_title: string;
  full_translation: string | null;
}

interface ShlokaRow extends ShlokaRowSeed {
  source_title: string;
  part_title: string | null;
  chapter_title: string | null;
  pada_units: {
    position: number;
    leadingSeparator: string;
    units: {
      position: number;
      separator: string;
      spellingRu: string;
      spellingEn: string;
      translationRu: string | null;
    }[];
  }[];
  sort_source_title: string;
  sort_part_order: number | null;
  sort_chapter_order: number | null;
}

interface PartJsonRow {
  code: string;
  title: string;
  sort_order: number;
}

interface ChapterJsonRow {
  part_code: string | null;
  code: string;
  title: string;
  sort_order: number;
}

interface PadaMetaJsonRow {
  position: number;
  leading_separator: string;
}

interface UnitJsonRow {
  pada_position: number;
  position: number;
  separator: string;
  spelling_ru: string;
  spelling_en: string;
  translation_ru: string | null;
}

interface DisplayTitleJsonRow {
  code: string;
  display_title: string;
}

function normalizeQuery(text: string): string {
  return text.trim().replaceAll(/\s+/g, " ").toLowerCase();
}

function result<Row extends pg.QueryResultRow>(rows: Row[]): pg.QueryResult<Row> {
  return {
    command: "",
    fields: [],
    oid: 0,
    rowCount: rows.length,
    rows,
  };
}

function jsonRows<Row>(value: unknown): Row[] {
  if (typeof value !== "string") {
    throw new TypeError("Expected JSON rows parameter");
  }
  return JSON.parse(value) as Row[];
}

function toSourceChapterRecord(chapter: ChapterRow): SourceChapterRecord {
  return {
    code: chapter.code,
    title: chapter.title,
    order: chapter.sort_order,
  };
}
