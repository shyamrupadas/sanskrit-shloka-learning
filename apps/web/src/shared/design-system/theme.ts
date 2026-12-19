import {
  DEFAULT_THEME,
  designTokens,
  getThemeTokenValue,
  themeNames,
  type ThemeName,
} from "@/shared/design-system/tokens";

export { DEFAULT_THEME, themeNames, type ThemeName };

const isThemeName = (value: unknown): value is ThemeName =>
  typeof value === "string" && (themeNames as readonly string[]).includes(value);

export const resolveTheme = (value: unknown): ThemeName =>
  isThemeName(value) ? value : DEFAULT_THEME;

const primaryThemeColorFor = (theme: ThemeName) =>
  getThemeTokenValue(designTokens.semantic.color.primary, theme);

export const getThemeColor = (theme: ThemeName) =>
  primaryThemeColorFor(resolveTheme(theme));

export const applyTheme = (
  theme: ThemeName,
  targetDocument?: Document,
): ThemeName => {
  const resolvedTheme = resolveTheme(theme);
  const documentRef =
    targetDocument ??
    (typeof document === "undefined" ? undefined : document);

  if (!documentRef) {
    return resolvedTheme;
  }

  const root = documentRef.documentElement;
  root.dataset.theme = resolvedTheme;
  root.style.colorScheme = "light";

  const themeColorMeta = documentRef.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  themeColorMeta?.setAttribute("content", primaryThemeColorFor(resolvedTheme));

  return resolvedTheme;
};
