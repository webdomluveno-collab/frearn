/* Smoke-test the disconnected built application; no external traffic. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const report = { errors: [], apiRequests: [], states: [] };
  page.on("pageerror", (e) => report.errors.push(e.message));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/"))
      report.apiRequests.push(new URL(r.url()).pathname);
  });
  await page.route("**/*", (r) =>
    new URL(r.request().url()).hostname === "127.0.0.1"
      ? r.continue()
      : r.abort(),
  );
  const out = process.env.FREEARN_SCREENSHOT_DIR || "qa/reinvention-v2/final";
  fs.mkdirSync(out, { recursive: true });
  for (const route of ["/", "/login"]) {
    await page.goto("http://127.0.0.1:3107" + route, {
      waitUntil: "networkidle",
    });
    for (const theme of ["light", "dark"]) {
      await page
        .getByRole("combobox", { name: "Appearance", exact: true })
        .selectOption(theme);
      await page.waitForTimeout(650);
      await page.addScriptTag({
        path:
          process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
      });
      const violations = await page.evaluate(async () =>
        (
          await axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          })
        ).violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      );
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      report.states.push({ route, theme, violations, overflow });
      if (route === "/" && theme === "light")
        await page.screenshot({ path: out + "/production-home-desktop.png" });
    }
  }
  fs.writeFileSync(
    out + "/production-smoke.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report));
  await browser.close();
  if (
    report.errors.length ||
    report.apiRequests.length ||
    report.states.some((s) => s.violations.length || s.overflow)
  )
    process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
