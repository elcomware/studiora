const assert = require("node:assert/strict");

const normalized = value => value.replace(/\s+/g, " ").trim();

function at(options, path, property) {
  return `${options.target} ${options.width}px ${path} ${property}`;
}

async function only(locator, message) {
  assert.equal(await locator.count(), 1, message);
  return locator;
}

async function mark(locator, options, path) {
  if (options.target === "Canvas") {
    assert.equal(await locator.getAttribute("data-studiora"), path, at(options, path, "Canvas selection marker"));
  }
}

async function css(locator, property) {
  return locator.evaluate((element, key) => getComputedStyle(element).getPropertyValue(key), property);
}

async function linked(locator, page, expected, message) {
  const href = await locator.getAttribute("href");
  assert.ok(href, message);
  const resolved = new URL(href, page.url()).href;
  assert.equal(resolved, expected, message);
  return resolved;
}

async function verifyBreadcrumbs(page, fixture, options) {
  const path = `template:${fixture.kind}/1/0`;
  const nav = await only(page.locator("nav.studiora-breadcrumbs"), at(options, path, "breadcrumb navigation"));
  const home = await only(nav.getByRole("link", { name: "Fidelity start", exact: true }), at(options, path, "authored home label"));
  const expectedHome = options.target === "Canvas" ? fixture.canvasHome : fixture.wordpressHome;
  const homeURL = await linked(home, page, expectedHome, at(options, path, "home breadcrumb route"));
  const current = await only(nav.locator('[aria-current="page"]'), at(options, path, "current breadcrumb"));
  const currentText = await current.evaluate(element => {
    const copy = element.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove());
    return copy.textContent.trim();
  });
  assert.equal(currentText, fixture.kind === "archive" ? "Posts" : fixture.posts[0].Title, at(options, path, "current label"));
  const separators = await nav.locator('[aria-hidden="true"]').allTextContents();
  assert.ok(separators.length && separators.every(value => value.trim() === "/"), at(options, path, "authored separator"));
  const spacing = await css(nav, "letter-spacing");
  assert.equal(spacing, "0.4px", at(options, path, "breadcrumbs element default"));
  await mark(nav, options, path);
  return { home: homeURL, current: currentText, separators, spacing };
}

async function verifyArchive(page, fixture, options) {
  const path = "template:archive/1/1";
  const isCanvas = options.target === "Canvas";
  const grid = await only(page.locator(isCanvas
    ? ".studiora-post-list.is-grid.columns-3"
    : ".wp-block-query.studiora-post-list .wp-block-post-template"), at(options, path, "post list grid"));
  await mark(grid, options, path);
  const gridLayout = await grid.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    return {
      display: getComputedStyle(element).display,
      cards: [...element.children].map(child => {
        const card = child.getBoundingClientRect();
        return { x: Math.round(card.x - bounds.x), y: Math.round(card.y - bounds.y), width: Math.round(card.width) };
      }),
    };
  });
  const columns = options.width < 600 ? 1 : 3;
  assert.equal(gridLayout.display, "grid", at(options, path, "display"));
  assert.equal(new Set(gridLayout.cards.map(card => card.x)).size, columns, at(options, path, "responsive column count"));
  assert.equal(new Set(gridLayout.cards.map(card => card.y)).size, columns === 1 ? 3 : 1, at(options, path, "responsive row count"));
  assert.ok(gridLayout.cards.every(card => card.width > 0), at(options, path, "card width"));
  const cards = await grid.locator(isCanvas ? ":scope > li.studiora-post-card" : ":scope > li.wp-block-post").all();
  assert.equal(cards.length, fixture.posts.length, at(options, path, "current archive post count"));
  const posts = [];
  for (const [index, card] of cards.entries()) {
    const sample = fixture.posts[index];
    const route = isCanvas ? new URL(`${sample.Slug}/`, fixture.canvasArchive).href : sample.wordpress;
    const titlePath = path + "/0";
    const title = await only(card.getByRole("heading", { level: 2, name: sample.Title, exact: true }),
      at(options, titlePath, `card ${index + 1} title in date order`));
    const titleLink = await only(title.getByRole("link"), at(options, titlePath, "linked post title"));
    await linked(titleLink, page, route, at(options, titlePath, "post title route"));
    const weight = await css(title, "font-weight");
    assert.equal(weight, "600", at(options, titlePath, "post-title element default"));
    const excerptPath = path + "/1";
    const excerpt = await only(card.locator(isCanvas ? ".studiora-post-excerpt" : ".wp-block-post-excerpt__excerpt"),
      at(options, excerptPath, "excerpt node"));
    assert.equal(normalized(await excerpt.textContent()), sample.Excerpt, at(options, excerptPath, "authored post excerpt"));
    const morePath = path + "/2";
    const more = await only(card.getByRole("link", { name: /^Read the fixture post\b/ }),
      at(options, morePath, "authored read-more label"));
    await linked(more, page, route, at(options, morePath, "read-more route"));
    await mark(title, options, titlePath);
    await mark(excerpt, options, excerptPath);
    await mark(more, options, morePath);
    posts.push({ title: sample.Title, excerpt: sample.Excerpt, route, weight });
  }
  return { columns, rows: new Set(gridLayout.cards.map(card => card.y)).size, cards: gridLayout.cards, posts };
}

