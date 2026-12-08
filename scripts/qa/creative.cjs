/* V2 local interaction/motion QA. Requires the disconnected server, Playwright and axe-core. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const fs = require("fs");
const path = require("path");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const report = [];
  const errors = [];
  const apiRequests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/"))
      apiRequests.push(new URL(r.url()).pathname);
  });
  await page.route("**/*", (r) =>
    new URL(r.request().url()).hostname === "127.0.0.1"
      ? r.continue()
      : r.abort(),
  );
  const out = path.resolve(
    process.env.FREEARN_SCREENSHOT_DIR || "qa/reinvention-v2/final",
  );
  fs.mkdirSync(out, { recursive: true });
  await page.goto("http://127.0.0.1:3107/", { waitUntil: "networkidle" });
  async function audit(name) {
    await page.addScriptTag({
      path: process.env.AXE_CORE_PATH || require.resolve("axe-core/axe.min.js"),
    });
    const a = await page.evaluate(
      async () =>
        await axe.run(document, {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        }),
    );
    report.push({
      name,
      violations: a.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    });
  }
  for (const theme of ["light", "dark"]) {
    await page
      .getByRole("combobox", { name: "Appearance", exact: true })
      .selectOption(theme);
    for (const name of ["Surveys", "Games & offers", "Tasks", "Paid ads"]) {
      await page
        .getByRole("tab", { name: new RegExp(name.replace("&", "&")) })
        .click();
      await page.waitForTimeout(500);
      await audit(`category-${name}-${theme}`);
    }
    await page
      .locator(".discovery-explorer")
      .screenshot({ path: `${out}/category-ads-${theme}.png` });
    const tour = page.getByRole("navigation", { name: "Product tour screens" });
    for (const name of ["Wallet", "Activity"]) {
      await tour.getByRole("button", { name: new RegExp(name) }).click();
      await page.waitForTimeout(350);
      await audit(`tour-${name}-${theme}`);
      await page
        .locator(".product-tour")
        .screenshot({
          path: `${out}/product-tour-${name.toLowerCase()}-${theme}.png`,
        });
    }
  }
  await page
    .locator("summary")
    .filter({ hasText: "What is the minimum withdrawal?" })
    .click();
  await page.waitForTimeout(400);
  await audit("faq-open");
  await page
    .locator("summary")
    .filter({ hasText: "On the drawing board: future reward levels" })
    .click();
  const slider = page.getByRole("slider");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  report.push({ sliderKeyboardValue: await slider.inputValue() });
  await audit("future-open-dark");
  await page.getByRole("button", { name: "Pause motion" }).click();
  report.push({
    pausedVisible: await page
      .locator(".motion-root")
      .first()
      .getAttribute("data-motion"),
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(150);
  report.push({
    reducedMotion: await page.evaluate(
      () =>
        document.getAnimations().filter((a) => a.playState === "running")
          .length,
    ),
  });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("http://127.0.0.1:3107/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    report.push({
      width,
      overflow: await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      headlineOverflow: await page.evaluate(() => {
        const h = document.querySelector("h1");
        return [...h.children].some((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect().right > innerWidth - 5;
        });
      }),
    });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    if (width === 320 || width === 1440)
      await page.screenshot({ path: `${out}/hero-${width}.png` });
  }
  await page.emulateMedia({
    reducedMotion: "no-preference",
    colorScheme: "dark",
  });
  await page
    .getByRole("combobox", { name: "Appearance", exact: true })
    .selectOption("system");
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  report.push({ systemThemeDark: true });
  fs.writeFileSync(
    path.join(out, "creative-audit.json"),
    JSON.stringify({ errors, apiRequests, checks: report }, null, 2),
  );
  console.log(
    JSON.stringify({
      errors,
      apiRequests,
      failures: report.filter(
        (r) => r.violations?.length || r.overflow || r.headlineOverflow,
      ),
      checks: report.length,
    }),
  );
  if (
    errors.length ||
    apiRequests.length ||
    report.some(
      (r) =>
        r.violations?.length ||
        r.overflow ||
        r.headlineOverflow ||
        r.reducedMotion > 0,
    )
  )
    process.exitCode = 1;
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
