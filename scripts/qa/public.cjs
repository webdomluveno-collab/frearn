// Local-only QA. Start a disconnected Next server on 127.0.0.1:3107 first.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: "light",
  });
  const page = await context.newPage();
  const errors = [];
  const network = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    if (new URL(route.request().url()).hostname !== "127.0.0.1") {
      network.push(new URL(route.request().url()).origin);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto("http://127.0.0.1:3107/", {
    waitUntil: "networkidle",
    timeout: 120000,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 650) {
      window.scrollTo({ top: y, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 80));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.waitForTimeout(700);
  const qa = require("path").resolve(
    process.env.FREEARN_SCREENSHOT_DIR || "qa/reinvention-v2/final",
  );
  fs.mkdirSync(qa, { recursive: true });
  fs.mkdirSync(qa, { recursive: true });
  const report = [];
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const theme of ["light", "dark"]) {
      await page
        .getByRole("combobox", { name: "Appearance", exact: true })
        .selectOption(theme);
      await page.screenshot({
        path: `${qa}/home-${width}-${theme}.png`,
        fullPage: true,
      });
      await page.addScriptTag({
        path:
          process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
      });
      const axe = await page.evaluate(
        async () =>
          await axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          }),
      );
      const overflow = await page.evaluate(() => ({
        viewport: innerWidth,
        content: document.documentElement.scrollWidth,
      }));
      report.push({
        route: "/",
        width,
        theme,
        overflow,
        violations: axe.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
      });
    }
  }
  await page.reload({ waitUntil: "networkidle" });
  report.push({
    themePersisted: await page.locator("html").getAttribute("data-theme"),
  });
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("light");
  for (const route of [
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/faq",
    "/contact",
    "/terms",
    "/privacy",
  ]) {
    await page.goto("http://127.0.0.1:3107" + route, {
      waitUntil: "networkidle",
      timeout: 120000,
    });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 650) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 80));
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    await page.waitForTimeout(700);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const theme of ["light", "dark"]) {
        const control = page.getByRole("combobox", {
          name: "Appearance",
          exact: true,
        });
        if (await control.count()) await control.selectOption(theme);
        if (["/login", "/register", "/forgot-password"].includes(route))
          await page.screenshot({
            path: `${qa}/${route.slice(1)}-${width}-${theme}.png`,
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
        report.push({
          route,
          width,
          theme,
          overflow: await page.evaluate(() => ({
            viewport: innerWidth,
            content: document.documentElement.scrollWidth,
          })),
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
  for (const route of [
    "/dashboard",
    "/dashboard/earn",
    "/dashboard/wallet",
    "/admin",
  ]) {
    const res = await page.goto("http://127.0.0.1:3107" + route, {
      waitUntil: "networkidle",
    });
    report.push({
      route,
      status: res.status(),
      destination: new URL(page.url()).pathname,
    });
  }
  fs.writeFileSync(
    qa + "/live-audit.json",
    JSON.stringify(
      { errors, blockedExternalOrigins: [...new Set(network)], checks: report },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      errors,
      checks: report.length,
      violations: report
        .filter((r) => r.violations?.length)
        .map((r) => ({
          route: r.route,
          width: r.width,
          theme: r.theme,
          ids: r.violations.map((v) => v.id),
        })),
    }),
  );
  if (
    errors.length ||
    report.some(
      (r) =>
        r.violations?.length ||
        (r.overflow && r.overflow.content > r.overflow.viewport),
    ) ||
    report.find((r) => r.themePersisted)?.themePersisted !== "dark"
  )
    process.exitCode = 1;
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
