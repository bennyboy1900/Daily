import { expect, test, type Page } from "@playwright/test";

const GAMES = ["color", "time", "pattern", "dots", "flash", "spot", "speed", "ratio"];

async function skipTutorials(page: Page) {
  await page.addInitScript((games) => {
    for (const g of games) localStorage.setItem(`knack:tut:${g}`, "1");
    // Round types count as known, so ready · set · go runs on its own (no "Got it").
    localStorage.setItem("knack:mods", '["*"]');
  }, GAMES);
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

const ALL = [...GAMES, "price", "match", "when", "higher", "lean", "trend", "bars", "slice", "percent", "country", "flags", "scale", "versus", "mystery", "rankings", "where"];

test("home shows the mix, every category and every game without horizontal scrolling", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "daily mix" })).toBeVisible();
  for (const h of ["basic games", "trivia", "numbers & data", "geography"]) await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  for (const g of ALL) await expect(page.getByRole("link", { name: `play ${g}`, exact: true })).toBeVisible();
  // difference is open to everyone, nothing on the home page is locked
  await expect(page.getByTestId("lock-overlay")).toHaveCount(0);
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
  await expect(page.getByText("Ember", { exact: true })).toBeVisible();
  await expect(page.getByText(/more for/).first()).toBeVisible();
  await noHorizontalScroll(page);
});

test("difference starts for a brand-new player", async ({ request }) => {
  await request.get("/");
  const res = await request.post("/api/run/start", { data: { run: "difference", mode: "daily" } });
  expect(res.status()).toBe(200);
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
  // A streamed copy can sit hidden for a moment before it is swapped in.
  const edition = page.getByTestId("archive-edition").filter({ visible: true });
  await expect(edition.getByText(/· Today$/)).toBeVisible();
  await expect(page.getByTestId("archive-mix-action").filter({ visible: true })).toHaveAttribute("href", "/play/mix");
  await edition.getByRole("button", { name: "Previous day" }).click();
  await expect(edition.getByText(/· Yesterday$/)).toBeVisible();
  const action = page.getByTestId("archive-mix-action").filter({ visible: true });
  await expect(action).toHaveAttribute("href", /\/play\/mix\?date=\d{4}-\d{2}-\d{2}/);
  await expect(action).not.toContainText(/today/i);
  await expect(edition.getByText("Unranked replay")).toBeVisible();
  await expect(edition.getByRole("list", { name: "Games in this Daily Mix" }).getByRole("listitem")).toHaveCount(5);
  await expect(page).toHaveURL(/archive\?date=\d{4}-\d{2}-\d{2}/);
  await noHorizontalScroll(page);
});

test("leaderboard: every game is one pick away, from the rail or the switch's sheet", async ({ page }) => {
  await page.goto("/leaderboard?run=mix");
  const wide = (page.viewportSize()?.width ?? 1000) >= 1024;
  if (wide) {
    await page.getByRole("complementary", { name: "Choose a board" }).getByRole("button", { name: "where", exact: true }).click();
    await expect(page.getByTestId("board-title")).toHaveText("where");
  } else {
    await page.getByTestId("game-switch").click();
    const sheet = page.getByRole("dialog", { name: "Choose a game" });
    await sheet.getByRole("textbox", { name: "Find a game" }).fill("fla");
    await sheet.getByRole("textbox", { name: "Find a game" }).press("Enter");
    await expect(sheet).toBeHidden();
    await expect(page.getByTestId("game-switch")).toContainText("flash");
    await page.getByRole("button", { name: /^Next game/ }).click();
    await expect(page.getByTestId("game-switch")).toContainText("spot");
  }
  await expect(page).toHaveURL(/run=(where|spot)/);
  await noHorizontalScroll(page);
});

test("archive: a game's own calendar, with the play button beside the chosen day", async ({ page }) => {
  await page.goto("/archive?run=time");
  const game = page.getByTestId("game-archive");
  await expect(game.getByRole("heading", { name: "time" })).toBeVisible();
  await expect(page.getByTestId("game-archive-action")).toHaveAttribute("href", "/play/time");
  await game.locator('[data-date]:not([disabled]):not([aria-pressed="true"])').first().click();
  await expect(page.getByTestId("game-archive-action")).toHaveAttribute("href", /\/play\/time\?date=\d{4}-\d{2}-\d{2}/);
  await expect(page).toHaveURL(/archive\?date=\d{4}-\d{2}-\d{2}&run=time/);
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

/** Game pages are one fixed screen: the page never scrolls, nothing in the panel scrolls, the panel ends on screen. */
async function fixedScreen(page: Page) {
  const m = await page.evaluate(() => {
    const panel = document.querySelector("main.panel")!.getBoundingClientRect();
    const boxes = [...document.querySelectorAll("main.panel *")].filter((el) => {
      const cs = getComputedStyle(el);
      return /(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2;
    }).length;
    return { page: document.scrollingElement!.scrollHeight - window.innerHeight, bottom: panel.bottom - window.innerHeight, boxes };
  });
  expect(m.page).toBeLessThanOrEqual(0);
  expect(m.bottom).toBeLessThanOrEqual(1);
  expect(m.boxes).toBe(0);
}

test("game pages fit one screen: intro, play, result and final never scroll", async ({ page }) => {
  await skipTutorials(page);
  for (const g of ["ratio", "country", "mystery", "match", "slice"]) {
    await page.goto(`/play/${g}`);
    await page.waitForTimeout(600);
    await fixedScreen(page);
  }
  await page.goto("/play/ratio?mode=random");
  for (let r = 0; r < 5; r++) {
    await page.getByRole("button", { name: "Submit" }).click();
    await page.waitForTimeout(400);
    await fixedScreen(page);
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  await expect(page.getByRole("button", { name: "Play again" })).toBeVisible();
  await page.waitForTimeout(800);
  await fixedScreen(page);
  // A round's details open over the panel instead of growing the page.
  await page.getByRole("button", { name: /^Round 3,/ }).click();
  await expect(page.getByRole("dialog", { name: "Round 3 details" })).toBeVisible();
  await fixedScreen(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Round 3 details" })).toBeHidden();
});
