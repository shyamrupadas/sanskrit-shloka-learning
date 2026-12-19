import { afterEach, describe, expect, it } from "vitest";

import {
  DEFAULT_THEME,
  applyTheme,
  getThemeColor,
  resolveTheme,
} from "./theme";

const createThemeColorMeta = () => {
  const meta = document.createElement("meta");

  meta.name = "theme-color";
  meta.content = "#305FE2";
  document.head.append(meta);

  return meta;
};

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
  document.head.innerHTML = "";
});

describe("design system theme helpers", () => {
  it("uses Minimalism as the default and resolves all three themes", () => {
    expect(DEFAULT_THEME).toBe("minimalism");
    expect(resolveTheme("litera")).toBe("litera");
    expect(resolveTheme("herbarium")).toBe("herbarium");
    expect(resolveTheme("unknown")).toBe("minimalism");
    expect(resolveTheme(null)).toBe("minimalism");
  });
});

describe("design system theme DOM behavior", () => {
  it("applies the selected theme root attribute and theme-color metadata", () => {
    const meta = createThemeColorMeta();

    applyTheme("litera");
    expect(document.documentElement.dataset.theme).toBe("litera");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(meta.content).toBe("#803A27");

    applyTheme("herbarium");
    expect(document.documentElement.dataset.theme).toBe("herbarium");
    expect(meta.content).toBe("#07603F");

    applyTheme("minimalism");
    expect(document.documentElement.dataset.theme).toBe("minimalism");
    expect(meta.content).toBe("#305FE2");
    expect(getThemeColor("minimalism")).toBe("#305FE2");
    expect(getThemeColor("litera")).toBe("#803A27");
    expect(getThemeColor("herbarium")).toBe("#07603F");
  });
});
