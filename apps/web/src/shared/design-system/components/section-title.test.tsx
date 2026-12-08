import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SectionTitle } from "./index";

describe("SectionTitle", () => {
  it("exposes the title as a level-1 heading", () => {
    render(<SectionTitle title="Повторите шлоки" />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Повторите шлоки" }),
    ).toBeInTheDocument();
  });

  it("renders the action slot next to the title", () => {
    render(
      <SectionTitle
        action={<button type="button">Серия: 7 дней</button>}
        title="Повторите шлоки"
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 1,
      name: "Повторите шлоки",
    });
    const action = screen.getByRole("button", { name: "Серия: 7 дней" });

    expect(heading.parentElement).toBe(action.parentElement?.parentElement);
  });
});
