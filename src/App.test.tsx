import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("starts with the shared event creator", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "Create an event link and let everyone answer in their timezone."
      })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Current week calendar")).toBeInTheDocument();
    expect(screen.getByText("No event selected")).toBeInTheDocument();
  });
});
