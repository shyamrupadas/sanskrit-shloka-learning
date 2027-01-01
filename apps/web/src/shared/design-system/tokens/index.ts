export type TokenPrimitive = number | string;

export const themeNames = ["minimalism", "litera", "herbarium"] as const;
export type ThemeName = (typeof themeNames)[number];
export const DEFAULT_THEME = "minimalism" as const satisfies ThemeName;
export type ThemeTokenValues<T extends TokenPrimitive = TokenPrimitive> = {
  [Theme in ThemeName]: T;
};

export type TokenSource =
  | {
      name: string;
      type: "pencil-variable";
    }
  | {
      description: string;
      name: string;
      type: "source-value";
    };

export type DesignToken<T extends TokenPrimitive = TokenPrimitive> = {
  cssValue?: string;
  cssVariable?: `--${string}`;
  source: TokenSource;
  themeValues?: ThemeTokenValues<T>;
  value: T;
};

export type FlattenedDesignToken = {
  path: string;
  token: DesignToken;
};

type TokenOptions = Pick<DesignToken, "cssValue" | "cssVariable">;

const penColorValues = {
  "color-bg": { herbarium: "#F5F9F3", litera: "#FAF7EF", minimalism: "#FFFFFF" },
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
} as const satisfies Record<string, ThemeTokenValues<string>>;

type PenColorTokenName = keyof typeof penColorValues;

const fromPencil = <T extends TokenPrimitive>(
  value: T,
  name: string,
  options: TokenOptions = {},
): DesignToken<T> => ({
  ...options,
  source: { name, type: "pencil-variable" },
  value,
});

const fromPencilColor = (
  name: PenColorTokenName,
  options: TokenOptions = {},
): DesignToken<string> => ({
  ...options,
  source: { name, type: "pencil-variable" },
  themeValues: { ...penColorValues[name] },
  value: penColorValues[name][DEFAULT_THEME],
});

const fromPencilColorAlias = (
  name: PenColorTokenName,
  cssVariable: `--${string}`,
): DesignToken<string> =>
  fromPencilColor(name, {
    cssValue: `var(--${name})`,
    cssVariable,
  });

export const getThemeTokenValue = <T extends TokenPrimitive>(
  token: DesignToken<T>,
  theme: ThemeName,
): T => token.themeValues?.[theme] ?? token.value;

const fromSource = <T extends TokenPrimitive>(
  value: T,
  name: string,
  description: string,
  options: TokenOptions = {},
): DesignToken<T> => ({
  ...options,
  source: { description, name, type: "source-value" },
  value,
});

const px = (value: number) => `${value}px`;

const fromPencilPx = (value: number, name: string) =>
  fromPencil(value, name, {
    cssValue: px(value),
    cssVariable: `--${name}`,
  });

