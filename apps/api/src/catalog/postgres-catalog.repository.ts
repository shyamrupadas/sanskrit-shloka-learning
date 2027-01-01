import { Inject, Injectable } from "@nestjs/common";

import { DatabaseService } from "../database/database.service.js";
import {
  CatalogConflictError,
  type CatalogRepository,
  type CreateShlokaRecordInput,
  type CreateSourceRecordInput,
  type ShlokaRecord,
  type SourceChapterRecord,
  type SourcePartRecord,
  type SourceRecord,
  type UpdateShlokaRecordInput,
  type UpdateSourceRecordInput,
} from "./catalog.repository.js";
import { formatShlokaDisplayTitle } from "./shloka-display-title.js";
import {
  derivePadasFromUnits,
  deriveTextFromPadas,
  type ShlokaPadaRecord,
} from "./shloka-units.js";

interface SourceRow {
  code: string;
  title: string;
  description: string | null;
  structure_type: SourceRecord["structureType"];
  chapters: SourceChapterRecord[];
  parts: SourcePartRecord[];
}

interface ShlokaRow {
  code: string;
  display_title: string;
  source_code: string;
  source_title: string;
  part_code: string | null;
  chapter_code: string | null;
  number: string;
  pada_units: ShlokaPadaJsonRow[];
  full_translation: string | null;
  sort_source_title: string;
  sort_part_order: number | null;
  sort_chapter_order: number | null;
}

interface ShlokaPadaJsonRow {
  position: number;
  leadingSeparator: string;
  units: ShlokaUnitJsonRow[];
}

interface ShlokaUnitJsonRow {
  position: number;
  separator: string;
  spellingRu: string;
  spellingEn: string;
  translationRu: string | null;
}

interface ShlokaReferenceRow {
  code: string;
  part_code: string | null;
  chapter_code: string | null;
  number: string;
}

