const assert = require('node:assert/strict');
const {chromium} = require(process.argv[2]);
(async () => {
 const browser = await chromium.launch({executablePath:process.argv[3]});
 try {
 const page = await browser.newPage({viewport:{width:620,height:500}});
 await page.setContent(`
 <style>
 body{font:20px/32px Arial;color:#202b35}
 ul,ol{inline-size:220px;margin-inline:20px;padding-inline-start:30px}
 li{padding-inline-start:10px}
 .baseline > li::marker{font-size:1.25em;color:#435feb}
 .baseline.native-test > li::marker{vertical-align:top;transform:translateY(8px);position:relative;top:8px}
 @media screen and (forced-colors: none) {
 @supports (height: 1lh) {
 ul.optical > li {position:relative}
 ul.optical > li::marker {color:transparent}
 ul.optical > li::before {
  content:"";position:absolute;box-sizing:border-box;background:#435feb;
  inline-size:14px;block-size:14px;inset-inline-start:-16px;
  inset-block-start:calc((1lh - 14px) / 2);
  clip-path:polygon(0 44%,60% 44%,47% 25%,59% 17%,100% 50%,59% 83%,47% 75%,60% 56%,0 56%);
  pointer-events:none
 }
 ul.optical:dir(rtl) > li::before{transform:scaleX(-1)}
 }}
 </style>
 <ul class="baseline"><li>Multiple lines that wrap to test first-line alignment.</li></ul>
 <ul class="optical" id="custom"><li>Decorative arrow with an ordinary list item in several lines<ul><li>Default nested bullet</li></ul></li></ul>
 <ol id="numbers" start="7" reversed type="I"><li>Ordered first</li><li>Ordered second</li></ol>
 `);
 const n=page.locator('.baseline'); const a=await n.screenshot(); await n.evaluate(el=>el.classList.add('native-test')); const b=await n.screenshot(); assert.ok(a.equals(b),'changes to CSS ::marker position must not silently be reported as visual alignment');
 const measure=()=>page.locator('#custom > li').evaluate(el=>{const p=getComputedStyle(el,'::before');return {blockStart:p.insetBlockStart,inlineStart:p.insetInlineStart,w:p.width,line:getComputedStyle(el).lineHeight,display:getComputedStyle(el).display,marker:getComputedStyle(el,'::marker').color,nested:getComputedStyle(el.querySelector('ul > li'),'::marker').color,nodelist:el.closest('ul').getBoundingClientRect().width}});
 const ltr=await measure(); assert.deepEqual([ltr.blockStart,ltr.w,ltr.line,ltr.display],["9px","14px","32px","list-item"]); assert.notEqual(ltr.nested,ltr.marker);
 await page.locator('#custom').evaluate(el=>el.dir='rtl');
 const rtl=await measure(); assert.equal(rtl.blockStart,ltr.blockStart); assert.equal(rtl.inlineStart,ltr.inlineStart); assert.equal(await page.locator('#custom > li').evaluate(el=>getComputedStyle(el,'::before').transform),'matrix(-1, 0, 0, 1, 0, 0)');
 const cdp=await page.context().newCDPSession(page); const ax=(await cdp.send('Accessibility.getFullAXTree')).nodes.filter(x=>!x.ignored);
 assert.equal(ax.filter(x=>x.role?.value==='list').length,4); assert.equal(ax.filter(x=>x.role?.value==='listitem').length,5);
 assert.equal(await page.locator('#numbers').getAttribute('start'),'7'); assert.equal(await page.locator('#numbers').getAttribute('type'),'I'); assert.equal(await page.locator('#numbers').evaluate(el=>el.reversed),true);
 await page.emulateMedia({forcedColors:'active'});
 assert.equal(await page.locator('#custom > li').evaluate(el=>getComputedStyle(el,'::before').content),'none');
 assert.notEqual((await measure()).marker,ltr.marker);
 await page.emulateMedia({forcedColors:'none'});
 await page.emulateMedia({media:'print'});
 assert.equal(await page.locator('#custom > li').evaluate(el=>getComputedStyle(el,'::before').content),'none');
 assert.notEqual((await measure()).nested,ltr.marker); assert.notEqual((await measure()).marker,ltr.marker);
 console.log(JSON.stringify({nativePositionRulesChangePixels:false,ltr,rtl,lists:4,items:5,nativeOrderedAttributes:true,screenOnlyNativePrintFallback:true}));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