async function verifySingle(page, fixture, options) {
  const path = "template:single/1/";
  const isCanvas = options.target === "Canvas";
  const sample = fixture.posts[0];
  const title = await only(page.getByRole("heading", { level: 1, name: sample.Title, exact: true }),
    at(options, path + "1", "single post heading"));
  const weight = await css(title, "font-weight");
  assert.equal(weight, "600", at(options, path + "1", "post-title element default"));
  await mark(title, options, path + "1");
  const date = await only(page.locator(isCanvas ? "time.studiora-post-meta[datetime]" : ".wp-block-post-date time"),
    at(options, path + "2", "post date"));
  assert.equal((await date.getAttribute("datetime"))?.slice(0, 10), sample.Date, at(options, path + "2", "post date ISO day"));
  await mark(date, options, path + "2");
  const author = await only(page.locator(isCanvas ? ".studiora-post-author" : ".wp-block-post-author__name"),
    at(options, path + "3", "post author"));
  assert.equal(normalized(await author.textContent()), sample.Author, at(options, path + "3", "post author name"));
  await mark(author, options, path + "3");
  const categories = await only(page.locator(isCanvas ? ".studiora-post-categories" : ".wp-block-post-terms.taxonomy-category"),
    at(options, path + "4", "post categories"));
  const actualCategories = isCanvas ? normalized(await categories.textContent()).split(/,\s*/)
    : (await categories.locator("a").allTextContents()).map(normalized);
  assert.deepEqual(actualCategories.slice().sort(), sample.Categories.slice().sort(), at(options, path + "4", "post category names"));
  await mark(categories, options, path + "4");
  const content = await only(page.locator(isCanvas ? ".content" : ".wp-block-post-content"),
    at(options, path + "6", "post content slot"));
  const body = (await content.locator(":scope > p").allTextContents()).map(normalized);
  assert.deepEqual(body, sample.Body, at(options, path + "6", "post body paragraphs"));
  await mark(content, options, path + "6");
  let placeholder = null;
  if (isCanvas) {
    const image = await only(page.locator(".studiora-post-image.studiora-ratio-16-9"), at(options, path + "5", "neutral image placeholder"));
    await mark(image, options, path + "5");
    assert.equal(await image.locator("[src]").count(), 0, at(options, path + "5", "no media source"));
    const box = await image.boundingBox();
    assert.ok(box && box.width > 0 && box.height > 0 && Math.abs(box.width / box.height - 16 / 9) < 0.02,
      at(options, path + "5", "neutral image aspect ratio"));
    placeholder = { width: box.width, height: box.height };
  } else {
    assert.equal(await page.locator(".wp-block-post-featured-image img").count(), 0, at(options, path + "5", "fixture has no featured image"));
  }
  return { title: sample.Title, date: sample.Date, author: sample.Author, categories: actualCategories, body, weight, placeholder };
}

async function verifyS7Probe(page, fixture, options) {
  if (options.target === "Canvas") {
    assert.match(options.contentSecurityPolicy ?? "", /(?:^|;)\s*script-src\s+'none'(?:\s*;|\s*$)/,
      at(options, `template:${fixture.kind}`, "script-src CSP"));
  }
  const breadcrumbs = await verifyBreadcrumbs(page, fixture, options);
  return fixture.kind === "archive"
    ? { breadcrumbs, archive: await verifyArchive(page, fixture, options) }
    : { breadcrumbs, single: await verifySingle(page, fixture, options) };
}

module.exports = { verifyS7Probe };