@Injectable()
export class PostgresCatalogRepository implements CatalogRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async createSource(input: CreateSourceRecordInput): Promise<SourceRecord> {
    try {
      await this.database.writeQuery(
        `
          with created_source as (
            insert into shloka_sources (code, title, description, structure_type)
            values ($1, $2, $3, $4)
            returning code
          ),
          created_parts as (
            insert into source_parts (source_code, code, title, sort_order)
            select created_source.code, part.code, part.title, part.sort_order
            from created_source
            cross join jsonb_to_recordset($5::jsonb) as part(code text, title text, sort_order integer)
            returning source_code, code
          ),
          created_chapters as (
            insert into source_chapters (source_code, part_code, code, title, sort_order)
            select created_source.code, chapter.part_code, chapter.code, chapter.title, chapter.sort_order
            from created_source
            cross join jsonb_to_recordset($6::jsonb) as chapter(
              part_code text,
              code text,
              title text,
              sort_order integer
            )
            returning source_code, code
          )
          select code from created_source
        `,
        [
          input.code,
          input.title,
          input.description ?? null,
          input.structureType,
          toJsonRows(input.parts.map((part) => ({ code: part.code, title: part.title, sort_order: part.order }))),
          toJsonRows(toChapterRows(input)),
        ],
      );
      return toCreatedSource(input);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new CatalogConflictError("Source code already exists");
      }
      throw error;
    }
  }

  async createShloka(input: CreateShlokaRecordInput): Promise<ShlokaRecord> {
    try {
      await this.database.writeQuery(
        `
          with created_shloka as (
            insert into shlokas (
              code, source_code, part_code, chapter_code, number,
              reference_key, display_title, full_translation_ru
            )
            values ($1, $2, $3, $4, $5, $6, $7, $8)
            returning code
          ),
          created_padas as (
            insert into shloka_padas (shloka_code, position, leading_separator)
            select created_shloka.code, pada.position, pada.leading_separator
            from created_shloka
            cross join jsonb_to_recordset($9::jsonb) as pada(
              position integer,
              leading_separator text
            )
            returning shloka_code, position
          ),
          created_units as (
            insert into shloka_units (
              shloka_code, pada_position, position, separator,
              spelling_ru, spelling_en, translation_ru
            )
            select
              created_shloka.code, unit.pada_position, unit.position, unit.separator,
              unit.spelling_ru, unit.spelling_en, unit.translation_ru
            from created_shloka
            cross join jsonb_to_recordset($10::jsonb) as unit(
              pada_position integer,
              position integer,
              separator text,
              spelling_ru text,
              spelling_en text,
              translation_ru text
            )
            returning shloka_code, pada_position, position
          )
          select code from created_shloka
        `,
        [
          input.code,
          input.sourceCode,
          input.partCode ?? null,
          input.chapterCode ?? null,
          input.number,
          input.referenceKey,
          input.displayTitle,
          input.fullTranslation ?? null,
          toPadaRows(input.padaUnits),
          toUnitRows(input.padaUnits),
        ],
      );
      return toCreatedShloka(input);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new CatalogConflictError("Shloka code or reference already exists");
      }
      throw error;
    }
  }

  async listSources(): Promise<SourceRecord[]> {
    const result = await this.database.readQuery<SourceRow>(sourceHierarchyQuery());

    return result.rows.map(mapSource);
  }

  async getSource(code: string): Promise<SourceRecord | undefined> {
    const result = await this.database.readQuery<SourceRow>(sourceHierarchyQuery(true), [code]);
    return result.rows[0] ? mapSource(result.rows[0]) : undefined;
  }

  async getShloka(code: string): Promise<ShlokaRecord | undefined> {
    const result = await this.database.readQuery<ShlokaRow>(
      libraryShlokasQuery("where shlokas.code = $1"),
      [code],
    );
    return result.rows[0] ? mapShloka(result.rows[0]) : undefined;
  }

  async listLibraryShlokas(): Promise<ShlokaRecord[]> {
    const result = await this.database.readQuery<ShlokaRow>(libraryShlokasQuery());

    return result.rows.map(mapShloka);
  }

  async updateSource(input: UpdateSourceRecordInput): Promise<SourceRecord> {
    try {
      await this.database.transaction(async (client) => {
        await client.query(
          `
            update shloka_sources
            set title = $2, description = $3
            where code = $1
          `,
          [input.code, input.title, input.description ?? null],
        );

        await client.query(
          `
            insert into source_parts (source_code, code, title, sort_order)
            select $1, part.code, part.title, part.sort_order
            from jsonb_to_recordset($2::jsonb) as part(code text, title text, sort_order integer)
            on conflict (source_code, code)
            do update set title = excluded.title, sort_order = excluded.sort_order
          `,
          [
            input.code,
            toJsonRows(input.parts.map((part) => ({ code: part.code, title: part.title, sort_order: part.order }))),
          ],
        );

        await client.query(
          `
            insert into source_chapters (source_code, part_code, code, title, sort_order)
            select $1, null, chapter.code, chapter.title, chapter.sort_order
            from jsonb_to_recordset($2::jsonb) as chapter(
              code text,
              title text,
              sort_order integer
            )
            on conflict (source_code, code) where part_code is null
            do update set title = excluded.title, sort_order = excluded.sort_order
          `,
          [input.code, toJsonRows(toRootChapterRows(input))],
        );

        await client.query(
          `
            insert into source_chapters (source_code, part_code, code, title, sort_order)
            select $1, chapter.part_code, chapter.code, chapter.title, chapter.sort_order
            from jsonb_to_recordset($2::jsonb) as chapter(
              part_code text,
              code text,
              title text,
              sort_order integer
            )
            on conflict (source_code, part_code, code) where part_code is not null
            do update set title = excluded.title, sort_order = excluded.sort_order
          `,
          [input.code, toJsonRows(toPartChapterRows(input))],
        );

        const shlokas = await client.query<ShlokaReferenceRow>(
          `
            select code, part_code, chapter_code, number
            from shlokas
            where source_code = $1
          `,
          [input.code],
        );
        const displayTitles = toShlokaDisplayTitleRows(input, shlokas.rows);

        if (displayTitles.length > 0) {
          await client.query(
            `
              update shlokas
              set display_title = refreshed.display_title
              from jsonb_to_recordset($1::jsonb) as refreshed(code text, display_title text)
              where shlokas.code = refreshed.code
                and shlokas.display_title is distinct from refreshed.display_title
            `,
            [toJsonRows(displayTitles)],
          );
        }
      });

      const source = await this.getSource(input.code);
      if (!source) {
        throw new Error("Expected source to exist after updating it");
      }
      return source;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new CatalogConflictError("Source structure code or order already exists");
      }
      throw error;
    }
  }

  async updateShloka(input: UpdateShlokaRecordInput): Promise<ShlokaRecord> {
    await this.database.transaction(async (client) => {
      await client.query(
        `
          update shlokas
          set full_translation_ru = $2
          where code = $1
        `,
        [input.code, input.fullTranslation ?? null],
      );
      await client.query("delete from shloka_units where shloka_code = $1", [input.code]);
      await client.query("delete from shloka_padas where shloka_code = $1", [input.code]);
      await client.query(
        `
          insert into shloka_padas (shloka_code, position, leading_separator)
          select $1, pada.position, pada.leading_separator
          from jsonb_to_recordset($2::jsonb) as pada(
            position integer,
            leading_separator text
          )
        `,
        [input.code, toPadaRows(input.padaUnits)],
      );
      await client.query(
        `
          insert into shloka_units (
            shloka_code, pada_position, position, separator,
            spelling_ru, spelling_en, translation_ru
          )
          select
            $1, unit.pada_position, unit.position, unit.separator,
            unit.spelling_ru, unit.spelling_en, unit.translation_ru
          from jsonb_to_recordset($2::jsonb) as unit(
            pada_position integer,
            position integer,
            separator text,
            spelling_ru text,
            spelling_en text,
            translation_ru text
          )
        `,
        [input.code, toUnitRows(input.padaUnits)],
      );
    });

    const shloka = await this.getShloka(input.code);
    if (!shloka) {
      throw new Error("Expected shloka to exist after updating it");
    }
    return shloka;
  }
}

