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

test("home shows the mix and all eight games without horizontal scrolling", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "daily mix" })).toBeVisible();
  for (const g of GAMES) await expect(page.getByRole("link", { name: `play ${g}` })).toBeVisible();
  await expect(page.getByText("coming soon")).toHaveCount(2);
  await noHorizontalScroll(page);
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
