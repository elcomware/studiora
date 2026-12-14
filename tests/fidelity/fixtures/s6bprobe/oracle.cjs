const assert = require("node:assert/strict");

const buttonSelector = "[data-studiora-consent-button]";
const linkSelector = "[data-studiora-consent-link]";
const pagePath = "page:fidelity-s6b";

function label(options, node, property) {
  return `${options.target} ${options.width}px ${node} ${property}`;
}

async function verifyElements(page, options) {
  const actual = {};
  for (const [key, selector, property, expected, path] of [
    ["paragraph", "#s6b-paragraph", "letter-spacing", "0.4px", "/2"],
    ["quote", "#s6b-quote p", "font-size", "28px", "/3"],
    ["separator", "#s6b-separator", "border-top-width", "3px", "/4"],
    ["list", "#s6b-list", "font-weight", "600", "/5"],
    ["table", "#s6b-table", "border-top-left-radius", "7px", "/6"],
    ["table-header", "#s6b-table thead th:first-child", "color", "rgb(56, 88, 233)", "/6/0/0"],
  ]) {
    const node = page.locator(selector);
    const at = label(options, pagePath + path, `tokens.elements.${key} ${property}`);
    assert.equal(await node.count(), 1, at);
    actual[key] = await node.evaluate((element, property) => getComputedStyle(element).getPropertyValue(property), property);
    assert.equal(actual[key], expected, at);
  }
  return actual;
}

async function verifyMotion(page, options) {
  const at = property => label(options, pagePath + "/0", property);
  const heading = page.locator("#s6b-motion");
  assert.equal(await heading.count(), 1, at("anchor"));
  const snapshot = () => heading.evaluate(element => {
    const css = getComputedStyle(element);
    return {
      rotate: css.rotate, animationName: css.animationName, animationDelay: css.animationDelay,
      visible: css.display !== "none" && css.visibility === "visible" && Number(css.opacity) > 0,
      animations: element.getAnimations().map(animation => {
        const timing = animation.effect.getTiming();
        return { name: animation.animationName, iterations: timing.iterations, fill: timing.fill,
          offset: animation.effect.getKeyframes()[0]?.translate };
      }),
    };
  });
  const rotation = options.width >= 1024 ? "0deg" : "-17deg";
  const reduced = await snapshot();
  assert.equal(reduced.rotate, rotation, at("responsive rotate under reduced motion"));
  assert.equal(reduced.animationName, "none", at("prefers-reduced-motion animation-name"));
  assert.equal(reduced.animations.length, 0, at("prefers-reduced-motion active animations"));
  assert.equal(reduced.visible, true, at("prefers-reduced-motion visibility"));
  let normal;
  try {
    // Switching from reduce starts a fresh CSS animation synchronously with
    // this sample, after navigation and screenshots can no longer consume its delay.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    normal = await snapshot();
    assert.equal(normal.rotate, rotation, at("responsive rotate during entrance"));
    assert.equal(normal.visible, true, at("visibility during entrance"));
    assert.equal(normal.animationName, "studiora-enter-rise", at("animation-name"));
    assert.equal(normal.animationDelay, options.width >= 1024 ? "0s" : "0.6s", at("responsive animation-delay"));
    assert.equal(normal.animations.length, 1, at("active CSS animation"));
    const [animation] = normal.animations;
    assert.equal(animation.name, "studiora-enter-rise", at("resolved keyframes"));
    assert.equal(animation.iterations, 1, at("animation plays once"));
    assert.equal(animation.fill, "none", at("animation fill leaves the delayed node visible"));
    assert.ok(animation.offset && animation.offset !== "none", at("rise keyframe translates independently of rotate"));
  } finally {
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  return { normal, reduced };
}

async function verifyAnchors(page, options) {
  const found = [];
  for (const [id, name, path] of [
    ["s6b-paragraph", "Jump to the S6b paragraph", "/2"],
    ["s6b-slide-heading", "Jump to the second S6b slide", "/8/1/0"],
  ]) {
    const at = property => label(options, pagePath + path, property);
    const target = page.locator(`#${id}`);
    assert.equal(await target.count(), 1, at("unique anchor"));
    const link = page.getByRole("link", { name, exact: true });
    assert.equal(await link.getAttribute("href", { timeout: 3000 }), `#${id}`, at("authored fragment href"));
    const slide = id === "s6b-slide-heading" && options.target !== "canvas"
      ? target.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' slide ')][1]")
      : null;
    if (slide) {
      assert.equal(await slide.count(), 1, at("anchor belongs to its fade slide"));
      assert.doesNotMatch(await slide.getAttribute("class"), /\bis-current\b/, at("second fade slide starts inactive"));
    }
    await link.click({ timeout: 5000 });
    assert.equal(new URL(page.url()).hash, `#${id}`, at("activated fragment"));
    let slideReactivated = null;
    if (slide) {
      const current = (expected) => page.waitForFunction(({ id, expected }) =>
        document.getElementById(id)?.closest(".slide")?.classList.contains("is-current") === expected,
      { id, expected }, { timeout: 4000 }).catch(error => {
        throw new Error(at(`fade slide should be ${expected ? "active" : "inactive"}: ${error.message}`));
      });
      await current(true);
      const slideshow = slide.locator("xpath=ancestor::*[contains(concat(' ', normalize-space(@class), ' '), ' studiora-slideshow ')][1]");
      await slideshow.getByRole("button", { name: "Previous slide", exact: true }).click({ timeout: 5000 });
      await current(false);
      assert.equal(new URL(page.url()).hash, `#${id}`, at("slide controls preserve current fragment"));
      await link.click({ timeout: 5000 });
      await current(true);
      assert.equal(new URL(page.url()).hash, `#${id}`, at("second activation uses the unchanged fragment"));
      slideReactivated = true;
    }
    assert.equal(await target.isVisible(), true, at("fragment target visibility"));
    found.push({ id, hash: `#${id}`, slideReactivated });
  }
  return found;
}

