import { test, expect, type Page } from "@playwright/test";

// Focus moves along the outer letter fields as each one is typed.
async function enterLetters(page: Page, center: string, outer: string) {
  await page.getByLabel("Center letter").fill(center);
  await page.getByLabel("Outer letter 1").pressSequentially(outer);
}

// The word lists start hidden, so tests of them reveal them.
async function showWordList(page: Page) {
  await page.getByLabel("Show all words").check();
}

test("finds words, pangrams, and hints for a puzzle", async ({ page }) => {
  await page.goto("/");
  await enterLetters(page, "t", "acreln");
  await showWordList(page);

  const results = page.getByRole("region", { name: /words?$/ });
  await expect(results.getByText("tract", { exact: true })).toBeVisible();
  await expect(results.locator(".word--pangram")).toContainText(["central"]);

  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Two-letter list" }).getByText(/^TR-\d+$/),
  ).toBeVisible();
});

test("types straight through from Center to Outer letters", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Center letter").click();
  await page.keyboard.type("pkncaed");

  await expect(page.getByLabel("Center letter")).toHaveValue("p");
  for (const [index, letter] of [..."kncaed"].entries()) {
    await expect(page.getByLabel(`Outer letter ${index + 1}`)).toHaveValue(
      letter,
    );
  }
  await showWordList(page);
  await expect(page.locator(".word--pangram")).toContainText([
    "kneecapped",
    "pancaked",
  ]);
});

// user-event doesn't run the browser's own Backspace handling, which also
// acts on the field focus moves to, so check the result in a real browser.
test("erases one letter per Backspace across the fields", async ({ page }) => {
  await page.goto("/");
  await enterLetters(page, "t", "ac");
  await page.keyboard.press("Backspace");
  await expect(page.getByLabel("Outer letter 1")).toHaveValue("a");
  await expect(page.getByLabel("Outer letter 2")).toHaveValue("");
  await expect(page.getByLabel("Outer letter 2")).toBeFocused();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(page.getByLabel("Outer letter 1")).toHaveValue("");
  await expect(page.getByLabel("Center letter")).toHaveValue("");
  await expect(page.getByLabel("Center letter")).toBeFocused();
});

test("keeps every letter when pasting a puzzle over the last one", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await enterLetters(page, "t", "acreln");
  // e2e is type-checked without DOM types, so name only what's used.
  await page.evaluate((text) => {
    const { clipboard } = globalThis.navigator as unknown as {
      clipboard: { writeText(text: string): Promise<void> };
    };
    return clipboard.writeText(text);
  }, "TACRELN");
  await page.getByLabel("Center letter").focus();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.getByLabel("Center letter")).toHaveValue("t");
  for (const [index, letter] of [..."acreln"].entries()) {
    await expect(page.getByLabel(`Outer letter ${index + 1}`)).toHaveValue(
      letter,
    );
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`keeps pangrams highlighted in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await enterLetters(page, "t", "acreln");
    await showWordList(page);

    await expect(page.locator(".word--pangram").first()).toHaveCSS(
      "background-color",
      "rgb(247, 218, 33)",
    );
  });
}

test("hides the word lists until they're asked for", async ({ page }) => {
  await page.goto("/");
  await enterLetters(page, "t", "acreln");

  await expect(page.getByRole("table")).toBeVisible();
  await expect(page.getByText("central", { exact: true })).toHaveCount(0);
  await expect(page.getByText("tract", { exact: true })).toHaveCount(0);

  await page.getByLabel("Show pangrams").check();
  await expect(
    page
      .getByRole("list", { name: "Pangrams" })
      .getByText("central", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("tract", { exact: true })).toHaveCount(0);

  await showWordList(page);
  await expect(page.getByText("tract", { exact: true })).toBeVisible();
});
