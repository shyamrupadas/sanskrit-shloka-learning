import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type pg from "pg";

import type { MigrationExecutor } from "../migration-runner.js";
import { applyShlokaUnitsMigration, shlokaUnitsMigration } from "./0012-shloka-units.js";
import { assemblePadaText } from "../../catalog/shloka-units.js";

interface LegacyPadaRow extends pg.QueryResultRow {
  shloka_code: string;
  position: number;
  text: string;
}

interface InsertedUnit {
  shlokaCode: string;
  padaPosition: number;
  position: number;
  separator: string;
  spellingRu: string;
  spellingEn: string;
  translationRu: string | null;
}

class RecordingMigrationExecutor implements MigrationExecutor {
  readonly queries: string[] = [];
  readonly insertedUnits: InsertedUnit[] = [];
  readonly leadingSeparators: { code: string; position: number; separator: string }[] = [];

  constructor(private readonly legacyPadas: LegacyPadaRow[]) {}

  async query<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    values: readonly unknown[] = [],
  ): Promise<pg.QueryResult<Row>> {
    const query = text.trim().replaceAll(/\s+/g, " ").toLowerCase();
    this.queries.push(query);

    if (query.startsWith("select shloka_code, position, text from shloka_padas")) {
      return {
        command: "SELECT",
        fields: [],
        oid: 0,
        rowCount: this.legacyPadas.length,
        rows: this.legacyPadas as unknown as Row[],
      };
    }

    if (query.startsWith("update shloka_padas set leading_separator")) {
      this.leadingSeparators.push({
        code: String(values[0]),
        position: Number(values[1]),
        separator: String(values[2]),
      });
      return emptyResult<Row>();
    }

    if (query.startsWith("insert into shloka_units")) {
      this.insertedUnits.push({
        shlokaCode: String(values[0]),
        padaPosition: Number(values[1]),
        position: Number(values[2]),
        separator: String(values[3]),
        spellingRu: String(values[4]),
        spellingEn: String(values[5]),
        translationRu: values[6] === null || values[6] === undefined ? null : String(values[6]),
      });
      return emptyResult<Row>();
    }

    return emptyResult<Row>();
  }
}

describe("0012_shloka_units migration", () => {
  test("declares locale-separated full translation and unit storage", () => {
    const statements = shlokaUnitsMigration.statements.join("\n");
    assert.match(statements, /create table shloka_units/);
    assert.match(statements, /spelling_ru/);
    assert.match(statements, /spelling_en/);
    assert.match(statements, /translation_ru/);
    assert.match(statements, /rename column full_translation to full_translation_ru/);
    assert.doesNotMatch(statements, /\b(user_shlokas|shloka_reviews)\b/i);
    assert.doesNotMatch(statements, /\bdelete\s+from\b/i);
  });

  test("migrates legacy whitespace-delimited padas and preserves exact separators", async () => {
    const legacyPadas: LegacyPadaRow[] = [
      {
        shloka_code: "gita-1-1",
        position: 1,
        text: "  сарва-лока\tмахеш́варам  \n ча 'ива  ",
      },
      {
        shloka_code: "gita-1-1",
        position: 2,
        text: "пада два",
      },
      {
        shloka_code: "gita-1-1",
        position: 3,
        text: "пада три",
      },
      {
        shloka_code: "gita-1-1",
        position: 4,
        text: "пада четыре",
      },
    ];
    const executor = new RecordingMigrationExecutor(legacyPadas);

    await applyShlokaUnitsMigration(executor);

    assert.equal(executor.insertedUnits.length, 10);
    assert.deepEqual(executor.insertedUnits.slice(0, 4), [
      {
        shlokaCode: "gita-1-1",
        padaPosition: 1,
        position: 1,
        separator: "\t",
        spellingRu: "сарва-лока",
        spellingEn: "sarva-loka",
        translationRu: null,
      },
      {
        shlokaCode: "gita-1-1",
        padaPosition: 1,
        position: 2,
        separator: "  \n ",
        spellingRu: "махеш́варам",
        spellingEn: "maheśvaram",
        translationRu: null,
      },
      {
        shlokaCode: "gita-1-1",
        padaPosition: 1,
        position: 3,
        separator: " ",
        spellingRu: "ча",
        spellingEn: "ca",
        translationRu: null,
      },
      {
        shlokaCode: "gita-1-1",
        padaPosition: 1,
        position: 4,
        separator: "  ",
        spellingRu: "'ива",
        spellingEn: "'iva",
        translationRu: null,
      },
    ]);
    assert.deepEqual(executor.leadingSeparators[0], {
      code: "gita-1-1",
      position: 1,
      separator: "  ",
    });

    const rebuilt = executor.insertedUnits
      .filter((unit) => unit.padaPosition === 1)
      .map((unit) => ({
        position: unit.position,
        separator: unit.separator,
        spellingRu: unit.spellingRu,
        spellingEn: unit.spellingEn,
      }));
    assert.equal(
      assemblePadaText({
        position: 1,
        leadingSeparator: executor.leadingSeparators[0]?.separator ?? "",
        units: rebuilt,
      }),
      legacyPadas[0]?.text,
    );
    assert.ok(executor.insertedUnits.every((unit) => unit.translationRu === null));
    assert.ok(executor.queries.includes("alter table shloka_padas drop column text"));
  });

  test("rejects a legacy pada with no word-by-word units", async () => {
    const executor = new RecordingMigrationExecutor([
      {
        shloka_code: "gita-1-1",
        position: 1,
        text: " \t ",
      },
    ]);

    await assert.rejects(
      applyShlokaUnitsMigration(executor),
      /Pada text must contain at least one word-by-word unit/,
    );
    assert.equal(executor.insertedUnits.length, 0);
  });
});

function emptyResult<Row extends pg.QueryResultRow>(): pg.QueryResult<Row> {
  return {
    command: "",
    fields: [],
    oid: 0,
    rowCount: 0,
    rows: [],
  };
}