function toJsonRows(rows: unknown[]): string {
  return JSON.stringify(rows);
}

function sourceHierarchyQuery(targeted = false): string {
  const chapterSourcePredicate = targeted ? "and source_chapters.source_code = $1" : "";
  const partSourcePredicate = targeted ? "where source_parts.source_code = $1" : "";
  const sourcePredicate = targeted ? "where shloka_sources.code = $1" : "";

  return `
    with root_chapters as (
      select
        source_chapters.source_code,
        jsonb_agg(
          jsonb_build_object(
            'code', source_chapters.code,
            'title', source_chapters.title,
            'order', source_chapters.sort_order
          )
          order by source_chapters.sort_order, source_chapters.code
        ) as chapters
      from source_chapters
      where source_chapters.part_code is null
        ${chapterSourcePredicate}
      group by source_chapters.source_code
    ),
    part_chapters as (
      select
        source_chapters.source_code,
        source_chapters.part_code,
        jsonb_agg(
          jsonb_build_object(
            'code', source_chapters.code,
            'title', source_chapters.title,
            'order', source_chapters.sort_order
          )
          order by source_chapters.sort_order, source_chapters.code
        ) as chapters
      from source_chapters
      where source_chapters.part_code is not null
        ${chapterSourcePredicate}
      group by source_chapters.source_code, source_chapters.part_code
    ),
    parts as (
      select
        source_parts.source_code,
        jsonb_agg(
          jsonb_build_object(
            'code', source_parts.code,
            'title', source_parts.title,
            'order', source_parts.sort_order,
            'chapters', coalesce(part_chapters.chapters, '[]'::jsonb)
          )
          order by source_parts.sort_order, source_parts.code
        ) as parts
      from source_parts
      left join part_chapters
        on part_chapters.source_code = source_parts.source_code
        and part_chapters.part_code = source_parts.code
      ${partSourcePredicate}
      group by source_parts.source_code
    )
    select
      shloka_sources.code,
      shloka_sources.title,
      shloka_sources.description,
      shloka_sources.structure_type,
      coalesce(root_chapters.chapters, '[]'::jsonb) as chapters,
      coalesce(parts.parts, '[]'::jsonb) as parts
    from shloka_sources
    left join root_chapters on root_chapters.source_code = shloka_sources.code
    left join parts on parts.source_code = shloka_sources.code
    ${sourcePredicate}
    order by shloka_sources.title, shloka_sources.code
  `;
}

