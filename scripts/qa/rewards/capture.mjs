import { chromium } from "/home/macpro/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import { mkdir, writeFile } from "node:fs/promises";
const out = process.env.REWARDS_QA_OUT ?? "/tmp/freearn-weekly-rewards-qa";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const findings = [];
for (const [name, width, height, theme] of [
  ["desktop", 1440, 1050, "light"],
  ["mobile", 390, 844, "light"],
  ["dark-desktop", 1440, 1050, "dark"],
  ["narrow-mobile", 320, 760, "dark"],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3110/", { waitUntil: "networkidle" });
  await page
    .getByRole("heading", { name: "A new week. New rewards." })
    .waitFor();
  await page
    .getByRole("combobox", { name: "Appearance" })
    .first()
    .selectOption(theme);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  findings.push({ name, overflow, errors });
  if (name === "desktop") {
    await page.getByRole("button", { name: "My collection (1)" }).click();
    await page.screenshot({ path: `${out}/collection.png`, fullPage: true });
    await page
      .getByRole("button", { name: "Weekly history", exact: true })
      .click();
    await page
      .locator("details")
      .filter({ hasText: "29/11/2026" })
      .first()
      .locator("summary")
      .click();
    await page.screenshot({ path: `${out}/history.png`, fullPage: true });
    await page
      .getByRole("button", { name: "Personal goals", exact: true })
      .click();
    await page.screenshot({ path: `${out}/goals.png`, fullPage: true });
  }
  await page.close();
}
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto("http://127.0.0.1:3110/?admin", { waitUntil: "networkidle" });
await page.screenshot({
  path: `out/admin.png`.replace("out/", out + "/"),
  fullPage: true,
});
await page.close();
await writeFile(`${out}/findings.json`, JSON.stringify(findings, null, 2));
await browser.close();
console.log(JSON.stringify({ out, findings }, null, 2));