export const designTokens = {
  reference: {
    palette: {
      brand: {
        base: fromPencilColor("color-brand", {
          cssVariable: "--color-brand",
        }),
        border: fromPencilColor("color-brand-border", {
          cssVariable: "--color-brand-border",
        }),
        focus: fromPencilColor("color-focus-ring", {
          cssVariable: "--color-focus-ring",
        }),
        soft: fromPencilColor("color-brand-soft", {
          cssVariable: "--color-brand-soft",
        }),
      },
      chandas: {
        long: fromPencilColor("color-chandas-long", {
          cssVariable: "--color-chandas-long",
        }),
        longBorder: fromPencilColor("color-chandas-long-border", {
          cssVariable: "--color-chandas-long-border",
        }),
        longSoft: fromPencilColor("color-chandas-long-soft", {
          cssVariable: "--color-chandas-long-soft",
        }),
      },
      danger: {
        base: fromPencilColor("color-danger", {
          cssVariable: "--color-danger",
        }),
        border: fromPencilColor("color-danger-border", {
          cssVariable: "--color-danger-border",
        }),
        soft: fromPencilColor("color-danger-soft", {
          cssVariable: "--color-danger-soft",
        }),
      },
      success: {
        base: fromPencilColor("color-success", {
          cssVariable: "--color-success",
        }),
        border: fromPencilColor("color-success-border", {
          cssVariable: "--color-success-border",
        }),
        soft: fromPencilColor("color-success-soft", {
          cssVariable: "--color-success-soft",
        }),
      },
      warning: {
        base: fromPencilColor("color-warning", {
          cssVariable: "--color-warning",
        }),
        border: fromPencilColor("color-warning-border", {
          cssVariable: "--color-warning-border",
        }),
        soft: fromPencilColor("color-warning-soft", {
          cssVariable: "--color-warning-soft",
        }),
      },
      neutral: {
        bg: fromPencilColor("color-bg", {
          cssVariable: "--color-bg",
        }),
        border: fromPencilColor("color-border", {
          cssVariable: "--color-border",
        }),
        borderStrong: fromPencilColor("color-border-strong", {
          cssVariable: "--color-border-strong",
        }),
        disabledBg: fromPencilColor("color-disabled-bg", {
          cssVariable: "--color-disabled-bg",
        }),
        disabledFg: fromPencilColor("color-disabled-fg", {
          cssVariable: "--color-disabled-fg",
        }),
        overlay: fromPencilColor("color-overlay", {
          cssVariable: "--color-overlay",
        }),
        surfaceElevated: fromPencilColor("color-surface-elevated", {
          cssVariable: "--color-surface-elevated",
        }),
        surfaceMuted: fromPencilColor("color-surface-muted", {
          cssVariable: "--color-surface-muted",
        }),
        textInverse: fromPencilColor("color-text-inverse", {
          cssVariable: "--color-text-inverse",
        }),
        textPrimary: fromPencilColor("color-text-primary", {
          cssVariable: "--color-text-primary",
        }),
        textSecondary: fromPencilColor("color-text-secondary", {
          cssVariable: "--color-text-secondary",
        }),
        textTertiary: fromPencilColor("color-text-tertiary", {
          cssVariable: "--color-text-tertiary",
        }),
        transparent: fromPencilColor("color-transparent", {
          cssVariable: "--color-transparent",
        }),
      },
      shadow: {
        high: fromPencilColor("shadow-high-color", {
          cssVariable: "--shadow-high-color",
        }),
        low: fromPencilColor("shadow-low-color", {
          cssVariable: "--shadow-low-color",
        }),
        mid: fromPencilColor("shadow-mid-color", {
          cssVariable: "--shadow-mid-color",
        }),
      },
      streak: {
        activeBackground: fromPencilColor("color-streak-bg-active", {
          cssVariable: "--color-streak-bg-active",
        }),
        activeCore: fromPencilColor("color-streak-core-active", {
          cssVariable: "--color-streak-core-active",
        }),
        activeFlame: fromPencilColor("color-streak-flame-active", {
          cssVariable: "--color-streak-flame-active",
        }),
        activeLight: fromPencilColor("color-streak-light-active", {
          cssVariable: "--color-streak-light-active",
        }),
        activeNumber: fromPencilColor("color-streak-number-active", {
          cssVariable: "--color-streak-number-active",
        }),
        completed: fromPencilColor("color-streak-completed", {
          cssVariable: "--color-streak-completed",
        }),
        emptyBorder: fromPencilColor("color-streak-empty-border", {
          cssVariable: "--color-streak-empty-border",
        }),
        pendingBackground: fromPencilColor("color-streak-bg-pending", {
          cssVariable: "--color-streak-bg-pending",
        }),
        pendingCore: fromPencilColor("color-streak-core-pending", {
          cssVariable: "--color-streak-core-pending",
        }),
        pendingFlame: fromPencilColor("color-streak-flame-pending", {
          cssVariable: "--color-streak-flame-pending",
        }),
        spark: fromPencilColor("color-streak-spark", {
          cssVariable: "--color-streak-spark",
        }),
      },
    },
  },
  semantic: {
    color: {
      accent: fromPencilColorAlias("color-brand-soft", "--accent"),
      accentForeground: fromPencilColorAlias("color-brand", "--accent-foreground"),
      background: fromPencilColorAlias("color-bg", "--background"),
      border: fromPencilColorAlias("color-border", "--border"),
      borderStrong: fromPencilColorAlias(
        "color-border-strong",
        "--border-strong",
      ),
      brandBorder: fromPencilColorAlias(
        "color-brand-border",
        "--brand-border",
      ),
      card: fromPencilColorAlias("color-surface-elevated", "--card"),
      cardForeground: fromPencilColorAlias(
        "color-text-primary",
        "--card-foreground",
      ),
      chartDanger: fromPencilColorAlias("color-danger", "--chart-4"),
      chartMuted: fromPencilColorAlias("color-text-tertiary", "--chart-5"),
      chartPrimary: fromPencilColorAlias("color-brand", "--chart-1"),
      chartSuccess: fromPencilColorAlias("color-success", "--chart-2"),
      chartWarning: fromPencilColorAlias("color-warning", "--chart-3"),
      dangerBackground: fromPencilColorAlias(
        "color-danger-soft",
        "--danger-background",
      ),
      dangerBorder: fromPencilColorAlias(
        "color-danger-border",
        "--danger-border",
      ),
      destructive: fromPencilColorAlias("color-danger", "--destructive"),
      destructiveForeground: fromPencilColorAlias(
        "color-text-inverse",
        "--destructive-foreground",
      ),
      disabledBackground: fromPencilColorAlias(
        "color-disabled-bg",
        "--disabled-background",
      ),
      disabledForeground: fromPencilColorAlias(
        "color-disabled-fg",
        "--disabled-foreground",
      ),
      foreground: fromPencilColorAlias("color-text-primary", "--foreground"),
      input: fromPencilColorAlias("color-border", "--input"),
      inverseForeground: fromPencilColorAlias(
        "color-text-inverse",
        "--inverse-foreground",
      ),
      muted: fromPencilColorAlias("color-surface-muted", "--muted"),
      mutedForeground: fromPencilColorAlias(
        "color-text-secondary",
        "--muted-foreground",
      ),
      overlay: fromPencilColorAlias("color-overlay", "--overlay"),
      popover: fromPencilColorAlias("color-surface-elevated", "--popover"),
      popoverForeground: fromPencilColorAlias(
        "color-text-primary",
        "--popover-foreground",
      ),
      primary: fromPencilColorAlias("color-brand", "--primary"),
      primaryForeground: fromPencilColorAlias(
        "color-text-inverse",
        "--primary-foreground",
      ),
      ring: fromPencilColorAlias("color-focus-ring", "--ring"),
      secondary: fromPencilColorAlias("color-brand-soft", "--secondary"),
      secondaryForeground: fromPencilColorAlias(
        "color-brand",
        "--secondary-foreground",
      ),
      success: fromPencilColorAlias("color-success", "--success"),
      successBackground: fromPencilColorAlias(
        "color-success-soft",
        "--success-background",
      ),
      successBorder: fromPencilColorAlias(
        "color-success-border",
        "--success-border",
      ),
      warning: fromPencilColorAlias("color-warning", "--warning"),
      warningBackground: fromPencilColorAlias(
        "color-warning-soft",
        "--warning-background",
      ),
      warningBorder: fromPencilColorAlias(
        "color-warning-border",
        "--warning-border",
      ),
    },
  },
  typography: {
    contract: {
      lineHeight: {
        body: fromPencil(1.4, "typography-body-line", {
          cssValue: "1.4",
          cssVariable: "--typography-body-line-height",
        }),
        heading: fromPencil(1.25, "typography-heading-line", {
          cssValue: "1.25",
          cssVariable: "--typography-heading-line-height",
        }),
      },
      sizes: {
        h1: fromPencilPx(24, "typography-h1-size"),
        h2: fromPencil(18, "typography-h2-size", {
          cssValue: px(18),
          cssVariable: "--typography-h2-size",
        }),
        h3: fromPencil(16, "typography-h3-size", {
          cssValue: px(16),
          cssVariable: "--typography-h3-size",
        }),
        p1: fromPencil(12, "typography-p1-size", {
          cssValue: px(12),
          cssVariable: "--typography-p1-size",
        }),
        p2: fromPencilPx(14, "typography-p2-size"),
        p3: fromPencilPx(16, "typography-p3-size"),
        p4: fromPencil(22, "typography-p4-size", {
          cssValue: px(22),
          cssVariable: "--typography-p4-size",
        }),
      },
      weights: {
        bold: fromPencil("500", "typography-weight-bold", {
          cssVariable: "--typography-weight-bold",
        }),
        medium: fromPencil("500", "typography-weight-medium", {
          cssVariable: "--typography-weight-medium",
        }),
        normal: fromPencil("400", "typography-weight-normal", {
          cssVariable: "--typography-weight-normal",
        }),
      },
    },
    families: {
      data: fromPencil("IBM Plex Mono", "font-data", {
        cssValue:
          '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        cssVariable: "--font-family-data-token",
      }),
      sanskrit: fromPencil("Roboto", "font-sanskrit", {
        cssValue: "var(--font-family-sans-token)",
        cssVariable: "--font-family-sanskrit-token",
      }),
      transliteration: fromPencil("Roboto", "font-transliteration"),
      ui: fromPencil("Roboto", "font-ui", {
        cssValue: '"Roboto", ui-sans-serif, system-ui, sans-serif',
        cssVariable: "--font-family-sans-token",
      }),
    },
  },
  spacing: {
    "0": fromPencil(0, "space-0", {
      cssValue: px(0),
      cssVariable: "--space-0",
    }),
    "1": fromPencil(4, "space-1", {
      cssValue: px(4),
      cssVariable: "--space-1",
    }),
    "2": fromPencil(8, "space-2", {
      cssValue: px(8),
      cssVariable: "--space-2",
    }),
    "3": fromPencil(12, "space-3", {
      cssValue: px(12),
      cssVariable: "--space-3",
    }),
    "4": fromPencil(16, "space-4", {
      cssValue: px(16),
      cssVariable: "--space-4",
    }),
    "5": fromPencil(20, "space-5", {
      cssValue: px(20),
      cssVariable: "--space-5",
    }),
    "6": fromPencil(24, "space-6", {
      cssValue: px(24),
      cssVariable: "--space-6",
    }),
    "8": fromPencil(32, "space-8", {
      cssValue: px(32),
      cssVariable: "--space-8",
    }),
    "10": fromPencil(40, "space-10"),
    "12": fromPencil(48, "space-12"),
    screenGutter: fromPencil(24, "screen-gutter", {
      cssValue: px(24),
      cssVariable: "--screen-gutter",
    }),
    screenSectionGap: fromPencil(24, "screen-section-gap", {
      cssValue: px(24),
      cssVariable: "--screen-section-gap",
    }),
  },
  radius: {
    default: fromPencil(8, "radius", {
      cssValue: px(8),
      cssVariable: "--radius",
    }),
    lg: fromPencil(12, "radius-lg", {
      cssValue: px(12),
      cssVariable: "--radius-large-token",
    }),
    md: fromPencil(8, "radius-md", {
      cssValue: px(8),
      cssVariable: "--radius-medium-token",
    }),
    none: fromPencil(0, "radius-none"),
    pill: fromPencil(999, "radius-pill", {
      cssValue: px(999),
      cssVariable: "--radius-pill-token",
    }),
    sm: fromPencil(6, "radius-sm", {
      cssValue: px(6),
      cssVariable: "--radius-small-token",
    }),
    xl: fromPencil(16, "radius-xl", {
      cssValue: px(16),
      cssVariable: "--radius-extra-large-token",
    }),
  },
  elevation: {
    high: fromSource(
      "0 16px 40px 0 var(--shadow-high-color)",
      "shadow-high",
      "CSS shadow geometry paired with Pencil shadow-high-color.",
      { cssVariable: "--shadow-high" },
    ),
    highColor: fromPencilColor("shadow-high-color", {
      cssVariable: "--shadow-high-color",
    }),
    low: fromSource(
      "0 1px 2px 0 var(--shadow-low-color)",
      "shadow-low",
      "CSS shadow geometry paired with Pencil shadow-low-color.",
      { cssVariable: "--shadow-low" },
    ),
    lowColor: fromPencilColor("shadow-low-color", {
      cssVariable: "--shadow-low-color",
    }),
    mid: fromSource(
      "0 8px 24px 0 var(--shadow-mid-color)",
      "shadow-mid",
      "CSS shadow geometry paired with Pencil shadow-mid-color.",
      { cssVariable: "--shadow-mid" },
    ),
    midColor: fromPencilColor("shadow-mid-color", {
      cssVariable: "--shadow-mid-color",
    }),
  },
  components: {
    adminForm: {
      fieldGap: fromSource(
        20,
        "component-admin-form-field-gap",
        "Field spacing measured from Product / Source Admin Form (QUgwl) and Product / Shloka Admin Form (gkqb9); Pencil has no named component variable for this value.",
        {
          cssValue: px(20),
          cssVariable: "--component-admin-form-field-gap",
        },
      ),
      nestedInset: fromSource(
        16,
        "component-admin-form-nested-inset",
        "Nested chapter inset measured from Product / Source Admin Form (QUgwl); Pencil has no named component variable for this value.",
        {
          cssValue: px(16),
          cssVariable: "--component-admin-form-nested-inset",
        },
      ),
      sectionGap: fromSource(
        40,
        "component-admin-form-section-gap",
        "Fields-to-actions spacing measured from Product / Source Admin Form (QUgwl) and Product / Shloka Admin Form (gkqb9); Pencil has no named component variable for this value.",
        {
          cssValue: px(40),
          cssVariable: "--component-admin-form-section-gap",
        },
      ),
    },
    bottomNavigation: {
      background: fromPencilColorAlias(
        "color-bg",
        "--component-bottom-nav-background",
      ),
      border: fromPencilColorAlias(
        "color-transparent",
        "--component-bottom-nav-border",
      ),
      gap: fromSource(
        0,
        "component-bottom-nav-gap",
        "Item gap measured from Product / Bottom Navigation (S7Pta); Pencil has no named variable for this value.",
        {
          cssValue: px(0),
          cssVariable: "--component-bottom-nav-gap",
        },
      ),
      height: fromPencilPx(56, "component-bottom-nav-height"),
      iconSize: fromPencil(22, "component-nav-icon-size", {
        cssValue: px(22),
        cssVariable: "--component-bottom-nav-icon-size",
      }),
      itemGap: fromPencilPx(2, "component-bottom-nav-item-gap"),
      itemRadius: fromPencil(0, "radius-none", {
        cssValue: px(0),
        cssVariable: "--component-bottom-nav-item-radius",
      }),
      labelSize: fromPencilPx(12, "component-bottom-nav-label-size"),
      labelLineHeight: fromSource(
        15,
        "component-bottom-nav-label-line-height",
        "Bottom navigation (S7Pta): component-bottom-nav-label-line × component-bottom-nav-label-size.",
        {
          cssValue: px(15),
          cssVariable: "--component-bottom-nav-label-line-height",
        },
      ),
      padding: fromSource(
        "4px 0",
        "component-bottom-nav-padding",
        "Bottom navigation (S7Pta) uses space-1 vertically and no horizontal padding.",
        {
          cssVariable: "--component-bottom-nav-padding",
        },
      ),
      radius: fromPencil(0, "radius-none", {
        cssValue: px(0),
        cssVariable: "--component-bottom-nav-radius",
      }),
      shadow: fromSource(
        "0 -4px 16px 0 var(--shadow-mid-color)",
        "component-bottom-nav-shadow",
        "Previous Product / Bottom Navigation (S7Pta) shadow geometry from before 25132fd, paired with Pencil shadow-mid-color.",
        { cssVariable: "--component-bottom-nav-shadow" },
      ),
      width: fromPencil(390, "component-bottom-nav-width", {
        cssValue: px(390),
        cssVariable: "--component-bottom-nav-width",
      }),
    },
    button: {
      fontLg: fromPencil(16, "button-font-lg"),
      fontMd: fromPencil(16, "button-font-md", {
        cssValue: px(16),
        cssVariable: "--button-font-size",
      }),
      fontSm: fromPencil(14, "button-font-sm", {
        cssValue: px(14),
        cssVariable: "--button-font-sm",
      }),
      heightLg: fromPencil(52, "button-lg-height"),
      heightMd: fromPencil(48, "button-md-height", {
        cssValue: px(48),
        cssVariable: "--button-height",
      }),
      heightSm: fromPencil(36, "button-sm-height"),
      primaryBg: fromPencilColor("color-brand"),
      primaryFg: fromPencilColor("color-text-inverse"),
      radius: fromPencil(10, "button-radius", {
        cssValue: px(10),
        cssVariable: "--button-radius",
      }),
      secondaryBg: fromPencilColor("color-surface-elevated"),
      secondaryFg: fromPencilColor("color-brand"),
    },
    card: {
      gap: fromSource(
        8,
        "component-card-gap",
        "Content gap measured from Product / Shloka Row (Vzs9b); Pencil has no named variable for this value.",
        {
          cssValue: px(8),
          cssVariable: "--component-card-gap",
        },
      ),
      indicatorSize: fromPencilPx(24, "component-card-indicator-size"),
      rowPadding: fromPencilPx(12, "component-card-row-padding"),
      titleLineHeight: fromSource(
        24,
        "component-card-title-line-height",
        "Shloka row (Vzs9b): component-card-title-line × typography-p3-size.",
        {
          cssValue: px(24),
          cssVariable: "--component-card-title-line-height",
        },
      ),
      padding: fromPencil(24, "component-card-padding", {
        cssValue: px(24),
        cssVariable: "--component-card-padding",
      }),
      width: fromPencil(390, "component-card-width"),
    },
    emptyState: {
      iconSize: fromPencil(42, "component-empty-icon-size", {
        cssValue: px(42),
        cssVariable: "--component-empty-icon-size",
      }),
      padding: fromPencil(18, "component-empty-padding", {
        cssValue: px(18),
        cssVariable: "--component-empty-padding",
      }),
    },
    input: {
      background: fromPencilColor("color-surface-elevated"),
      border: fromPencilColor("color-border"),
      focusBorder: fromPencilColor("color-brand"),
      heightMd: fromPencil(48, "input-height-md", {
        cssValue: px(48),
        cssVariable: "--input-height",
      }),
      paddingX: fromPencil(12, "input-padding-x", {
        cssValue: px(12),
        cssVariable: "--input-padding-x",
      }),
      radius: fromPencil(10, "input-radius", {
        cssValue: px(10),
        cssVariable: "--input-radius",
      }),
      textSize: fromPencilPx(16, "input-text-size"),
    },
    modal: {
      mobileRadius: fromSource(
        24,
        "component-modal-mobile-radius",
        "Mobile sheet top corner radius in MfM5u.",
        {
          cssValue: px(24),
          cssVariable: "--component-modal-mobile-radius",
        },
      ),
      mobileWidth: fromSource(
        390,
        "component-modal-mobile-width",
        "Mobile sheet width in MfM5u.",
        {
          cssValue: px(390),
          cssVariable: "--component-modal-mobile-width",
        },
      ),
      wideWidth: fromSource(
        560,
        "component-modal-wide-width",
        "Centered dialog width in G1Mmty.",
        {
          cssValue: px(560),
          cssVariable: "--component-modal-wide-width",
        },
      ),
      paddingBottom: fromSource(
        28,
        "component-modal-padding-bottom",
        "Sheet bottom padding in MfM5u and G1Mmty.",
        {
          cssValue: px(28),
          cssVariable: "--component-modal-padding-bottom",
        },
      ),
      handleWidth: fromSource(
        42,
        "component-modal-handle-width",
        "Mobile sheet handle width in MfM5u.",
        {
          cssValue: px(42),
          cssVariable: "--component-modal-handle-width",
        },
      ),
      handleGap: fromSource(
        16,
        "component-modal-handle-gap",
        "Handle-to-content spacing measured from Product / Modal (uGuRM).",
        {
          cssValue: px(16),
          cssVariable: "--component-modal-handle-gap",
        },
      ),
      shadow: fromSource(
        "0 -12px 32px var(--shadow-high-color)",
        "component-modal-shadow",
        "Sheet shadow geometry in MfM5u and G1Mmty.",
        { cssVariable: "--component-modal-shadow" },
      ),
    },
    learningAdvice: {
      textLineHeight: fromSource(
        1.58,
        "component-learning-advice-text-line-height",
        "Advice text line height measured from Заучивание — совет (MfM5u) and Заучивание — советы исчерпаны (GBSHa); Pencil has no named component variable for this value.",
        {
          cssValue: "1.58",
          cssVariable: "--component-learning-advice-text-line-height",
        },
      ),
      textSize: fromSource(
        18,
        "component-learning-advice-text-size",
        "Advice text size measured from Заучивание — совет (MfM5u) and Заучивание — советы исчерпаны (GBSHa); Pencil has no named component variable for this value.",
        {
          cssValue: px(18),
          cssVariable: "--component-learning-advice-text-size",
        },
      ),
    },
    learningAttempt: {
      resultOffset: fromSource(
        149,
        "component-shloka-result-offset",
        "Top padding of the learning and review success bodies (Am8ew, CefrP, HUDmD).",
        { cssValue: px(149), cssVariable: "--component-shloka-result-offset" },
      ),
      resultNoteSize: fromSource(
        15,
        "component-shloka-result-note-size",
        "Empty learning list message (ak4Su/NoOw2).",
        { cssValue: px(15), cssVariable: "--component-shloka-result-note-size" },
      ),
      recoveryBannerPaddingY: fromSource(
        11,
        "component-learning-attempt-recovery-banner-padding-y",
        "Recovery banner vertical padding measured from Заучивание — ошибка подтверждена (Ql5lM) and Заучивание — статус неизвестен (LICPw); Pencil has no named component variable for this value.",
        {
          cssValue: px(11),
          cssVariable:
            "--component-learning-attempt-recovery-banner-padding-y",
        },
      ),
      recoveryBannerTextSize: fromSource(
        13,
        "component-learning-attempt-recovery-banner-text-size",
        "Recovery banner text size measured from Заучивание — ошибка подтверждена (Ql5lM) and Заучивание — статус неизвестен (LICPw); Pencil has no named component variable for this value.",
        {
          cssValue: px(13),
          cssVariable:
            "--component-learning-attempt-recovery-banner-text-size",
        },
      ),
      stateTitleSize: fromSource(
        28,
        "component-learning-attempt-state-title-size",
        "State title and symbol size measured from Заучивание — ошибка загрузки (Z3V3cv) and Заучивание — status guard (oLEhU); Pencil learning-title-size is 28.",
        {
          cssValue: px(28),
          cssVariable: "--component-learning-attempt-state-title-size",
        },
      ),
      titleLineHeight: fromSource(
        1.18,
        "component-learning-attempt-title-line-height",
        "State title line height measured from Заучивание — завершение (IQcqK), Заучивание — ошибка загрузки (Z3V3cv), and Заучивание — status guard (oLEhU); Pencil has no named component variable for this value.",
        {
          cssValue: "1.18",
          cssVariable: "--component-learning-attempt-title-line-height",
        },
      ),
    },
    pageHeader: {
      lineHeight: fromSource(
        28,
        "component-page-header-line-height",
        "Page and section titles (haku8, MTM4W): component-page-header-line × typography-h1-size and component-page-header-section-line × component-page-header-section-size both resolve to 28px.",
        {
          cssValue: px(28),
          cssVariable: "--component-page-header-line-height",
        },
      ),
      sectionSize: fromPencilPx(22, "component-page-header-section-size"),
      sectionHeight: fromPencilPx(32, "component-page-header-section-height"),
      contentGap: fromPencilPx(8, "component-page-header-content-gap"),
      actionSize: fromSource(
        40,
        "component-page-header-action-size",
        "Back action size measured from Product / Layout / Back Header (haku8); Pencil has no named variable for this value.",
        {
          cssValue: px(40),
          cssVariable: "--component-page-header-action-size",
        },
      ),
      height: fromPencilPx(44, "component-page-header-height"),
      iconSize: fromSource(
        22,
        "component-page-header-icon-size",
        "Back icon size measured from Product / Layout / Back Header (haku8); Pencil has no named variable for this value.",
        {
          cssValue: px(22),
          cssVariable: "--component-page-header-icon-size",
        },
      ),
    },
    settingsRow: {
      gap: fromSource(
        12,
        "component-settings-row-gap",
        "Content gap measured from settings rows on Настройки (HTlzD); Pencil has no named component variable for this value.",
        {
          cssValue: px(12),
          cssVariable: "--component-settings-row-gap",
        },
      ),
      padding: fromSource(
        20,
        "component-settings-row-padding",
        "Container padding measured from settings rows on Настройки (HTlzD); Pencil has no named component variable for this value.",
        {
          cssValue: px(20),
          cssVariable: "--component-settings-row-padding",
        },
      ),
    },
    shlokaContent: {
      lineHeight: fromSource(
        1.75,
        "component-shloka-content-line-height",
        "Verse and translation line spacing in design/references/minimalism/02-memorization.png.",
        {
          cssValue: "1.75",
          cssVariable: "--component-shloka-content-line-height",
        },
      ),
      padaLineHeight: fromSource(
        30, "component-shloka-pada-line-height", "Pada line height in WZW4F and haJ8U.",
        { cssValue: px(30), cssVariable: "--component-shloka-pada-line-height" },
      ),
      padaGap: fromSource(
        8.5, "component-shloka-pada-gap", "Gap between padas in WZW4F.",
        { cssValue: px(8.5), cssVariable: "--component-shloka-pada-gap" },
      ),
      interlinearTop: fromSource(
        11, "component-shloka-interlinear-top", "Top padding of the translated padas in haJ8U.",
        { cssValue: px(11), cssVariable: "--component-shloka-interlinear-top" },
      ),
      glossSize: fromSource(
        13, "component-shloka-gloss-size", "Font size of a word-by-word translation in eM9ad.",
        { cssValue: px(13), cssVariable: "--component-shloka-gloss-size" },
      ),
      glossLineHeight: fromSource(
        17, "component-shloka-gloss-line-height", "Line height of a word-by-word translation in eM9ad.",
        { cssValue: px(17), cssVariable: "--component-shloka-gloss-line-height" },
      ),
    },
    streakIndicator: {
      counterSize: fromSource(
        32,
        "component-streak-counter-size",
        "Counter size measured from Product / Streak Page Body states (Vz3kf, ggEJw, W9OIY); Pencil has no named component variable for this value.",
        {
          cssValue: px(32),
          cssVariable: "--component-streak-counter-size",
        },
      ),
      gap: fromPencil(4, "space-1", {
        cssValue: px(4),
        cssVariable: "--component-streak-gap",
      }),
      height: fromPencil(32, "component-streak-size", {
        cssValue: px(32),
        cssVariable: "--component-streak-height",
      }),
      heroSize: fromSource(
        300,
        "component-streak-hero-size",
        "Hero fire width and height measured from Product / Streak Page Body states (Vz3kf, ggEJw, W9OIY); Pencil has no named component variable for this value.",
        {
          cssValue: px(300),
          cssVariable: "--component-streak-hero-size",
        },
      ),
      iconSize: fromPencil(20, "component-streak-icon-size", {
        cssValue: px(20),
        cssVariable: "--component-streak-icon-size",
      }),
      radius: fromPencil(16, "radius-xl", {
        cssValue: px(16),
        cssVariable: "--component-streak-radius",
      }),
      width: fromSource(
        56,
        "component-streak-width",
        "Streak button width measured from Product / Streak Button / Active (BL4l9) and Pending (Z8FXTa); Pencil has no named component variable for this value.",
        {
          cssValue: px(56),
          cssVariable: "--component-streak-width",
        },
      ),
    },
    studyButton: {
      height: fromSource(
        44,
        "component-study-button-height",
        "Study Button height measured from Библиотека — буду учить (g0MoYL); Pencil has no named variable for this value.",
        {
          cssValue: px(44),
          cssVariable: "--component-study-button-height",
        },
      ),
      minWidth: fromSource(
        105,
        "component-study-button-min-width",
        "Study Button min width measured from Библиотека — буду учить (g0MoYL); Pencil has no named variable for this value.",
        {
          cssValue: px(105),
          cssVariable: "--component-study-button-min-width",
        },
      ),
    },
    tipAccordion: {
      border: fromPencilColorAlias(
        "color-border",
        "--component-tip-accordion-border",
      ),
    },
    helpTooltip: {
      iconSize: fromSource(
        19,
        "component-help-tooltip-icon-size",
        "Assessment help icon in Shloka Content (J6KGch/AMnBS).",
        { cssValue: px(19), cssVariable: "--component-help-tooltip-icon-size" },
      ),
      maxWidth: fromSource(
        242,
        "component-help-tooltip-max-width",
        "Assessment help bubble in vIh6v/W9qs6.",
        { cssValue: px(242), cssVariable: "--component-help-tooltip-max-width" },
      ),
    },
    tabs: {
      height: fromPencil(40, "component-tab-height", {
        cssValue: px(40),
        cssVariable: "--component-tab-height",
      }),
      labelSize: fromSource(
        14,
        "component-tab-label-size",
        "Tab label size measured from Product / Tabs / Library (T8Ktz7); Pencil has no named variable for this value.",
        {
          cssValue: px(14),
          cssVariable: "--component-tab-label-size",
        },
      ),
    },
  },
} as const;

export const pwaThemeTokens = {
  backgroundColor: designTokens.semantic.color.background,
  iconBrand: designTokens.semantic.color.primary,
  faviconBackground: fromSource(
    "#4C74D4",
    "favicon-background",
    "Shlokahub landing page favicon background.",
  ),
  themeColor: designTokens.semantic.color.primary,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isDesignToken = (value: unknown): value is DesignToken =>
  isRecord(value) &&
  "source" in value &&
  "value" in value &&
  isRecord(value.source);

export const collectDesignTokens = (
  node: unknown = designTokens,
  path: string[] = [],
): FlattenedDesignToken[] => {
  if (isDesignToken(node)) {
    return [{ path: path.join("."), token: node }];
  }

  if (!isRecord(node)) {
    return [];
  }

  return Object.entries(node).flatMap(([key, value]) =>
    collectDesignTokens(value, [...path, key]),
  );
};

export const cssVariableTokens = collectDesignTokens().filter(
  ({ token }) => token.cssVariable !== undefined,
);
