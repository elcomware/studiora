const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { verifyFadeAutoplay, verifyLayoutProbe, verifyWordPressWithoutScripts } = require("./layoutprobe.cjs");
const { verifyRegionProbe, verifySiteSettings } = require("./regionprobe.cjs");
const { createConsentTraffic, verifyS6bProbe } = require("./s6bprobe.cjs");
const { verifyS7Probe } = require("./s7probe.cjs");

for (const dependency of ["playwright", "playwright-core"]) {
  assert.equal(require(`${dependency}/package.json`).version, process.env.PLAYWRIGHT_VERSION);
}

const typography = ["font-family", "font-size", "font-weight", "line-height", "color"];
const alignment = [...typography, "text-align", "margin-top", "margin-bottom"];
const link = [...typography, "text-decoration-line"];
const padding = ["padding-top", "padding-right", "padding-bottom", "padding-left"];
const box = ["width", "max-width", ...padding];
const gap = ["row-gap", "column-gap"];
const button = [
  ...link, ...box, "height", "background-color", "border-top-color", "border-top-style",
  "border-top-width", "border-top-left-radius", "border-top-right-radius",
  "border-bottom-left-radius", "border-bottom-right-radius",
];

// Keep matching rules scoped to design-driven elements. Core chrome, e.g.
// the admin toolbar, is outside .wp-site-blocks. Each selected collection
// must have the same length, order, and text on both targets.
const components = {
  body: ["body", "body", [...typography, "background-color"]],
  "site title": [".site-title", ".wp-block-site-title", alignment],
  "site title link": [".site-title a", ".wp-block-site-title a", link],
  h1: ["h1:not(.site-title)", ".wp-site-blocks h1:not(.wp-block-site-title)", alignment],
  h2: ["h2:not(.site-title)", ".wp-site-blocks h2:not(.wp-block-site-title)", alignment],
  h3: ["h3:not(.site-title)", ".wp-site-blocks h3:not(.wp-block-site-title)", alignment],
  paragraph: ["p:not(.site-title)", ".wp-site-blocks p:not(.wp-block-site-title)", alignment],
  button: [".button", ".wp-block-button__link", button],
  "content width": [".content", ".wp-block-post-content", ["max-width", ...padding]],
  "content child width": [".content > :first-child", ".wp-block-post-content > :first-child", ["width", "max-width"]],
  // The layout and region probes measure the generated wrappers directly.
  // Sample their authored groups here so each target has the same peers. A
  // sticky header's part also sits in a generated group in WordPress.
  group: [".group", ".wp-block-group:not(.studiora-header-overlay, .studiora-slideshow, .studiora-slideshow .slides, .studiora-slideshow .slide, .is-position-sticky:has(> .wp-block-template-part))",
    [...box, ...gap, "align-items", "justify-content", "background-color", "color"]],
  columns: [".columns", ".wp-block-columns:not(.with-sidebar)", [...box, "margin-top", "margin-bottom"]],
  "column geometry": [".columns > .column", ".wp-block-columns:not(.with-sidebar) > .wp-block-column"],
};
const containers = new Set(["body", "content width", "content child width", "group", "columns", "column geometry"]);

// A difference here has to identify the exact before/after values and scope.
// Navigation links are compared in the active menu on each target.
const knownDifferences = [
  {
    component: "browser chrome", key: "admin toolbar visible", canvas: false, wordpress: true,
    reason: "Playground starts with administrator auto-login, so WordPress displays its editing toolbar above the site.",
  },
];

function sample(elements, { properties, text = true, measureWidth = false }) {
  return elements.map(element => {
    const style = getComputedStyle(element);
    const row = {
      tag: element.localName,
      text: text ? element.textContent.replace(/\s+/g, " ").trim() : "",
      // justify-content only acts in flex and grid containers. On a block
      // container browsers report different spellings ("normal" in the
      // canvas, "flow-start" from WordPress's layout CSS) for the same
      // geometry. Record the display instead, so a block/flex mismatch
      // still fails while a spelling with no effect does not.
      style: Object.fromEntries(properties.map(key => [key,
        key === "justify-content" && !/flex|grid/.test(style.display)
          ? `no effect (display: ${style.display})`
          : style.getPropertyValue(key)])),
    };
    if (measureWidth) {
      row.style["border-box width"] = element.getBoundingClientRect().width;
      row.computedDimensions = { width: style.width, boxSizing: style.boxSizing };
    }
    return row;
  });
}

