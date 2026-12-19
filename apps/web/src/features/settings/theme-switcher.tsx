import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { RadioGroup } from "radix-ui";

import { SettingsRow } from "@/shared/design-system/components";
import {
  applyTheme,
  readStoredTheme,
  resolveTheme,
  themeNames,
  writeStoredTheme,
  type ThemeName,
} from "@/shared/design-system/theme";
import { strings } from "@/shared/i18n";
import { Button } from "@/shared/ui/button";

export function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeName>(readStoredTheme);
  const titleId = useId();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function selectTheme(nextTheme: ThemeName) {
    if (nextTheme === theme) {
      return;
    }

    writeStoredTheme(nextTheme);
    setTheme(nextTheme);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
      return;
    }

    const currentIndex = themeNames.indexOf(theme);
    let nextIndex: number;

    switch (event.key) {
      case "ArrowLeft":
      case "ArrowUp":
        nextIndex = (currentIndex - 1 + themeNames.length) % themeNames.length;
        break;
      case "ArrowRight":
      case "ArrowDown":
        nextIndex = (currentIndex + 1) % themeNames.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = themeNames.length - 1;
        break;
      default:
        return;
    }

    const nextTheme = themeNames[nextIndex];

    if (nextTheme) {
      selectTheme(nextTheme);
    }
  }

  return (
    <SettingsRow
      action={
        <RadioGroup.Root
          aria-labelledby={titleId}
          className="ml-auto flex h-9 w-full min-w-0 max-w-64 items-center gap-[3px] rounded-full bg-[var(--color-surface-muted)] p-[3px]"
          onValueChange={(value) => selectTheme(resolveTheme(value))}
          value={theme}
        >
          {themeNames.map((option) => (
            <RadioGroup.Item asChild key={option} value={option}>
              <Button
                className="h-full min-w-0 flex-1 rounded-full px-2 text-[length:var(--typography-p1-size)] transition-colors focus-visible:ring-[var(--color-focus-ring)] data-[state=checked]:bg-[var(--color-surface-elevated)] data-[state=checked]:font-semibold data-[state=checked]:text-[var(--color-brand)] data-[state=checked]:hover:bg-[var(--color-surface-elevated)] data-[state=checked]:hover:text-[var(--color-brand)] data-[state=unchecked]:bg-transparent data-[state=unchecked]:font-medium data-[state=unchecked]:text-[var(--color-text-secondary)] data-[state=unchecked]:hover:bg-transparent data-[state=unchecked]:hover:text-[var(--color-text-secondary)]"
                onKeyDown={handleKeyDown}
                size="lg"
                type="button"
                variant="ghost"
              >
                {strings.settings.themes[option]}
              </Button>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      }
      actionLayout="fill"
      title={strings.settings.theme}
      titleId={titleId}
      titleVariant="p3"
      titleWeight="medium"
    />
  );
}
