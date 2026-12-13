const assert = require("node:assert/strict");

function label(page, options, path, property) {
  return `${options.target} ${options.width}px ${new URL(page.url()).pathname} ${path} ${property}`;
}

function localAsset(path, page, source, message) {
  const url = new URL(source, page.url());
  assert.equal(url.origin, new URL(page.url()).origin, `${message} same origin`);
  assert.ok(url.pathname.endsWith("/" + path), `${message}: got ${url.pathname}, expected a local ${path}`);
  return url.href;
}

async function verifySiteSettings(page, probe, options) {
  const site = (property) => label(page, options, "site", property);
  const actual = await page.evaluate(() => {
    const html = document.documentElement;
    const outline = getComputedStyle(html);
    return {
      lang: html.getAttribute("lang"), dir: html.getAttribute("dir"),
      css: outline.getPropertyValue("--studiora-s5-css").trim(),
      generatedColor: outline.getPropertyValue("--color-s5-override").trim(),
      scriptEffect: html.dataset.studioraS5 ?? null,
      styles: [...document.querySelectorAll("link[rel~='stylesheet']")].map(link => link.href),
      scripts: [...document.querySelectorAll("script[src]")].map(script => ({ src: script.src, defer: script.defer })),
      icons: [...document.querySelectorAll("link[rel~='icon']")].map(link => link.href),
    };
  });
  assert.equal(actual.css, "applied", site("customCss computed custom property"));
  if (options.target !== "WordPress") {
    assert.equal(actual.lang, "fr-CA", site("language attribute"));
    assert.equal(actual.dir, "ltr", site("direction attribute"));
  }
  assert.equal(actual.icons.length, 1, site("icon link"));
  localAsset(probe.icon, page, actual.icons[0], site("icon URL"));
  if (options.target === "canvas") {
    assert.equal(actual.scriptEffect, null, site("customJs script effect"));
    assert.ok(!actual.scripts.some(script => new URL(script.src).pathname.endsWith("/studiora-custom.js")), site("customJs absent"));
    assert.match(options.contentSecurityPolicy ?? "", /(?:^|;)\s*script-src\s+'none'(?:\s*;|\s*$)/, site("script-src CSP"));
  } else {
    assert.equal(actual.scriptEffect, "ran", site("customJs script effect"));
  }
  if (options.target === "static HTML") {
    // Compare literal deployment URLs; matching by suffix would accept a
    // nested page that accidentally used the root installation's assets.
    const generated = actual.styles.indexOf(options.deployment + "studiora.css");
    const custom = actual.styles.indexOf(options.deployment + "studiora-custom.css");
    assert.ok(generated !== -1 && custom > generated, site("customCss loaded after generated CSS"));
    assert.equal(actual.generatedColor, "#654321", site("customCss overrides generated color token"));
    const scripts = actual.scripts.filter(script => script.src === options.deployment + "studiora-custom.js");
    assert.deepEqual(scripts, [{ src: options.deployment + "studiora-custom.js", defer: true }], site("customJs deferred file"));
    const icon = options.deployment + probe.icon;
    assert.deepEqual(actual.icons, [icon], site("favicon resolves within deployment"));
    const response = await page.request.get(icon, { maxRedirects: 0, timeout: 5_000 });
    try {
      assert.equal(response.status(), 200, site("favicon HTTP status"));
      assert.match(response.headers()["content-type"] ?? "", /^image\/svg\+xml\b/, site("favicon content type"));
      assert.match(await response.text(), /<circle\b/, site("favicon SVG image bytes"));
    } finally {
      await response.dispose();
    }
  }
  return actual;
}

