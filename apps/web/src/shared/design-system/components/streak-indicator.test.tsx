import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StreakFire, StreakIcon } from "./streak-indicator";

describe("streak artwork", () => {
  it("renders the same ember geometry for active and pending states", () => {
    const { container: activeContainer } = render(
      <StreakIcon theme="minimalism" state="active" />,
    );
    const { container: pendingContainer } = render(
      <StreakIcon theme="minimalism" state="pending" />,
    );

    const activeSvg = activeContainer.querySelector("svg");
    const pendingSvg = pendingContainer.querySelector("svg");
    expect(activeSvg).toHaveAttribute("data-theme", "minimalism");
    expect(activeSvg).toHaveAttribute("data-state", "active");
    expect(pendingSvg).toHaveAttribute("data-state", "pending");
    expect(activeSvg).toHaveAttribute("width", "20");
    expect(activeSvg).toHaveAttribute("height", "20");
    expect(
      Array.from(activeSvg?.querySelectorAll("path") ?? []).map((path) =>
        path.getAttribute("d"),
      ),
    ).toEqual(
      Array.from(pendingSvg?.querySelectorAll("path") ?? []).map((path) =>
        path.getAttribute("d"),
      ),
    );
  });

  it("renders the hero fire as inline svg with theme and state attributes", () => {
    const { container } = render(
      <StreakFire theme="herbarium" state="active" />,
    );

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-theme", "herbarium");
    expect(svg).toHaveAttribute("data-state", "active");
    expect(svg).toHaveAttribute("width", "300");
    expect(svg).toHaveAttribute("height", "300");
    expect(svg).toHaveAttribute("viewBox", "0 0 300 300");
  });
});
