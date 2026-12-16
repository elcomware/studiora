const fs = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium, request } = require("playwright");
const { verifyLayoutProbe } = require("./layoutprobe.cjs");
const { verifyRegionProbe, verifySiteSettings } = require("./regionprobe.cjs");
const { createConsentTraffic, verifyS6bProbe } = require("./s6bprobe.cjs");

const origin = "http://127.0.0.1";
const axeScript = require.resolve("axe-core/axe.min.js");

async function waitForNginx() {
  const http = await request.newContext();
  try {
    const deadline = Date.now() + 10_000;
    while (true) {
      try {
        const response = await http.get(origin, { timeout: 1_000, maxRedirects: 0 });
        await response.dispose();
        return;
      } catch (error) {
        if (Date.now() >= deadline) throw error;
        await delay(100);
      }
    }
  } finally {
    await http.dispose();
  }
}

function inMount(url, mount) {
  if (url.origin !== origin || !url.pathname.startsWith(mount)) return false;
  // Both copies share a webroot. A root link must never pass by pointing
  // to the same file in the nested installation.
  return mount !== "/" || (url.pathname !== "/sub" && !url.pathname.startsWith("/sub/"));
}

async function checkReference(page, http, ref, mount, errors) {
  if (!ref.raw || !ref.href) {
    errors.push(`Missing URL on ${ref.kind}`);
    return;
  }

  const url = new URL(ref.href);
  if (ref.kind === "a" && ["mailto:", "tel:"].includes(url.protocol) && url.pathname) {
    // These invoke the user's handler and have no HTTP status to verify.
    ref.handler = url.protocol;
    return;
  }
  if (!inMount(url, mount)) {
    errors.push(`${ref.kind} ${ref.raw} resolves outside this deployment (${url.href})`);
    return;
  }

  const fragment = url.hash;
  url.hash = "";
  const response = await http.get(url.href, { maxRedirects: 0, timeout: 5_000 });
  try {
    ref.status = response.status();
    if (ref.status !== 200) {
      errors.push(`${ref.kind} ${ref.raw} returned HTTP ${ref.status}`);
      return;
    }
    if (fragment && ref.kind === "a") {
      const id = decodeURIComponent(fragment.slice(1));
      const html = await response.text();
      const exists = await page.evaluate(({ html, id }) => {
        const target = document.createElement("template");
        target.innerHTML = html;
        return target.content.getElementById(id) !== null;
      }, { html, id });
      if (!exists) errors.push(`Link ${ref.raw} targets a missing fragment`);
    }
  } finally {
    await response.dispose();
  }
}

async function checkSkipLink(page, report) {
  await page.keyboard.press("Tab");
  const focused = await page.evaluate(() => {
    const link = document.activeElement;
    const box = link.getBoundingClientRect();
    return link.matches("a.skip-link") && box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight;
  });
  if (!focused) {
    report.errors.push("The first Tab did not focus a visible skip link");
    return;
  }

  await page.keyboard.press("Enter");
  const target = await page.evaluate(() => ({ hash: location.hash, focused: document.activeElement.matches("main#main") }));
  report.skipLink = { tabFocused: focused, ...target };
  if (target.hash !== "#main" || !target.focused) report.errors.push("The skip link did not move focus to main#main");
}

async function checkStyleProbe(page, report) {
  const heading = page.getByRole("heading", { name: "Responsive styles", exact: true });
  const box = page.locator("section").filter({ has: heading });
  const marker = box.getByText("Only visible below desktop", { exact: true });
  if (await heading.count() !== 1 || await box.count() !== 1 || await marker.count() !== 1) {
    report.errors.push("Expected one responsive styles section with its visibility marker");
    return;
  }

  report.styleProbe = [];
  for (const [width, paddingTop, paddingLeft, markerDisplay] of [
    [390, "8px", "16px", "block"],
    [820, "20px", "16px", "block"],
    [1280, "28px", "24px", "none"],
  ]) {
    await page.setViewportSize({ width, height: 720 });
    const actual = await box.evaluate(element => {
      const { paddingTop, paddingLeft, marginTop, marginLeft,
        borderTopWidth, borderTopStyle, borderTopColor, boxShadow } = getComputedStyle(element);
      return { paddingTop, paddingLeft, marginTop, marginLeft, borderTopWidth, borderTopStyle, borderTopColor, boxShadow };
    });
    actual.headingSize = await heading.evaluate(element => getComputedStyle(element).fontSize);
    actual.markerDisplay = await marker.evaluate(element => getComputedStyle(element).display);
    const expected = {
      paddingTop, paddingLeft, markerDisplay, marginTop: "12px", marginLeft: "18px",
      borderTopWidth: "2px", borderTopStyle: "solid", borderTopColor: "rgb(56, 88, 233)",
      boxShadow: "rgba(0, 0, 0, 0.15) 0px 4px 12px 0px", headingSize: "28px",
    };
    report.styleProbe.push({ width, ...actual });
    for (const [name, value] of Object.entries(expected)) {
      if (actual[name] !== value) {
        report.errors.push(`Responsive styles at ${width}px: ${name} got ${actual[name]}, expected ${value}`);
      }
    }
  }
}

