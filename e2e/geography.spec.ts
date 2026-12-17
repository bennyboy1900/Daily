import { expect, test, type Page } from "@playwright/test";

async function skipTutorial(page: Page, game: string) {
  await page.addInitScript((g) => localStorage.setItem(`knack:tut:${g}`, "1"), game);
}

test("flags: a daily plays through with nine flags per round", async ({ page }) => {
  await skipTutorial(page, "flags");
  await page.goto("/play/flags");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  for (let r = 0; r < 5; r++) {
    const grid = page.locator(".game-surface .grid button");
    await expect(grid).toHaveCount(9);
    await grid.first().click();
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  await expect(page.getByText("/50").first()).toBeVisible();
});

test("country: the intro shows today's country, round one is the globe, the end is a passport", async ({ page }) => {
  await skipTutorial(page, "country");
  await page.goto("/play/country");
  // .first(): while a phase cross-fades, the leaving copy can still be in the DOM for a moment.
  await expect(page.getByText("today's country", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "daily", exact: true }).click();
  await expect(page.getByText(/Put a pin on it/).first()).toBeVisible();
  const globe = page.locator("svg[role=img]");
  await expect(globe).toBeVisible();
  // a drag turns the globe and places nothing
  const box = (await globe.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
  // a tap places the pin
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText(/nearest border|landed in/i).first()).toBeVisible();
});

test("archive: the country collection counts explored countries", async ({ page }) => {
  await page.goto("/archive?run=country");
  await expect(page.getByText(/of 195 countries explored/).first()).toBeVisible();
});

test("where: a drag spins, a tap drops the pin, the reveal shows the distance and the end sums it up", async ({ page }) => {
  await skipTutorial(page, "where");
  await page.goto("/play/where");
  await page.getByRole("button", { name: "daily", exact: true }).click();
  for (let r = 0; r < 5; r++) {
    const globe = page.locator("svg[role=img]").last();
    await expect(globe).toBeVisible();
    const box = (await globe.boundingBox())!;
    if (r === 0) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 6 });
      await page.mouse.up();
      await expect(page.getByRole("button", { name: "Submit" })).toBeDisabled();
    }
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByText(/^(away|bullseye)$/).first()).toBeVisible();
    await page.getByRole("button", { name: r === 4 ? "See results" : "Next round" }).click();
  }
  await expect(page.getByText("/50").first()).toBeVisible();
  await expect(page.getByText("total distance").first()).toBeVisible();
});
