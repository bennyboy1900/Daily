import { expect, test, type Page } from "@playwright/test";

/** Finishes today's daily of a game through the API (same player cookie as the page). */
async function completeDaily(page: Page, game: string) {
  return page.evaluate(async (game) => {
    const post = (u: string, b: unknown) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
    const v = await (await post("/api/run/start", { run: game, mode: "daily" })).json();
    const hsv = { h: 20, s: 0.5, v: 0.6 };
    const answers: Record<string, unknown[]> = {
      color: [{ pick: 0, ...hsv, b: hsv }], time: [{ ms: 1000 }], pattern: [{ moves: [], elapsedMs: 1000 }], dots: [{ guess: 20 }],
      flash: [{ picked: [0] }], spot: [{ x: 0.5, y: 0.5 }], speed: [{ speed: 300, speed2: 300 }, { speed: 300 }],
    };
    for (let r = v.current; r < 5; r++) {
      let ok = false;
      for (const a of answers[game]!) if ((await post("/api/run/answer", { runId: v.id, round: r, answer: a })).ok) { ok = true; break; }
      if (!ok) return false;
    }
    return true;
  }, game);
}

async function playToFinal(page: Page) {
  await page.getByRole("button", { name: "daily", exact: true }).click();
  for (let i = 0; i < 160; i++) {
    if (await page.getByText("your rounds").first().isVisible().catch(() => false)) return;
    const sub = page.getByRole("button", { name: "Submit" });
    if ((await sub.isVisible().catch(() => false)) && (await sub.isEnabled({ timeout: 500 }).catch(() => false))) {
      await sub.click({ timeout: 4000 }).catch(() => {});
      continue;
    }
    for (const n of ["Next round", "See results"]) {
      const b = page.getByRole("button", { name: n });
      if (await b.isVisible().catch(() => false)) await b.click({ timeout: 4000 }).catch(() => {});
    }
    await page.waitForTimeout(300);
  }
  throw new Error("never reached the final");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    for (const g of ["ratio", "difference", "price"]) localStorage.setItem(`knack:tut:${g}`, "1");
    localStorage.setItem("knack:mods", '["*"]');
  });
});

test("lock in: wipe in, two games to their real results, reload, save & exit, resume in catalogue order", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(info.project.name !== "desktop" && info.project.name !== "iphone", "flow runs on desktop and phone");
  await page.goto("/");
  for (const g of ["color", "time", "pattern", "dots", "flash", "spot", "speed"]) expect(await completeDaily(page, g)).toBe(true);
  await page.reload();

  // Banner under the daily mix, eyes button in the header (no theme toggle there any more).
  await expect(page.getByRole("button", { name: /Lock In: play through/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Lock In: play today's games/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Toggle theme" })).toHaveCount(0);

  await page.getByRole("button", { name: /Lock In: play through/ }).click();
  await expect(page).toHaveURL(/\/lockin$/);
  // The first open game in catalogue order, at its start view: nothing runs by itself.
  await expect(page.getByRole("heading", { name: "ratio" })).toBeVisible();
  await expect(page.getByText(/^7 \/ \d+/)).toBeVisible();
  await expect(page.getByRole("link", { name: /All games/ })).toHaveCount(0);

  await playToFinal(page);
  await expect(page.getByText("Daily leaderboard")).toBeVisible();
  await page.getByRole("button", { name: /^Next: difference/ }).last().click();
  await expect(page.getByRole("heading", { name: "difference" })).toBeVisible();
  await expect(page.getByText(/^8 \/ \d+/)).toBeVisible();

  // Show round 1's task, then reload: that round is lost, not shown again.
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await expect(page.getByRole("slider")).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(600);
  await page.reload();
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await expect(page.getByText("already on screen before the page reloaded")).toBeVisible();

  // Save & exit keeps the run; the header eyes resume it at the same game.
  await page.getByRole("button", { name: "Save and exit Lock In" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("button", { name: /Resume Lock In/ }).first().click();
  await expect(page.getByRole("heading", { name: "difference" })).toBeVisible();
  await playToFinal(page);
  await expect(page.getByRole("button", { name: /^Next: price/ }).last()).toBeVisible();
  await expect(page.getByText(/^9 \/ \d+/)).toBeVisible();
});

test("lock in with reduced motion switches without the wipe", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "desktop only");
  const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: /Lock In: play today's games/ }).click();
  await expect(page).toHaveURL(/\/lockin$/, { timeout: 3000 });
  await expect(page.getByRole("heading", { name: "color" })).toBeVisible();
  await ctx.close();
});
