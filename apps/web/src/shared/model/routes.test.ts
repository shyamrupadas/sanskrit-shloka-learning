import { describe, expect, it } from "vitest";

import {
  parseLearnShlokaReturnTo,
  parseLibrarySearch,
} from "@/shared/model/routes";

describe("routes", () => {
  it("parses the available library tab from the URL", () => {
    expect(parseLibrarySearch({ tab: "available" })).toEqual({
      tab: "available",
    });
  });

  it("accepts the available tab as a learn shloka return target", () => {
    expect(parseLearnShlokaReturnTo("/library?tab=available")).toBe(
      "/library?tab=available",
    );
  });

  it("ignores unknown library tabs", () => {
    expect(parseLibrarySearch({ tab: "unknown" })).toEqual({});
    expect(parseLearnShlokaReturnTo("/library?tab=unknown")).toBe(
      "/dashboard",
    );
  });
});
