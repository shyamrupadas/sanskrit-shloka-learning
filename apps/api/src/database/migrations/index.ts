import type { Migration } from "../migration-runner.js";
import { initialAuthMigration } from "./0001-initial-auth.js";
import { catalogMigration } from "./0002-catalog.js";
import { sourceChapterCodeScopeMigration } from "./0003-source-chapter-code-scope.js";
import { accountSettingsMigration } from "./0004-account-settings.js";
import { userShlokasMigration } from "./0005-user-shlokas.js";
import { reviewingStartedAtMigration } from "./0006-reviewing-started-at.js";
import { reviewHistoryMigration } from "./0007-review-history.js";
import { materializedShlokaDisplayTitleMigration } from "./0008-materialized-shloka-display-title.js";
import { learningActivityUserDayMigration } from "./0009-learning-activity-user-day.js";
import { numericSourceLocationCodesMigration } from "./0010-numeric-source-location-codes.js";

import { learningTipsMigration } from "./0011-learning-tips.js";
import { shlokaUnitsMigration } from "./0012-shloka-units.js";
import { readingModesMigration } from "./0013-reading-modes.js";
import { accountTransliterationMigration } from "./0014-account-transliteration.js";

export const migrations: readonly Migration[] = [
  initialAuthMigration,
  catalogMigration,
  sourceChapterCodeScopeMigration,
  accountSettingsMigration,
  userShlokasMigration,
  reviewingStartedAtMigration,
  reviewHistoryMigration,
  materializedShlokaDisplayTitleMigration,
  learningActivityUserDayMigration,
  numericSourceLocationCodesMigration,
  learningTipsMigration,
  shlokaUnitsMigration,
  readingModesMigration,
  accountTransliterationMigration,
];