function libraryShlokasQuery(whereClause = ""): string {
  return `
    select
      shlokas.code,
      shlokas.display_title,
      shlokas.source_code,
      shloka_sources.title as source_title,
      shlokas.part_code,
      shlokas.chapter_code,
      shlokas.number,
      shlokas.full_translation_ru as full_translation,
      coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'position', padas.position,
            'leadingSeparator', padas.leading_separator,
            'units', coalesce((
              select jsonb_agg(
                jsonb_build_object(
                  'position', units.position,
                  'separator', units.separator,
                  'spellingRu', units.spelling_ru,
                  'spellingEn', units.spelling_en,
                  'translationRu', units.translation_ru
                )
                order by units.position
              )
              from shloka_units units
              where units.shloka_code = shlokas.code
                and units.pada_position = padas.position
            ), '[]'::jsonb)
          )
          order by padas.position
        )
        from shloka_padas padas
        where padas.shloka_code = shlokas.code
      ), '[]'::jsonb) as pada_units,
      shloka_sources.title as sort_source_title,
      source_parts.sort_order as sort_part_order,
      source_chapters.sort_order as sort_chapter_order
    from shlokas
    inner join shloka_sources on shloka_sources.code = shlokas.source_code
    inner join (
      select distinct shloka_code from shloka_padas
    ) existing_padas on existing_padas.shloka_code = shlokas.code
    left join source_parts
      on source_parts.source_code = shlokas.source_code
      and source_parts.code = shlokas.part_code
    left join source_chapters
      on source_chapters.source_code = shlokas.source_code
      and source_chapters.code = shlokas.chapter_code
      and (
        (shlokas.part_code is null and source_chapters.part_code is null)
        or source_chapters.part_code = shlokas.part_code
      )
    ${whereClause}
  `;
}

function toChapterRows(input: CreateSourceRecordInput | UpdateSourceRecordInput): unknown[] {
  return [...toRootChapterRows(input), ...toPartChapterRows(input)];
}

function toRootChapterRows(input: CreateSourceRecordInput | UpdateSourceRecordInput): unknown[] {
  return input.chapters.map((chapter) => ({
    part_code: null,
    code: chapter.code,
    title: chapter.title,
    sort_order: chapter.order,
  }));
}

function toPartChapterRows(input: CreateSourceRecordInput | UpdateSourceRecordInput): unknown[] {
  return input.parts.flatMap((part) =>
    part.chapters.map((chapter) => ({
      part_code: part.code,
      code: chapter.code,
      title: chapter.title,
      sort_order: chapter.order,
    })),
  );
}

function toShlokaDisplayTitleRows(
  source: UpdateSourceRecordInput,
  shlokas: ShlokaReferenceRow[],
): unknown[] {
  return shlokas.map((shloka) => {
    return {
      code: shloka.code,
      display_title: formatShlokaDisplayTitle({
        ...(shloka.chapter_code ? { chapterCode: shloka.chapter_code } : {}),
        number: shloka.number,
        ...(shloka.part_code ? { partCode: shloka.part_code } : {}),
        sourceTitle: source.title,
      }),
    };
  });
}

