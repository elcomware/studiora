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
    const visitor = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const assertPhotoLabel = async (caption) => {
      const label = visitor.locator("figure.studiora-photo-label.photo-label-blue").filter({
        has: visitor.getByRole("img", { name: "Imported test asset", exact: true }),
      }).locator("figcaption");
      await label.waitFor({state:"visible"});
      assert.equal((await label.textContent()).trim(), caption);
      assert.equal(await label.evaluate(el => getComputedStyle(el).backgroundColor), "rgb(39, 59, 117)");
    };
    const assertMarkerAppearance = async () => {
      const item = visitor.locator("#fresh-nested-list > li").first();
      await item.waitFor({ state: "visible" });
      const colors = await item.evaluate((element) => {
        const copy = getComputedStyle(element), marker = getComputedStyle(element, "::marker");
        return [copy.color, marker.color, parseFloat(marker.fontSize) / parseFloat(copy.fontSize), parseFloat(copy.paddingInlineStart) / parseFloat(copy.fontSize)];
      });
      assert.notEqual(colors[0], colors[1], "normal text must not inherit the marker colour");
      assert.equal(colors[1], "rgb(56, 88, 233)", "stock WordPress marker must use the theme palette");
      assert.ok(Math.abs(colors[2] - 1.25) < 0.01, "stock WordPress marker size must remain relative to normal text");
      assert.ok(Math.abs(colors[3] - 0.5) < 0.01, "stock WordPress adds the relative list marker gap without replacing native markers");
    };
    const assertBehindTreatments = async () => {
      const frosted = visitor.locator("#fresh-image-text-behind > .studiora-image-text-copy");
      const plain = visitor.locator("#fresh-image-text-plain > .studiora-image-text-copy");
      const scrim = visitor.locator("#fresh-image-text-plain > .studiora-image-text-media");
      await frosted.waitFor({ state: "visible" });
      await plain.waitFor({ state: "visible" });
      const check = element => [getComputedStyle(element).backgroundColor, getComputedStyle(element).backdropFilter];
      assert.deepEqual(await frosted.evaluate(check), ["rgba(23, 26, 31, 0.85)", "blur(9px)"]);
      assert.deepEqual(await plain.evaluate(check), ["rgba(0, 0, 0, 0)", "none"]);
      assert.equal(await scrim.evaluate(el => getComputedStyle(el, "::after").backgroundColor), "rgba(23, 26, 31, 0.85)");
    };
    const assertOpticalMarker = async () => {
      const list = visitor.locator("#fresh-optical-list");
      await list.waitFor({state: "visible"});
      const paint = await list.evaluate(el => {
        const item = el.querySelector(":scope > li"), nested = el.querySelector("ol");
        const ordinary = getComputedStyle(item), drawn = getComputedStyle(item, "::before");
        return { marker: getComputedStyle(item, "::marker").color, ink: drawn.backgroundColor, ordinary: ordinary.color,
          center: parseFloat(drawn.insetBlockStart) + parseFloat(drawn.height) / 2,
          line: parseFloat(ordinary.lineHeight), ordered: [nested.start, nested.reversed, getComputedStyle(nested).listStyleType] };
      });
      assert.equal(paint.marker, "rgba(0, 0, 0, 0)");
      assert.equal(paint.ink, "rgb(56, 88, 233)");
      assert.notEqual(paint.ink, paint.ordinary);
      assert.ok(Math.abs(paint.center - paint.line / 2) < 0.06);
      assert.deepEqual(paint.ordered, [4, true, "upper-roman"]);
    };
    const assertInlineList = async expected => {
      const list = visitor.locator("ul#fresh-inline-list.wp-block-list.studiora-list-inline-slash");
      await list.waitFor({ state: "visible" });
      const items = list.locator(":scope > li");
      assert.equal(await items.count(), 3);
      assert.equal(await items.nth(1).textContent(), expected);
      await assertLinkToContainingAnchor(items.first().locator("a"), "fresh-inline-list");
      assert.equal(await list.evaluate(el => getComputedStyle(el).display), "flex");
      assert.equal(await list.evaluate(el => getComputedStyle(el).overflowX), "clip");
      const glyph = await items.nth(1).evaluate(el => parseFloat(getComputedStyle(el, "::before").blockSize) /
        parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize));
      assert.ok(Math.abs(glyph - 0.75) < 0.01);
    };
    const assertPastedNativeList = async expected => {
      const list = visitor.locator("ol#fresh-native-pasted-list.wp-block-list");
      await list.waitFor({ state: "visible" });
      assert.equal(await list.getAttribute("start"), "12");
      assert.equal(await list.getAttribute("reversed"), "");
      assert.equal(await list.evaluate(el => getComputedStyle(el).listStyleType), "upper-roman");
      const children = list.locator(":scope > li");
      assert.equal(await children.count(), 2);
      assert.equal(await children.last().textContent(), expected);
      assert.equal(await children.first().locator("strong").textContent(), "Alpha");
      assert.equal(await children.first().locator("a").getAttribute("href"), "https://example.com/about#detail");
      assert.equal(await children.first().locator("ul > li").textContent(), "Nested list entry");
    };
    const assertSelectedNativeList = async expected => {
      const first = visitor.locator("ol#native-convert.wp-block-list");
      const middle = visitor.locator("ol#native-convert + ul.wp-block-list");
      const last = visitor.locator("ol#native-convert + ul.wp-block-list + ol.wp-block-list");
      await first.waitFor({ state: "visible" });
      assert.deepEqual(await first.locator(":scope > li").allTextContents(), ["First entry"]);
      assert.equal(await first.getAttribute("start"), "9");
      assert.equal(await first.getAttribute("reversed"), "");
      assert.equal(await middle.locator(":scope > li").count(), 2);
      assert.equal(await middle.locator(":scope > li").first().textContent(), expected);
      assert.equal(await middle.locator(":scope > li > strong").textContent(), expected.split(" ")[0]);
      assert.equal(await middle.locator("ol").getAttribute("start"), "5");
      const link = middle.getByRole("link", { name: "Nested link", exact: true });
      const actual = new URL(await link.getAttribute("href"), visitor.url());
      assert.equal(actual.href, new URL("#native-convert", visitor.url()).href);
      assert.equal(await last.getAttribute("start"), "6");
      assert.equal(await last.getAttribute("reversed"), "");
      assert.deepEqual(await last.locator(":scope > li").allTextContents(), ["Fourth entry", "Fifth entry"]);
      assert.equal(await visitor.locator("ol#native-convert + ul.wp-block-list + ol.wp-block-list + p").textContent(), "Neighbor stays in place");
    };
    const assertLinkToContainingAnchor = async (link, anchor) => {
      const actual = await link.evaluate((element, id) => ({
        url: element.href,
        targetsContainingBlock: element.ownerDocument.getElementById(id)?.contains(element) ?? false,
      }), anchor);
      assert.deepEqual(actual, {
        url: new URL(`#${anchor}`, visitor.url()).href,
        targetsContainingBlock: true,
      });
    };
    const assertBalancedList = async first => {
      const list = visitor.locator("ol#fresh-balanced-list.wp-block-list.studiora-list-columns-2");
      await list.waitFor({ state: "visible" });
      assert.equal(await list.getAttribute("start"), "24");
      assert.equal(await list.getAttribute("reversed"), "");
      const items = list.locator(":scope > li");
      assert.equal(await items.count(), 8);
      assert.equal(await items.first().textContent(), first);
      assert.equal(await items.last().textContent(), "Eighth balanced native item");
      await assertLinkToContainingAnchor(items.nth(4).locator(":scope > ul > li > a"), "fresh-balanced-list");
      const columns = () => items.evaluateAll(elements => ({
        count: new Set(elements.map(el => Math.round(el.getBoundingClientRect().x))).size,
        whole: elements.every(el => el.getClientRects().length === 1),
      }));
      assert.deepEqual(await columns(), { count: 2, whole: true });
      await visitor.setViewportSize({ width: 430, height: 950 });
      try {
        assert.deepEqual(await columns(), { count: 1, whole: true });
      } finally {
        await visitor.setViewportSize({ width: 1440, height: 1000 });
      }
    };
    const assertNativeColumnSeparators = async (expected) => {
      const columns = visitor.locator("#fresh-column-separators");
      await columns.waitFor({state: "visible"});
      assert.equal(await columns.locator(":scope > .wp-block-column").count(), 2);
      const observed = () => columns.evaluate(el => {
        const one = getComputedStyle(el.children[0]), two = getComputedStyle(el.children[1]);
        return [one.borderInlineStartWidth, one.borderBlockStartWidth, two.borderInlineStartWidth, two.borderBlockStartWidth, el.children[1].textContent.trim()];
      });
      assert.deepEqual(await observed(), ["0px", "0px", "1px", "0px", expected]);
      await visitor.setViewportSize({width: 390, height: 1000});
      try {
        assert.deepEqual(await observed(), ["0px", "0px", "0px", "1px", expected]);
      } finally {
        await visitor.setViewportSize({width: 1440, height: 1000});
      }
    };
    const assertInsertedColumn = async (lastText) => {
      const row = visitor.locator("#fresh-inserted-column");
      await row.waitFor({ state: "visible" });
      const cells = await row.locator(":scope > .wp-block-column").evaluateAll(columns =>
        columns.map(column => [column.style.flexBasis, column.textContent.trim()]));
      assert.deepEqual(cells, [["37.5%", "Before empty native column"], ["37.5%", ""], ["25%", lastText]]);
    };
    const assertAdjacentRows = async (leftText) => {
      const stack = visitor.locator("#fresh-adjacent-row-stack.wp-block-group.alignwide");
      await stack.waitFor({ state: "visible" });
      assert.equal(await stack.evaluate(element => getComputedStyle(element).flexDirection), "column");
      const rows = await stack.locator(":scope > .wp-block-columns").evaluateAll(elements =>
        elements.map(element => [element.id, [...element.children].map(cell => cell.textContent.trim())]));
      assert.deepEqual(rows, [["fresh-adjacent-original-row", [leftText, "Original right row content"]], ["", ["", ""]]]);
      const original = stack.locator(":scope > #fresh-adjacent-original-row.alignwide");
      const widths = await original.evaluate(el => [Math.round(el.getBoundingClientRect().width), Math.round(el.parentElement.getBoundingClientRect().width)]);
      assert.deepEqual(widths, [1200, 1200]);

    };
    const assertResizedPair = async (firstText) => {
      const row = visitor.locator("#fresh-resized-column-pair.wp-block-columns");
      await row.waitFor({ state: "visible" });
      const columns = await row.locator(":scope > .wp-block-column").evaluateAll(cells =>
        cells.map(cell => [cell.style.flexBasis, cell.textContent.trim()]));
      assert.deepEqual(columns, [["25%", "Unchanged native neighbour"], ["46%", firstText], ["29%", "Second locally resized column"]]);
    };
    const movedRowsExpected = text => [
      [["50%", "Source first stayed"], ["50%", "Source last stayed"]],
      [["25%", "Target unchanged before"], ["25%", text], ["25%", "Target donor copy"], ["25%", "Target unchanged after"]],
    ];
    const assertMovedRows = async text => {
      const rows = visitor.locator("#fresh-moved-source.wp-block-columns, #fresh-moved-target.wp-block-columns");
      await rows.nth(1).waitFor({ state: "visible" });
      const actual = await rows.evaluateAll(nodes => nodes.map(node => [...node.children].map(cell => [cell.style.flexBasis, cell.textContent.trim()])));
      assert.deepEqual(actual, movedRowsExpected(text));
    };
    const duplicationExpected = edited => [
      [["35%", "Repeatable native left"], ["65%", "Repeatable native right"]],
      [["35%", ""], ["65%", ""]],
      [["35%", edited], ["65%", "Repeatable native right"]],
    ];
    const assertDuplicatedRows = async text => {
      const original = visitor.locator("#fresh-duplicate-original");
      await original.waitFor({ state: "visible" });
      assert.equal(await original.count(), 1);
      const actual = await original.evaluate(node =>
        [node, node.nextElementSibling, node.nextElementSibling.nextElementSibling]
          .map(row => [...row.children].map(cell => [cell.style.flexBasis, cell.textContent.trim()])));
      assert.deepEqual(actual, duplicationExpected(text));
    };
    const assertNativePhoneKeep = async text => {
      await visitor.setViewportSize({ width: 390, height: 1000 });
      const keep = visitor.locator("#fresh-phone-keep.wp-block-columns.is-not-stacked-on-mobile");
      const stack = visitor.locator("#fresh-column-separators.wp-block-columns");
      await keep.waitFor({ state: "visible" });
      const read = row => ({
        scrolls: row.scrollWidth > row.clientWidth + 1,
        width: row.clientWidth,
        cells: [...row.children].map(cell => {
          const r = cell.getBoundingClientRect(), css = getComputedStyle(cell);
          return { firstEdge: r.top, width: r.width, inline: css.borderInlineStartWidth,
            block: css.borderBlockStartWidth, text: cell.textContent.trim() };
        })
      });
      const actual = await keep.evaluate(read), defaultRow = await stack.evaluate(read);
      assert.equal(actual.cells.length, 2);
      assert.equal(actual.cells[0].firstEdge, actual.cells[1].firstEdge);
      assert.ok(actual.cells[1].width > actual.cells[0].width);
      assert.deepEqual([actual.cells[1].inline, actual.cells[1].block], ["1px", "0px"]);
      assert.deepEqual(actual.cells.map(cell => cell.text), [text, "Secondnativephonecolumnwithanunbrokenlocalisedlabel"]);
      assert.equal(actual.scrolls, false);
      assert.ok(defaultRow.cells[1].firstEdge > defaultRow.cells[0].firstEdge);
      await visitor.setViewportSize({ width: 1440, height: 1000 });
    };
    const assertNativePhonePairs = async text => {
      const row = visitor.locator("#fresh-phone-pairs.wp-block-columns.studiora-columns-pairs");
      await row.waitFor({ state: "visible" });
      const read = node => ({
        display: getComputedStyle(node).display,
        cells: [...node.children].map(cell => {
          const r = cell.getBoundingClientRect(), css = getComputedStyle(cell);
          return { x: r.x, y: r.y, w: r.width, inline: css.borderInlineStartWidth,
            block: css.borderBlockStartWidth, text: cell.textContent.trim(), basis: cell.style.flexBasis };
        }),
      });
      await visitor.setViewportSize({ width: 390, height: 1000 });
      const { display, cells } = await row.evaluate(read);
      assert.equal(display, "grid");
      assert.deepEqual(cells.map(c => c.text), [text, "Second native pair", "Odd last native pair"]);
      assert.equal(cells[0].y, cells[1].y);
      assert.ok(cells[2].y > cells[0].y);
      assert.equal(cells[2].x, cells[0].x);
      assert.ok(cells.every(c => Math.abs(c.w - cells[0].w) < .1));
      assert.deepEqual(cells.slice(1).map(c => [c.inline, c.block]), [["1px","0px"],["0px","1px"]]);
      await visitor.setViewportSize({ width: 1440, height: 1000 });
      const desktop = await row.evaluate(read);
      assert.equal(desktop.display, "flex");
      assert.equal(new Set(desktop.cells.map(c => c.y)).size, 1);
      assert.ok(desktop.cells[1].w > desktop.cells[0].w);
      assert.deepEqual(desktop.cells.map(c => c.basis), ["25%","50%","25%"]);
    };
    const assertNativePhoneScroll = async text => {
      const row = visitor.locator("#fresh-phone-scroll.wp-block-columns.studiora-columns-scroll");
      await row.waitFor({ state: "visible" });
      assert.equal(await row.getAttribute("role"), "region");
      assert.equal(await row.getAttribute("aria-label"), "Scrollable columns");
      assert.equal(await row.getAttribute("tabindex"), "0");
      await visitor.setViewportSize({ width: 390, height: 1000 });
      const read = el => ({
        widths: [...el.children].map(child => child.style.flexBasis),
        text: [...el.children].map(child => child.textContent.trim()),
        scrolls: el.scrollWidth > el.clientWidth + 120,
        overflow: getComputedStyle(el).overflowX,
      });
      const mobile = await row.evaluate(read);
      assert.equal(mobile.overflow, "auto");
      assert.equal(mobile.scrolls, true);
      assert.deepEqual(mobile.text, [text, "Second native scrolling card", "Third native scrolling card"]);
      await row.evaluate(el => { el.scrollLeft = 0; });
      await row.focus();
      for (let i = 0; i < 4; i++) await visitor.keyboard.press("ArrowRight");
      await visitor.waitForFunction(() => document.querySelector("#fresh-phone-scroll")?.scrollLeft > 35);
      await visitor.keyboard.press("Tab");
      assert.equal(await row.evaluate(el => el.ownerDocument.activeElement === el), false);
      await visitor.setViewportSize({ width: 1440, height: 1000 });
      const desktop = await row.evaluate(read);
      assert.equal(desktop.scrolls, false);
      assert.deepEqual(desktop.widths, ["25%", "50%", "25%"]);
    };
    const assertConvertedGridTable = async value => {
      const table = visitor.locator("#fresh-grid-converted-table.wp-block-table table");
      await table.waitFor({ state: "visible" });
      assert.deepEqual(await table.locator("thead th").allTextContents(), ["Term", "Meaning"]);
      assert.equal(await table.locator("thead th em").textContent(), "Meaning");
      assert.deepEqual(await table.locator("tbody td").allTextContents(), ["Élan", value]);
    };
    const assertSpreadsheetTable = async first => {
      const table = visitor.locator("#fresh-spreadsheet-table.wp-block-table table");
      await table.waitFor({ state: "visible" });
      assert.deepEqual(await table.locator("thead th").allTextContents(), ["Spreadsheet item", "Spreadsheet budget"]);
      assert.deepEqual(await table.locator("tbody td").allTextContents(), [first, "=SUM(A1:A2)", "<b>Literal</b>", "3"]);
      assert.equal(await table.locator("tbody b").count(), 0);
    };
    const assertCopiedWidths = async text => {
      const row = visitor.locator("#fresh-copied-widths.wp-block-columns");
      await row.waitFor({ state: "visible" });
      const actual = await row.evaluate(el => [...el.children].map(cell => [cell.style.flexBasis, cell.textContent.trim()]));
      assert.deepEqual(actual, [["25%", "Copied width source"], ["25%", text], ["50%", "Opt-in balanced width"]]);
    };
    const assertDistributedWidths = async text => {
      const row = visitor.locator("#fresh-distributed-widths.wp-block-columns");
      await row.waitFor({ state: "visible" });
      const actual = await row.evaluate(el => [...el.children].map(cell => [cell.style.flexBasis, cell.textContent.trim()]));
      assert.deepEqual(actual, [["37.5%", text], ["37.5%", "Second distributed native column"], ["25%", "Unselected native width"]]);
    };
    const assertNativeColumnAlignment = async text => {
      const row = visitor.locator("#fresh-native-align-row.wp-block-columns");
      await row.waitFor({ state: "visible" });
      const read = node => {
        const children = [...node.children];
        return { alignment: getComputedStyle(node).alignItems,
          positions: children.map(el => getComputedStyle(el).alignSelf),
          tops: children.map(el => Math.round(el.getBoundingClientRect().top - node.getBoundingClientRect().top)),
          texts: children.map(el => el.textContent.trim()) };
      };
      await visitor.setViewportSize({ width: 1440, height: 1000 });
      const desktop = await row.evaluate(read);
      assert.match(desktop.alignment, /^(?:(?:flex|flow)-)?start$/);
      assert.deepEqual(desktop.positions, ["auto", "center", "auto"]);
      assert.equal(desktop.tops[0], desktop.tops[2]);
      assert.ok(desktop.tops[1] > desktop.tops[0] + 5);
      assert.equal(desktop.texts[1], text);
      await visitor.setViewportSize({ width: 390, height: 1000 });
      assert.deepEqual((await row.evaluate(read)).positions, ["auto", "auto", "auto"]);
      await visitor.setViewportSize({ width: 1440, height: 1000 });
    };
    const assertNativeFadeRule = async () => {
      const fade = visitor.locator("hr#fresh-fade-rule.divider-style-fade");
      await fade.waitFor({state: "visible"});
      const [height, background] = await fade.evaluate(el => [el.getBoundingClientRect().height, getComputedStyle(el).backgroundImage]);
      assert.equal(height, 11, "the native fading rule uses the authored thickness");
      assert.match(background, /linear-gradient/);
    };
    const assertStackedGridSpacing = async (firstText) => {
      const group = visitor.locator("#fresh-grid-layout.wp-block-group");
      await group.waitFor({state: "visible"});
      const measure = element => {
        const style = getComputedStyle(element), [first, second] = [...element.children];
        const a = first.getBoundingClientRect(), b = second.getBoundingClientRect();
        return [style.display, style.flexDirection, style.rowGap, Math.round(b.top - a.bottom),
          Math.round(a.left - b.left), first.textContent.trim(), second.textContent.trim()];
      };
      for (const width of [390,1440]) {
        await visitor.setViewportSize({width,height:1000});
        assert.deepEqual(await group.evaluate(measure),
          ["flex", "column", "32px", 32, 0, firstText, "Second native grid cell body"]);
      }
    };
    const assertSpannedGridFallback = async (middle) => {
      const stack = visitor.locator("#fresh-spanned-grid.wp-block-group");
      await stack.waitFor({state: "visible"});
      for (const width of [390,1440]) {
        await visitor.setViewportSize({width,height:1000});
        assert.deepEqual(await stack.evaluate(element => {
          const style = getComputedStyle(element), boxes = [...element.children];
          return { direction: style.flexDirection, gap: style.rowGap, text: boxes.map(box => box.textContent.trim()),
            distance: boxes.slice(1).map((box, i) => Math.round(box.getBoundingClientRect().top - boxes[i].getBoundingClientRect().bottom)) };
        }), { direction: "column", gap: "18px", text: ["Spanned native lead", middle, "Spanned native tail"], distance: [18,18] });
      }
    };
    const assertNativeSteps = async (last) => {
      const list=visitor.locator("ol#fresh-steps-list.wp-block-list.studiora-steps-circle.studiora-steps-horizontal");
      await list.waitFor({state:"visible"});
      const checked=await list.evaluate(el=>{
        const rows=[...el.children];
        return {start:el.getAttribute("start"), reversed:el.hasAttribute("reversed"),
          body:rows.map(x=>x.textContent.trim()), lastLine:getComputedStyle(rows.at(-1),"::after").content,
          firstLine:getComputedStyle(rows[0],"::after").content};
      });
      assert.deepEqual(checked,{start:"9",reversed:true,body:["Native step nine","Read the native step eight",last],lastLine:"none",firstLine:'""'});
      const previous=visitor.viewportSize();
      try {
        for (const [width, vertical] of [[390,true],[1440,false]]) {
          await visitor.setViewportSize({width,height:1000});
          assert.equal(await list.evaluate(el=>{
            const [first,second]=el.children;
            return second.getBoundingClientRect().top > first.getBoundingClientRect().top+4;
          }),vertical,`Unexpected Steps layout at ${width}px`);
        }
      } finally {
        if (previous) await visitor.setViewportSize(previous);
      }
    };
    const assertNativeDescriptions = async (last) => {
      const list=visitor.locator("#fresh-description-list.wp-block-group");
      await list.waitFor({state:"visible"});
      const rows=list.locator(":scope > .studiora-definition-row");
      assert.equal(await rows.count(),2);
      assert.deepEqual(await rows.locator(":scope > p").allTextContents(),["Service hours","See the full hours","Response time",last]);
      const url=new URL(await rows.getByRole("link",{name:"full hours"}).evaluate(a=>a.href)), where=new URL(visitor.url());
      assert.deepEqual([url.origin,url.pathname,url.search,url.hash],[where.origin,where.pathname,where.search,"#fresh-description-list"]);
    };
    const assertNativeFeatureStates = async (last) => {
      const list=visitor.locator("#fresh-feature-availability.wp-block-list");
      await list.waitFor({state:"visible"});
      const state=await list.evaluate(n=>{
        const [a,b,c]=n.children;
        const u=new URL(b.querySelector("a").href), p=new URL(location.href);
        return {labels:[a,b,c].map(i=>i.querySelector(":scope > strong")?.textContent.trim()),
          marker:[a,b,c].map(i=>getComputedStyle(i).listStyleType),
          details:b.querySelector(":scope > ul > li")?.textContent.trim(),
          link:u.origin===p.origin && u.pathname===p.pathname && u.search===p.search && u.hash==="#fresh-feature-availability",
          changed:c.textContent.trim()};
      });
      assert.deepEqual(state,{labels:["Included","Not included","Partly included"],marker:['"✓  "','"×  "','"◐  "'],
        details:"Separate native detail",link:true,changed:"Partly included: "+last});
    };
    const assertOneItemMarker = async (last) => {
      const list = visitor.locator("#fresh-per-item-markers.wp-block-list");
      await list.waitFor({state: "visible"});
      const readout = await list.evaluate(element => {
        const [a,b,c] = [...element.children], nested=b.querySelector("ul > li"), link=b.querySelector("a");
        const parsed=new URL(link.href), page=new URL(location.href);
        return { count: element.querySelectorAll(":scope > li.studiora-item-marker-cross").length,
          mark: getComputedStyle(b).listStyleType, before:getComputedStyle(b,"::before").content,
          siblings:[a,c].map(item => item.textContent.trim()), nested:nested.textContent.trim(),
          href: parsed.origin === page.origin && parsed.pathname === page.pathname &&
            parsed.search === page.search && parsed.hash === "#fresh-per-item-markers" };
      });
      assert.deepEqual(readout,{count:1,mark:'"×  "',before:"none",
        siblings:["Native marked support",last],nested:"Native marked nested detail",href:true});
    };
    const assertFollowGridFallback = async (price) => {
      const stack = visitor.locator("#fresh-follow-grid.wp-block-group");
      await stack.waitFor({state: "visible"});
      assert.equal(await stack.evaluate(element => element.closest("[data-grid-column-bridge]") !== null), false);
      for (const width of [390,1440]) {
        await visitor.setViewportSize({width,height:1000});
        assert.deepEqual(await stack.evaluate(element => {
          const style = getComputedStyle(element), [a,b]=[...element.children];
          return [style.flexDirection, style.rowGap, Math.round(b.getBoundingClientRect().top-a.getBoundingClientRect().bottom),
            a.textContent.trim(), b.textContent.trim()];
        }), ["column", "24px", 24, "Nested native title", price]);
      }
    };
    async function assertBillingChoice(expectedYearly) {
      const pricing = visitor.locator("#fresh-pricing-comparison");
      const monthly = pricing.getByRole("radio", { name: "Monthly rates", exact: true });
      const yearly = pricing.getByRole("radio", { name: "Yearly rates", exact: true });
      const monthRow = pricing.locator('[data-studiora-billing-period="monthly"]');
      const yearRow = pricing.locator('[data-studiora-billing-period="yearly"]');
      await monthly.waitFor({ state: "visible" });
      assert.equal(await monthly.isChecked(), true);
      assert.equal(await monthRow.isVisible(), true);
      assert.equal(await yearRow.isVisible(), false);
      await monthly.focus();
      await visitor.keyboard.press("ArrowRight");
      assert.equal(await yearly.isChecked(), true);
      assert.equal(await yearRow.isVisible(), true);
      assert.equal(await monthRow.isVisible(), false);
      assert.match(await yearRow.textContent(), new RegExp(expectedYearly));
      assert.equal(await pricing.getByText("Shared fixture storage", { exact: true }).isVisible(), true);
      await visitor.emulateMedia({ media: "print" });
      assert.equal(await monthRow.isVisible(), true);
      assert.equal(await yearRow.isVisible(), true);
      assert.equal(await pricing.locator(".studiora-billing-controls").isVisible(), false);
      await visitor.emulateMedia({ media: "screen" });
    }
    async function assertNativeGalleryViewer(secondAlt) {
      const gallery = visitor.locator("#fresh-gallery .wp-block-gallery");
      const triggers = gallery.locator(".lightbox-trigger");
      assert.equal(await triggers.count(), 2);
      await triggers.first().press("Enter");
      const viewer = visitor.locator(".wp-lightbox-overlay.active");
      await viewer.waitFor({ state: "visible" });
      await visitor.waitForFunction(() => !!document.activeElement?.closest(".wp-lightbox-overlay.active"));
      await visitor.keyboard.press("ArrowRight");
      const expected = viewer.locator(".lightbox-image-container:not(.lightbox-thumbnail-container)").getByRole("img", { name: secondAlt, exact: true });
      await expected.first().waitFor({ state: "visible" });
      await visitor.keyboard.press("Escape");
      await viewer.waitFor({ state: "hidden" });
      await visitor.waitForFunction(alt => document.activeElement?.closest("#fresh-gallery figure")?.querySelector("img")?.alt === alt, secondAlt);
    }
    // The importer installs this page as the homepage. Check that canonical
    // route so literal fragments and imported root-relative links are equivalent.
    await visitor.goto(new URL("/", baseURL).href);
    await assertBillingChoice("100 €");
    await assertNativeGalleryViewer("Gallery pier");
    await assertPhotoLabel("Harbour at sunrise");
    const scriptless = await browser.newPage({ javaScriptEnabled: false });
    try {
      await scriptless.goto(new URL("/", baseURL).href);
      const price = scriptless.locator("#fresh-pricing-comparison");
      assert.equal(await price.getByText("Monthly rates", { exact: true }).isVisible(), true);
      assert.equal(await price.getByText("Yearly rates", { exact: true }).isVisible(), true);
      assert.equal(await price.getByRole("radio").count(), 0);
      const photos = scriptless.locator("#fresh-gallery .wp-block-gallery img");
      assert.equal(await photos.count(), 2);
      assert.equal(await photos.nth(0).getAttribute("alt"), "Gallery port");
      assert.equal(await photos.nth(1).getAttribute("alt"), "Gallery pier");
    } finally {
      await scriptless.close();
    }
    await assertMarkerAppearance();
    await assertBehindTreatments();
    await assertOpticalMarker();
    await assertNativeColumnSeparators("Second separator column");
    await assertInsertedColumn("After empty native column");
    await assertAdjacentRows("Original left row content");
    await assertResizedPair("First locally resized column");
    await assertMovedRows("Moved native column copy");
    await assertDuplicatedRows("Repeatable native left");
    await assertNativeColumnAlignment("Centred native column copy");
    await assertNativePhoneKeep("First native phone column");
    await assertNativePhonePairs("First native pair");
    await assertNativePhoneScroll("First native scrolling card");
    await assertDistributedWidths("First distributed native column");
    await assertConvertedGridTable("Impulse");
    await assertSpreadsheetTable("Joël");
    await assertBalancedList("First balanced native item");
    await assertPastedNativeList("Beta native item");
    await assertSelectedNativeList("Second entry");
    await assertInlineList("Second inline WordPress item");
    await assertCopiedWidths("Copied width destination");
    await assertNativeFadeRule();
    await assertStackedGridSpacing("First native grid cell body");
    await assertSpannedGridFallback("Spanned native middle");
    await assertFollowGridFallback("Nested native price");
    await assertOneItemMarker("Native marked reporting");
    await assertNativeFeatureStates("Historical backup");
    await assertNativeDescriptions("Two working days");
    await assertNativeSteps("Native step seven");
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
    const assertSelectedNativeEditor = async expected => {
      const found = await page.evaluate(() => {
        const html = value => value?.toHTMLString?.() ?? String(value ?? "");
        const blocks = wp.data.select("core/block-editor").getBlocks();
        const index = blocks.findIndex(block => block.attributes.anchor === "native-convert");
        const model = node => [node.name, node.isValid, node.attributes.ordered ?? false,
          node.attributes.start ?? null, node.attributes.reversed ?? false,
          node.attributes.anchor ?? null, html(node.attributes.content), node.innerBlocks.map(model)];
        return blocks.slice(index, index + 4).map(model);
      });
      assert.deepEqual(found.map(entry => entry.slice(0, 6)), [
        ["core/list", true, true, 9, true, "native-convert"],
        ["core/list", true, false, null, false, null],
        ["core/list", true, true, 6, true, null],
        ["core/paragraph", true, false, null, false, null],
      ]);
      assert.deepEqual(found.slice(0, 3).map(entry => entry[7].length), [1, 2, 2]);
      assert.deepEqual(found[0][7].map(item => [item[1], item[6]]), [[true, "First entry"]]);
      assert.deepEqual(found[1][7][0].slice(0, 2), ["core/list-item", true]);
      assert.equal(found[1][7][0][6], expected);
      const third = found[1][7][1];
      assert.match(third[6], /^Third entry\n?$/);
      const nested = third[7][0];
      assert.deepEqual(nested.slice(0, 5), ["core/list", true, true, 5, false]);
      assert.equal(nested[7].length, 1);
      assert.equal(nested[7][0][1], true);
      assert.match(nested[7][0][6], />Nested link<\/a>$/);
      assert.deepEqual(found[2][7].map(item => [item[1], item[6]]), [[true, "Fourth entry"], [true, "Fifth entry"]]);
      assert.equal(found[3][6], "Neighbor stays in place");
    };
    const assertNativeBalancedEditorList = async (first) => {
      const state = await page.evaluate((homepage) => {
        const html = (value) => value?.toHTMLString?.() ?? String(value ?? "");
        const list = wp.data.select("core/block-editor").getBlocks()
          .find(b => b.name === "core/list" && b.attributes.anchor === "fresh-balanced-list");
        const items = list?.innerBlocks ?? [];
        const nested = items[4]?.innerBlocks[0];
        const nestedItems = nested?.innerBlocks ?? [];
        const fragment = document.createElement("template");
        fragment.innerHTML = html(nestedItems[0]?.attributes.content);
        const links = [...fragment.content.querySelectorAll("a[href]")].map(link => {
          const href = link.getAttribute("href");
          return { title: link.textContent, url: href ? new URL(href, homepage).href : null };
        });
        return {
          valid: list?.isValid,
          numbering: [list?.attributes.ordered, list?.attributes.reversed, list?.attributes.start],
          columns: list?.attributes.className?.split(/\s+/).includes("studiora-list-columns-2"),
          items: items.map(item => [item.name, item.isValid]),
          first: html(items[0]?.attributes.content),
          nested: [nested?.name, nested?.isValid],
          nestedItems: nestedItems.map(item => [item.name, item.isValid]),
          links,
        };
      }, visitor.url());
      assert.deepEqual(state, {
        valid: true, numbering: [true, true, 24], columns: true,
        items: Array.from({length: 8}, () => ["core/list-item", true]), first,
        nested: ["core/list", true], nestedItems: [["core/list-item", true]],
        links: [{title: "Nested fixture reference", url: new URL("#fresh-balanced-list", visitor.url()).href}],
      });
    };
    await open();
    await assertSelectedNativeEditor("<strong>Second</strong> entry");
    await assertNativeBalancedEditorList("First balanced native item");
    await page.evaluate(async () => {
      const store = wp.data.select("core/block-editor");
      const image = store.getBlocks().find((b) => b.name === "core/image" && b.attributes.alt === "Imported test asset");
      const details = store.getBlocks().find((b) => b.name === "core/details");
      const nested = details?.innerBlocks.find((b) => b.name === "core/paragraph");
      const section = store.getBlocks().find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-image-text"));
      const [media, copy] = section?.innerBlocks ?? [];
      const arrangedImage = media?.innerBlocks.find((b) => b.name === "core/image");
      const arrangedTitle = copy?.innerBlocks.find((b) => b.name === "core/heading");
      const preset = store.getBlocks().find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-section"));
      const [lead, content, extra] = preset?.innerBlocks ?? [];
      const presetTitle = lead?.innerBlocks.find((b) => b.name === "core/heading");
      const question = content?.innerBlocks.find((b) => b.name === "core/details");
      const answer = question?.innerBlocks.find((b) => b.name === "core/paragraph");
      const blocksForHero = store.getBlocks();
      const formHero = blocksForHero.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-hero-form");
      const sliderHero = blocksForHero.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-hero-slider");
      const formTitle = formHero?.innerBlocks[0]?.innerBlocks.find((b) => b.name === "core/heading");
      const form = formHero?.innerBlocks[1]?.innerBlocks.find((b) => b.name === "core/html");
      const slider = sliderHero?.innerBlocks[1]?.innerBlocks.find((b) => b.name === "core/group" && b.attributes.className?.includes("studiora-slideshow"));
      const slides = slider?.innerBlocks[0]?.innerBlocks;
      const secondSlideTitle = slides?.[1]?.innerBlocks.find((b) => b.name === "core/heading");
      // WordPress 7.2 keeps the imported Custom HTML fragment in the native
      // block's raw markup, not necessarily in its local editing attribute.
      const formMarkup = form ? wp.blocks.serialize([form]) : "";
      const validHero = Boolean(formHero?.isValid && sliderHero?.isValid && formTitle?.isValid && form?.isValid &&
        slider?.isValid && slides?.length === 2 && slides.every((b) => b.name === "core/group" && b.isValid) &&
        secondSlideTitle?.isValid && formMarkup.includes('data-name-label="Your full name"'));
      const validPreset = Boolean(preset?.isValid && lead?.isValid && content?.isValid &&
        presetTitle?.isValid && question?.isValid && answer?.isValid && extra?.isValid &&
        preset.attributes.className?.includes("section-frame-editorial"));
      if (!image?.isValid || !image.attributes.className?.split(/\s+/).includes("photo-label-blue") || !details?.isValid || !nested?.isValid || !section?.isValid ||
          !media?.isValid || !copy?.isValid || !arrangedImage?.isValid || !arrangedTitle?.isValid || !validPreset || !validHero) {
        throw Error("Imported native block validation failed: " + JSON.stringify({
          image: !!image?.isValid, details: !!details?.isValid, imageText: !!section?.isValid,
          readyMadeSection: validPreset, hero: validHero, heroForm: !!form?.isValid,
          formMarkupKept: formMarkup.includes('data-name-label="Your full name"'), heroSlides: slides?.length ?? 0,
        }));
      }
      const html = (value) => value?.toHTMLString?.() ?? String(value);
      if (html(image.attributes.caption) !== "Harbour at sunrise" || html(nested.attributes.content) !== "Ships in two days.") {
        throw Error("Imported Image or Details content differed in the editor");
      }
      const actions = wp.data.dispatch("core/block-editor");
      const rich = (text) => wp.richText?.RichTextData?.fromHTMLString(text) ?? text;
      const frosted = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-image-text-behind");
      const plain = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-image-text-plain");
      const frostedHeading = frosted?.innerBlocks[1]?.innerBlocks.find(b => b.name === "core/heading");
      if (!frosted?.isValid || !plain?.isValid || !frostedHeading?.isValid ||
          !frosted.attributes.className?.includes("image-text-treatment-frosted") ||
          !plain.attributes.className?.includes("image-text-treatment-plain")) {
        throw Error("Photo overlay did not import as native editable text and image Groups");
      }
      actions.updateBlockAttributes(frostedHeading.clientId, { content: rich("Edited frosted composition title") });
      const pricing = store.getBlocks().find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-pricing-comparison");
      const table = pricing?.innerBlocks.find((b) => b.name === "core/table");
      const [monthly, yearly, shared] = table?.attributes.body ?? [];
      if (!pricing?.isValid || !table?.isValid || html(table.attributes.caption) !== "Compare fixture plans" ||
          monthly?.cells[0]?.scope !== "row" || yearly?.cells[0]?.scope !== "row" || shared?.cells[0]?.scope !== "row" ||
          html(yearly?.cells[1]?.content) !== "100 €" || html(shared?.cells[2]?.content) !== "Included") {
        throw Error("Imported pricing is not an editable native Table with both periods and a scoped feature row");
      }
      const rows = table.attributes.body.map((row, i) => i === 1 ?
        { ...row, cells: row.cells.map((cell, j) => j === 1 ? { ...cell, content: rich("110 €") } : cell) } : row);
      actions.updateBlockAttributes(table.clientId, { body: rows });
      const gallery = store.getBlocks().find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-gallery");
      const body = gallery?.innerBlocks[0];
      const nativeGallery = body?.innerBlocks[0];
      const [port, pier] = nativeGallery?.innerBlocks ?? [];
      if (!gallery?.isValid || !body?.isValid || !nativeGallery?.isValid || nativeGallery.name !== "core/gallery" ||
          !port?.isValid || !pier?.isValid || port.name !== "core/image" || pier.name !== "core/image" ||
          port.attributes.lightbox?.enabled !== true || pier.attributes.lightbox?.enabled !== true ||
          port.attributes.alt !== "Gallery port" || pier.attributes.alt !== "Gallery pier" ||
          html(port.attributes.caption) !== "Native gallery port caption" || html(pier.attributes.caption) !== "Native gallery pier caption") {
        throw Error("Native Gallery did not import two editable viewer-enabled Image blocks in order");
      }
      actions.updateBlockAttributes(pier.clientId, { caption: rich("Edited native gallery pier caption"), alt: "Edited gallery pier" });
      const dividers = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-dividers");
      const rule = dividers?.innerBlocks.find(b => b.name === "core/separator" && b.attributes.anchor === "fresh-double-rule");
      const fade = dividers?.innerBlocks.find(b => b.name === "core/separator" && b.attributes.anchor === "fresh-fade-rule");
      const label = dividers?.innerBlocks.find(b => b.name === "core/paragraph" && html(b.attributes.content) === "An authored divider caption");
      const spacer = dividers?.innerBlocks.find(b => b.name === "core/spacer");
      if (!dividers?.isValid || !rule?.isValid || !rule.attributes.className?.includes("divider-style-double") ||
          !fade?.isValid || !fade.attributes.className?.includes("divider-style-fade") ||
          !label?.isValid || !spacer?.isValid || spacer.attributes.height !== "36px") {
        throw Error("Divider fallback did not import native editable separator, caption and base spacer");
      }
      actions.updateBlockAttributes(label.clientId, { content: rich("Edited native divider caption") });
      const grid = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-grid-layout");
      const cells = grid?.innerBlocks ?? [];
      const [firstCell, secondCell] = cells.map(cell => cell.innerBlocks[0]);
      if (!grid?.isValid || grid.attributes.layout?.orientation !== "vertical" || cells.length !== 2 ||
          cells.some(cell => cell.name !== "core/group" || !cell.isValid || cell.innerBlocks.length !== 1) ||
          firstCell?.name !== "core/paragraph" || !firstCell.isValid || secondCell?.name !== "core/paragraph" || !secondCell.isValid ||
          html(firstCell.attributes.content) !== "First native grid cell body" || html(secondCell.attributes.content) !== "Second native grid cell body") {
        throw Error("Grid fallback did not produce a stack of native editable Groups");
      }
      actions.updateBlockAttributes(firstCell.clientId, { content: rich("Edited first native grid cell body") });
      const spanned = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-spanned-grid");
      const spans = spanned?.innerBlocks ?? [];
      if (!spanned?.isValid || spanned.attributes.layout?.orientation !== "vertical" || spans.length !== 3 ||
          spans.some((cell, i) => cell.name !== "core/group" || !cell.isValid || cell.innerBlocks.length !== 1 ||
            cell.innerBlocks[0].name !== "core/paragraph" || !cell.innerBlocks[0].isValid ||
            html(cell.innerBlocks[0].attributes.content) !== ["Spanned native lead", "Spanned native middle", "Spanned native tail"][i])) {
        throw Error("Grid-span fallback did not import exactly three native editable stacked Groups");
      }
      actions.updateBlockAttributes(spans[1].innerBlocks[0].clientId, { content: rich("Edited spanned native middle") });
      const nativeSteps=store.getBlocks().find(b=>b.name==="core/list" && b.attributes.anchor==="fresh-steps-list");
      const stepItems=nativeSteps?.innerBlocks ?? [];
      if(!nativeSteps?.isValid || !nativeSteps.attributes.ordered || !nativeSteps.attributes.reversed ||
         nativeSteps.attributes.start !== 9 || !nativeSteps.attributes.className?.includes("studiora-steps-circle") ||
         !nativeSteps.attributes.className?.includes("studiora-steps-horizontal") ||
         stepItems.length !== 3 || !stepItems.every(step=>step.name==="core/list-item" && step.isValid) ||
         !html(stepItems[1].attributes.content).includes("#fresh-steps-list")){
        throw Error("The styled steps must remain an editable native reversed ordered list");
      }
      actions.updateBlockAttributes(stepItems[2].clientId,{content:rich("Edited native step seven")});
      const description=store.getBlocks().find(b=>b.name==="core/group" && b.attributes.anchor==="fresh-description-list");
      const descriptionPairs=description?.innerBlocks ?? [];
      if(!description?.isValid || descriptionPairs.length!==2 ||
         descriptionPairs.some(pair=>pair.name!=="core/group" || !pair.isValid || pair.innerBlocks.length!==2 ||
           pair.innerBlocks.some(child=>child.name!=="core/paragraph" || !child.isValid)) ||
         html(descriptionPairs[0].innerBlocks[0].attributes.content)!=="<strong>Service hours</strong>" ||
         !html(descriptionPairs[0].innerBlocks[1].attributes.content).includes("#fresh-description-list")){
        throw Error("Description list does not use native editable pairs with preserved terms and link");
      }
      actions.updateBlockAttributes(descriptionPairs[1].innerBlocks[1].clientId,{content:rich("Edited response time")});
      const featRoot=store.getBlocks().find(b=>b.name==="core/list" && b.attributes.anchor==="fresh-feature-availability");
      const stateItems=featRoot?.innerBlocks ?? [];
      const expectedStates=["Included","Not included","Partly included"];
      const stateMarkers=["included","excluded","partial"];
      if(!featRoot?.isValid || stateItems.length!==3 || stateItems.some((b,i)=>!b.isValid || b.name!=="core/list-item" ||
           !html(b.attributes.content).startsWith("<strong>"+expectedStates[i]+"</strong>: ") ||
           !b.attributes.className?.includes("studiora-feature-state-"+stateMarkers[i])) ||
           !stateItems[1].innerBlocks[0]?.isValid || !stateItems[1].innerBlocks[0].innerBlocks[0]?.isValid ||
           !html(stateItems[1].attributes.content).includes("#fresh-feature-availability")){
        throw Error("Feature states are not still meaningful written labels in valid native list items");
      }
      actions.updateBlockAttributes(stateItems[2].clientId,{content:rich("<strong>Partly included</strong>: Edited historical backup")});
      const markRoot = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-per-item-markers");
      const [markFirst,markItem,markLast]=markRoot?.innerBlocks ?? [];
      const markedInner=markItem?.innerBlocks[0];
      if (!markRoot?.isValid || markRoot.innerBlocks.length !== 3 ||
          ![markFirst,markItem,markLast].every(b => b?.isValid && b.name === "core/list-item") ||
          !markItem.attributes.className?.split(" ").includes("studiora-item-marker-cross") ||
          [markFirst,markLast].some(b => b.attributes.className?.includes("studiora-item-marker-cross")) ||
          !markedInner?.isValid || markedInner.name !== "core/list" || !markedInner.innerBlocks[0]?.isValid ||
          html(markedInner.innerBlocks[0].attributes.content) !== "Native marked nested detail" ||
          !html(markItem.attributes.content).includes("#fresh-per-item-markers")) {
        throw Error("One marker must remain on one valid native List Item with its link and nested list");
      }
      actions.updateBlockAttributes(markLast.clientId, { content: rich("Edited native marked reporting") });
      const findFollow = blocks => {
        for (const b of blocks ?? []) {
          if (b.name === "core/group" && b.attributes.anchor === "fresh-follow-grid") return b;
          const child = findFollow(b.innerBlocks);
          if (child) return child;
        }
      };
      const followed = findFollow(store.getBlocks());
      const stacks = followed?.innerBlocks ?? [];
      if (!followed?.isValid || followed.attributes.layout?.orientation !== "vertical" || stacks.length !== 2 ||
          stacks.some((c,i) => c.name !== "core/group" || !c.isValid || c.innerBlocks.length !== 1 ||
            c.innerBlocks[0].name !== "core/paragraph" || !c.innerBlocks[0].isValid ||
            html(c.innerBlocks[0].attributes.content) !== ["Nested native title", "Nested native price"][i])) {
        throw Error("Nested parent-column layout did not import as a valid independent editable stack");
      }
      actions.updateBlockAttributes(stacks[1].innerBlocks[0].clientId, { content: rich("Edited nested native price") });
      const list = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-nested-list");
      const opticalList = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-optical-list");
      if (!opticalList?.isValid || !opticalList.attributes.className?.includes("studiora-marker-optical") ||
          opticalList.innerBlocks?.[0]?.name !== "core/list-item" || !opticalList.innerBlocks[0].isValid) {
        throw Error("Optical marker is not an ordinary native editable List");
      }
      const inlineList = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-inline-list");
      const [, secondInline] = inlineList?.innerBlocks ?? [];
      if (!inlineList?.isValid || inlineList.attributes.ordered || inlineList.innerBlocks.length !== 3 ||
          !inlineList.attributes.className?.includes("studiora-list-inline-slash") ||
          !secondInline?.isValid || html(secondInline.attributes.content) !== "Second inline WordPress item") {
        throw Error("Inline presentation did not preserve an editable native list and its styles.");
      }
      actions.updateBlockAttributes(secondInline.clientId, { content: rich("Edited inline WordPress item") });
      const pastedList = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-native-pasted-list");
      const [pastedFirst, pastedSecond] = pastedList?.innerBlocks ?? [];
      const pastedNested = pastedFirst?.innerBlocks[0];
      if (!pastedList?.isValid || pastedList.attributes.start !== 12 || !pastedList.attributes.reversed ||
          pastedList.attributes.type !== "upper-roman" || !pastedFirst?.isValid || !pastedSecond?.isValid ||
          !pastedNested?.isValid || html(pastedNested.innerBlocks[0]?.attributes.content) !== "Nested list entry" ||
          !html(pastedFirst.attributes.content).includes("https://example.com/about#detail") ||
          html(pastedSecond.attributes.content) !== "Beta native item") {
        throw Error("Pasted native list lost editable list shape, inline link or numbering.");
      }
      actions.updateBlockAttributes(pastedSecond.clientId, { content: rich("Edited Beta native item") });
      const allBlocks = store.getBlocks();
      const middleSelected = allBlocks[allBlocks.findIndex(b => b.attributes.anchor === "native-convert") + 1];
      actions.updateBlockAttributes(middleSelected.innerBlocks[0].clientId, { content: rich("<strong>Edited</strong> entry") });
      const balanced = store.getBlocks().find(b => b.name === "core/list" && b.attributes.anchor === "fresh-balanced-list");
      actions.updateBlockAttributes(balanced.innerBlocks[0].clientId, { content: rich("Edited first balanced native item") });
      const [listParent, listFollowing] = list?.innerBlocks ?? [];
      const childList = listParent?.innerBlocks[0];
      const [firstItem, secondItem] = childList?.innerBlocks ?? [];
      if (!list?.isValid || list.innerBlocks.length !== 2 ||
          listParent?.name !== "core/list-item" || !listParent.isValid || listParent.innerBlocks.length !== 1 ||
          listFollowing?.name !== "core/list-item" || !listFollowing.isValid ||
          childList?.name !== "core/list" || !childList.isValid || !childList.attributes.ordered ||
          childList.attributes.start !== 4 || !childList.attributes.reversed || childList.attributes.type !== "upper-roman" ||
          !firstItem?.isValid || !secondItem?.isValid || childList.innerBlocks.length !== 2 ||
          html(listParent.attributes.content).replace(/\n$/, "") !== "Parent native list item" ||
          html(listFollowing.attributes.content) !== "Following native list item" ||
          html(firstItem.attributes.content) !== "First nested native item" || html(secondItem.attributes.content) !== "Second nested native item") {
        throw Error("Nested List did not import as valid editable native blocks with intact numbering, order and text");
      }
      actions.updateBlockAttributes(firstItem.clientId, { content: rich("Edited first nested native item") });

      actions.updateBlockAttributes(image.clientId, { caption: rich("Harbour after sunset") });
      actions.updateBlockAttributes(nested.clientId, { content: rich("Ships in three days.") });
      actions.updateBlockAttributes(arrangedImage.clientId, { caption: rich("Edited composition caption") });
      const ruled = store.getBlocks().find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-column-separators");
      const ruledParagraph = ruled?.innerBlocks[1]?.innerBlocks[0];
      if (!ruled?.isValid || !ruled.attributes.className?.split(" ").includes("studiora-column-separators") ||
          ruled.innerBlocks.length !== 2 || !ruled.innerBlocks.every(b => b.name === "core/column" && b.isValid) ||
          ruledParagraph?.name !== "core/paragraph" || !ruledParagraph.isValid) {
        throw Error("Responsive separators did not keep editable native Columns");
      }
      actions.updateBlockAttributes(ruledParagraph.clientId, { content: rich("Edited second separator column") });
      const extended = store.getBlocks().find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-inserted-column");
      const extendedCells = extended?.innerBlocks ?? [];
      if (!extended?.isValid || extendedCells.length !== 3 ||
          !extendedCells.every((cell, index) => cell.name === "core/column" && cell.isValid &&
            cell.attributes.width === ["37.5%", "37.5%", "25%"][index]) ||
          extendedCells[1].innerBlocks.length !== 0 || extendedCells[2].innerBlocks[0]?.name !== "core/paragraph") {
        throw Error("Inserted empty native Column was not editable in source order with preserved widths");
      }
      actions.updateBlockAttributes(extendedCells[2].innerBlocks[0].clientId, { content: rich("Edited after empty native column") });
      const adjacent = store.getBlocks().find(b => b.name === "core/group" && b.attributes.anchor === "fresh-adjacent-row-stack");
      const [authoredRow, emptyRow] = adjacent?.innerBlocks ?? [];
      if (!adjacent?.isValid || adjacent.attributes.layout?.orientation !== "vertical" || adjacent.attributes.align !== "wide" ||
          adjacent.innerBlocks.length !== 2 || ![authoredRow, emptyRow].every(row =>
            row?.name === "core/columns" && row.isValid && row.innerBlocks.length === 2 &&
            row.innerBlocks.every(cell => cell.name === "core/column" && cell.isValid)) ||
          (authoredRow.attributes.anchor !== "fresh-adjacent-original-row" || authoredRow.attributes.align !== "wide") ||
          emptyRow.innerBlocks.some(cell => cell.innerBlocks.length) ||
          authoredRow.innerBlocks[0].innerBlocks[0]?.name !== "core/paragraph") {
        throw Error("Adjacent rows did not import as a native vertical Group with both editable Columns blocks");
      }
      actions.updateBlockAttributes(authoredRow.innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited left row content") });
      const resized = store.getBlocks().find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-resized-column-pair");
      const resizedCells = resized?.innerBlocks ?? [];
      if (!resized?.isValid || resizedCells.length !== 3 ||
          !resizedCells.every((cell, index) => cell.name === "core/column" && cell.isValid &&
            cell.attributes.width === ["25%", "46%", "29%"][index] && cell.innerBlocks[0]?.name === "core/paragraph")) {
        throw Error("Resized pair and its unchanged neighbour did not import as valid native Columns widths");
      }
      actions.updateBlockAttributes(resizedCells[1].innerBlocks[0].clientId, { content: rich("Edited first resized column") });
      const movedRows = ["fresh-moved-source", "fresh-moved-target"].map(anchor =>
        store.getBlocks().find(b => b.name === "core/columns" && b.attributes.anchor === anchor));
      if (!movedRows.every((row, rowIndex) => row?.isValid && row.innerBlocks.length === [2, 4][rowIndex] &&
        row.innerBlocks.every(cell => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["50%", "25%"][rowIndex] && cell.innerBlocks[0]?.name === "core/paragraph" &&
          cell.innerBlocks[0].isValid))) throw Error("Moved column rows were not native, editable and width-preserving");
      actions.updateBlockAttributes(movedRows[1].innerBlocks[1].innerBlocks[0].clientId, { content: rich("Edited moved native column copy") });
      const topLevel = store.getBlocks();
      const originalIndex = topLevel.findIndex(b => b.attributes.anchor === "fresh-duplicate-original");
      const duplicates = topLevel.slice(originalIndex, originalIndex + 3);
      if (originalIndex < 0 || duplicates.length !== 3 || !duplicates.every((row, i) =>
        row.name === "core/columns" && row.isValid &&
        (i === 0 || !row.attributes.anchor) && row.innerBlocks.length === 2 &&
        row.innerBlocks.every((cell, j) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["35%", "65%"][j] && (i === 1 ? cell.innerBlocks.length === 0 :
            cell.innerBlocks.length === 1 && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)))) {
        throw Error("Original, empty copy and full copy were not distinct editable native Columns");
      }
      actions.updateBlockAttributes(duplicates[2].innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited only the duplicated row") });
      const phoneRow = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-phone-keep");
      if (!phoneRow?.isValid || phoneRow.attributes.isStackedOnMobile !== false ||
        phoneRow.attributes.className?.includes("is-not-stacked-on-mobile") || phoneRow.innerBlocks.length !== 2 ||
        !phoneRow.innerBlocks.every((cell, i) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["35%", "65%"][i] && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("Keep did not preserve the native editable Columns option and titled content.");
      }
      actions.updateBlockAttributes(phoneRow.innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited first native phone column") });
      const pairs = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-phone-pairs");
      if (!pairs?.isValid || pairs.attributes.isStackedOnMobile === false ||
        !pairs.attributes.className?.includes("studiora-columns-pairs") ||
        !pairs.attributes.className?.includes("studiora-width-content") || pairs.innerBlocks.length !== 3 ||
        !pairs.innerBlocks.every((cell, i) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["25%", "50%", "25%"][i] && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("Two per row did not retain valid native Columns, stack fallback, and authored widths.");
      }
      actions.updateBlockAttributes(pairs.innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited first native pair") });
      const scroll = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-phone-scroll");
      if (!scroll?.isValid || scroll.attributes.isStackedOnMobile === false ||
        !scroll.attributes.className?.includes("studiora-columns-scroll") || scroll.innerBlocks.length !== 3 ||
        !scroll.innerBlocks.every((cell, i) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["25%", "50%", "25%"][i] && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("Phone Scroll did not retain valid native Columns and width attributes.");
      }
      actions.updateBlockAttributes(scroll.innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited first native scrolling card") });
      const convertedGrid = topLevel.find(b => b.name === "core/table" && b.attributes.anchor === "fresh-grid-converted-table");
      const [gridHead] = convertedGrid?.attributes.head ?? [];
      const [gridRow] = convertedGrid?.attributes.body ?? [];
      if (!convertedGrid?.isValid || convertedGrid.attributes.head.length !== 1 || convertedGrid.attributes.body.length !== 1 ||
          gridHead?.cells.length !== 2 || gridRow?.cells.length !== 2 ||
          html(gridHead.cells[0].content) !== "Term" || html(gridHead.cells[1].content) !== "<em>Meaning</em>" ||
          html(gridRow.cells[0].content) !== "Élan" || html(gridRow.cells[1].content) !== "Impulse") {
        throw Error("Converted grid did not retain a native editable table with its rich header, dimensions and reading order.");
      }
      actions.updateBlockAttributes(convertedGrid.clientId, {body: [{...gridRow, cells: [gridRow.cells[0],
        {...gridRow.cells[1], content: rich("Edited converted grid data")}]}]});
      const spreadsheet = topLevel.find(b => b.name === "core/table" && b.attributes.anchor === "fresh-spreadsheet-table");
      const [heading] = spreadsheet?.attributes.head ?? [];
      const [first, second] = spreadsheet?.attributes.body ?? [];
      if (!spreadsheet?.isValid || !heading || !first || !second ||
        spreadsheet.attributes.head.length !== 1 || spreadsheet.attributes.body.length !== 2 ||
        [heading, first, second].some(row => row.cells.length !== 2) ||
        html(heading.cells[0].content) !== "Spreadsheet item" || html(first.cells[0].content) !== "Joël" ||
        html(first.cells[1].content) !== "=SUM(A1:A2)" || html(second.cells[0].content) !== "&lt;b&gt;Literal&lt;/b&gt;") {
        throw Error("Spreadsheet import did not keep the native editable table header and plain text.");
      }
      const nextBody = [{ ...first, cells: [{ ...first.cells[0], content: rich("Edited native spreadsheet item") }, first.cells[1]] }, second];
      actions.updateBlockAttributes(spreadsheet.clientId, { body: nextBody });
      const copied = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-copied-widths");
      if (!copied?.isValid || copied.innerBlocks.length !== 3 ||
        !copied.innerBlocks.every((cell, i) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["25%", "25%", "50%"][i] && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("Copied widths did not retain native editable Columns.");
      }
      actions.updateBlockAttributes(copied.innerBlocks[1].innerBlocks[0].clientId, { content: rich("Edited copied width destination") });
      const distributed = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-distributed-widths");
      if (!distributed?.isValid || distributed.innerBlocks.length !== 3 ||
        !distributed.innerBlocks.every((cell, i) => cell.name === "core/column" && cell.isValid &&
          cell.attributes.width === ["37.5%", "37.5%", "25%"][i] && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("Distributed widths did not retain native editable Columns or the unselected width.");
      }
      actions.updateBlockAttributes(distributed.innerBlocks[0].innerBlocks[0].clientId, { content: rich("Edited first distributed native column") });
      const alignRow = topLevel.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-native-align-row");
      if (!alignRow?.isValid || alignRow.innerBlocks.length !== 3 || !alignRow.innerBlocks.every(cell =>
        cell.name === "core/column" && cell.isValid && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)) {
        throw Error("The alignment override did not retain valid native Columns");
      }
      actions.updateBlockAttributes(alignRow.innerBlocks[1].innerBlocks[0].clientId, { content: rich("Edited centred native column copy") });






      actions.updateBlockAttributes(arrangedTitle.clientId, { content: rich("Edited composition title") });
      actions.updateBlockAttributes(presetTitle.clientId, { content: rich("Edited native section title") });
      actions.updateBlockAttributes(answer.clientId, { content: rich("Edited native section answer.") });
      actions.updateBlockAttributes(formTitle.clientId, { content: rich("Edited native hero form") });
      actions.updateBlockAttributes(secondSlideTitle.clientId, { content: rich("Edited hero second feature") });
      await wp.data.dispatch("core/editor").savePost();
    });
    await open();
    await assertNativeBalancedEditorList("Edited first balanced native item");
    await assertSelectedNativeEditor("<strong>Edited</strong> entry");
    const result = await page.evaluate(() => {
      const blocks = wp.data.select("core/block-editor").getBlocks();
      const image = blocks.find((b) => b.name === "core/image" && b.attributes.alt === "Imported test asset");
      const details = blocks.find((b) => b.name === "core/details");
      const nested = details?.innerBlocks.find((b) => b.name === "core/paragraph");
      const section = blocks.find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-image-text"));
      const [media, copy] = section?.innerBlocks ?? [];
      const arrangedImage = media?.innerBlocks.find((b) => b.name === "core/image");
      const arrangedTitle = copy?.innerBlocks.find((b) => b.name === "core/heading");
      const preset = blocks.find((b) => b.name === "core/group" && b.attributes.className?.split(/\s+/).includes("studiora-section"));
      const [lead, content, extra] = preset?.innerBlocks ?? [];
      const presetTitle = lead?.innerBlocks.find((b) => b.name === "core/heading");
      const question = content?.innerBlocks.find((b) => b.name === "core/details");
      const answer = question?.innerBlocks.find((b) => b.name === "core/paragraph");
      const blocksForHero = blocks;
      const formHero = blocksForHero.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-hero-form");
      const sliderHero = blocksForHero.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-hero-slider");
      const formTitle = formHero?.innerBlocks[0]?.innerBlocks.find((b) => b.name === "core/heading");
      const form = formHero?.innerBlocks[1]?.innerBlocks.find((b) => b.name === "core/html");
      const slider = sliderHero?.innerBlocks[1]?.innerBlocks.find((b) => b.name === "core/group" && b.attributes.className?.includes("studiora-slideshow"));
      const slides = slider?.innerBlocks[0]?.innerBlocks;
      const secondSlideTitle = slides?.[1]?.innerBlocks.find((b) => b.name === "core/heading");
      // WordPress 7.2 keeps the imported Custom HTML fragment in the native
      // block's raw markup, not necessarily in its local editing attribute.
      const formMarkup = form ? wp.blocks.serialize([form]) : "";
      const validHero = Boolean(formHero?.isValid && sliderHero?.isValid && formTitle?.isValid && form?.isValid &&
        slider?.isValid && slides?.length === 2 && slides.every((b) => b.name === "core/group" && b.isValid) &&
        secondSlideTitle?.isValid && formMarkup.includes('data-name-label="Your full name"'));
      const validPreset = Boolean(preset?.isValid && lead?.isValid && content?.isValid &&
        presetTitle?.isValid && question?.isValid && answer?.isValid && extra?.isValid &&
        preset.attributes.className?.includes("section-frame-editorial"));
      const html = (value) => value?.toHTMLString?.() ?? String(value);
      return {
        valid: Boolean(image?.isValid && image.attributes.className?.split(/\s+/).includes("photo-label-blue") && details?.isValid && nested?.isValid &&
          section?.isValid && media?.isValid && copy?.isValid && arrangedImage?.isValid && arrangedTitle?.isValid && validPreset && validHero),
        caption: html(image?.attributes.caption), body: html(nested?.attributes.content),
        arrangedCaption: html(arrangedImage?.attributes.caption), arrangedTitle: html(arrangedTitle?.attributes.content),
        sectionTitle: html(presetTitle?.attributes.content), sectionAnswer: html(answer?.attributes.content), extra: html(extra?.attributes.content),
        heroTitle: html(formTitle?.attributes.content), slideTitle: html(secondSlideTitle?.attributes.content),
        nestedList: (() => {
          const list = blocks.find(b => b.name === "core/list" && b.attributes.anchor === "fresh-nested-list");
          const [parent, following] = list?.innerBlocks ?? [];
          const inner = parent?.innerBlocks[0];
          const [first, second] = inner?.innerBlocks ?? [];
          return { valid: Boolean(list?.isValid && parent?.isValid && following?.isValid && inner?.isValid && first?.isValid && second?.isValid &&
              list.innerBlocks.length === 2 && parent.innerBlocks.length === 1 && inner.innerBlocks.length === 2),
            // Gutenberg adds a single block-separator newline after the
            // parent's rich text on save; no other text or node is ignored.
            words: [html(parent?.attributes.content).replace(/\n$/, ""), ...[first, second, following].map(b => html(b?.attributes.content))],
            numbering: [inner?.attributes.ordered, inner?.attributes.start, inner?.attributes.reversed, inner?.attributes.type] };
        })(),
        duplicates: (() => {
          const index = blocks.findIndex(b => b.attributes.anchor === "fresh-duplicate-original");
          return blocks.slice(index, index + 3).map(row => ({
            valid: Boolean(row?.name === "core/columns" && row.isValid && row.innerBlocks.every(cell => cell.name === "core/column" && cell.isValid)),
            anchor: row.attributes.anchor ?? "",
            cells: row.innerBlocks.map(cell => [cell.attributes.width, html(cell.innerBlocks[0]?.attributes.content ?? "")]),
          }));
        })(),
        movedRows: ["fresh-moved-source", "fresh-moved-target"].map(anchor => {
          const row = blocks.find(b => b.name === "core/columns" && b.attributes.anchor === anchor);
          return { valid: Boolean(row?.isValid && row.innerBlocks.every(cell =>
            cell.name === "core/column" && cell.isValid && cell.innerBlocks[0]?.name === "core/paragraph" && cell.innerBlocks[0].isValid)),
            cells: (row?.innerBlocks ?? []).map(cell => [cell.attributes.width, html(cell.innerBlocks[0]?.attributes.content)]) };
        }),
        resizedPair: (() => {
          const row = blocks.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-resized-column-pair");
          const cells = row?.innerBlocks ?? [];
          return { valid: Boolean(row?.isValid && cells.length === 3 && cells.every(cell => cell.isValid && cell.name === "core/column")),
            widths: cells.map(cell => cell.attributes.width),
            copy: cells.map(cell => html(cell.innerBlocks[0]?.attributes.content)) };
        })(),
        addedRow: (() => {
          const stack = blocks.find(b => b.name === "core/group" && b.attributes.anchor === "fresh-adjacent-row-stack");
          const rows = stack?.innerBlocks ?? [];
          return {
            valid: Boolean(stack?.isValid && stack.attributes.layout?.orientation === "vertical" && stack.attributes.align === "wide" &&
              rows[0]?.attributes.align === "wide" && rows.length === 2 &&
              rows.every(row => row.isValid && row.name === "core/columns" && row.innerBlocks.length === 2 &&
                row.innerBlocks.every(cell => cell.isValid && cell.name === "core/column"))),
            anchors: rows.map(row => row.attributes.anchor ?? ""),
            contents: rows.map(row => row.innerBlocks.map(cell => cell.innerBlocks.map(child => html(child.attributes.content)))),
          };
        })(),
        addedColumn: (() => {
          const row = blocks.find(b => b.name === "core/columns" && b.attributes.anchor === "fresh-inserted-column");
          const cells = row?.innerBlocks ?? [];
          return { valid: Boolean(row?.isValid && cells.length === 3 && cells.every(cell => cell.isValid && cell.name === "core/column")),
            widths: cells.map(cell => cell.attributes.width), contents: cells.map(cell => cell.innerBlocks.map(child => html(child.attributes.content))) };
        })(),
        stepList: (() => {
          const steps=blocks.find(b=>b.name==="core/list" && b.attributes.anchor==="fresh-steps-list");
          const a=steps?.innerBlocks ?? [];
          return {valid:Boolean(steps?.isValid && steps.attributes.ordered && steps.attributes.reversed &&
            steps.attributes.start===9 && steps.attributes.className?.includes("studiora-steps-circle") &&
            steps.attributes.className?.includes("studiora-steps-horizontal") &&
            a.length===3 && a.every(b=>b.name==="core/list-item" && b.isValid) &&
            html(a[1]?.attributes.content).includes("#fresh-steps-list")), last:html(a[2]?.attributes.content)};
        })(),
        descriptions: (() => {
          const list=blocks.find(b=>b.name==="core/group" && b.attributes.anchor==="fresh-description-list");
          const [a,b]=list?.innerBlocks ?? [];
          return {valid:Boolean(list?.isValid && list.innerBlocks.length===2 && [a,b].every(pair=>pair?.isValid &&
               pair.name==="core/group" && pair.innerBlocks.length===2 && pair.innerBlocks.every(i=>i.isValid && i.name==="core/paragraph")) &&
               html(a.innerBlocks[1].attributes.content).includes("#fresh-description-list")),
            term:html(a?.innerBlocks[0]?.attributes.content), edited:html(b?.innerBlocks[1]?.attributes.content)};
        })(),
        featureStates: (() => {
          const list=blocks.find(b=>b.name==="core/list" && b.attributes.anchor==="fresh-feature-availability");
          const [a,b,c]=list?.innerBlocks ?? [];
          return {valid:Boolean(list?.isValid && list.innerBlocks.length===3 && [a,b,c].every(i=>i?.isValid) &&
            b.innerBlocks[0]?.isValid && b.innerBlocks[0].innerBlocks[0]?.isValid &&
            html(b.attributes.content).includes("#fresh-feature-availability")),
            // Gutenberg serializes one newline before the nested list in the second item.
            // Do not normalize other items or any whitespace within the authored labels.
            rendered:[html(a?.attributes.content), html(b?.attributes.content).replace(/\n$/, ""), html(c?.attributes.content)]
              .map(rendered=>rendered.replace(/<[^>]+>/g,"")), detail:html(b?.innerBlocks[0]?.innerBlocks[0]?.attributes.content)};
        })(),
        itemMarker: (() => {
          const list=blocks.find(b => b.name === "core/list" && b.attributes.anchor === "fresh-per-item-markers");
          const [a,b,c]=list?.innerBlocks ?? [];
          const inner=b?.innerBlocks[0], child=inner?.innerBlocks[0];
          return { valid:Boolean(list?.isValid && list.innerBlocks.length===3 && [a,b,c].every(n=>n?.isValid) &&
             b.attributes.className?.split(" ").includes("studiora-item-marker-cross") &&
             [a,c].every(n => !n.attributes.className?.includes("studiora-item-marker-cross")) &&
             inner?.isValid && child?.isValid && html(b.attributes.content).includes("#fresh-per-item-markers")),
            nested:html(child?.attributes.content),last:html(c?.attributes.content) };
        })(),
        followGrid: (() => {
          const findFollow = nodes => {
            for (const b of nodes ?? []) {
              if (b.name === "core/group" && b.attributes.anchor === "fresh-follow-grid") return b;
              const child = findFollow(b.innerBlocks);
              if (child) return child;
            }
          };
          const root = findFollow(blocks), cells=root?.innerBlocks ?? [];
          return { valid: Boolean(root?.isValid && root.attributes.layout?.orientation === "vertical" &&
            cells.length === 2 && cells.every(c => c.name === "core/group" && c.isValid &&
              c.innerBlocks.length === 1 && c.innerBlocks[0].name === "core/paragraph" && c.innerBlocks[0].isValid)),
            bodies: cells.map(c => html(c.innerBlocks[0]?.attributes.content)) };
        })(),
        spannedGrid: (() => {
          const stack = blocks.find(b => b.name === "core/group" && b.attributes.anchor === "fresh-spanned-grid");
          const cells = stack?.innerBlocks ?? [];
          return { valid: Boolean(stack?.isValid && stack.attributes.layout?.orientation === "vertical" &&
            cells.length === 3 && cells.every(cell => cell.name === "core/group" && cell.isValid &&
              cell.innerBlocks.length === 1 && cell.innerBlocks[0].name === "core/paragraph" && cell.innerBlocks[0].isValid)),
            bodies: cells.map(cell => html(cell.innerBlocks[0]?.attributes.content)) };
        })(),
        grid: (() => {
          const group = blocks.find(b => b.name === "core/group" && b.attributes.anchor === "fresh-grid-layout");
          const cells = group?.innerBlocks ?? [];
          return { valid: Boolean(group?.isValid && group.attributes.layout?.orientation === "vertical" && cells.length === 2 &&
            cells.every(cell => cell.name === "core/group" && cell.isValid && cell.innerBlocks[0]?.isValid)),
            bodies: cells.map(cell => html(cell.innerBlocks[0]?.attributes.content)) };
        })(),
        dividers: (() => {
          const group = blocks.find(b => b.name === "core/group" && b.attributes.anchor === "fresh-dividers");
          const rule = group?.innerBlocks.find(b => b.name === "core/separator" && b.attributes.anchor === "fresh-double-rule");
          const fade = group?.innerBlocks.find(b => b.name === "core/separator" && b.attributes.anchor === "fresh-fade-rule");
          const caption = group?.innerBlocks.find(b => b.name === "core/paragraph");
          return { valid: Boolean(group?.isValid && rule?.isValid && rule.attributes.className?.includes("divider-style-double") &&
            fade?.isValid && fade.attributes.className?.includes("divider-style-fade") && caption?.isValid),
            caption: html(caption?.attributes.content) };
        })(),
        inlineList: (() => {
          const b = blocks.find(item => item.name === "core/list" && item.attributes.anchor === "fresh-inline-list");
          return { valid: Boolean(b?.isValid && !b.attributes.ordered && b.attributes.className?.includes("studiora-list-inline-slash") &&
            b.innerBlocks.length === 3 && b.innerBlocks[1]?.isValid), text: html(b?.innerBlocks[1]?.attributes.content) };
        })(),
        pastedList: (() => {
          const b = blocks.find(item => item.name === "core/list" && item.attributes.anchor === "fresh-native-pasted-list");
          return { valid: Boolean(b?.isValid && b.attributes.type === "upper-roman" && b.attributes.start === 12 && b.attributes.reversed &&
            b.innerBlocks[0]?.innerBlocks[0]?.isValid && b.innerBlocks[1]?.isValid), text: html(b?.innerBlocks[1]?.attributes.content) };
        })(),
        balancedList: (() => {
          const b = blocks.find(item => item.name === "core/list" && item.attributes.anchor === "fresh-balanced-list");
          return { valid: Boolean(b?.isValid && b.attributes.ordered && b.attributes.reversed && b.attributes.start === 24 &&
            b.attributes.className?.includes("studiora-list-columns-2") && b.innerBlocks.length === 8 &&
            b.innerBlocks[4]?.innerBlocks[0]?.isValid), first: html(b?.innerBlocks[0]?.attributes.content) };
        })(),
        gallery: (() => {
          const group = blocks.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-gallery");
          const body = group?.innerBlocks[0];
          const nativeGallery = body?.innerBlocks[0];
          const [port, pier] = nativeGallery?.innerBlocks ?? [];
          return { valid: Boolean(group?.isValid && body?.isValid && nativeGallery?.isValid && nativeGallery.name === "core/gallery" &&
              port?.isValid && pier?.isValid && port.attributes.lightbox?.enabled && pier.attributes.lightbox?.enabled),
            captions: [html(port?.attributes.caption), html(pier?.attributes.caption)],
            alt: [port?.attributes.alt, pier?.attributes.alt] };
        })(),
        pricing: (() => {
          const group = blocks.find((b) => b.name === "core/group" && b.attributes.anchor === "fresh-pricing-comparison");
          const table = group?.innerBlocks.find((b) => b.name === "core/table");
          const [monthly, yearly, feature] = table?.attributes.body ?? [];
          return {
            valid: Boolean(group?.isValid && table?.isValid && feature?.cells[0]?.scope === "row"),
            monthly: html(monthly?.cells[1]?.content), yearly: html(yearly?.cells[1]?.content),
            feature: html(feature?.cells[0]?.content), included: html(feature?.cells[2]?.content),
          };
        })(),
      };
    });
    assert.deepEqual(result, {
      valid: true, caption: "Harbour after sunset", body: "Ships in three days.",
      arrangedCaption: "Edited composition caption", arrangedTitle: "Edited composition title",
      sectionTitle: "Edited native section title", sectionAnswer: "Edited native section answer.", extra: "Independent authored block.",
      heroTitle: "Edited native hero form", slideTitle: "Edited hero second feature",
      dividers: { valid: true, caption: "Edited native divider caption" },
      duplicates: duplicationExpected("Edited only the duplicated row").map((cells, i) => ({
        valid: true, anchor: i === 0 ? "fresh-duplicate-original" : "", cells,
      })),
      movedRows: movedRowsExpected("Edited moved native column copy").map(cells => ({ valid: true, cells })),
      resizedPair: { valid: true, widths: ["25%", "46%", "29%"], copy: ["Unchanged native neighbour", "Edited first resized column", "Second locally resized column"] },
      addedRow: { valid: true, anchors: ["fresh-adjacent-original-row", ""], contents: [[["Edited left row content"], ["Original right row content"]], [[], []]] },
      addedColumn: { valid: true, widths: ["37.5%", "37.5%", "25%"], contents: [["Before empty native column"], [], ["Edited after empty native column"]] },
      stepList: { valid:true, last:"Edited native step seven" },
      descriptions: { valid:true, term:"<strong>Service hours</strong>", edited:"Edited response time" },
      featureStates: { valid:true, rendered:["Included: Priority support","Not included: Express delivery details","Partly included: Edited historical backup"], detail:"Separate native detail" },
      itemMarker: { valid: true, nested: "Native marked nested detail", last: "Edited native marked reporting" },
      followGrid: { valid: true, bodies: ["Nested native title", "Edited nested native price"] },
      spannedGrid: { valid: true, bodies: ["Spanned native lead", "Edited spanned native middle", "Spanned native tail"] },
      grid: { valid: true, bodies: ["Edited first native grid cell body", "Second native grid cell body"] },
      nestedList: { valid: true, words: ["Parent native list item", "Edited first nested native item", "Second nested native item", "Following native list item"],
        numbering: [true, 4, true, "upper-roman"] },
      inlineList: { valid: true, text: "Edited inline WordPress item" },
      pastedList: { valid: true, text: "Edited Beta native item" },
      balancedList: { valid: true, first: "Edited first balanced native item" },
      gallery: { valid: true, captions: ["Native gallery port caption", "Edited native gallery pier caption"], alt: ["Gallery port", "Edited gallery pier"] },
      pricing: { valid: true, monthly: "10 €", yearly: "110 €", feature: "Shared fixture storage", included: "Included" },
    });
    await visitor.reload();
    await assertBillingChoice("110 €");
    await assertNativeGalleryViewer("Edited gallery pier");
    await assertPhotoLabel("Harbour after sunset");
    console.log("Stock WordPress kept native Gallery keyboard navigation and focus after Image edits, save, and reopen.");
    console.log("Stock WordPress kept keyboard billing choices, both scriptless and printed periods, and the changed native Table price after editor save and reopen.");
    await assertMarkerAppearance();
    await assertBehindTreatments();
    await assertOpticalMarker();
    await assertNativeColumnSeparators("Edited second separator column");
    await assertInsertedColumn("Edited after empty native column");
    await assertAdjacentRows("Edited left row content");
    await assertResizedPair("Edited first resized column");
    await assertMovedRows("Edited moved native column copy");
    await assertDuplicatedRows("Edited only the duplicated row");
    await assertNativeColumnAlignment("Edited centred native column copy");
    await assertNativePhoneKeep("Edited first native phone column");
    await assertNativePhonePairs("Edited first native pair");
    await assertNativePhoneScroll("Edited first native scrolling card");
    await assertDistributedWidths("Edited first distributed native column");
    await assertConvertedGridTable("Edited converted grid data");
    console.log("Stock WordPress kept the converted grid's native table header, order and rich text before and after editor save.");
    await assertSpreadsheetTable("Edited native spreadsheet item");
    await assertBalancedList("Edited first balanced native item");
    await assertPastedNativeList("Edited Beta native item");
    await assertSelectedNativeList("Edited entry");
    console.log("Stock WordPress kept a converted range in three editable lists with their numbering, link and neighbouring content before and after editor save.");
    await assertInlineList("Edited inline WordPress item");
    console.log("Stock WordPress kept native inline list markup, separators and its link before and after editor save.");
    console.log("Stock WordPress kept the pasted native list's nesting, link, inline emphasis and numbering before and after editor save.");
    console.log("Stock WordPress kept balanced native list columns, numbering and nested content before and after editor save.");
    console.log("Stock WordPress kept the pasted native spreadsheet table header and plain text before and after editor save.");
    await assertCopiedWidths("Edited copied width destination");
    console.log("Stock WordPress kept an exact copied width and the explicitly balanced column before and after save.");
    console.log("Stock WordPress kept distributed native widths and the unselected column before and after save.");
    console.log("Stock WordPress kept keyboard-scrolling phone columns and native desktop widths before and after save.");
    console.log("Stock WordPress kept an odd phone row in pairs and its native desktop widths before and after save.");
    console.log("Stock WordPress kept an opted-in phone row beside its sibling and the default row stacked before and after save.");
    console.log("Stock WordPress kept a centred column override, sibling alignment and mobile reset before and after save.");
    console.log("Stock WordPress kept a full row copy, an empty duplicate and the original native row widths before and after save.");
    console.log("Stock WordPress kept the moved native column, both rows and authored widths before and after save.");
    console.log("Stock WordPress kept the resized native column pair and the unchanged neighbouring width before and after save.");
    console.log("Stock WordPress kept the adjacent rows in one native vertical Group, with the original anchor, wide width and two empty cells, before and after save.");
    console.log("Stock WordPress kept the inserted empty native Column, its neighbours and their widths before and after save.");
    await assertNativeFadeRule();
    await assertStackedGridSpacing("Edited first native grid cell body");
    await assertSpannedGridFallback("Edited spanned native middle");
    await assertFollowGridFallback("Edited nested native price");
    await assertOneItemMarker("Edited native marked reporting");
    await assertNativeFeatureStates("Edited historical backup");
    await assertNativeDescriptions("Edited response time");
    await assertNativeSteps("Edited native step seven");
    console.log("Stock WordPress kept styled steps as a reversed editable native list before and after editor save.");
    console.log("Stock WordPress kept each description as a native editable term/explanation pair through save.");
    console.log("Stock WordPress kept readable availability, native nesting and the article edit before and after editor save.");
    console.log("Stock WordPress kept one native list-item marker with its link and nesting before and after editor save.");
    console.log("Stock WordPress kept the nested grid as an editable independent stack before and after editor save.");
    console.log("Stock WordPress kept exactly three editable grid-span Groups, reading order and 18px stacking before and after editor save.");
    console.log("Stock WordPress kept the authored vertical grid gap in editable stacked Groups before and after save.");
    console.log("Stock WordPress kept the authored fading-divider thickness before and after editable save.");
    console.log("Stock WordPress kept native column separators across desktop and stacked layout before and after editable save.");
    console.log("Stock WordPress kept the centred decorative chevron and native nested numbering before and after editor save.");
    console.log("Stock WordPress styled native list markers without recolouring text before and after editor save.");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