async function verifyRegionProbe(page, probe, options) {
  const at = (path, property) => label(page, options, path, property);
  const hero = page.locator("section").filter({
    has: page.getByRole("heading", { level: 1, name: probe.heroText, exact: true }),
  });
  assert.equal(await hero.count(), 1, at(probe.heroPath, "hero section"));
  const background = await hero.evaluate(element => {
    const style = getComputedStyle(element, "::before");
    const container = getComputedStyle(element);
    return {
      image: style.backgroundImage, attachment: style.backgroundAttachment, layersZ: Number(style.zIndex),
      color: container.backgroundColor, isolation: container.isolation,
    };
  });
  const angle = options.width < 600 ? 135 : options.width < 1024 ? 45 : 225;
  const texture = background.image.indexOf('url("data:image/svg+xml,');
  const gradient = background.image.indexOf(`linear-gradient(${angle}deg, rgb(255, 255, 255), rgb(56, 88, 233))`);
  const image = background.image.match(/, url\("([^"]+)"\)$/)?.[1];
  assert.ok(texture === 0 && gradient > texture && image, at(probe.heroPath, `background-image layer order: ${background.image}`));
  const textureLayer = decodeURIComponent(background.image.slice(texture, gradient));
  assert.match(textureLayer, /fill=['"]#fff['"].*<circle cx=['"]4['"] cy=['"]4['"].*<circle cx=['"]12['"] cy=['"]12['"]/, at(probe.heroPath, "background-image light dots"));
  const backgroundURL = localAsset(probe.background, page, image, at(probe.heroPath, "background-image local URL"));
  if (options.deployment) {
    assert.equal(backgroundURL, options.deployment + probe.background, at(probe.heroPath, "background-image deployment"));
  }
  const decoded = await page.evaluate(async source => {
    const image = new Image();
    image.src = source;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, backgroundURL);
  assert.deepEqual(decoded, [24, 24], at(probe.heroPath, "background-image decodes"));
  const layerCount = background.image.match(/(?:url|linear-gradient)\(/g)?.length ?? 0;
  assert.equal(layerCount, 3, at(probe.heroPath, "background-image layer count"));
  // CSS Backgrounds §2.1 repeats a short property list across the image layers.
  const attachments = background.attachment.split(/\s*,\s*/);
  const usedAttachments = Array.from({ length: layerCount }, (_, i) => attachments[i % attachments.length]);
  assert.deepEqual(usedAttachments, ["fixed", "fixed", "fixed"], at(probe.heroPath, "background-attachment"));
  assert.equal(background.color, "rgb(255, 255, 255)", at(probe.heroPath, "background-color fallback"));

  const header = page.locator(".studiora-header-overlay header");
  assert.equal(await header.count(), 1, at(probe.headerPath, "overlay header"));
  const [headerBox, heroBox, headerStyle] = await Promise.all([
    header.boundingBox(), hero.boundingBox(),
    header.evaluate(element => {
      const style = getComputedStyle(element);
      const link = element.querySelector("a");
      const box = link?.getBoundingClientRect();
      const hit = box ? document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) : null;
      return { color: style.backgroundColor, image: style.backgroundImage, linkHit: !!hit && link.contains(hit) };
    }),
  ]);
  assert.ok(headerBox && heroBox && headerBox.height > 0 && headerBox.y < heroBox.y + heroBox.height &&
    heroBox.y + 1 < headerBox.y + headerBox.height, at(probe.headerPath, "header intersects the top of the hero"));
  assert.deepEqual(headerStyle, { color: "rgba(0, 0, 0, 0)", image: "none", linkHit: true }, at(probe.headerPath, "overlay sits over content with transparent background and working link"));

  const aside = page.locator("aside").filter({
    has: page.getByRole("heading", { name: probe.asideText, exact: true }),
  });
  assert.equal(await aside.count(), 1, at(probe.asidePath, "sidebar landmark"));
  const sidebar = await aside.evaluate(element => ({
    height: element.getBoundingClientRect().height, viewportHeight: innerHeight,
    full: !!element.closest(".sidebar-full"),
  }));
  assert.ok(sidebar.full && sidebar.height >= sidebar.viewportHeight - 1,
    at(probe.asidePath, `full sidebar height: ${sidebar.height}px, viewport: ${sidebar.viewportHeight}px`));

  const video = hero.locator(":scope.has-background-video > video.studiora-background-video");
  assert.equal(await video.count(), 1, at(probe.videoPath, "background-video element"));
  await page.waitForFunction(() => {
    const video = document.querySelector("video.studiora-background-video");
    return video?.error || video?.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
  }, null, { timeout: 8_000 }).catch(error => {
    throw new Error(at(probe.videoPath, `background-video decode: ${error.message}`));
  });
  const media = await video.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      src: element.currentSrc, width: element.videoWidth, height: element.videoHeight,
      error: element.error?.message ?? null,
      muted: element.muted && element.defaultMuted, loop: element.loop,
      autoplay: element.autoplay, playsInline: element.playsInline, controls: element.controls,
      hidden: element.getAttribute("aria-hidden"), tabIndex: element.tabIndex,
      position: style.position, zIndex: Number(style.zIndex), pointerEvents: style.pointerEvents,
    };
  });
  assert.equal(media.error, null, at(probe.videoPath, "background-video decode error"));
  const mediaURL = localAsset(probe.video, page, media.src, at(probe.videoPath, "background-video source"));
  if (options.deployment) {
    assert.equal(mediaURL, options.deployment + probe.video, at(probe.videoPath, "background-video deployment"));
  }
  assert.deepEqual([media.width, media.height], [16, 16], at(probe.videoPath, "background-video decoded dimensions"));
  for (const [property, expected] of Object.entries({
    muted: true, loop: true, autoplay: true, playsInline: true, controls: false,
    hidden: "true", tabIndex: -1, position: "absolute", pointerEvents: "none",
  })) {
    assert.equal(media[property], expected, at(probe.videoPath, `background-video ${property}`));
  }
  assert.equal(await video.isVisible(), true, at(probe.videoPath, "background-video normal motion visibility"));
  assert.ok(background.isolation === "isolate" && Number.isFinite(media.zIndex) &&
    Number.isFinite(background.layersZ) && media.zIndex < background.layersZ && background.layersZ < 0,
    at(probe.videoPath, "background-video sits under image layers and text"));
  let reducedDisplay;
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    reducedDisplay = await video.evaluate(element => getComputedStyle(element).display);
    assert.equal(reducedDisplay, "none", at(probe.videoPath, "background-video prefers-reduced-motion display"));
    assert.ok(await hero.getByRole("heading", { name: probe.heroText, exact: true }).isVisible(),
      at(probe.heroPath, "hero heading visible with reduced motion"));
  } finally {
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  return { background, decoded, header: { ...headerStyle, headerBox, heroBox }, sidebar, media, reducedDisplay };
}

module.exports = { verifyRegionProbe, verifySiteSettings };
