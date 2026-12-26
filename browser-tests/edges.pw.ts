import { expect, test, type Locator, type Page } from "@playwright/test";
import { openWithPicture } from "./helpers";

/**
 * How much the picture changes, where it changes most, across the top or bottom edge of a control that lies on it, from 0 to
 * 255. A control with a solid background cuts the picture off, which shows as a sudden jump.
 */
async function jumpAcross(page: Page, control: Locator, side: "top" | "bottom") {
  await page.evaluate(() => scrollTo(0, 0));
  const box = (await control.boundingBox())!;
  const y = Math.round(side === "top" ? box.y : box.y + box.height);
  const png = await page.screenshot({
    clip: { x: Math.round(box.x), y: y - 3, width: Math.round(box.width), height: 6 },
    scale: "css",
    style: "nextjs-portal { display: none }",
  });
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    canvas.drawImage(image, 0, 0);
    const grey = (x: number, row: number) => {
      const [r, g, b] = canvas.getImageData(x, row, 1, 1).data;
      return (r + g + b) / 3;
    };
    const jumps = Array.from({ length: image.width }, (_, x) => Math.abs(grey(x, 1) - grey(x, 4)));
    const strongest = jumps.sort((a, b) => b - a).slice(0, Math.ceil(jumps.length / 10));
    return strongest.reduce((sum, jump) => sum + jump, 0) / strongest.length;
  }, png.toString("base64"));
}

for (const width of [768, 1440]) {
  test.describe(`at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: width === 768 ? 1024 : 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openWithPicture(page);
      await expect(page.locator("svg.part-lines")).toHaveAttribute("data-drawn", "", { timeout: 20_000 });
      await page.waitForTimeout(500); // the last frame
    });

    test("the turn buttons do not cut off the shadow", async ({ page }, info) => {
      const buttons = page.getByRole("button", { name: "Turn left" }).locator("..");
      const jump = await jumpAcross(page, buttons, "top");
      console.log(info.project.name, width, "shadow", jump.toFixed(2));
      expect(jump).toBeLessThan(width === 768 ? 1.5 : 5); // it was 1.9 and 12 with a solid background
    });

    test("the vehicle menu does not cut blocks out of a close-up", async ({ page }, info) => {
      await page.getByRole("button", { name: "Front brake" }).click();
      await page.waitForTimeout(700);
      const jump = await jumpAcross(page, page.getByRole("button", { name: "Motorcycle" }), "bottom");
      console.log(info.project.name, width, "menu", jump.toFixed(2));
      expect(jump).toBeLessThan(30); // about 9 with the fade, over 200 with solid blocks
    });
  });
}
