import { strings } from "@/shared/i18n";
import { useAccountSettings } from "@/shared/session";

import type { ShlokaReadingModes } from "./shloka-content";

export function useShlokaReadingModes(): ShlokaReadingModes {
  const { query, settings, isSaving, saveError, update } = useAccountSettings();

  return {
    syllableHighlighting: {
      pressed: settings?.syllableHighlighting ?? false,
      disabled: !settings || isSaving("syllableHighlighting"),
      onToggle: () => update({ syllableHighlighting: !settings?.syllableHighlighting }),
    },
    wordByWordTranslation: {
      pressed: settings?.wordByWordTranslation ?? false,
      disabled: !settings || isSaving("wordByWordTranslation"),
      onToggle: () => update({ wordByWordTranslation: !settings?.wordByWordTranslation }),
    },
    error: saveError ? strings.settings.saveError : query.error && !settings ? strings.settings.loadError : undefined,
  };
}
