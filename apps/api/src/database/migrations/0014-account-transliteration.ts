import type { Migration } from "../migration-runner.js";

export const accountTransliterationMigration: Migration = {
  id: "0014_account_transliteration",
  statements: [
    `alter table accounts
      add column if not exists transliteration text not null default 'ru'
        check (transliteration in ('ru', 'en'))`,
  ],
};
