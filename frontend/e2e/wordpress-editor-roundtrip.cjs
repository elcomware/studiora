// Run only against the disposable stock WordPress fixture created by tests/fresh.
const assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");

const [base, postID] = process.argv.slice(2);
const baseURL = new URL(base);
assert.equal(baseURL.hostname, "127.0.0.1");
assert.match(postID, /^\d+$/);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.STUDIORA_E2E_CHROMIUM });
  try {
    const page = await browser.newPage();
    await page.goto(new URL("/wp-login.php", baseURL).href);
    await page.locator("#user_login").fill("admin");
    await page.locator("#user_pass").fill("admin");
    await Promise.all([page.waitForURL("**/wp-admin/**"), page.locator("#wp-submit").click()]);

    const edit = new URL(`/wp-admin/post.php?post=${postID}&action=edit`, baseURL).href;
    const open = async () => {
      await page.goto(edit);
      await page.waitForFunction(() => window.wp?.data?.select("core/block-editor")?.getBlocks()
        ?.some((block) => block.name === "core/details"), undefined, { timeout: 30_000 });
    };
    await open();
    await page.evaluate(async () => {
      const store = wp.data.select("core/block-editor");
      const image = store.getBlocks().find((b) => b.name === "core/image" && b.attributes.alt === "Imported test asset");
      const details = store.getBlocks().find((b) => b.name === "core/details");
      const nested = details?.innerBlocks.find((b) => b.name === "core/paragraph");
      const section = store.getBlocks().find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-image-text"));
      const [media, copy] = section?.innerBlocks ?? [];
      const arrangedImage = media?.innerBlocks.find((b) => b.name === "core/image");
      const arrangedTitle = copy?.innerBlocks.find((b) => b.name === "core/heading");
      if (!image?.isValid || !details?.isValid || !nested?.isValid || !section?.isValid ||
          !media?.isValid || !copy?.isValid || !arrangedImage?.isValid || !arrangedTitle?.isValid) {
        throw Error("Imported native blocks or image-and-text slots were missing or invalid");
      }
      const html = (value) => value?.toHTMLString?.() ?? String(value);
      if (html(image.attributes.caption) !== "Harbour at sunrise" || html(nested.attributes.content) !== "Ships in two days.") {
        throw Error("Imported Image or Details content differed in the editor");
      }
      const actions = wp.data.dispatch("core/block-editor");
      const rich = (text) => wp.richText?.RichTextData?.fromHTMLString(text) ?? text;
      actions.updateBlockAttributes(image.clientId, { caption: rich("Harbour after sunset") });
      actions.updateBlockAttributes(nested.clientId, { content: rich("Ships in three days.") });
      actions.updateBlockAttributes(arrangedImage.clientId, { caption: rich("Edited composition caption") });
      actions.updateBlockAttributes(arrangedTitle.clientId, { content: rich("Edited composition title") });
      await wp.data.dispatch("core/editor").savePost();
    });
    await open();
    const result = await page.evaluate(() => {
      const blocks = wp.data.select("core/block-editor").getBlocks();
      const image = blocks.find((b) => b.name === "core/image" && b.attributes.alt === "Imported test asset");
      const details = blocks.find((b) => b.name === "core/details");
      const nested = details?.innerBlocks.find((b) => b.name === "core/paragraph");
      const section = blocks.find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-image-text"));
      const [media, copy] = section?.innerBlocks ?? [];
      const arrangedImage = media?.innerBlocks.find((b) => b.name === "core/image");
      const arrangedTitle = copy?.innerBlocks.find((b) => b.name === "core/heading");
      const html = (value) => value?.toHTMLString?.() ?? String(value);
      return {
        valid: Boolean(image?.isValid && details?.isValid && nested?.isValid &&
          section?.isValid && media?.isValid && copy?.isValid && arrangedImage?.isValid && arrangedTitle?.isValid),
        caption: html(image?.attributes.caption), body: html(nested?.attributes.content),
        arrangedCaption: html(arrangedImage?.attributes.caption), arrangedTitle: html(arrangedTitle?.attributes.content),
      };
    });
    assert.deepEqual(result, {
      valid: true, caption: "Harbour after sunset", body: "Ships in three days.",
      arrangedCaption: "Edited composition caption", arrangedTitle: "Edited composition title",
    });
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
