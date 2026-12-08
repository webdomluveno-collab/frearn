// Uses static render-test fixtures only; never signs into a live account.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const report = [];
  const qa = require("path").resolve(
    process.env.FREEARN_SCREENSHOT_DIR || "qa/reinvention-v2/final",
  );
  fs.mkdirSync(qa, { recursive: true });
  for (const name of [
    "dashboard",
    "dashboard-funded",
    "earn",
    "activity-funded",
    "wallet-funded",
    "wallet-form",
    "wallet-review",
    "wallet-error",
    "wallet-pending",
    "settings",
    "profile",
    "admin-control-center",
    "admin-users",
    "loading",
    "error",
  ]) {
    await page.goto(`http://127.0.0.1:3108/${name}.html`, {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(
          (t) => (document.documentElement.dataset.theme = t),
          theme,
        );
        if (
          [
            "dashboard-funded",
            "earn",
            "wallet-form",
            "wallet-review",
            "activity-funded",
            "settings",
            "profile",
            "admin-control-center",
            "admin-users",
          ].includes(name)
        )
          await page.screenshot({
            path: `${qa}/${name}-${width}-${theme}.png`,
            fullPage: true,
          });
        await page.addScriptTag({
          path:
            process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
        });
        const axe = await page.evaluate(
          async () =>
            await axe.run(document, {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21aa"],
              },
            }),
        );
        const overflow = await page.evaluate(() => ({
          viewport: innerWidth,
          content: document.documentElement.scrollWidth,
        }));
        report.push({
          name,
          width,
          theme,
          overflow,
          violations: axe.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.map((n) => ({
              target: n.target,
              summary: n.failureSummary,
            })),
          })),
        });
      }
    }
  }
  fs.writeFileSync(
    qa + "/component-audit.json",
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify({
      checks: report.length,
      overflows: report.filter((r) => r.overflow.content > r.overflow.viewport),
      violations: report
        .filter((r) => r.violations.length)
        .map((r) => ({
          name: r.name,
          width: r.width,
          theme: r.theme,
          ids: r.violations.map((v) => v.id),
        })),
    }),
  );
  if (
    report.some(
      (r) => r.violations.length || r.overflow.content > r.overflow.viewport,
    )
  )
    process.exitCode = 1;
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