async function checkLayoutProbe(page, fixture, report) {
  report.layoutProbe = [];
  for (const width of [390, 820, 1280]) {
    try {
      await page.setViewportSize({ width, height: 720 });
      let response = await page.goto(report.url, { timeout: 15_000, waitUntil: "load" });
      // Returning from the skip link or a slide fragment can leave this in
      // the same document. Reload so each viewport starts before interaction.
      if (!response) response = await page.reload({ timeout: 15_000, waitUntil: "load" });
      if (response?.status() !== 200 || page.url() !== report.url) {
        throw new Error(`S4 viewport ${width}px failed to load: ${page.url()} (${response?.status()})`);
      }
      await page.evaluate(() => document.fonts.ready);
      const result = await verifyLayoutProbe(page, fixture, { target: "static HTML", width });
      report.layoutProbe.push({ width, ...result });
    } catch (error) {
      report.layoutProbe.push({ width, error: error.message });
      report.errors.push(error.message);
    }
  }
}

async function checkRegionProbe(page, fixture, report, deployment) {
  report.regionProbe = [];
  for (const width of [390, 820, 1280]) {
    try {
      await page.setViewportSize({ width, height: 800 });
      const result = await verifyRegionProbe(page, fixture, { target: "static HTML", width, deployment });
      report.regionProbe.push({ width, ...result });
    } catch (error) {
      report.regionProbe.push({ width, error: error.message });
      report.errors.push(error.message);
    }
  }
}

async function checkS6bProbe(page, fixture, report, traffic) {
  report.s6bProbe = [];
  for (const width of [390, 820, 1280]) {
    try {
      await page.setViewportSize({ width, height: 800 });
      let response = await page.goto(report.url, { timeout: 15_000, waitUntil: "load" });
      if (!response) response = await page.reload({ timeout: 15_000, waitUntil: "load" });
      if (response?.status() !== 200 || page.url() !== report.url) {
        throw new Error(`S6b viewport ${width}px failed to load: ${page.url()} (${response?.status()})`);
      }
      await page.evaluate(() => document.fonts.ready);
      report.s6bProbe.push(await verifyS6bProbe(page, fixture, traffic, { target: "static HTML", width }));
    } catch (error) {
      report.s6bProbe.push({ width, error: error.message });
      report.errors.push(error.message);
    }
  }
}