function sampleColumns(elements) {
  return elements.map(element => {
    const rect = element.getBoundingClientRect();
    const parent = element.parentElement.getBoundingClientRect();
    const { width, height, boxSizing } = getComputedStyle(element);
    return {
      tag: element.localName,
      text: "",
      style: {
        "border-box width": rect.width,
        "border-box height": rect.height,
        "left in parent": rect.left - parent.left,
        "top in parent": rect.top - parent.top,
      },
      // Keep the CSS dimensions so the report can explain box-model differences.
      computedDimensions: { width, height, boxSizing },
    };
  });
}

async function inspect(page, targetIndex, pair) {
  const data = { adminToolbar: await page.locator("#wpadminbar").isVisible() };
  for (const [component, definition] of Object.entries(components)) {
    const sampler = component === "column geometry" ? sampleColumns : sample;
    data[component] = await page.locator(definition[targetIndex]).evaluateAll(sampler, {
      properties: definition[2], text: !containers.has(component), measureWidth: component === "content width",
    });
  }
  if (pair.probe) {
    data.groupSpacing = {};
    for (const [name, rem] of [["flow", 1], ["constrained", 2]]) {
      data.groupSpacing[name] = await page.getByText(`Fidelity ${name} first`, { exact: true }).evaluate((first, rem) => {
        const second = first.nextElementSibling;
        if (!second) throw new Error("spacing probe has no second paragraph");
        const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        return { actual: second.getBoundingClientRect().top - first.getBoundingClientRect().bottom, expected: rootSize * rem };
      }, rem);
    }
  }
  if (pair.styleProbe) data.styleProbe = await inspectStyleProbe(page, targetIndex === 1, pair.styleProbe);
  return data;
}

const styleProbeBox = [
  ...["top", "right", "bottom", "left"].flatMap(side => [
    `padding-${side}`, `margin-${side}`, `border-${side}-width`, `border-${side}-style`, `border-${side}-color`,
  ]),
  "box-shadow",
];

async function inspectStyleProbe(page, wordpress, path) {
  const heading = page.getByRole("heading", { name: "Fidelity S1 element default", exact: true });
  const selectors = [
    [path, wordpress ? page.locator(".wp-block-post-content > .wp-block-group").filter({ has: heading }) :
      page.locator(`[data-studiora="${path}"]`), styleProbeBox],
    [`${path}/0`, wordpress ? heading : page.locator(`[data-studiora="${path}/0"]`), ["color", "font-size", "font-weight"]],
    [`${path}/1`, wordpress ? page.locator(".wp-block-post-content p").filter({ hasText: /^Fidelity S1 desktop-hidden paragraph$/ }) :
      page.locator(`[data-studiora="${path}/1"]`), ["display", "opacity", "outline-style"]],
  ];
  return Object.fromEntries(await Promise.all(selectors.map(async ([node, locator, properties]) =>
    [node, await locator.evaluateAll(sample, { properties })])));
}

async function inspectNavigation(page, wordpress) {
  const menus = [];
  for (const nav of await page.locator(wordpress ? "nav.wp-block-navigation" : "nav.menu").all()) {
    const toggle = nav.locator(wordpress ? ".wp-block-navigation__responsive-container-open" : ".menu-overlay > summary");
    const collapsed = await toggle.isVisible();
    // The canvas has separate desktop and overlay trees. Read the active
    // tree, including its submenu links, without counting duplicates.
    const links = nav.locator(wordpress ? "a.wp-block-navigation-item__content" :
      collapsed ? ":scope > .menu-overlay a" : ":scope > .menu-bar a");
    if (collapsed) {
      await toggle.click();
      // Links are compared at rest. WordPress can open its menu under the pointer.
      await page.mouse.move(0, 799);
      await links.first().waitFor({ state: "visible" });
    }
    assert.ok(await links.first().isVisible(), "navigation has no visible link");
    menus.push({ collapsed, links: await links.evaluateAll(sample, { properties: link }) });
    if (collapsed) {
      await nav.locator(wordpress ? ".wp-block-navigation__responsive-container-close" : ".menu-overlay > summary").click();
      await links.first().waitFor({ state: "hidden" });
    }
  }
  return menus;
}

