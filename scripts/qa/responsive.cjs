const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const report = [];
  await page.route("**/*", (r) =>
    new URL(r.request().url()).hostname === "127.0.0.1"
      ? r.continue()
      : r.abort(),
  );
  for (const width of [320, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/login", "/register"]) {
      await page.goto("http://127.0.0.1:3107" + route, {
        waitUntil: "networkidle",
      });
      report.push({
        route,
        width,
        overflow: await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      });
    }
    for (const name of [
      "dashboard-funded",
      "earn",
      "wallet-form",
      "wallet-review",
      "activity-funded",
      "settings",
      "profile",
      "admin-control-center",
      "admin-users",
    ]) {
      await page.goto(`http://127.0.0.1:3108/${name}.html`, {
        waitUntil: "networkidle",
      });
      report.push({
        fixture: name,
        width,
        overflow: await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("http://127.0.0.1:3107/", { waitUntil: "networkidle" });
  await page
    .getByText("On the drawing board: future reward levels", { exact: false })
    .click();
  const slider = page.getByRole("slider");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  report.push({ sliderKeyboardValue: await slider.inputValue() });
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    await page.addScriptTag({
      path: process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
    });
    const axe = await page.evaluate(
      async () =>
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        }),
    );
    report.push({
      expandedFuture: theme,
      violations: axe.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    });
  }
  fs.writeFileSync(
    require("path").resolve(
      process.env.FREEARN_SCREENSHOT_DIR || "qa/reinvention-v2/final",
      "responsive-audit.json",
    ),
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify(
      report.filter(
        (r) => r.overflow || r.expandedFuture || r.sliderKeyboardValue,
      ),
    ),
  );
  if (
    report.some((r) => r.overflow || r.violations?.length) ||
    report.find((r) => r.sliderKeyboardValue)?.sliderKeyboardValue !== "71"
  )
    process.exitCode = 1;
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
