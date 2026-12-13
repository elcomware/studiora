const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");

function failure(page, options, path, condition) {
  return `${options.target} ${options.width}px ${new URL(page.url()).pathname} ${path}: ${condition}`;
}

function contentMarker(page, marker, options) {
  return options.target === "canvas" ? page.locator(`[data-studiora="${marker.path}"]`) :
    page.getByText(marker.text, { exact: true });
}

async function verifyMarker(page, marker, options, visible = true) {
  const locator = contentMarker(page, marker, options);
  assert.equal(await locator.count(), 1, failure(page, options, marker.path, `expected one "${marker.text}"`));
  assert.equal(await locator.textContent(), marker.text, failure(page, options, marker.path, "unexpected text"));
  if (visible) {
    assert.equal(await locator.isVisible(), true, failure(page, options, marker.path, "visible content expected"));
  }
  return locator;
}

// Read the authored section, without depending on target-generated wrapper classes.
async function sectionBox(marker, label) {
  const box = await marker.locator("xpath=ancestor::section[1]").boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0, label);
  return box;
}

function intersectionOfInk(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const box = range.getBoundingClientRect();
  const clip = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  const nonScrollableOffsets = [];
  let inert = false;
  let opacity = 1;
  for (let p = element; p; p = p.parentElement) {
    const style = getComputedStyle(p);
    opacity *= Number(style.opacity);
    inert ||= p.inert || p.getAttribute("aria-hidden") === "true" || style.visibility !== "visible";
    if (p === element || p === document.documentElement || p === document.body) continue;
    const ancestor = p.getBoundingClientRect();
    const left = ancestor.left + p.clientLeft;
    const top = ancestor.top + p.clientTop;
    if (style.overflowX !== "visible") {
      clip.left = Math.max(clip.left, left);
      clip.right = Math.min(clip.right, left + p.clientWidth);
    }
    if (style.overflowY !== "visible") {
      clip.top = Math.max(clip.top, top);
      clip.bottom = Math.min(clip.bottom, top + p.clientHeight);
    }
    // scrollIntoView can rescue elements in overflow:hidden, which is not a
    // scroll rail a visitor can use. Reject that false positive.
    nonScrollableOffsets.push([
      /^(hidden|clip)$/.test(style.overflowX) ? p.scrollLeft : null,
      /^(hidden|clip)$/.test(style.overflowY) ? p.scrollTop : null,
    ]);
  }
  const throughClips = Math.max(0, Math.min(box.right, clip.right) - Math.max(box.left, clip.left)) *
    Math.max(0, Math.min(box.bottom, clip.bottom) - Math.max(box.top, clip.top));
  const fraction = box.width && box.height && !inert && opacity > 0.1 ? throughClips / (box.width * box.height) : 0;
  return { fraction, nonScrollableOffsets };
}