async function visit(page, url) {
  const navigate = () => page.goto(url, { waitUntil: "load" });
  const response = await navigate().catch(error => {
    if (!/^page\.goto: net::ERR_NETWORK_CHANGED\b/.test(error.message)) throw error;
    console.log(`Retrying navigation to ${url} after Chromium reported a network change`);
    return navigate();
  });
  assert.equal(response?.status(), 200, url);
  assert.equal(new URL(page.url()).pathname, new URL(url).pathname, `unexpected redirect from ${url}`);
  await page.evaluate(() => document.fonts.ready);
  return response;
}

async function sideBySide(browser, canvas, wordpress, output, width) {
  const options = { fullPage: true, animations: "disabled" };
  const [left, right] = await Promise.all([canvas.screenshot(options), wordpress.screenshot(options)]);
  const contact = await browser.newPage({ viewport: { width: width * 2, height: 400 } });
  try {
    await contact.setContent(`<style>
      body { display: flex; margin: 0; font: 14px system-ui; }
      figure { margin: 0; }
      figcaption { background: #111; color: white; padding: 8px 12px; }
      img { display: block; width: ${width}px; }
      </style>
      <figure><figcaption>Studio canvas</figcaption><img alt="" src="data:image/png;base64,${left.toString("base64")}"></figure>
      <figure><figcaption>WordPress live site</figcaption><img alt="" src="data:image/png;base64,${right.toString("base64")}"></figure>`);
    await contact.screenshot({ ...options, path: output });
  } finally {
    await contact.close();
  }
}

function compare(pair, view, canvas, wordpress, differences, accepted) {
  function equal(component, key, a, b, description = "") {
    if (a === b) return;
    const known = knownDifferences.find(entry =>
      (!entry.page || entry.page === pair.name) && (!entry.view || entry.view === view) &&
      entry.component === component && entry.key === key && entry.canvas === a && entry.wordpress === b);
    const failure = `${pair.name}/${view} ${component}${description} ${key}: canvas ${JSON.stringify(a)}, WordPress ${JSON.stringify(b)}`;
    if (known) {
      accepted.add(known);
      console.log(`Known difference: ${failure}. ${known.reason}`);
    } else {
      differences.push(failure);
    }
  }
  function compareRows(component, a, b, { text = true, tag = true } = {}) {
    equal(component, "count", a.length, b.length);
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const label = `[${i}] ${text ? JSON.stringify(a[i].text) : ""}`.trimEnd();
      if (text) equal(component, "text", a[i].text, b[i].text, label);
      if (tag) equal(component, "tag", a[i].tag, b[i].tag, label);
      for (const [key, value] of Object.entries(a[i].style)) {
        equal(component, key, value, b[i].style[key], label);
      }
    }
  }

  for (const component of Object.keys(components)) {
    // Container tags may differ (WordPress uses a div for Post Content).
    // Container text as a whole would also include hidden menu controls.
    const container = containers.has(component);
    compareRows(component, canvas[component], wordpress[component], { text: !container, tag: !container });
  }
  equal("browser chrome", "admin toolbar visible", canvas.adminToolbar, wordpress.adminToolbar);
  if (pair.layoutProbe && !canvas.layoutProbe.error && !wordpress.layoutProbe.error) {
    const component = pair.layoutProbe.sidebar.path;
    const sidebarGeometry = layout => ({
      stacked: layout.stacked,
      width: Math.round(layout.sidebarBox.width),
      "horizontal offset from content": Math.round(layout.sidebarBox.x - layout.contentBox.x),
      "vertical offset from content": Math.round(layout.sidebarBox.y - layout.contentBox.y),
    });
    const left = sidebarGeometry(canvas.layoutProbe);
    const right = sidebarGeometry(wordpress.layoutProbe);
    for (const [key, value] of Object.entries(left)) equal(component, key, value, right[key]);
  }
  for (const [name, spacing] of Object.entries(canvas.groupSpacing ?? {})) {
    equal("explicit group gap", name, spacing.actual, wordpress.groupSpacing[name].actual);
    for (const [target, { actual, expected }] of Object.entries({
      canvas: spacing, WordPress: wordpress.groupSpacing[name],
    })) {
      if (actual !== expected) {
        differences.push(`${pair.name}/${view} ${target} ${name} group gap: got ${actual}px, expected ${expected}px`);
      }
    }
  }
  equal("navigation", "menu count", canvas.navigation.length, wordpress.navigation.length);
  for (let i = 0; i < Math.min(canvas.navigation.length, wordpress.navigation.length); i++) {
    equal("navigation", "initially collapsed", canvas.navigation[i].collapsed, wordpress.navigation[i].collapsed, `[${i}]`);
    compareRows("navigation link", canvas.navigation[i].links, wordpress.navigation[i].links);
  }
}

