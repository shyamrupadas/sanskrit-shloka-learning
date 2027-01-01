import type { Migration } from "../migration-runner.js";

export const readingModesMigration: Migration = {
  id: "0013_reading_modes",
  statements: [
    `alter table accounts
      add column if not exists syllable_highlighting boolean not null default false,
      add column if not exists word_by_word_translation boolean not null default false`,
  ],
};
