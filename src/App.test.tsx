import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
  it("starts with an empty inspector prompt", () => {
    render(<App />);

    expect(screen.getByText("No event selected")).toBeInTheDocument();
    expect(screen.getByText(/Drag on the calendar/i)).toBeInTheDocument();
  });
});
