import { expect, test, type Page } from "@playwright/test";

const GAMES = ["color", "time", "pattern", "dots", "flash", "spot", "speed", "ratio"];

async function skipTutorials(page: Page) {
  await page.addInitScript((games) => {
    for (const g of games) localStorage.setItem(`knack:tut:${g}`, "1");
  }, GAMES);
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

const ALL = [...GAMES, "price", "match", "when", "higher", "trend", "bars", "slice", "percent", "country", "flags", "scale", "versus", "mystery", "rankings"];

test("home shows the mix, every category and every game without horizontal scrolling", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "daily mix" })).toBeVisible();
  for (const h of ["basic games", "trivia", "numbers & data", "geography"]) await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  for (const g of ALL) await expect(page.getByRole("link", { name: `play ${g}`, exact: true })).toBeVisible();
  // the reward game is visible but locked for a new player
  await expect(page.getByText(/7-day streak/).first()).toBeVisible();
  await expect(page.getByText("coming soon")).toHaveCount(0);
  await noHorizontalScroll(page);
});

test("the layout switch changes the game grid and is remembered", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "List" }).click();
  await expect(page.getByRole("radio", { name: "List" })).toHaveAttribute("aria-checked", "true");
  for (const g of ALL) await expect(page.getByRole("link", { name: `play ${g}`, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "List" })).toHaveAttribute("aria-checked", "true");
  await noHorizontalScroll(page);
});

test("feedback can be sent from the home page", async ({ page }) => {
  await page.goto("/");
  const box = page.locator("#feedback");
  await box.getByRole("radio", { name: "Game wish" }).click();
  await box.getByRole("textbox", { name: "Your message" }).fill("A game about guessing distances between cities.");
  await box.getByRole("button", { name: "Send" }).click();
  await expect(box.getByText("Thank you!")).toBeVisible();
});

test("streak page shows the calendar and locked rewards", async ({ page }) => {
  await page.goto("/streak");
  await expect(page.getByRole("heading", { name: "streak", exact: true })).toBeVisible();
  await expect(page.getByText("Difference", { exact: true })).toBeVisible();
  await expect(page.getByText(/more for/).first()).toBeVisible();
  await noHorizontalScroll(page);
});

test("a locked reward game cannot be started", async ({ request }) => {
  await request.get("/");
  const res = await request.post("/api/run/start", { data: { run: "difference", mode: "random" } });
  expect(res.status()).toBe(403);
});

test("all games drawer opens and closes with Escape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "All games" }).click();
  const dialog = page.getByRole("dialog", { name: "All games" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Your week")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("an official ratio daily plays through, counts once and survives reloads", async ({ page }) => {
  await skipTutorials(page);
  await page.goto("/play/ratio");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  for (let r = 0; r < 5; r++) {
    await page.getByRole("button", { name: "Submit" }).click();
    const next = page.getByRole("button", { name: r === 4 ? "See results" : "Next round" });
    await expect(next).toBeVisible();
    await next.click();
  }
  await expect(page.getByText("/50").first()).toBeVisible();
  const dialog = page.getByRole("dialog", { name: "Pick a name" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Not now" }).click();

  // Reload: the daily is done and shows its score instead of a new attempt.
  await page.reload();
  await expect(page.getByRole("button", { name: /\/ 50$/ })).toBeVisible();
  await page.getByRole("button", { name: /\/ 50$/ }).click();
  await expect(page.getByRole("button", { name: "Share result" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit" })).toHaveCount(0);
});

test("a refresh mid-daily resumes at the same round", async ({ page }) => {
  await skipTutorials(page);
  await page.goto("/play/ratio");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByRole("button", { name: "Next round" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await expect(page.getByText("2 / 5").first()).toBeVisible();
});

test("random play is unranked and repeatable", async ({ page }) => {
  await skipTutorials(page);
  await page.goto("/play/ratio?mode=random");
  for (let r = 0; r < 5; r++) {
    await page.getByRole("button", { name: "Submit" }).click();
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("leaderboard and archive render", async ({ page }) => {
  await page.goto("/leaderboard?run=color");
  await expect(page.getByRole("heading", { name: "leaderboards" })).toBeVisible();
  await page.goto("/archive?run=color");
  await expect(page.getByRole("heading", { name: "archive" })).toBeVisible();
  await noHorizontalScroll(page);
});

test("archive: an edition per day, old days never offer today's daily", async ({ page }) => {
  await page.goto("/archive");
  const edition = page.getByTestId("archive-edition");
  await expect(edition.getByText(/· Today$/)).toBeVisible();
  await expect(page.getByTestId("archive-mix-action")).toHaveAttribute("href", "/play/mix");
  await edition.getByRole("button", { name: "Previous day" }).click();
  await expect(edition.getByText(/· Yesterday$/)).toBeVisible();
  const action = page.getByTestId("archive-mix-action");
  await expect(action).toHaveAttribute("href", /\/play\/mix\?date=\d{4}-\d{2}-\d{2}/);
  await expect(action).not.toContainText(/today/i);
  await expect(edition.getByText("Unranked replay")).toBeVisible();
  await expect(edition.getByRole("list", { name: "Games in this Daily Mix" }).getByRole("listitem")).toHaveCount(5);
  await expect(page).toHaveURL(/archive\?date=\d{4}-\d{2}-\d{2}/);
  await noHorizontalScroll(page);
});

test("leaderboard: stage for real entries only, filters stay in sync", async ({ page }) => {
  const entries = (n: number) => Array.from({ length: n }, (_, i) => ({ rank: i + 1, name: `P${i + 1}`, total: 40 - i, you: false }));
  await page.route("**/api/leaderboard**", (r) => {
    const run = new URL(r.request().url()).searchParams.get("run");
    const n = run === "mix" ? 2 : 0;
    return r.fulfill({ json: { run, view: "daily", date: "2026-12-16", players: n, avgTotal: null, entries: entries(n), you: null } });
  });
  await page.goto("/leaderboard?run=mix");
  const podium = page.getByRole("list", { name: "Podium" });
  await expect(podium.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: /Competition/ }).click();
  await page.getByRole("option", { name: "color" }).click();
  await expect(page).toHaveURL(/run=color/);
  await expect(page.getByText("No scores yet for this day.")).toBeVisible();
  await expect(page.getByText("P1")).toHaveCount(0);
  await noHorizontalScroll(page);
});

test("a locked reward game is covered by a lock on the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("lock-overlay").first()).toContainText("7-day streak");
});

test("API refuses out-of-order rounds and foreign runs", async ({ request, browser }) => {
  await request.get("/");
  const start = await request.post("/api/run/start", { data: { run: "dots", mode: "random" } });
  const run = await start.json();
  const skip = await request.post("/api/run/answer", { data: { runId: run.id, round: 3, answer: { guess: 10 } } });
  expect(skip.status()).toBe(409);
  const other = await browser.newContext();
  await other.request.get("/");
  const foreign = await other.request.post("/api/run/answer", { data: { runId: run.id, round: 0, answer: { guess: 10 } } });
  expect(foreign.status()).toBe(403);
  await other.close();
});
