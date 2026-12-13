import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import App from "./App";

// Each outer letter has its own field, so read them back as one string.
function outerLetters() {
  return within(screen.getByRole("group", { name: "Outer letters" }))
    .getAllByRole("textbox")
    .map((input) => (input as HTMLInputElement).value)
    .join("");
}

async function enterLetters(center: string, outer: string) {
  const user = userEvent.setup();
  render(<App />);
  await user.type(screen.getByLabelText("Center letter"), center);
  // Focus moves along the fields, so the rest of the letters follow on.
  await user.type(screen.getByLabelText("Outer letter 1"), outer);
  // The word list loads asynchronously, so wait for results to render.
  await screen.findByRole("region", { name: /words?$/ });
  return user;
}

// The word lists start hidden, so tests of them reveal them.
async function showWordList(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByLabelText("Show all words"));
}

describe("App", () => {
  it("has no detectable accessibility violations", async () => {
    const { container } = render(<App />);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no accessibility violations with results shown", async () => {
    await showWordList(await enterLetters("t", "acreln"));
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it("shows no results until a center letter is entered", () => {
    render(<App />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("lists valid words and highlights pangrams", async () => {
    await showWordList(await enterLetters("t", "acreln"));

    const words = within(
      screen.getByRole("list", { name: "All words" }),
    ).getAllByRole("listitem");
    const text = words.map((li) => li.textContent);
    expect(text).toContain("tract");
    expect(text).toContain("central (pangram)");
    expect(text.every((w) => w?.includes("t"))).toBe(true);
  });

  it("doesn't highlight pangrams until all seven letters are entered", async () => {
    await showWordList(await enterLetters("t", "acre"));
    expect(screen.getByText("crate")).toBeInTheDocument();

    expect(screen.queryByText(/\d+ pangrams?/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\(pangram\)/)).not.toBeInTheDocument();
  });

  it("counts pangrams once all seven letters are entered", async () => {
    await enterLetters("t", "acreln");
    expect(screen.getByText(/· [1-9]\d* pangrams?$/)).toBeInTheDocument();
  });

  it("moves focus to the first outer letter once a center letter is typed", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Center letter"), "p");
    expect(screen.getByLabelText("Outer letter 1")).toHaveFocus();
  });

  it("moves through the outer letters as they're typed", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Outer letter 1"), "ab");
    expect(screen.getByLabelText("Outer letter 1")).toHaveValue("a");
    expect(screen.getByLabelText("Outer letter 2")).toHaveValue("b");
    expect(screen.getByLabelText("Outer letter 3")).toHaveFocus();
  });

  it("erases back through the fields with Backspace", async () => {
    const user = await enterLetters("t", "ac");
    await user.keyboard("{backspace}");
    expect(outerLetters()).toBe("a");
    expect(screen.getByLabelText("Outer letter 2")).toHaveFocus();
    await user.keyboard("{backspace}{backspace}");
    expect(outerLetters()).toBe("");
    expect(screen.getByLabelText("Center letter")).toHaveValue("");
    expect(screen.getByLabelText("Center letter")).toHaveFocus();
  });

  it("replaces an outer letter that's typed over", async () => {
    const user = await enterLetters("t", "acr");
    await user.type(screen.getByLabelText("Outer letter 2"), "l");
    expect(outerLetters()).toBe("alr");
    expect(screen.getByLabelText("Outer letter 3")).toHaveFocus();
  });

  it("moves a repeated outer letter rather than duplicating it", async () => {
    await enterLetters("t", "aca");
    expect(outerLetters()).toBe("ca");
  });

  it("keeps focus on Center letter when it's cleared", async () => {
    const user = userEvent.setup();
    render(<App />);
    const center = screen.getByLabelText("Center letter");
    await user.type(center, "p");
    await user.type(center, "{backspace}");
    expect(center).toHaveValue("");
    expect(center).toHaveFocus();
  });

  it("spreads pasted outer letters across the fields, ignoring separators and the center", async () => {
    const user = userEvent.setup();
    render(<App />);
    // Typing the center moves focus to the first outer letter, where the paste lands.
    await user.type(screen.getByLabelText("Center letter"), "p");
    await user.paste("P, K, N, C, A, E, D, X");
    expect(outerLetters()).toBe("kncaed");
    expect(screen.getByLabelText("Outer letter 6")).toHaveFocus();
  });

  it("fills every field from a whole puzzle pasted into the center", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText("Center letter"));
    await user.paste("PKNCAED");
    expect(screen.getByLabelText("Center letter")).toHaveValue("p");
    expect(outerLetters()).toBe("kncaed");
  });

  it("keeps the center letter out of the outer letters", async () => {
    await enterLetters("t", "tacreln");
    expect(outerLetters()).toBe("acreln");
  });

  it("replaces the last outer letter when typing past it", async () => {
    await enterLetters("t", "acrelnx");
    expect(outerLetters()).toBe("acrelx");
  });

  it("renders the letter grid and two-letter list", async () => {
    await enterLetters("t", "acreln");

    const grid = screen.getByRole("table");
    expect(
      within(grid).getByRole("rowheader", { name: "T" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Two-letter list" })).getByText(
        /^TR-\d+$/,
      ),
    ).toBeInTheDocument();
  });

  it("hides the word lists by default but keeps the counts and hints", async () => {
    const user = await enterLetters("t", "acreln");

    expect(screen.getByLabelText("Show pangrams")).not.toBeChecked();
    expect(screen.getByLabelText("Show all words")).not.toBeChecked();
    expect(screen.queryByText("tract")).not.toBeInTheDocument();
    expect(screen.queryByText("central")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /\d+ words/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Two-letter list" }),
    ).toBeInTheDocument();

    await showWordList(user);
    expect(screen.getByText("tract")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Show all words"));
    expect(screen.queryByText("tract")).not.toBeInTheDocument();
  });

  it("shows the pangrams on their own", async () => {
    const user = await enterLetters("t", "acreln");
    await user.click(screen.getByLabelText("Show pangrams"));

    const pangrams = within(
      screen.getByRole("list", { name: "Pangrams" }),
    ).getAllByRole("listitem");
    expect(pangrams.map((li) => li.textContent)).toContain("central");
    expect(screen.queryByText("tract")).not.toBeInTheDocument();
  });

  it("asks for all seven letters before showing pangrams", async () => {
    const user = await enterLetters("t", "acre");
    await user.click(screen.getByLabelText("Show pangrams"));
    expect(
      screen.getByText("Enter all seven letters to see pangrams."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No pangrams.")).not.toBeInTheDocument();
  });

  it("heads each revealed list", async () => {
    const user = await enterLetters("t", "acreln");
    expect(
      screen.queryByRole("heading", { name: "Pangrams" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByLabelText("Show pangrams"));
    await showWordList(user);
    expect(
      screen.getByRole("heading", { name: "Pangrams" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "All words" }),
    ).toBeInTheDocument();
  });

  it("clears the letters", async () => {
    const user = await enterLetters("t", "acreln");
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Center letter")).toHaveValue("");
    expect(outerLetters()).toBe("");
    expect(screen.getByLabelText("Center letter")).toHaveFocus();
  });
});
