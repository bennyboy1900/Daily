import { expect, test, type Page } from "@playwright/test";
import { ADMIN_TEST_PASSWORD } from "./admin-test-credentials";

async function skipTutorial(page: Page, game: string) {
  await page.addInitScript((g) => localStorage.setItem(`knack:tut:${g}`, "1"), game);
}

test("a percent daily plays through with a source after every answer", async ({ page }) => {
  await skipTutorial(page, "percent");
  await page.goto("/play/percent");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  for (let r = 0; r < 5; r++) {
    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Submit" }).click();
    // the source sits behind an ⓘ next to the story
    await page.getByRole("button", { name: "Source" }).first().click();
    await expect(page.getByRole("dialog", { name: "Source" }).getByRole("link").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  await expect(page.getByText("/50").first()).toBeVisible();
});

test("match: placing all five facts scores the whole board at once", async ({ page }) => {
  await skipTutorial(page, "match");
  await page.goto("/play/match");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await expect(page.getByText("Which number goes where?")).toBeVisible();
  for (let f = 0; f < 5; f++) {
    // tap the first free number, then the first empty fact slot
    const tray = page.getByTestId("match-tray").locator("button");
    await tray.first().click();
    await page.locator('[data-testid="match-fact"][data-empty="true"]').first().click();
    await page.waitForTimeout(450);
  }
  // fill anything that bounced back after a flagged wrong placement
  const empty = page.locator('[data-testid="match-fact"][data-empty="true"]');
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(500);
    if ((await empty.count()) === 0) break;
    // select the empty fact first, then a number (either order places it)
    await empty.first().click();
    await page.waitForTimeout(150);
    if ((await empty.count()) === 0) break;
    await page.getByTestId("match-tray").locator("button").first().click();
  }
  await expect(page.getByRole("button", { name: "Submit" })).toBeEnabled();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("/50").first()).toBeVisible();
  await expect(page.getByText("Tap a card for its source.")).toBeVisible();
});

test("a finished game suggests games not played yet, and the sources page lists photo credits", async ({ page }) => {
  await skipTutorial(page, "percent");
  await page.goto("/play/percent?mode=random");
  for (let r = 0; r < 5; r++) {
    await page.getByRole("button", { name: "Submit" }).click();
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  // Beside the panel from tablet width; phones keep everything inside the one screen and lead on with "Continue".
  if ((page.viewportSize()?.width ?? 1000) >= 768) {
    await expect(page.getByRole("complementary", { name: /haven't tried|Still open today/ })).toBeVisible();
    // Under the suggestions: the day's board, also without Lock In.
    await expect(page.getByTestId("side-board").getByRole("link", { name: "Full leaderboard" })).toHaveAttribute("href", /\/leaderboard\?run=percent&view=daily&date=/);
  }
  else await expect(page.getByRole("link", { name: /Continue with/ })).toBeVisible();
  await page.goto("/sources");
  await expect(page.getByRole("heading", { name: /Photos \(\d+\)/ })).toBeVisible();
});

test("random play never shows community numbers", async ({ page }) => {
  await skipTutorial(page, "when");
  await page.goto("/play/when?mode=random");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Random rounds are just for you.")).toBeVisible();
});

test("the sidebar groups games by category and remembers open sections", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All games" }).click();
  const dialog = page.getByRole("dialog", { name: "All games" });
  const trivia = dialog.getByRole("button", { name: /^trivia/i });
  await expect(trivia).toHaveAttribute("aria-expanded", "false");
  await trivia.click();
  await expect(dialog.getByRole("link", { name: /price/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.reload();
  await page.getByRole("button", { name: "All games" }).click();
  await expect(page.getByRole("dialog", { name: "All games" }).getByRole("button", { name: /^trivia/i })).toHaveAttribute("aria-expanded", "true");
});

test.describe("content studio", () => {
  test("API refuses requests without a session", async ({ request }) => {
    expect((await request.get("/api/admin/overview")).status()).toBe(401);
    expect((await request.post("/api/admin/review", { data: { ids: ["x"], status: "approved" } })).status()).toBe(401);
  });

  test("wrong password is refused, right one signs in, sign out ends the session", async ({ page }) => {
    await page.goto("/admin");
    await page.getByPlaceholder("Password").fill("definitely wrong");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText(/Wrong password|Too many attempts/)).toBeVisible();
    await page.getByPlaceholder("Password").fill(ADMIN_TEST_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await page.getByRole("button", { name: "Daily calendar" }).click();
    await expect(page.getByRole("heading", { name: "Daily calendar" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByPlaceholder("Password")).toBeVisible();
    expect((await page.request.get("/api/admin/overview")).status()).toBe(401);
  });

  test("a mutation without the CSRF token is refused even when signed in", async ({ page }) => {
    await page.goto("/admin");
    await page.getByPlaceholder("Password").fill(ADMIN_TEST_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    const res = await page.request.post("/api/admin/settings", { data: { settings: { warnDays: 10 } }, headers: { origin: new URL(page.url()).origin } });
    expect(res.status()).toBe(403);
  });
});

test("privacy page deletes this browser's data", async ({ page }) => {
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Delete my data" }).click();
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await expect(page.getByText(/Everything tied to your player id was deleted/)).toBeVisible();
});