function toCreatedSource(input: CreateSourceRecordInput): SourceRecord {
  return {
    code: input.code,
    title: input.title,
    ...(input.description ? { description: input.description } : {}),
    structureType: input.structureType,
    chapters: input.chapters.map(cloneChapter),
    parts: input.parts.map((part) => ({
      code: part.code,
      title: part.title,
      order: part.order,
      chapters: part.chapters.map(cloneChapter),
    })),
  };
}

function toCreatedShloka(input: CreateShlokaRecordInput): ShlokaRecord {
  const padas = derivePadasFromUnits(input.padaUnits);
  return {
    code: input.code,
    displayTitle: input.displayTitle,
    sourceCode: input.sourceCode,
    sourceTitle: input.sourceTitle,
    ...(input.partCode ? { partCode: input.partCode } : {}),
    ...(input.chapterCode ? { chapterCode: input.chapterCode } : {}),
    number: input.number,
    text: deriveTextFromPadas(padas),
    padas,
    padaUnits: clonePadaUnits(input.padaUnits),
    ...(input.fullTranslation ? { fullTranslation: input.fullTranslation } : {}),
    sortSourceTitle: input.sourceTitle,
    sortPartOrder: input.sortPartOrder,
    sortChapterOrder: input.sortChapterOrder,
  };
}

function mapSource(source: SourceRow): SourceRecord {
  return {
    code: source.code,
    title: source.title,
    ...(source.description ? { description: source.description } : {}),
    structureType: source.structure_type,
    chapters: source.chapters.map(cloneChapter),
    parts: source.parts.map((part) => ({
      code: part.code,
      title: part.title,
      order: part.order,
      chapters: part.chapters.map(cloneChapter),
    })),
  };
}

function cloneChapter(chapter: SourceChapterRecord): SourceChapterRecord {
  return { ...chapter };
}

function mapShloka(row: ShlokaRow): ShlokaRecord {
  const padaUnits = clonePadaUnits(
    row.pada_units.map((pada) => ({
      position: pada.position,
      leadingSeparator: pada.leadingSeparator,
      units: pada.units.map((unit) => ({
        position: unit.position,
        separator: unit.separator,
        spellingRu: unit.spellingRu,
        spellingEn: unit.spellingEn,
        ...(unit.translationRu !== null ? { translationRu: unit.translationRu } : {}),
      })),
    })),
  );
  const padas = derivePadasFromUnits(padaUnits);
  return {
    code: row.code,
    displayTitle: row.display_title,
    sourceCode: row.source_code,
    sourceTitle: row.source_title,
    ...(row.part_code ? { partCode: row.part_code } : {}),
    ...(row.chapter_code ? { chapterCode: row.chapter_code } : {}),
    number: row.number,
    text: deriveTextFromPadas(padas),
    padas,
    padaUnits,
    ...(row.full_translation ? { fullTranslation: row.full_translation } : {}),
    sortSourceTitle: row.sort_source_title,
    sortPartOrder: row.sort_part_order ?? 0,
    sortChapterOrder: row.sort_chapter_order ?? 0,
  };
}

function toPadaRows(padaUnits: readonly ShlokaPadaRecord[]): string {
  return toJsonRows(
    padaUnits.map((pada) => ({
      position: pada.position,
      leading_separator: pada.leadingSeparator,
    })),
  );
}

function toUnitRows(padaUnits: readonly ShlokaPadaRecord[]): string {
  return toJsonRows(
    padaUnits.flatMap((pada) =>
      pada.units.map((unit) => ({
        pada_position: pada.position,
        position: unit.position,
        separator: unit.separator,
        spelling_ru: unit.spellingRu,
        spelling_en: unit.spellingEn,
        translation_ru: unit.translationRu ?? null,
      })),
    ),
  );
}

function clonePadaUnits(padaUnits: readonly ShlokaPadaRecord[]): ShlokaPadaRecord[] {
  return padaUnits.map((pada) => ({
    ...pada,
    units: pada.units.map((unit) => ({ ...unit })),
  }));
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}
