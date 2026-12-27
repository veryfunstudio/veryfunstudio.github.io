import { expect, type Page, test } from "@playwright/test";
import { getGameBySlug } from "../src/data/games";
import { boards, hint, tilesFor } from "../src/lib/trial";

const current = (page: Page) => page.locator(".arrow-trial");
const counter = (page: Page, key: string) =>
  page.evaluate((key) => sessionStorage.getItem("veryfun/arrow-trial/1/0/" + key), key);

async function swipe(page: Page, id: number, delta: number) {
  const tile = page.locator(`[data-tile="${id}"]`);
  const box = await tile.boundingBox();
  if (!box) throw Error("unreachable tile");
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + delta, { steps: 6 });
  await page.mouse.up();
}

test("a blocked move names its obstacle, a hint is playable and an incorrect swipe never becomes a click", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  const play = current(page);
  await expect(play.locator("button[data-tile]")).toHaveCount(13);
  await expect(play.locator('a[href*="play.google"]')).toHaveCount(0);
  await play.locator('[data-tile="2"]').click();
  await expect(play.locator('[data-feedback="obstacle"]')).toHaveAttribute("data-tile", "7");
  await expect(play.getByRole("status")).toContainText("C2");
  await expect(play.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  await swipe(page, 8, 46);
  await expect(play.getByRole("status")).toContainText("Swipe up");
  await expect(play.locator("[data-tile]")).toHaveCount(13);
  await swipe(page, 8, -56);
  await expect(play.locator("[data-tile]")).toHaveCount(12);
  expect(await counter(page, "start")).toBe("1");
  await play.getByRole("button", { name: "Hint" }).click();
  await expect(play.locator('[data-feedback="hint"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(play.locator("[data-tile]")).toHaveCount(11);
  await play.getByText("View artwork").click();
  await expect(page.locator(".studio-hero__poster img")).toHaveAttribute(
    "alt",
    "Arrow Out key art",
  );
  await page.getByText("Play puzzle").click();
  await expect(play.locator("[data-tile]")).toHaveCount(11);
  await page.locator(".studio-hero__selectors button").first().click();
  await expect(play).not.toBeVisible();
  await page.locator(".studio-hero__selectors button").filter({ hasText: "Arrow Out" }).click();
  await expect(play.locator("[data-tile]")).toHaveCount(11);
  await play.getByRole("button", { name: "Restart this board" }).click();
  await expect(play.locator("[data-tile]")).toHaveCount(13);
  expect(errors).toEqual([]);
});

test("clears all three boards by keyboard and distinguishes local demo starts, clears and store opens", async ({
  page,
  context,
}) => {
  const game = getGameBySlug("arrow-out")!;
  await context.route("https://play.google.com/**", (route) =>
    route.fulfill({ body: "Mock store" }),
  );
  await page.goto("/");
  const play = current(page);
  for (const [index, board] of boards.entries()) {
    let remaining = tilesFor(board.rows);
    while (remaining.length) {
      const next = hint(remaining)!;
      await play.locator(`[data-tile="${next.id}"]`).press("Enter");
      remaining = remaining.filter((t) => t.id !== next.id);
    }
    await expect(play.locator(".arrow-trial__win h3")).toBeFocused();
    const download = play.getByRole("link", { name: /on Google Play/ });
    await expect(download).toHaveAttribute("href", game.googlePlayUrl);
    if (index === 0) {
      expect(await counter(page, "clear")).toBe("1");
      expect(await counter(page, "store_open")).toBe(null);
      const [tab] = await Promise.all([page.waitForEvent("popup"), download.click()]);
      await tab.close();
      expect(await counter(page, "store_open")).toBe("1");
      expect(
        await page.evaluate(() =>
          Object.keys(sessionStorage)
            .filter((k) => k.startsWith("veryfun/"))
            .sort(),
        ),
      ).toEqual(["clear", "start", "store_open"].map((k) => "veryfun/arrow-trial/1/0/" + k));
    }
    await play.locator(".arrow-trial__win button").click();
  }
  await expect(play.locator("[data-tile]")).toHaveCount(13);
  await expect(play.locator("[data-tile]").first()).toBeFocused();
});

test("mobile trial works with disabled storage, respects reduced motion and keeps the full board on the opening screen", async ({
  page,
  isMobile,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw Error("disabled");
      },
    }),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("[data-tile]").first()).toBeEnabled();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [920, 768],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const details = await current(page).evaluate((el) => {
      const board = el.querySelector(".arrow-trial__board")!;
      return {
        bottom: board.getBoundingClientRect().bottom,
        overflow: document.documentElement.scrollWidth - innerWidth,
        tiles: Array.from(el.querySelectorAll("[data-tile]"), (node) =>
          Math.min(node.getBoundingClientRect().width, node.getBoundingClientRect().height),
        ),
      };
    });
    expect(details.bottom, `bottom at ${width}`).toBeLessThanOrEqual(height);
    expect(details.overflow).toBeLessThanOrEqual(0);
    expect(Math.min(...details.tiles)).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const tile = page.locator('[data-tile="8"]');
  if (isMobile) await tile.tap();
  else await tile.click();
  await expect(current(page).locator("[data-tile]")).toHaveCount(12);
  expect(await current(page).evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});
