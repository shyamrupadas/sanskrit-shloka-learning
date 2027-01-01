import type { Migration, MigrationExecutor } from "../migration-runner.js";
import { assemblePadaText, parsePadaText } from "../../catalog/shloka-units.js";
import { transliterateToIast } from "../../catalog/transliterate-to-iast.js";

interface LegacyPadaRow {
  shloka_code: string;
  position: number;
  text: string;
}

export const shlokaUnitsMigration: Migration = {
  id: "0012_shloka_units",
  statements: [
    `
      create table shloka_units (
        shloka_code text not null references shlokas(code) on delete cascade,
        pada_position integer not null check (pada_position between 1 and 4),
        position integer not null check (position >= 1),
        separator text not null default '',
        spelling_ru text not null check (char_length(btrim(spelling_ru)) > 0),
        spelling_en text not null check (char_length(btrim(spelling_en)) > 0),
        translation_ru text,
        primary key (shloka_code, pada_position, position)
      )
    `,
    `
      alter table shloka_padas
      add column leading_separator text not null default ''
    `,
    `
      alter table shlokas
      rename column full_translation to full_translation_ru
    `,
  ],
  apply: applyShlokaUnitsMigration,
};

export async function applyShlokaUnitsMigration(client: MigrationExecutor): Promise<void> {
  const legacyPadas = await client.query<LegacyPadaRow>(
    `
      select shloka_code, position, text
      from shloka_padas
      order by shloka_code, position
    `,
  );

  for (const pada of legacyPadas.rows) {
    const parsed = parsePadaText(pada.text);
    const units = parsed.units.map((unit, index) => ({
      position: index + 1,
      separator: unit.separator,
      spellingRu: unit.text,
      spellingEn: transliterateToIast(unit.text),
    }));
    const assembled = assemblePadaText(
      {
        position: pada.position,
        leadingSeparator: parsed.leadingSeparator,
        units,
      },
      (unit) => unit.spellingRu,
    );
    if (assembled !== pada.text) {
      throw new Error(
        `Legacy shloka ${pada.shloka_code} pada ${pada.position} cannot be rebuilt exactly after unit migration`,
      );
    }

    await client.query(
      `
        update shloka_padas
        set leading_separator = $3
        where shloka_code = $1 and position = $2
      `,
      [pada.shloka_code, pada.position, parsed.leadingSeparator],
    );

    for (const unit of units) {
      await client.query(
        `
          insert into shloka_units (
            shloka_code, pada_position, position, separator,
            spelling_ru, spelling_en, translation_ru
          )
          values ($1, $2, $3, $4, $5, $6, null)
        `,
        [
          pada.shloka_code,
          pada.position,
          unit.position,
          unit.separator,
          unit.spellingRu,
          unit.spellingEn,
        ],
      );
    }
  }

  await client.query("alter table shloka_padas drop column text");
}
