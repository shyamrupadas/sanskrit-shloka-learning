import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  collectDesignTokens,
  cssVariableTokens,
  designTokens,
  pwaThemeTokens,
  themeNames,
  type DesignToken,
  type ThemeName,
} from "./index";

const webRoot = process.cwd();

const readWebFile = (...segments: string[]) =>
  readFileSync(path.join(webRoot, ...segments), "utf8");

const normalizeCssValue = (value: string) => value.trim().replace(/\s+/g, " ");

const extractCssVariables = (css: string) => {
  const declarations = new Map<string, string>();
  const declarationPattern = /(--[\w-]+)\s*:\s*([^;]+);/g;

  for (const match of css.matchAll(declarationPattern)) {
    const [, variableName, variableValue] = match;

    if (variableName && variableValue) {
      declarations.set(variableName, normalizeCssValue(variableValue));
    }
  }

  return declarations;
};

const extractCssBlockVariables = (css: string, selector: string) => {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`).exec(
    css,
  );

  expect(match, selector).not.toBeNull();

  return extractCssVariables(match?.[1] ?? "");
};

const expectedThemeColors = {
  "color-bg": {
    herbarium: "#F5F9F3",
    litera: "#FAF7EF",
    minimalism: "#FFFFFF",
  },
  "color-border": {
    herbarium: "#D4E1D6",
    litera: "#DFD6C6",
    minimalism: "#E6EBF2",
  },
  "color-border-strong": {
    herbarium: "#B9CDBE",
    litera: "#CDBFAA",
    minimalism: "#D2DBE7",
  },
  "color-brand": {
    herbarium: "#07603F",
    litera: "#803A27",
    minimalism: "#305FE2",
  },
  "color-brand-border": {
    herbarium: "#BCD6C4",
    litera: "#D9C7B2",
    minimalism: "#C9D9FB",
  },
  "color-brand-soft": {
    herbarium: "#DFEEE1",
    litera: "#ECE4D5",
    minimalism: "#EEF4FF",
  },
  "color-chandas-long": {
    herbarium: "#D6004D",
    litera: "#CA320D",
    minimalism: "#DE0046",
  },
  "color-chandas-long-border": {
    herbarium: "#F7C9D9",
    litera: "#F3C7B0",
    minimalism: "#FFC8D8",
  },
  "color-chandas-long-soft": {
    herbarium: "#FBE7EE",
    litera: "#FBE7DC",
    minimalism: "#FFEBF1",
  },
  "color-danger": {
    herbarium: "#A43A2F",
    litera: "#A93B2E",
    minimalism: "#C7352C",
  },
  "color-danger-border": {
    herbarium: "#DDB5AE",
    litera: "#E1B3AA",
    minimalism: "#F0B9B3",
  },
  "color-danger-soft": {
    herbarium: "#F6E3DF",
    litera: "#F6E2DD",
    minimalism: "#FDECEA",
  },
  "color-disabled-bg": {
    herbarium: "#E3ECE4",
    litera: "#E7DFD2",
    minimalism: "#ECF0F5",
  },
  "color-disabled-fg": {
    herbarium: "#8C9A92",
    litera: "#A89583",
    minimalism: "#A3AEBD",
  },
  "color-focus-ring": {
    herbarium: "#8FB9A4",
    litera: "#C9A898",
    minimalism: "#A9BFF5",
  },
  "color-overlay": {
    herbarium: "#232A2B66",
    litera: "#29221F66",
    minimalism: "#18243B66",
  },
  "color-success": {
    herbarium: "#1D6649",
    litera: "#4D6B3A",
    minimalism: "#1F7A4D",
  },
  "color-success-border": {
    herbarium: "#B3D4C1",
    litera: "#C6D5B2",
    minimalism: "#B7E0C9",
  },
  "color-success-soft": {
    herbarium: "#E1F0E6",
    litera: "#E9EFE0",
    minimalism: "#E8F6EE",
  },
  "color-surface-elevated": {
    herbarium: "#FBFDF9",
    litera: "#FFFDF8",
    minimalism: "#FFFFFF",
  },
  "color-streak-bg-active": {
    herbarium: "#FBEBD7",
    litera: "#F8E7D3",
    minimalism: "#FFF0DF",
  },
  "color-streak-bg-pending": {
    herbarium: "#E8EEE7",
    litera: "#EFEBE3",
    minimalism: "#F1F4F8",
  },
  "color-streak-completed": {
    herbarium: "#1D6649",
    litera: "#803A27",
    minimalism: "#305FE2",
  },
  "color-streak-core-active": {
    herbarium: "#FFB322",
    litera: "#FFB322",
    minimalism: "#FFB322",
  },
  "color-streak-core-pending": {
    herbarium: "#E8EEE7",
    litera: "#EFEBE3",
    minimalism: "#F1F4F8",
  },
  "color-streak-empty-border": {
    herbarium: "#698572",
    litera: "#A89583",
    minimalism: "#99A6B9",
  },
  "color-streak-flame-active": {
    herbarium: "#E8531F",
    litera: "#D94A18",
    minimalism: "#F15A24",
  },
  "color-streak-flame-pending": {
    herbarium: "#698572",
    litera: "#A89583",
    minimalism: "#99A6B9",
  },
  "color-streak-light-active": {
    herbarium: "#FFE89A",
    litera: "#FFE89A",
    minimalism: "#FFE89A",
  },
  "color-streak-number-active": {
    herbarium: "#9B4012",
    litera: "#913813",
    minimalism: "#A44312",
  },
  "color-streak-spark": {
    herbarium: "#FFA321",
    litera: "#EE9024",
    minimalism: "#FFAE27",
  },
  "color-surface-muted": {
    herbarium: "#EAF2EA",
    litera: "#F1EADD",
    minimalism: "#F5F8FC",
  },
  "color-text-inverse": {
    herbarium: "#FFFFFF",
    litera: "#FFFFFF",
    minimalism: "#FFFFFF",
  },
  "color-text-primary": {
    herbarium: "#232A2B",
    litera: "#29221F",
    minimalism: "#18243B",
  },
  "color-text-secondary": {
    herbarium: "#58675F",
    litera: "#75655C",
    minimalism: "#667288",
  },
  "color-text-tertiary": {
    herbarium: "#698572",
    litera: "#A89583",
    minimalism: "#99A6B9",
  },
  "color-transparent": {
    herbarium: "#FFFFFF00",
    litera: "#FFFFFF00",
    minimalism: "#FFFFFF00",
  },
  "color-warning": {
    herbarium: "#8A6417",
    litera: "#9A6A1F",
    minimalism: "#9A5B13",
  },
  "color-warning-border": {
    herbarium: "#D9CEA8",
    litera: "#E4C795",
    minimalism: "#F5D9A8",
  },
  "color-warning-soft": {
    herbarium: "#F2EEDC",
    litera: "#F7EBD4",
    minimalism: "#FEF4E6",
  },
  "shadow-high-color": {
    herbarium: "#232A2B24",
    litera: "#29221F24",
    minimalism: "#18243B24",
  },
  "shadow-low-color": {
    herbarium: "#232A2B0A",
    litera: "#29221F0A",
    minimalism: "#18243B0A",
  },
  "shadow-mid-color": {
    herbarium: "#232A2B14",
    litera: "#29221F14",
    minimalism: "#18243B14",
  },
} as const satisfies Record<string, Record<ThemeName, string>>;

type PenColorTokenName = keyof typeof expectedThemeColors;

const expectedPenColorSourceNames = Object.keys(
  expectedThemeColors,
) as PenColorTokenName[];

const expectedCssValue = (token: DesignToken) =>
  normalizeCssValue(token.cssValue ?? String(token.value));

const resolveAlias = (alias: string) => {
  const relativePath = alias.replace(/^@\//, "src/");
  const absolutePath = path.join(webRoot, relativePath);

  return [absolutePath, `${absolutePath}.ts`, `${absolutePath}.tsx`].some(
    existsSync,
  );
};

describe("design token contract", () => {
  it("keeps the normalized token model explicit", () => {
    expect(Object.keys(designTokens)).toEqual([
      "reference",
      "semantic",
      "typography",
      "spacing",
      "radius",
      "elevation",
      "components",
    ]);

    expect(Object.keys(designTokens.reference.palette)).toEqual([
      "brand",
      "chandas",
      "danger",
      "success",
      "warning",
      "neutral",
      "shadow",
      "streak",
    ]);

    expect(Object.keys(designTokens.components)).toEqual([
      "adminForm",
      "bottomNavigation",
      "button",
      "card",
      "emptyState",
      "input",
      "modal",
      "learningAdvice",
      "learningAttempt",
      "pageHeader",
      "settingsRow",
      "shlokaContent",
      "streakIndicator",
      "studyButton",
      "tipAccordion",
      "helpTooltip",
      "tabs",
    ]);
  });

  it("exposes only the approved shared typography contract", () => {
    const typography = designTokens.typography;

    expect(Object.keys(typography)).toEqual(["contract", "families"]);

    expect(typography.contract).toEqual({
      lineHeight: {
        body: expect.objectContaining({
          source: {
            name: "typography-body-line",
            type: "pencil-variable",
          },
          value: 1.4,
        }),
        heading: expect.objectContaining({
          source: {
            name: "typography-heading-line",
            type: "pencil-variable",
          },
          value: 1.25,
        }),
      },
      sizes: {
        h1: expect.objectContaining({
          source: { name: "typography-h1-size", type: "pencil-variable" },
          value: 24,
        }),
        h2: expect.objectContaining({
          source: { name: "typography-h2-size", type: "pencil-variable" },
          value: 18,
        }),
        h3: expect.objectContaining({
          source: { name: "typography-h3-size", type: "pencil-variable" },
          value: 16,
        }),
        p1: expect.objectContaining({
          source: { name: "typography-p1-size", type: "pencil-variable" },
          value: 12,
        }),
        p2: expect.objectContaining({
          source: { name: "typography-p2-size", type: "pencil-variable" },
          value: 14,
        }),
        p3: expect.objectContaining({
          source: { name: "typography-p3-size", type: "pencil-variable" },
          value: 16,
        }),
        p4: expect.objectContaining({
          source: { name: "typography-p4-size", type: "pencil-variable" },
          value: 22,
        }),
      },
      weights: {
        bold: expect.objectContaining({
          source: {
            name: "typography-weight-bold",
            type: "pencil-variable",
          },
          value: "500",
        }),
        medium: expect.objectContaining({
          source: {
            name: "typography-weight-medium",
            type: "pencil-variable",
          },
          value: "500",
        }),
        normal: expect.objectContaining({
          source: {
            name: "typography-weight-normal",
            type: "pencil-variable",
          },
          value: "400",
        }),
      },
    });

    expect(typography.families.ui).toMatchObject({
      source: { name: "font-ui", type: "pencil-variable" },
      value: "Roboto",
    });
    expect(designTokens.components.tabs.labelSize).toMatchObject({
      cssVariable: "--component-tab-label-size",
      source: { name: "component-tab-label-size", type: "source-value" },
      value: 14,
    });
    expect(designTokens.components.learningAttempt).toMatchObject({
      recoveryBannerPaddingY: { value: 11 },
      recoveryBannerTextSize: { value: 13 },
      stateTitleSize: { value: 28 },
      titleLineHeight: { value: 1.18 },
    });
    expect(designTokens.components.learningAdvice).toMatchObject({
      textLineHeight: { value: 1.58 },
      textSize: { value: 18 },
    });
    expect(designTokens.components.helpTooltip.iconSize.value).toBe(19);

    const legacyPencilSources = new Set([
      "font-body",
      "font-heading",
      "line-height-body",
      "line-height-reading",
      "line-height-sanskrit",
      "line-height-tight",
      "line-height-title",
      "type-body-size",
      "type-body-sm-size",
      "type-card-title-size",
      "type-display-size",
      "type-meta-size",
      "type-nav-size",
      "type-page-title-size",
      "type-sanskrit-size",
      "type-screen-title-size",
      "type-section-title-size",
      "type-transliteration-size",
      "type-weight-bold",
      "type-weight-extrabold",
      "type-weight-medium",
      "type-weight-regular",
      "type-weight-semibold",
      "typo-h1-line",
    ]);

    expect(
      collectDesignTokens()
        .filter(({ token }) => token.source.type === "pencil-variable")
        .map(({ token }) => token.source.name)
        .filter((sourceName) =>
          sourceName.startsWith("typo-") || legacyPencilSources.has(sourceName),
        ),
    ).toEqual([]);
  });

  it("exposes all three color themes with the expected pen.dev color tokens", () => {
    const referenceTokens = collectDesignTokens(designTokens.reference.palette);

    expect(referenceTokens).toHaveLength(expectedPenColorSourceNames.length);
    expect(
      new Set(referenceTokens.map(({ token }) => token.source.name)),
    ).toEqual(new Set(expectedPenColorSourceNames));

    for (const { path: tokenPath, token } of referenceTokens) {
      const sourceName = token.source.name as PenColorTokenName;
      const themeValues = expectedThemeColors[sourceName];

      expect(token.source.type, tokenPath).toBe("pencil-variable");
      expect(token.themeValues, tokenPath).toEqual(themeValues);
      expect(token.value, tokenPath).toBe(themeValues.minimalism);
      expect(token.cssVariable, tokenPath).toBe(`--${sourceName}`);
    }

    const themedTokens = collectDesignTokens().filter(
      ({ token }) => token.themeValues !== undefined,
    );

    expect(new Set(themedTokens.map(({ token }) => token.source.name))).toEqual(
      new Set(expectedPenColorSourceNames),
    );

    for (const { path: tokenPath, token } of themedTokens) {
      const sourceName = token.source.name as PenColorTokenName;
      const themeValues = expectedThemeColors[sourceName];

      expect(token.source.type, tokenPath).toBe("pencil-variable");
      expect(token.themeValues, tokenPath).toBeDefined();

      for (const theme of themeNames) {
        expect(token.themeValues?.[theme], `${tokenPath} (${theme})`).toBe(
          themeValues[theme],
        );
      }
    }

    for (const { path: tokenPath, token } of collectDesignTokens(
      designTokens.semantic.color,
    )) {
      const sourceName = token.source.name as PenColorTokenName;

      expect(token.themeValues, tokenPath).toEqual(
        expectedThemeColors[sourceName],
      );
      expect(token.cssValue, tokenPath).toBe(`var(--${sourceName})`);
    }

    const removedSourceNames = [
      "border",
      "button-primary-bg",
      "button-primary-fg",
      "button-secondary-bg",
      "button-secondary-fg",
      "color-bg-app",
      "color-bg-elevated",
      "color-brand-hover",
      "color-danger-hover",
      "color-icon-muted",
      "color-info-bg",
      "color-info-border",
      "color-info-fg",
      "color-streak-flame-end",
      "color-streak-flame-inner",
      "color-streak-flame-start",
      "color-surface",
      "color-surface-inset",
      "color-surface-translucent",
      "color-success-bg",
      "color-success-fg",
      "color-text-placeholder",
      "color-warning-bg",
      "color-warning-fg",
      "input-bg",
      "input-border",
      "input-border-focus",
      "shadow-streak-color",
    ];
    const allSourceNames = collectDesignTokens().map(
      ({ token }) => token.source.name,
    );

    expect(
      allSourceNames.filter((sourceName) =>
        removedSourceNames.includes(sourceName),
      ),
    ).toEqual([]);
    expect(designTokens.semantic.color).not.toHaveProperty("placeholder");
    expect(designTokens.semantic.color).not.toHaveProperty("primaryHover");
    expect(designTokens.semantic.color).not.toHaveProperty("surfaceInset");
  });

  it("keeps non-color tokens common and binds shadow geometry to thematic colors", () => {
    expect(designTokens.typography.contract.lineHeight.body.themeValues).toBeUndefined();
    expect(designTokens.spacing["4"].themeValues).toBeUndefined();
    expect(designTokens.spacing.screenGutter).toMatchObject({
      cssVariable: "--screen-gutter",
      source: { name: "screen-gutter", type: "pencil-variable" },
      value: 24,
    });
    expect(designTokens.radius.md.themeValues).toBeUndefined();

    expect(designTokens.elevation.high.value).toBe(
      "0 16px 40px 0 var(--shadow-high-color)",
    );
    expect(designTokens.elevation.low.value).toBe(
      "0 1px 2px 0 var(--shadow-low-color)",
    );
    expect(designTokens.elevation.mid.value).toBe(
      "0 8px 24px 0 var(--shadow-mid-color)",
    );
    expect(designTokens.elevation.high.themeValues).toBeUndefined();
    expect(designTokens.elevation.low.themeValues).toBeUndefined();
    expect(designTokens.elevation.mid.themeValues).toBeUndefined();
    expect(designTokens.elevation.highColor.themeValues).toEqual(
      expectedThemeColors["shadow-high-color"],
    );
    expect(designTokens.elevation.lowColor.themeValues).toEqual(
      expectedThemeColors["shadow-low-color"],
    );
    expect(designTokens.elevation.midColor.themeValues).toEqual(
      expectedThemeColors["shadow-mid-color"],
    );
  });

  it("links every code token to Pencil or a declared source value", () => {
    const tokens = collectDesignTokens();

    expect(tokens.length).toBeGreaterThan(0);

    for (const { path: tokenPath, token } of tokens) {
      expect(token.value, tokenPath).not.toBe("");

      if (token.source.type === "pencil-variable") {
        expect(token.source.name, tokenPath).toMatch(/^[\w-]+$/);
        continue;
      }

      expect(token.source.type, tokenPath).toBe("source-value");
      expect(token.source.name, tokenPath).toMatch(/^[\w-]+$/);
      expect(token.source.description, tokenPath).not.toBe("");
    }
  });

  it("keeps CSS variables and all three themes synchronized", () => {
    const css = readWebFile("src", "app", "styles.css");
    const declarations = extractCssVariables(css);
    const minimalismBlock = extractCssBlockVariables(css, ":root");
    const literaBlock = extractCssBlockVariables(
      css,
      ':root[data-theme="litera"]',
    );
    const herbariumBlock = extractCssBlockVariables(
      css,
      ':root[data-theme="herbarium"]',
    );

    expect(css).not.toContain("@fontsource-variable/inter");
    expect(css).not.toContain("@fontsource-variable/geist");
    expect(css).not.toContain("oklch(");
    expect(css).not.toContain("@custom-variant dark");
    expect(css).not.toContain("prefers-color-scheme");
    expect(css).toContain("color-scheme: light;");
    expect(css).not.toMatch(
      /--(?:font-heading|font-family-heading-token|font-size-(?:body|body-sm|caption|card-title|meta|nav|page-title|sanskrit|screen-title|section-title)|line-height-(?:body|reading|sanskrit|title))\s*:/,
    );
    expect(css).not.toMatch(/\.font-sanskrit-(?:title|text)\b/);

    for (const { path: tokenPath, token } of cssVariableTokens) {
      expect(minimalismBlock.get(token.cssVariable!), tokenPath).toBe(
        expectedCssValue(token),
      );
    }

    const rawColorTokens = collectDesignTokens(
      designTokens.reference.palette,
    );
    const rawColorVariables = new Set(
      rawColorTokens.map(({ token }) => token.cssVariable!),
    );

    expect(rawColorVariables.size).toBe(expectedPenColorSourceNames.length);
    expect(new Set(literaBlock.keys())).toEqual(rawColorVariables);
    expect(new Set(herbariumBlock.keys())).toEqual(rawColorVariables);

    for (const theme of ["litera", "herbarium"] as const) {
      const block = theme === "litera" ? literaBlock : herbariumBlock;

      for (const { path: tokenPath, token } of rawColorTokens) {
        expect(
          block.get(token.cssVariable!),
          `${tokenPath} (${theme})`,
        ).toBe(token.themeValues?.[theme]);
      }
    }

    const allowedHexValues = new Set(
      Object.values(expectedThemeColors)
        .flatMap((colors) => Object.values(colors))
        .map((value) => value.toUpperCase()),
    );
    const cssHexValues = [
      ...new Set(css.match(/#[0-9A-Fa-f]{6,8}/g) ?? []),
    ];

    expect(
      cssHexValues.filter(
        (hexValue) => !allowedHexValues.has(hexValue.toUpperCase()),
      ),
    ).toEqual([]);

    for (const legacyVariable of [
      "--info-border",
      "--placeholder",
      "--primary-hover",
      "--sidebar",
      "--surface-inset",
      "--streak-flame-end",
      "--streak-flame-inner",
      "--streak-flame-start",
      "--shadow-streak-color",
    ]) {
      expect(declarations.has(legacyVariable), legacyVariable).toBe(false);
      expect(css, legacyVariable).not.toContain(`${legacyVariable}:`);
    }

    expect(declarations.get("--brand-border")).toBe(
      "var(--color-brand-border)",
    );
    expect(declarations.get("--component-tip-accordion-border")).toBe(
      "var(--color-border)",
    );
  });

  it("ships local Roboto faces for UI, Sanskrit and transliteration", () => {
    const css = readWebFile("src", "app", "styles.css");
    const regularFontPath = path.join(
      webRoot,
      "src",
      "assets",
      "fonts",
      "roboto-regular.ttf",
    );
    const mediumFontPath = path.join(
      webRoot,
      "src",
      "assets",
      "fonts",
      "roboto-medium.ttf",
    );
    const boldFontPath = path.join(
      webRoot,
      "src",
      "assets",
      "fonts",
      "roboto-bold.ttf",
    );
    expect(designTokens.typography.families.sanskrit).toMatchObject({
      source: { name: "font-sanskrit", type: "pencil-variable" },
      value: "Roboto",
    });
    expect(designTokens.typography.families.transliteration).toMatchObject({
      source: { name: "font-transliteration", type: "pencil-variable" },
      value: "Roboto",
    });
    expect(css).toMatch(
      /@font-face\s*{[^}]*font-family:\s*"Roboto";[^}]*roboto-regular\.ttf[^}]*font-style:\s*normal;[^}]*font-weight:\s*400;[^}]*}/s,
    );
    expect(css).toMatch(
      /@font-face\s*{[^}]*font-family:\s*"Roboto";[^}]*roboto-medium\.ttf[^}]*font-style:\s*normal;[^}]*font-weight:\s*500;[^}]*}/s,
    );
    expect(css).toMatch(
      /@font-face\s*{[^}]*font-family:\s*"Roboto";[^}]*roboto-bold\.ttf[^}]*font-style:\s*normal;[^}]*font-weight:\s*700;[^}]*}/s,
    );
    expect(css).not.toMatch(/@font-face\s*{[^}]*(?:https?:)?\/\//s);
    expect(existsSync(regularFontPath)).toBe(true);
    expect(existsSync(mediumFontPath)).toBe(true);
    expect(existsSync(boldFontPath)).toBe(true);
  });

  it("uses Shlokahub for installation and separates the tab and home screen icons", () => {
    const manifest = JSON.parse(readWebFile("public", "manifest.webmanifest"));
    const html = new DOMParser().parseFromString(
      readWebFile("index.html"),
      "text/html",
    );
    const appleTitle = html.querySelector('meta[name="apple-mobile-web-app-title"]');
    const favicon = html.querySelector('link[rel="icon"]');
    const appleIcon = html.querySelector('link[rel="apple-touch-icon"]');

    expect(manifest).toMatchObject({
      name: "Shlokahub",
      short_name: "Shlokahub",
    });
    expect(appleTitle?.getAttribute("content")).toBe("Shlokahub");
    expect(favicon?.getAttribute("href")).toBe("/icons/favicon.svg");
    expect(appleIcon?.getAttribute("href")).toBe("/icons/apple-touch-icon.png");
  });

  it("keeps PWA theme artifacts synchronized", () => {
    const manifest = JSON.parse(
      readWebFile("public", "manifest.webmanifest"),
    ) as { background_color: string };
    const html = new DOMParser().parseFromString(
      readWebFile("index.html"),
      "text/html",
    );

    const viewport = html.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const themeColor = html.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );

    expect(manifest).not.toHaveProperty("theme_color");
    expect(manifest.background_color).toBe(
      pwaThemeTokens.backgroundColor.value,
    );
    expect(viewport?.content).toContain("viewport-fit=cover");
    expect(themeColor?.content).toBe(pwaThemeTokens.themeColor.value);

    const faviconColors = new Set(
      readWebFile("public", "icons", "favicon.svg").match(
        /#[0-9A-Fa-f]{6,8}/g,
      ),
    );
    expect(faviconColors).toEqual(
      new Set([
        pwaThemeTokens.backgroundColor.value,
        pwaThemeTokens.faviconBackground.value,
      ]),
    );

    const maskableIconColors = new Set(
      readWebFile("public", "icons", "maskable-icon.svg").match(
        /#[0-9A-Fa-f]{6,8}/g,
      ),
    );
    expect(maskableIconColors).toEqual(
      new Set([
        pwaThemeTokens.backgroundColor.value,
        pwaThemeTokens.iconBrand.value,
      ]),
    );
  });

  it("points shadcn at the actual CSS entrypoint and aliases", () => {
    const config = JSON.parse(readWebFile("components.json")) as {
      aliases: Record<string, string>;
      tailwind: { css: string };
    };

    expect(config.tailwind.css).toBe("src/app/styles.css");
    expect(existsSync(path.join(webRoot, config.tailwind.css))).toBe(true);
    expect(config.aliases).toEqual({
      components: "@/shared/ui",
      lib: "@/shared/lib",
      ui: "@/shared/ui",
      utils: "@/shared/lib/utils",
    });

    for (const alias of Object.values(config.aliases)) {
      expect(resolveAlias(alias), alias).toBe(true);
    }
  });
});
