import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  applyStoredTheme,
  applyTheme,
  getThemeColor,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
} from "./theme";

const createThemeColorMeta = () => {
  const meta = document.createElement("meta");

  meta.name = "theme-color";
  meta.content = "#305FE2";
  document.head.append(meta);

  return meta;
};

afterEach(() => {
  vi.restoreAllMocks();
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

  it("reads and writes the local theme preference and falls back to Minimalism", () => {
    expect(readStoredTheme()).toBe("minimalism");

    window.localStorage.setItem(THEME_STORAGE_KEY, "litera");
    expect(readStoredTheme()).toBe("litera");

    window.localStorage.setItem(THEME_STORAGE_KEY, "unknown");
    expect(readStoredTheme()).toBe("minimalism");

    writeStoredTheme("herbarium");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("herbarium");
    expect(readStoredTheme()).toBe("herbarium");
  });

  it("falls back to Minimalism when local storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });

    expect(readStoredTheme()).toBe("minimalism");
    expect(writeStoredTheme("litera")).toBe("litera");
    expect(() => applyStoredTheme()).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe("minimalism");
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

  it("applies the stored theme on startup without requiring a session", () => {
    const meta = createThemeColorMeta();

    window.localStorage.setItem(THEME_STORAGE_KEY, "herbarium");

    expect(applyStoredTheme()).toBe("herbarium");
    expect(document.documentElement.dataset.theme).toBe("herbarium");
    expect(meta.content).toBe("#07603F");
  });
});