async function clickSlideAnchor(page, fixture, locator, index) {
  // A generated fragment target may be the slide heading itself or an
  // enclosing slide. Stop at a shared ancestor that owns another slide.
  const ids = await locator.evaluate((element, names) => {
    const targets = [];
    const elsewhere = names.filter(name => name !== element.textContent.trim());
    for (let parent = element; parent; parent = parent.parentElement) {
      const headings = [...parent.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")];
      if (headings.some(heading => elsewhere.includes(heading.textContent.trim()))) break;
      if (parent.id) targets.push(parent.id);
    }
    return targets;
  }, fixture.slides.map(slide => slide.text));
  if (!ids.length) return false;
  const current = new URL(page.url());
  // In enhanced HTML the arrow controls move relative to the current slide.
  // Their hrefs still point at the initial no-script fallback destinations.
  for (const anchor of await page.getByRole("link", { name: `Slide ${index + 1}`, exact: true }).all()) {
    const href = await anchor.evaluate(a => a.href);
    const url = new URL(href);
    if (url.origin === current.origin && url.pathname === current.pathname && ids.includes(decodeURIComponent(url.hash.slice(1))) &&
      await anchor.isVisible()) {
      await anchor.click();
      return true;
    }
  }
  return false;
}

async function verifySlides(page, fixture, options) {
  const slides = [];
  for (const [index, slide] of fixture.slides.entries()) {
    const locator = await verifyMarker(page, slide, options, false);
    const label = failure(page, options, slide.path, "slide text must be manually reachable");
    const before = await locator.evaluate(intersectionOfInk);
    let action = "visible at current position";
    if (before.fraction < 0.95) {
      if (options.revealSlide) {
        // Only pass a callback that uses public controls from the landed ADR.
        await options.revealSlide(page, index, slide);
        action = "public control";
      } else if (options.target === "static HTML" && await clickSlideAnchor(page, fixture, locator, index)) {
        action = "slide link";
      } else {
        await locator.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(error => {
          throw new Error(`${label}: ${error.message}`);
        });
        action = "native scroll";
      }
    }
    let after = await locator.evaluate(intersectionOfInk);
    if (action === "public control" || action === "slide link") {
      for (let attempt = 0; after.fraction < 0.95 && attempt < 20; attempt++) {
        await delay(32);
        after = await locator.evaluate(intersectionOfInk);
      }
    }
    if (action === "native scroll") assert.deepEqual(after.nonScrollableOffsets, before.nonScrollableOffsets, label);
    assert.ok(after.fraction >= 0.95, `${label}; visible text fraction ${after.fraction.toFixed(3)}`);
    slides.push({ path: slide.path, action, visibleTextFraction: after.fraction });
  }
  return slides;
}

// Run before user interaction and after fonts settle, with reducedMotion set
// before navigation. Sample more than one configured autoplay interval.
async function verifyReducedMotion(page, fixture, options) {
  const duration = fixture.intervalMs + 300;
  const result = await page.evaluate(async ({ titles, duration }) => {
    const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")];
    const slides = titles.map(title => headings.find(el => el.textContent.trim() === title));
    if (slides.some(el => !el)) return { prefersReducedMotion, samples: 0, changes: [] };
    const snapshot = () => [
      scrollX, scrollY,
      ...slides.map(el => {
        const box = el.getBoundingClientRect();
        let opacity = 1;
        let inert = false;
        for (let p = el; p; p = p.parentElement) {
          opacity *= Number(getComputedStyle(p).opacity);
          inert ||= p.inert || p.getAttribute("aria-hidden") === "true";
        }
        return [box.x.toFixed(1), box.y.toFixed(1), box.width.toFixed(1), box.height.toFixed(1),
          opacity.toFixed(3), inert, getComputedStyle(el).visibility];
      }),
    ];
    const first = snapshot();
    const baseline = JSON.stringify(first);
    const changes = [];
    let samples = 0;
    const start = performance.now();
    while (performance.now() - start < duration) {
      await new Promise(requestAnimationFrame);
      const current = snapshot();
      if (JSON.stringify(current) !== baseline && changes.length < 3) changes.push({ first, current });
      samples++;
    }
    return { prefersReducedMotion, samples, changes };
  }, { titles: fixture.slides.map(slide => slide.text), duration });
  const label = failure(page, options, fixture.slideshowPath, "autoplay moved slides with reduced motion");
  assert.equal(result.prefersReducedMotion, true, failure(page, options, fixture.slideshowPath, "reduced motion was not emulated"));
  assert.ok(result.samples > 0, failure(page, options, fixture.slideshowPath, "failed to locate slide headings"));
  assert.deepEqual(result.changes, [], label);
  return result;
}

async function verifyWordPressSlides(page, fixture, options) {
  const headings = await Promise.all(fixture.slides.map(async slide => {
    const marker = await verifyMarker(page, slide, options, false);
    const isHeading = await marker.evaluate(node => Boolean(node.closest("h1,h2,h3,h4,h5,h6,[role=heading]")));
    assert.equal(isHeading, true, failure(page, options, slide.path, "expected an authored slide heading"));
    return marker;
  }));
  const show = page.locator(".studiora-slideshow").filter({ has: headings[0] });
  const label = failure(page, options, fixture.slideshowPath, "expected one slideshow containing the fixture");
  assert.equal(await show.count(), 1, label);
  const button = name => show.getByRole("button", { name, exact: true });
  const previous = button("Previous slide");
  const next = button("Next slide");
  const dots = fixture.slides.map((_, index) => button(`Slide ${index + 1}`));
  // Seeing the controls first proves the deferred script has initialized
  // before we sample the reduced-motion state.
  await Promise.all([previous, next, ...dots].map(control => control.waitFor({ state: "visible", timeout: 3000 })));
  await show.scrollIntoViewIfNeeded({ timeout: 3000 });
  const reducedMotion = await verifyReducedMotion(page, fixture, options);

  async function active(index, action) {
    const path = fixture.slides[index].path;
    const deadline = Date.now() + 3000;
    let observed;
    do {
      const [fractions, states] = await Promise.all([
        Promise.all(headings.map(marker => marker.evaluate(intersectionOfInk).then(sample => sample.fraction))),
        Promise.all(dots.map(dot => dot.getAttribute("aria-current", { timeout: 3000 }))),
      ]);
      observed = { path, action, fractions, states };
      if (fractions.every((fraction, i) => i === index ? fraction >= 0.95 : fraction <= 0.05) &&
          states.every((state, i) => (state === "true") === (i === index))) return observed;
      await delay(32);
    } while (Date.now() < deadline);
    assert.fail(failure(page, options, path, `${action}: expected the selected slide in view and its dot current; got ${JSON.stringify(observed)}`));
  }

  const actions = [await active(0, "initial")];
  for (let index = 1; index < headings.length; index++) {
    await next.click({ timeout: 3000 });
    actions.push(await active(index, "Next slide"));
  }
  await previous.click({ timeout: 3000 });
  actions.push(await active(headings.length - 2, "Previous slide"));
  for (const [index, dot] of dots.entries()) {
    await dot.click({ timeout: 3000 });
    actions.push(await active(index, `Slide ${index + 1} dot`));
  }
  return { reducedMotion, actions };
}

async function verifyWordPressWithoutScripts(page, fixture, width) {
  const options = { target: "WordPress with scripts disabled", width };
  const first = await verifyMarker(page, fixture.slides[0], options, false);
  const show = page.locator(".studiora-slideshow").filter({ has: first });
  const track = show.locator(".slides");
  const label = failure(page, options, fixture.slideshowPath, "expected a native slideshow scroll strip");
  assert.equal(await show.count(), 1, label);
  assert.equal(await show.getByRole("button", { name: "Next slide", exact: true }).count(), 0, label);
  const scroll = await track.evaluate(element => ({
    overflow: getComputedStyle(element).overflowX,
    snap: getComputedStyle(element).scrollSnapType,
    viewport: element.clientWidth,
    content: element.scrollWidth,
  }));
  assert.match(scroll.overflow, /^(auto|scroll)$/, label);
  assert.equal(scroll.snap, "x mandatory", label);
  assert.ok(scroll.content > scroll.viewport && scroll.viewport > 0, label);
  await track.hover();
  return verifySlides(page, fixture, {
    ...options,
    revealSlide: async () => page.mouse.wheel(scroll.viewport, 0),
  });
}

async function verifyFadeAutoplay(page, fixture, width) {
  const options = { target: "WordPress", width };
  const label = message => failure(page, options, fixture.slideshowPath, message);
  const first = await verifyMarker(page, fixture.slides[0], options, false);
  const show = page.locator(".studiora-slideshow").filter({ has: first });
  const previous = show.getByRole("button", { name: "Previous slide", exact: true });
  const next = show.getByRole("button", { name: "Next slide", exact: true });
  const current = name => show.getByRole("button", { name, exact: true }).and(show.locator('[aria-current="true"]'));
  await current("Slide 2").waitFor({ state: "visible", timeout: fixture.intervalMs + 3000 }).catch(error => {
    throw new Error(label(`autoplay did not reach slide 2: ${error.message}`));
  });
  const transition = await show.locator(".slides").evaluate(track => {
    const style = getComputedStyle(track.firstElementChild);
    return { properties: style.transitionProperty, durations: style.transitionDuration };
  });
  assert.match(transition.properties, /\b(opacity|all)\b/, label("fade must transition opacity"));
  assert.ok(transition.durations.split(",").some(duration => parseFloat(duration) > 0), label("fade has no transition duration"));

  await next.scrollIntoViewIfNeeded({ timeout: 3000 });
  const box = await next.boundingBox();
  assert.ok(box, label("Next needs a visible pointer target"));
  let pointer = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(pointer.x, pointer.y);
  await page.mouse.click(pointer.x, pointer.y);
  await current("Slide 3").waitFor({ state: "visible", timeout: 3000 }).catch(error => {
    throw new Error(label(`Next did not reach slide 3: ${error.message}`));
  });

  async function verifyHold(interaction, expected) {
    const held = await show.evaluate(async (slideshow, { pointer, duration }) => {
      const dots = slideshow.querySelector(".slideshow-dots");
      const currentDot = () => dots.querySelector('[aria-current="true"]')?.getAttribute("aria-label") ?? null;
      const state = () => {
        const active = document.activeElement;
        return {
          hovered: slideshow.contains(document.elementFromPoint(pointer.x, pointer.y)),
          focus: slideshow.contains(active) ? (active.getAttribute("aria-label") ?? active.localName) : null,
        };
      };
      const before = state();
      const slide = currentDot();
      const changes = new Set();
      const observer = new MutationObserver(() => {
        const current = currentDot();
        if (current !== slide) changes.add(current);
      });
      observer.observe(dots, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
      await new Promise(resolve => setTimeout(resolve, duration));
      observer.disconnect();
      return { before, after: state(), slide, changes: [...changes] };
    }, { pointer, duration: fixture.intervalMs + 300 });
    assert.deepEqual(held.before, expected, label(`wrong starting state for ${interaction}`));
    assert.deepEqual(held.after, expected, label(`wrong ending state for ${interaction}`));
    assert.equal(held.slide, "Slide 3", label(`${interaction} must start on slide 3`));
    assert.deepEqual(held.changes, [], label(`autoplay advanced during ${interaction}: ${JSON.stringify(held)}`));
    return { interaction, ...held };
  }

  const holds = [await verifyHold("hover and focus", { hovered: true, focus: "Next slide" })];
  await previous.focus();
  holds.push(await verifyHold("focus moved within the slideshow", { hovered: true, focus: "Previous slide" }));
  await previous.evaluate(button => button.blur());
  holds.push(await verifyHold("hover only", { hovered: true, focus: null }));
  await next.focus();
  pointer = { x: 0, y: 0 };
  await page.mouse.move(pointer.x, pointer.y);
  holds.push(await verifyHold("focus only", { hovered: false, focus: "Next slide" }));
  await next.evaluate(button => button.blur());
  const restarted = current("Slide 1");
  await restarted.waitFor({ state: "visible", timeout: fixture.intervalMs + 3000 }).catch(error => {
    throw new Error(label(`autoplay did not resume after focus and hover left: ${error.message}`));
  });
  return { transition, holds, resumed: await restarted.getAttribute("aria-label") };
}

async function verifyLayoutProbe(page, fixture, options) {
  const { target, width, contentSecurityPolicy } = options;
  assert.equal(await page.evaluate(() => innerWidth), width, failure(page, options, fixture.content.path, "unexpected CSS viewport"));
  if (target === "canvas") {
    assert.match(contentSecurityPolicy ?? "", /(?:^|;)\s*script-src\s+'none'\s*(?:;|$)/,
      failure(page, options, fixture.slideshowPath, "expected the real canvas script restriction"));
  }
  const main = await verifyMarker(page, fixture.content, options);
  const side = await verifyMarker(page, fixture.sidebar, options);
  const widget = await verifyMarker(page, fixture.widget, options);
  const secondWidget = await verifyMarker(page, fixture.secondWidget, options);
  assert.equal(await secondWidget.evaluate((el, firstText) => el.previousElementSibling?.textContent === firstText,
    fixture.widget.text), true, failure(page, options, fixture.secondWidget.path, `expected a sibling immediately after ${fixture.widget.path}`));
  const contentBox = await sectionBox(main, failure(page, options, fixture.content.path, "main column has no section"));
  const sidebarBox = await sectionBox(side, failure(page, options, fixture.sidebar.path, "sidebar has no section"));
  const widgetBox = await widget.boundingBox();
  const secondWidgetBox = await secondWidget.boundingBox();
  const tol = 2;
  for (const [marker, box] of [[fixture.widget, widgetBox], [fixture.secondWidget, secondWidgetBox]]) {
    assert.ok(box && box.x >= sidebarBox.x - tol && box.x + box.width <= sidebarBox.x + sidebarBox.width + tol &&
      box.y >= sidebarBox.y - tol && box.y + box.height <= sidebarBox.y + sidebarBox.height + tol,
    failure(page, options, marker.path, "default content is outside the sidebar section"));
  }
  // Both targets use the global 1.5rem block gap between default widgets.
  const rootFontSize = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const widgetGap = secondWidgetBox.y - (widgetBox.y + widgetBox.height);
  const expectedWidgetGap = 1.5 * rootFontSize;
  assert.ok(Math.abs(widgetGap - expectedWidgetGap) <= 0.1,
    failure(page, options, fixture.secondWidget.path, `expected a 1.5rem (${expectedWidgetGap}px) gap after ${fixture.widget.path}, measured ${widgetGap}px`));
  const below = sidebarBox.y >= contentBox.y + contentBox.height - tol;
  const horizontalOverlap = Math.min(sidebarBox.x + sidebarBox.width, contentBox.x + contentBox.width) -
    Math.max(sidebarBox.x, contentBox.x);
  const verticalOverlap = Math.min(sidebarBox.y + sidebarBox.height, contentBox.y + contentBox.height) -
    Math.max(sidebarBox.y, contentBox.y);
  const beside = verticalOverlap > tol && (fixture.side === "right" ?
    sidebarBox.x >= contentBox.x + contentBox.width - tol : contentBox.x >= sidebarBox.x + sidebarBox.width - tol);
  const stacked = below && horizontalOverlap > tol;
  if (width < 782) {
    assert.ok(stacked, failure(page, options, fixture.sidebar.path, `expected sidebar below ${fixture.content.path}`));
  } else {
    assert.ok(beside, failure(page, options, fixture.sidebar.path, `expected sidebar to the ${fixture.side} of ${fixture.content.path}`));
    assert.ok(Math.abs(sidebarBox.width - 18 * rootFontSize) <= tol,
      failure(page, options, fixture.sidebar.path, `expected 18rem sidebar, measured ${sidebarBox.width}px`));
  }
  const result = { contentBox, sidebarBox, widgetBox, secondWidgetBox, widgetGap, expectedWidgetGap, stacked, beside };
  if (target === "WordPress") {
    result.wordpressSlides = await verifyWordPressSlides(page, fixture, options);
  } else {
    result.reducedMotion = await verifyReducedMotion(page, fixture, options);
    result.slides = await verifySlides(page, fixture, options);
  }
  return result;
}

module.exports = { verifyFadeAutoplay, verifyLayoutProbe, verifyWordPressWithoutScripts };