function compareStyleProbe(pair, view, width, target, snapshot, differences) {
  const path = pair.styleProbe;
  if (!path) return;
  const [paddingBlock, paddingInline, marginTop] = {
    390: ["17px", "9px", "11px"],
    820: ["25px", "9px", "19px"],
    1280: ["37px", "15px", "19px"],
  }[width];
  const accent = "rgb(56, 88, 233)";
  const box = { "box-shadow": "rgba(0, 0, 0, 0.15) 0px 4px 12px 0px" };
  for (const [side, padding, margin] of [
    ["top", paddingBlock, marginTop], ["right", paddingInline, "0px"],
    ["bottom", paddingBlock, "13px"], ["left", paddingInline, "0px"],
  ]) {
    box[`padding-${side}`] = padding;
    box[`margin-${side}`] = margin;
    box[`border-${side}-width`] = "3px";
    box[`border-${side}-style`] = "solid";
    box[`border-${side}-color`] = accent;
  }
  // Desktop hides the public page node. The selectable canvas dims it.
  const desktop = width === 1280;
  const hidden = {
    display: desktop && target === "WordPress" ? "none" : "block",
    opacity: desktop && target === "canvas" ? "0.35" : "1",
    "outline-style": desktop && target === "canvas" ? "dashed" : "none",
  };
  for (const [node, expected] of [
    [path, box], [`${path}/0`, { color: accent, "font-size": "23px", "font-weight": "700" }], [`${path}/1`, hidden],
  ]) {
    const label = `${pair.name}/${view} (${width}px) ${target} ${node}`;
    const rows = snapshot.styleProbe[node];
    if (rows.length !== 1) {
      differences.push(`${label}: found ${rows.length} matching nodes, expected one`);
      continue;
    }
    for (const [property, value] of Object.entries(expected)) {
      const got = rows[0].style[property];
      if (got !== value) differences.push(`${label} ${property}: got ${JSON.stringify(got)}, expected ${JSON.stringify(value)}`);
    }
  }
}

function requireCoverage(pair, view, snapshot, target) {
  for (const component of ["body", "site title", "site title link", "content width", "content child width"]) {
    assert.ok(snapshot[component].length, `${pair.name}/${view} ${target} has no ${component}`);
  }
  if (!pair.probe) return;
  const cases = {
    h1: "Fidelity heading one",
    h2: "Fidelity heading two",
    h3: "Fidelity heading three",
    paragraph: ["Fidelity paragraph", "Fidelity stack child"],
    button: ["Fidelity fill", "Fidelity outline action with a label long enough to wrap on phones"],
    "navigation link": "Fidelity home link",
  };
  for (const [component, expected] of Object.entries(cases)) {
    const samples = component === "navigation link" ? snapshot.navigation.flatMap(menu => menu.links) : snapshot[component];
    for (const text of [].concat(expected)) {
      assert.ok(samples.some(row => row.text === text), `${pair.name}/${view} ${target} lacks ${component} "${text}"`);
    }
  }
}