function requestURL(source) {
  const url = new URL(source);
  url.hash = "";
  return url.href;
}

// Contexts call this handler for cross-origin traffic only. Exactly one
// authored frame navigation may be fulfilled per trusted click.
function createConsentTraffic() {
  const requests = [];
  let allowed;
  return {
    requests,
    checked: 0,
    allowOne(url) { allowed = requestURL(url); },
    async handle(route) {
      const request = route.request();
      const url = requestURL(request.url());
      const type = request.resourceType();
      const mocked = url === allowed && type === "document";
      requests.push({ url, type, mocked });
      if (!mocked) return route.abort();
      allowed = undefined;
      await route.fulfill({
        status: 200, contentType: "text/html",
        body: '<!doctype html><html lang="en"><title>Local fixture response</title><p>Local fixture response</p></html>',
      });
    },
  };
}

async function verifyConsent(page, fixture, traffic, options) {
  const at = (item, property) => label(options, item.path, property);
  const found = [];
  const start = traffic.checked;
  assert.equal(await page.locator(".studiora-consent").count(), fixture.consent.length, label(options, pagePath, "consent count"));
  assert.equal(await page.locator(".studiora-consent iframe").count(), 0, label(options, pagePath, "no consent iframe before interaction"));
  assert.deepEqual(traffic.requests.slice(start), [], label(options, pagePath, "no third-party requests before consent"));
  for (const item of fixture.consent) {
    const holder = page.locator(`#${item.id}.studiora-consent`);
    assert.equal(await holder.count(), 1, at(item, "consent anchor"));
    assert.equal(await holder.getAttribute("aria-label"), item.label, at(item, "placeholder accessible label"));
    assert.equal(await holder.getByText(item.label, { exact: true }).isVisible(), true, at(item, "placeholder label"));
    const fallback = holder.locator(linkSelector);
    assert.equal(await fallback.getAttribute("href", { timeout: 3000 }), item.fallback, at(item, "exact fallback href"));
    assert.equal(await fallback.isVisible(), true, at(item, "fallback visibility"));
    const button = holder.locator(buttonSelector);
    const destination = await holder.getAttribute("data-studiora-consent-url");
    if (options.target === "canvas") {
      assert.equal(destination, null, at(item, "no destination on Canvas placeholder"));
      assert.equal(await button.count(), 0, at(item, "Canvas has link only"));
    } else {
      assert.equal(destination, item.frame, at(item, "exact inert frame destination"));
      await button.waitFor({ state: "visible", timeout: 5000 }).catch(error => {
        throw new Error(at(item, `consent script did not expose the control: ${error.message}`));
      });
      await button.evaluate(element => element.click());
    }
    found.push({ id: item.id, fallback: item.fallback, destination, preClickRequests: 0 });
  }
  assert.equal(await page.locator(".studiora-consent iframe").count(), 0, label(options, pagePath, "synthetic click leaves all frames inert"));
  assert.deepEqual(traffic.requests.slice(start), [], label(options, pagePath, "synthetic click loads no third party"));
  if (options.target !== "canvas") {
    for (const [i, item] of fixture.consent.entries()) {
      const holder = page.locator(`#${item.id}.studiora-consent`);
      traffic.allowOne(item.frame);
      const [response] = await Promise.all([
        page.waitForResponse(response => requestURL(response.url()) === requestURL(item.frame), { timeout: 6000 }),
        holder.locator(buttonSelector).click({ timeout: 5000 }),
      ]).catch(error => { throw new Error(at(item, `trusted click did not navigate to the exact provider frame: ${error.message}`)); });
      assert.equal(response.status(), 200, at(item, "mock provider response"));
      const frame = holder.locator("iframe");
      assert.equal(await frame.count(), 1, at(item, "one iframe after trusted click"));
      assert.equal(await frame.getAttribute("src"), item.frame, at(item, "iframe.src including fragment"));
      assert.equal(await frame.getAttribute("title"), item.label, at(item, "iframe accessible title"));
      // Response headers can arrive before the document commits. Prove the
      // test-owned response rendered before a viewport reload cancels it.
      await frame.contentFrame().getByText("Local fixture response", { exact: true })
        .waitFor({ state: "visible", timeout: 5000 }).catch(error => {
          throw new Error(at(item, `mock provider document did not render: ${error.message}`));
        });
      assert.equal(await frame.getAttribute("referrerpolicy"), "strict-origin-when-cross-origin", at(item, "iframe referrer policy"));
      assert.equal((await frame.getAttribute("allowfullscreen")) !== null, item.video, at(item, "only video permits fullscreen"));
      const { width, height } = await frame.evaluate(element => element.getBoundingClientRect().toJSON());
      assert.ok(width > 0 && height > 0, at(item, `activated iframe has a positive box, got ${width}×${height}`));
      found[i].frameSize = { width, height };
      assert.equal(await holder.locator(linkSelector).getAttribute("href"), item.fallback, at(item, "fallback remains after activation"));
      const request = { url: requestURL(item.frame), type: "document", mocked: true };
      assert.deepEqual(traffic.requests.slice(start), fixture.consent.slice(0, i + 1).map(embed =>
        ({ url: requestURL(embed.frame), type: "document", mocked: true })), at(item, "provider request order after trusted click"));
      found[i].request = request;
    }
  }
  traffic.checked = traffic.requests.length;
  return found;
}

async function verifyS6bProbe(page, fixture, traffic, options) {
  const elements = await verifyElements(page, options);
  const motion = await verifyMotion(page, options);
  const anchors = await verifyAnchors(page, options);
  const consent = await verifyConsent(page, fixture, traffic, options);
  return { width: options.width, elements, motion, anchors, consent };
}

module.exports = { createConsentTraffic, verifyS6bProbe };
