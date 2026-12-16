// Disposable local stock WordPress fixtures only.
const assert = require("node:assert/strict");
const { chromium, expect } = require("@playwright/test");

const [origin, id, draft] = process.argv.slice(2);
const base = new URL(origin);
assert.equal(base.hostname, "127.0.0.1");
assert.match(id, /^\d+$/);
assert.match(draft, /^\d+$/);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.STUDIORA_E2E_CHROMIUM });
  try {
    const guest = await browser.newPage();
    const editor = await browser.newPage();
    const entities = async () => guest.locator('script[type="application/ld+json"]').evaluateAll(nodes =>
      nodes.map(node => JSON.parse(node.textContent)).filter(value => value["@type"] === "FAQPage"));
    await guest.goto(base.href);
    const primary = guest.locator(".studiora-faq-single").nth(0).locator("details");
    const repeated = guest.locator(".studiora-faq-single").nth(1).locator("details");
    const multiple = guest.locator(".studiora-faq-multiple").locator("details");
    await expect(primary).toHaveCount(2);
    await expect(repeated).toHaveCount(2);
    await expect(multiple).toHaveCount(2);
    const a = await primary.first().getAttribute("name"), b = await repeated.first().getAttribute("name");
    assert.ok(a && b);
    assert.notEqual(a, b);
    await expect(primary.nth(1)).toHaveAttribute("name", a);
    await expect(repeated.nth(1)).toHaveAttribute("name", b);
    await expect(multiple.first()).not.toHaveAttribute("name");
    await expect(multiple.last()).not.toHaveAttribute("name");
    await expect(guest.locator("details").filter({ hasText: "Ordinary disclosure" })).not.toHaveAttribute("name");
    await expect(primary.first()).toHaveAttribute("open", "");
    await expect(primary.last()).not.toHaveAttribute("open", "");
    await primary.last().locator("summary").press("Enter");
    await expect(primary.first()).not.toHaveAttribute("open", "");
    await expect(primary.last()).toHaveAttribute("open", "");
    await expect(primary.last().locator("summary")).toBeFocused();
    await expect(repeated.first()).toHaveAttribute("open", "");
    await multiple.first().locator("summary").click();
    await expect(multiple.last()).toHaveAttribute("open", "");
    await multiple.first().locator("summary").click();
    await expect(multiple.first()).toHaveAttribute("open", "");
    await expect(multiple.last()).toHaveAttribute("open", "");
    const starting = await entities();
    assert.equal(starting.length, 1);
    assert.equal(starting[0].mainEntity.length, 6);
    assert.ok(starting[0].mainEntity.every(item => !/Unreviewed|Ordinary|Private/.test(item.name)));

    await editor.goto(new URL("/wp-login.php", base).href);
    await editor.locator("#user_login").fill("admin");
    await editor.locator("#user_pass").fill("admin");
    await Promise.all([editor.waitForURL("**/wp-admin/**"), editor.locator("#wp-submit").click()]);
    const editURL = new URL(`/wp-admin/post.php?post=${id}&action=edit`, base).href;
    async function open() {
      await editor.goto(editURL);
      await editor.waitForFunction(() => window.wp?.data?.select("core/block-editor")?.getBlocks()?.some(
        block => block.attributes.className?.split(/\s+/).includes("studiora-faq-single")), undefined, { timeout: 30_000 });
    }
    async function current(edit) {
      return editor.evaluate(async edit => {
        const blocks = wp.data.select("core/block-editor").getBlocks();
        const group = blocks.find(b => b.attributes.className?.split(/\s+/).includes("studiora-faq-single"));
        const body = group?.innerBlocks.find(b => b.attributes.className?.split(/\s+/).includes("section-slot-body"));
        const detail = body?.innerBlocks[0];
        const answer = detail?.innerBlocks[0];
        if (!group?.isValid || !body?.isValid || detail?.name !== "core/details" || !detail.isValid ||
            answer?.name !== "core/paragraph" || !answer.isValid) throw new Error("Native FAQ blocks are not editable");
        const toHTML = value => value?.toHTMLString?.() ?? String(value);
        if (edit) {
          const rich = text => wp.richText?.RichTextData?.fromHTMLString(text) ?? text;
          const actions = wp.data.dispatch("core/block-editor");
          actions.updateBlockAttributes(detail.clientId, { summary: rich("Edited FAQ question") });
          actions.updateBlockAttributes(answer.clientId, { content: rich("Edited factual FAQ answer.") });
          await wp.data.dispatch("core/editor").savePost();
        }
        return [toHTML(detail.attributes.summary), toHTML(answer.attributes.content)];
      }, edit);
    }
    await open();
    assert.deepEqual(await current(true), ["Primary question one", "Answer: Primary question one"]);
    await open();
    assert.deepEqual(await current(false), ["Edited FAQ question", "Edited factual FAQ answer."]);
    await guest.reload();
    await expect(guest.getByText("Edited FAQ question", { exact: true })).toBeVisible();
    const updated = await entities();
    assert.equal(updated.length, 1);
    assert.equal(updated[0].mainEntity.length, 6);
    assert.deepEqual(updated[0].mainEntity.find(value => value.name === "Edited FAQ question")?.acceptedAnswer,
      { "@type": "Answer", text: "Edited factual FAQ answer." });
    assert.ok(!updated[0].mainEntity.some(value => value.name === "Primary question one"));
    await guest.goto(new URL(`/?page_id=${draft}`, base).href);
    await expect(guest.getByText("Private question one", { exact: true })).toHaveCount(0);
    assert.deepEqual(await entities(), []);
    console.log("Stock native FAQ edited, saved, reopened; group behavior and live JSON-LD verified.");
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