async function crawl(browser, mount, entry, report) {
  const context = await browser.newContext({
    serviceWorkers: "block", reducedMotion: entry.layoutProbe || entry.s6bProbe ? "reduce" : "no-preference",
  });
  const { errors } = report;
  const deployment = origin + mount;
  const traffic = entry.s6bProbe ? createConsentTraffic() : null;
  try {
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      if (traffic && url.origin !== origin) return traffic.handle(route);
      if (!inMount(url, mount)) {
        errors.push(`Page tried to request a URL outside this deployment: ${url.href}`);
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on("response", response => {
      report.responses.push({ url: response.url(), status: response.status() });
      const partialVideo = response.status() === 206 && entry.regionProbe &&
        response.url() === deployment + entry.siteProbe.video &&
        /^bytes \d+-\d+\/\d+$/.test(response.headers()["content-range"] ?? "");
      if (response.status() !== 200 && !partialVideo) errors.push(`${response.url()} returned HTTP ${response.status()}`);
    });
    page.on("requestfailed", req => errors.push(`${req.url()}: ${req.failure()?.errorText}`));

    const response = await page.goto(report.url, { timeout: 15_000, waitUntil: "load" });
    if (response?.status() !== 200 || page.url() !== report.url) {
      errors.push(`Expected HTTP 200 at ${report.url}, reached ${page.url()} (${response?.status()})`);
      return;
    }

    // Validate every shipped image, not only what a lazy-loading browser
    // downloads above the fold. Restore the authored loading attribute
    // after the test fetch; the separate phone test verifies real selection.
    await page.locator("img").evaluateAll(async images => {
      await Promise.all(images.map(async image => {
        const original = image.getAttribute("loading");
        if (original === "lazy") image.loading = "eager";
        try { await image.decode(); } catch { /* The references check reports it. */ }
        finally { if (original === "lazy") image.loading = original; }
      }));
    });

    report.references = await page.locator("a, link[rel~='stylesheet'], img").evaluateAll(elements =>
      elements.map(element => ({
        kind: element.localName,
        raw: element.getAttribute(element.localName === "img" ? "src" : "href"),
        href: element.localName === "img" ? element.currentSrc || element.src : element.href,
        loaded: element.localName === "img" ? element.complete && element.naturalWidth > 0 : undefined,
        ownedImage: element.localName === "img" ? element.src : undefined,
        intrinsicSize: element.localName === "img" ? [element.getAttribute("width"), element.getAttribute("height")] : undefined,
        consentFallback: element.matches("a[data-studiora-consent-link]") || undefined,
      })));
    if (!report.references.some(ref => ref.kind === "link" && ref.href === origin + mount + "studiora.css")) {
      errors.push("Missing the exported studiora.css stylesheet");
    }
    if (entry.imagePath && !report.references.some(ref => ref.kind === "img" && ref.href === origin + mount + entry.imagePath)) {
      errors.push(`Missing image fixture ${entry.imagePath}`);
    }
    for (const ref of report.references) {
      if (ref.kind === "img" && !ref.loaded) errors.push(`Chromium could not decode image ${ref.raw}`);
      // No guessed dimensions for remote or unsupported formats. Every
      // supported local image in these actual exports must declare its ratio.
      if (ref.ownedImage) {
        const source = new URL(ref.ownedImage);
        if (inMount(source, mount) && /\.(?:png|jpe?g|gif|webp|svg)$/i.test(source.pathname) &&
            !ref.intrinsicSize.every(value => Number.isInteger(Number(value)) && Number(value) > 0)) {
          errors.push(`Owned image ${ref.raw} does not declare intrinsic width and height`);
        }
      }
      // These exact outbound links are verified as inert hrefs by the S6b
      // oracle. Checking them must not contact the providers.
      if (ref.consentFallback && entry.s6bProbe?.consent.some(item => item.fallback === ref.href)) continue;
      try {
        await checkReference(page, context.request, ref, mount, errors);
      } catch (error) {
        errors.push(`${ref.kind} ${ref.raw}: ${error.message}`);
      }
    }

    await page.addScriptTag({ path: axeScript });
    report.axe = await page.evaluate(() => axe.run());
    for (const violation of report.axe.violations) {
      const detail = `${violation.impact} ${violation.id}: ${violation.nodes.map(node => node.target.join(" ")).join(", ")}`;
      console.log(`${report.url} axe ${detail}`);
      if (entry.regionProbe || entry.s6bProbe || ["serious", "critical"].includes(violation.impact)) errors.push(`axe ${detail}`);
    }
    console.log(`${report.url}: ${report.references.length} references, ${report.axe.violations.length} axe violations`);
    if (entry.siteProbe) {
      try {
        const width = page.viewportSize().width;
        report.siteSettings = await verifySiteSettings(page, entry.siteProbe, { target: "static HTML", width, deployment });
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (entry.regionProbe) await checkRegionProbe(page, entry.siteProbe, report, deployment);
    await checkSkipLink(page, report);
    if (entry.styleProbe) await checkStyleProbe(page, report);
    if (entry.layoutProbe) await checkLayoutProbe(page, entry.layoutProbe, report);
    if (entry.s6bProbe) await checkS6bProbe(page, entry.s6bProbe, report, traffic);
  } finally {
    await context.close();
  }
}

function compareMounts(root, sub) {
  const urls = report => report.references.map(ref => {
    if (ref.handler || !URL.canParse(ref.href)) return [ref.kind, ref.href];
    const url = new URL(ref.href);
    if (inMount(url, report.mount)) return [ref.kind, url.pathname.slice(report.mount.length) + url.search + url.hash];
    return [ref.kind, url.href];
  });
  if (JSON.stringify(urls(root)) !== JSON.stringify(urls(sub))) {
    sub.errors.push("References do not resolve to the same files and fragments under both mounts");
  }
}

async function main() {
  const starter = process.argv[2];
  const pages = JSON.parse(await fs.readFile("/check/pages.json", "utf8"));
  const reports = [];
  await waitForNginx();
  const browser = await chromium.launch();
  try {
    for (const mount of ["/", "/sub/"]) {
      for (const entry of pages) {
        const report = { url: origin + mount + entry.path, mount, responses: [], references: [], errors: [] };
        reports.push(report);
        try {
          await crawl(browser, mount, entry, report);
        } catch (error) {
          report.errors.push(error.message);
        }
      }
    }
  } finally {
    await browser.close();
    for (let i = 0; i < pages.length && i + pages.length < reports.length; i++) {
      compareMounts(reports[i], reports[i + pages.length]);
    }
    await fs.writeFile(`/out/${starter}.json`, JSON.stringify(reports, null, 2) + "\n");
  }
  const failures = reports.flatMap(report => report.errors.map(error => `${report.url}: ${error}`));
  if (failures.length) throw new Error(failures.join("\n"));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
