const fs = require("node:fs/promises");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");

for (const dependency of ["playwright", "playwright-core"]) {
  assert.equal(require(`${dependency}/package.json`).version, process.env.PLAYWRIGHT_VERSION);
}

const typography = ["font-family", "font-size", "font-weight", "line-height", "color"];
const alignment = [...typography, "text-align", "margin-top", "margin-bottom"];
const link = [...typography, "text-decoration-line"];
const box = ["width", "max-width", "padding-top", "padding-right", "padding-bottom", "padding-left"];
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
  "content width": [".content", ".wp-block-post-content", box],
  "content child width": [".content > :first-child", ".wp-block-post-content > :first-child", ["width", "max-width"]],
  group: [".group", ".wp-block-group", [...box, ...gap, "align-items", "justify-content", "background-color", "color"]],
  columns: [".columns", ".wp-block-columns", [...box, "margin-top", "margin-bottom"]],
  "column geometry": [
    ".columns > .column", ".wp-block-columns > .wp-block-column",
    ["width", "height", "left in parent", "top in parent"],
  ],
};
const containers = new Set(["body", "content width", "content child width", "group", "columns", "column geometry"]);

// A difference here has to identify the exact before/after values and scope.
// Navigation links are still compared in the open WordPress menu.
const knownDifferences = [
  {
    component: "browser chrome", key: "admin toolbar visible", canvas: false, wordpress: true,
    reason: "Playground starts with administrator auto-login, so WordPress displays its editing toolbar above the site.",
  },
  {
    view: "mobile", component: "navigation", key: "initially collapsed", canvas: false, wordpress: true,
    reason: "WordPress Navigation opens a core mobile menu overlay. The canvas keeps the links visible.",
  },
];

function sample(elements, { properties, text = true }) {
  return elements.map(element => {
    const style = getComputedStyle(element);
    const property = key => {
      if (key === "left in parent" || key === "top in parent") {
        const axis = key.startsWith("left") ? "left" : "top";
        return element.getBoundingClientRect()[axis] - element.parentElement.getBoundingClientRect()[axis];
      }
      return style.getPropertyValue(key);
    };
    return {
      tag: element.localName,
      text: text ? element.textContent.replace(/\s+/g, " ").trim() : "",
      style: Object.fromEntries(properties.map(key => [key, property(key)])),
    };
  });
}

async function inspect(page, targetIndex, probe) {
  const data = { adminToolbar: await page.locator("#wpadminbar").isVisible() };
  for (const [component, definition] of Object.entries(components)) {
    data[component] = await page.locator(definition[targetIndex]).evaluateAll(sample, {
      properties: definition[2], text: !containers.has(component),
    });
  }
  if (probe) {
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
  return data;
}

async function inspectNavigation(page, wordpress) {
  const menus = [];
  for (const nav of await page.locator(wordpress ? "nav.wp-block-navigation" : "nav.menu").all()) {
    const links = nav.locator(wordpress ? "a.wp-block-navigation-item__content" : "a");
    const collapsed = !(await links.first().isVisible());
    if (collapsed && wordpress) {
      await nav.locator(".wp-block-navigation__responsive-container-open").click();
      await links.first().waitFor({ state: "visible" });
    }
    assert.ok(await links.first().isVisible(), "navigation has no visible link");
    menus.push({ collapsed, links: await links.evaluateAll(sample, { properties: link }) });
    if (collapsed && wordpress) {
      await nav.locator(".wp-block-navigation__responsive-container-close").click();
      await links.first().waitFor({ state: "hidden" });
    }
  }
  return menus;
}

async function visit(page, url) {
  const response = await page.goto(url, { waitUntil: "load" });
  assert.equal(response?.status(), 200, url);
  assert.equal(new URL(page.url()).pathname, new URL(url).pathname, `unexpected redirect from ${url}`);
  await page.evaluate(() => document.fonts.ready);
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

async function main() {
  const pairs = JSON.parse(await fs.readFile("/check/pages.json", "utf8"));
  const browser = await chromium.launch();
  const differences = [];
  const accepted = new Set();
  try {
    for (const [view, width] of [["desktop", 1280], ["mobile", 375]]) {
      const options = { viewport: { width, height: 800 } };
      const canvas = await browser.newPage(options);
      const wordpress = await browser.newPage(options);
      try {
        for (const pair of pairs) {
          await Promise.all([visit(canvas, pair.canvas), visit(wordpress, pair.wordpress)]);
          const output = `/out/${pair.name}-${view}`;
          await sideBySide(browser, canvas, wordpress, `${output}.png`, width);
          const snapshots = await Promise.all([inspect(canvas, 0, pair.probe), inspect(wordpress, 1, pair.probe)]);
          [snapshots[0].navigation, snapshots[1].navigation] =
            await Promise.all([inspectNavigation(canvas, false), inspectNavigation(wordpress, true)]);
          await fs.writeFile(`${output}.json`, JSON.stringify({ canvas: snapshots[0], wordpress: snapshots[1] }, null, 2));
          requireCoverage(pair, view, snapshots[0], "canvas");
          requireCoverage(pair, view, snapshots[1], "WordPress");
          compare(pair, view, ...snapshots, differences, accepted);
          console.log(`Compared ${pair.name}/${view} (${output}.png)`);
        }
      } finally {
        await Promise.all([canvas.close(), wordpress.close()]);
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