async function captureS7Pair(browser, canvas, wordpress, pair, view, width, output, differences) {
  const traces = await Promise.all([
    { target: "Canvas", key: "canvas", page: canvas, url: pair.canvas },
    { target: "WordPress", key: "wordpress", page: wordpress, url: pair.wordpress },
  ].map(async trace => {
    const origin = new URL(trace.url).origin;
    const external = [];
    const images = [];
    const handle = route => {
      const request = route.request();
      const url = request.url();
      if (new URL(url).origin !== origin) {
        external.push(url);
        return route.abort();
      }
      if (trace.key === "canvas" && ["image", "media"].includes(request.resourceType())) images.push(url);
      return route.continue();
    };
    await trace.page.route("**/*", handle);
    return { ...trace, external, images, handle };
  }));
  const snapshots = { viewport: { width, height: 800 } };
  try {
    const responses = await Promise.all(traces.map(trace => visit(trace.page, trace.url)));
    await sideBySide(browser, canvas, wordpress, `${output}.png`, width);
    await Promise.all(traces.map(async (trace, index) => {
      const { target, key, page, external, images } = trace;
      const snapshot = snapshots[key] = {
        adminToolbar: await page.locator("#wpadminbar").isVisible(),
      };
      try {
        assert.equal(await page.locator("#wpadminbar").count(), 0, `${pair.name}/${view} ${target} admin toolbar absent`);
        snapshot.s7Probe = await verifyS7Probe(page, pair.s7Probe, {
          target, width, contentSecurityPolicy: responses[index].headers()["content-security-policy"],
        });
        assert.deepEqual(external, [], `${pair.name}/${view} ${target} post probe external requests`);
        const icons = await page.locator('link[rel~="icon"]').evaluateAll(links => links.map(link => link.href));
        snapshot.postMediaRequests = images.filter(url => !icons.includes(url));
        assert.deepEqual(snapshot.postMediaRequests, [], `${pair.name}/${view} ${target} sample post requested media`);
      } catch (error) {
        snapshot.s7Probe = { error: error.message };
        differences.push(error.message);
      }
    }));
    await fs.writeFile(`${output}.json`, JSON.stringify(snapshots, null, 2));
    console.log(`Compared ${pair.name}/${view} (${output}.png)`);
  } finally {
    await Promise.all(traces.map(trace => trace.page.unroute("**/*", trace.handle)));
  }
}

