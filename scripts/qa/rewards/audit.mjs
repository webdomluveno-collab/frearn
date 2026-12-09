import { chromium } from "/home/macpro/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
import { writeFile, mkdir } from "node:fs/promises";
const out = process.env.REWARDS_QA_OUT ?? "/tmp/freearn-weekly-rewards-qa";
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const results = [];
for (const width of [1440, 390, 320]) {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    await page.goto("http://127.0.0.1:3110/", { waitUntil: "networkidle" });
    await page
      .getByRole("combobox", { name: "Appearance" })
      .first()
      .selectOption(theme);
    await page.addScriptTag({
      path: "/tmp/freearn-v2-tools/node_modules/axe-core/axe.min.js",
    });
    const audit = await page.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
      });
      return r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      }));
    });
    const targets = await page
      .locator(".mobile-nav a,.mobile-nav summary")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => getComputedStyle(n).display !== "none")
          .map((n) => ({
            text: n.textContent,
            width: n.getBoundingClientRect().width,
            height: n.getBoundingClientRect().height,
          })),
      );
    results.push({
      width,
      theme,
      overflow: await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      violations: audit,
      targets,
    });
    if (width === 1440 && theme === "light") {
      await page.getByRole("button", { name: "Open my gift" }).click();
      await page.getByRole("dialog").waitFor();
      await page
        .getByRole("heading", {
          name: "Your next adventure · synthetic preview",
        })
        .waitFor();
      await page.screenshot({ path: `${out}/opening.png`, fullPage: true });
      await page.keyboard.press("Escape");
      if (await page.getByRole("dialog").count())
        throw new Error("Dialog did not close");
    }
    await page.close();
  }
}
for (const state of ["new", "empty", "admin"]) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await p.goto(`http://127.0.0.1:3110/?${state}`, { waitUntil: "networkidle" });
  await p.screenshot({ path: `${out}/${state}-mobile.png`, fullPage: true });
  await p.close();
}
await writeFile(`${out}/accessibility.json`, JSON.stringify(results, null, 2));
await browser.close();
console.log(JSON.stringify(results, null, 2));
