/* Built public UI + isolated real dashboard component fixtures; block external traffic. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
const path = require("path");
(async () => {
  const out = process.env.FREEARN_SCREENSHOT_DIR || "qa/community/final";
  const fixtures =
    process.env.FREEARN_QA_DIR || "/tmp/freearn-community-fixtures";
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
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
  async function audit(name) {
    await page.addScriptTag({
      path: process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
    });
    const result = await page.evaluate(async () => ({
      violations: (
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
      overflow: document.documentElement.scrollWidth > innerWidth,
      links: [...document.querySelectorAll('a[href*="t.me/"]')].map((a) => ({
        href: a.href,
        target: a.target,
        rel: a.rel,
      })),
    }));
    report.states.push({ name, ...result });
  }
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("http://127.0.0.1:3107/", { waitUntil: "networkidle" });
    for (const theme of ["light", "dark"]) {
      await page
        .getByRole("combobox", { name: "Appearance", exact: true })
        .selectOption(theme);
      await page.locator("#community").scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      await audit(`home-${width}-${theme}`);
      await page
        .locator("#community")
        .screenshot({ path: `${out}/community-${width}-${theme}.png` });
      if (width <= 768) {
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        await page.getByLabel("Open navigation menu", { exact: true }).click();
        await audit(`public-menu-${width}-${theme}`);
        if (width === 320)
          await page.screenshot({
            path: `${out}/public-menu-${width}-${theme}.png`,
          });
        await page.getByLabel("Open navigation menu", { exact: true }).click();
      }
    }
  }
  // Shared footer/menu also used on legal/help routes.
  await page.goto("http://127.0.0.1:3107/faq", { waitUntil: "networkidle" });
  await audit("shared-footer-mobile");
  const css = fs
    .readdirSync(".next/static/css")
    .filter((f) => f.endsWith(".css"))
    .map((f) => `<link rel="stylesheet" href="/_next/static/css/${f}">`)
    .join("");
  const accountCSS = fs.readFileSync("app/fx/authenticated.css", "utf8");
  const fonts = `@font-face{font-family:QA;src:url('/qa-font/dm-sans-latin.woff2')}@font-face{font-family:QADisplay;src:url('/qa-font/barlow-condensed-latin-700.woff2')}html{--font-dm-sans:QA;--font-display:QADisplay}.qa-label{position:fixed;bottom:0;left:8px;z-index:90;background:var(--surface);color:var(--text);font:9px QA;padding:4px;pointer-events:none}`;
  await page.route("**/qa-font/*", (r) =>
    r.fulfill({
      contentType: "font/woff2",
      body: fs.readFileSync(
        path.join(
          "app/fx/fonts",
          new URL(r.request().url()).pathname.split("/").pop(),
        ),
      ),
    }),
  );
  await page.route("**/qa-community-dashboard", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Freearn community component QA</title>${css}<style>${accountCSS}\n${fonts}</style></head><body>${fs.readFileSync(path.join(fixtures, "dashboard-funded.fragment.html"), "utf8")}<aside class="qa-label">LOCAL QA · SYNTHETIC DATA · NO LIVE SERVICES</aside></body></html>`,
    }),
  );
  for (const width of [1440, 950, 900, 390, 320]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("http://127.0.0.1:3107/qa-community-dashboard", {
      waitUntil: "networkidle",
    });
    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (t) => document.documentElement.setAttribute("data-theme", t),
        theme,
      );
      await page.locator(".community-invitation").scrollIntoViewIfNeeded();
      await audit(`dashboard-${width}-${theme}`);
      await page.screenshot({ path: `${out}/dashboard-${width}-${theme}.png` });
      if (width <= 900) {
        await page.locator(".mobile-community-menu summary").click();
        await audit(`dashboard-menu-${width}-${theme}`);
        await page.screenshot({
          path: `${out}/dashboard-menu-${width}-${theme}.png`,
        });
        await page.locator(".mobile-community-menu summary").click();
      }
    }
  }
  fs.writeFileSync(
    `${out}/browser-audit.json`,
    JSON.stringify(report, null, 2),
  );
  await browser.close();
  const failed = report.states.filter(
    (s) =>
      s.overflow ||
      s.violations.length ||
      !s.links.length ||
      s.links.some(
        (a) =>
          a.href !== "https://t.me/freearonline" ||
          a.target !== "_blank" ||
          !a.rel.includes("noopener") ||
          !a.rel.includes("noreferrer"),
      ),
  );
  console.log(
    JSON.stringify({
      errors: report.errors,
      apiRequests: report.apiRequests,
      checks: report.states.length,
      failed,
    }),
  );
  if (report.errors.length || report.apiRequests.length || failed.length)
    process.exitCode = 1;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