async function main() {
  const pairs = JSON.parse(await fs.readFile("/check/pages.json", "utf8"));
  const browser = await chromium.launch();
  const differences = [];
  const accepted = new Set();
  try {
    for (const [view, width] of [["mobile", 390], ["tablet", 820], ["desktop", 1280]]) {
      const options = { viewport: { width, height: 800 } };
      const canvas = await browser.newPage(options);
      const adminWordPress = await browser.newPage(options);
      let visitorWordPress;
      try {
        for (const pair of pairs) {
          const visitor = pair.s6bProbe || pair.s7Probe;
          if (visitor) {
            // Measure consent and posts as a visitor. The logged-in toolbar can
            // request an external avatar independently of the authored page.
            visitorWordPress ??= await browser.newPage({ ...options, serviceWorkers: "block" });
            const visitorContext = visitorWordPress.context();
            await visitorContext.clearCookies();
            await visitorContext.addCookies([{
              name: "playground_auto_login_already_happened", value: "1",
              url: new URL("/", pair.wordpress).href,
            }]);
          }
          const wordpress = visitor ? visitorWordPress : adminWordPress;
          const output = `/out/${pair.name}-${view}`;
          if (pair.s7Probe) {
            await captureS7Pair(browser, canvas, wordpress, pair, view, width, output, differences);
            continue;
          }
          if (pair.layoutProbe) {
            await Promise.all([canvas, wordpress].map(page => page.emulateMedia({ reducedMotion: "reduce" })));
          }
          const s6b = pair.s6bProbe ? await Promise.all([
            ["canvas", canvas, pair.canvas], ["WordPress", wordpress, pair.wordpress],
          ].map(async ([target, page, url]) => {
            await page.emulateMedia({ reducedMotion: "reduce" });
            const traffic = createConsentTraffic();
            const origin = new URL(url).origin;
            const handle = route => new URL(route.request().url()).origin === origin
              ? route.continue() : traffic.handle(route);
            await page.route("**/*", handle);
            return { target, page, traffic, handle };
          })) : [];
          const [canvasResponse] = await Promise.all([visit(canvas, pair.canvas), visit(wordpress, pair.wordpress)]);
          if (pair.s6bProbe) {
            assert.equal(await wordpress.locator("#wpadminbar").count(), 0,
              `${pair.name}/${view} WordPress admin toolbar absent in the consent probe's visitor session`);
          }
          await sideBySide(browser, canvas, wordpress, `${output}.png`, width);
          const snapshots = await Promise.all([inspect(canvas, 0, pair), inspect(wordpress, 1, pair)]);
          [snapshots[0].navigation, snapshots[1].navigation] =
            await Promise.all([inspectNavigation(canvas, false), inspectNavigation(wordpress, true)]);
          if (pair.layoutProbe) {
            for (const [target, page, snapshot, contentSecurityPolicy] of [
              ["canvas", canvas, snapshots[0], canvasResponse.headers()["content-security-policy"]],
              ["WordPress", wordpress, snapshots[1]],
            ]) {
              try {
                snapshot.layoutProbe = await verifyLayoutProbe(page, pair.layoutProbe, { target, width, contentSecurityPolicy });
              } catch (error) {
                snapshot.layoutProbe = { error: error.message };
                differences.push(error.message);
              }
            }
            if (view === "mobile") {
              const scriptless = await browser.newPage({ ...options, javaScriptEnabled: false, reducedMotion: "reduce" });
              try {
                await visit(scriptless, pair.wordpress);
                snapshots[1].scriptlessSlides = await verifyWordPressWithoutScripts(scriptless, pair.layoutProbe, width);
              } catch (error) {
                snapshots[1].scriptlessSlides = { error: error.message };
                differences.push(error.message);
              } finally {
                await scriptless.close();
              }
            }
            if (view === "desktop" && pair.layoutProbe.transition === "fade") {
              const autoplay = await browser.newPage({ ...options, reducedMotion: "no-preference" });
              try {
                await visit(autoplay, pair.wordpress);
                snapshots[1].fadeAutoplay = await verifyFadeAutoplay(autoplay, pair.layoutProbe, width);
              } catch (error) {
                snapshots[1].fadeAutoplay = { error: error.message };
                differences.push(error.message);
              } finally {
                await autoplay.close();
              }
            }
            await Promise.all([canvas, wordpress].map(page => page.emulateMedia({ reducedMotion: "no-preference" })));
          }
          if (pair.regionProbe) {
            await Promise.all([
              ["canvas", canvas, snapshots[0], canvasResponse.headers()["content-security-policy"]],
              ["WordPress", wordpress, snapshots[1]],
            ].map(async ([target, page, snapshot, contentSecurityPolicy]) => {
              const options = { target, width, contentSecurityPolicy };
              for (const [key, verify] of [["siteSettings", verifySiteSettings], ["regionProbe", verifyRegionProbe]]) {
                try {
                  snapshot[key] = await verify(page, pair.regionProbe, options);
                } catch (error) {
                  snapshot[key] = { error: error.message };
                  differences.push(error.message);
                }
              }
            }));
          }
          await Promise.all(s6b.map(async ({ target, page, traffic, handle }, index) => {
            try {
              snapshots[index].s6bProbe = await verifyS6bProbe(page, pair.s6bProbe, traffic, { target, width });
            } catch (error) {
              snapshots[index].s6bProbe = { error: error.message };
              differences.push(error.message);
            } finally {
              await page.unroute("**/*", handle);
              await page.emulateMedia({ reducedMotion: "no-preference" });
            }
          }));
          await fs.writeFile(`${output}.json`, JSON.stringify({
            viewport: options.viewport, canvas: snapshots[0], wordpress: snapshots[1],
          }, null, 2));
          compareStyleProbe(pair, view, width, "canvas", snapshots[0], differences);
          compareStyleProbe(pair, view, width, "WordPress", snapshots[1], differences);
          requireCoverage(pair, view, snapshots[0], "canvas");
          requireCoverage(pair, view, snapshots[1], "WordPress");
          compare(pair, view, ...snapshots, differences, accepted);
          console.log(`Compared ${pair.name}/${view} (${output}.png)`);
        }
      } finally {
        await Promise.all([canvas.close(), adminWordPress.close(), visitorWordPress?.close()]);
      }
    }
  } finally {
    await browser.close();
  }
  assert.ok(!differences.length, `Computed style mismatches (\n${differences.join("\n")}\n)`);
  const stale = knownDifferences.filter(entry => (!entry.page || pairs.some(pair => pair.name === entry.page)) && !accepted.has(entry));
  assert.deepEqual(stale, [], "remove known differences that no longer apply");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
