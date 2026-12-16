const { chromium } = require(process.env.STUDIORA_PLAYWRIGHT_PATH);
const assert = require("node:assert/strict");
(async()=>{
 const base=new URL(process.argv[2]); assert.equal(base.hostname,"127.0.0.1");
 const browser=await chromium.launch({executablePath:process.env.STUDIORA_CANDIDATE_CHROMIUM});
 try{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:1440,height:900}});
 await c.addCookies([{name:"playground_auto_login_already_happened",value:"1",url:base.href}]);
 const p=await c.newPage(); await p.goto(base.href);
 const sec=p.locator("#measure-probe"); await sec.waitFor({timeout:8000});
 assert.equal(await p.locator("#wpadminbar").count(),0);
 const view=await sec.evaluate(e=>{
  const copy=e.querySelector(".studiora-image-text-copy"), media=e.querySelector(".studiora-image-text-media");
  if(!copy||!media)throw Error("native block grouping absent");
  const items=[];
  for(const dir of ["ltr","rtl"]){
   for(const width of [457,480,620,390]){
    e.dir=dir; e.style.inlineSize=width+"px";
    const actual=e.getBoundingClientRect(), box=copy.getBoundingClientRect(), m=media.getBoundingClientRect(), css=getComputedStyle(copy);
    items.push({dir,width,actualWidth:actual.width,measure:box.width-parseFloat(css.paddingInlineStart)-parseFloat(css.paddingInlineEnd),
                pads:css.paddingInlineStart,inside:box.left >= actual.left-1 && box.right <= actual.right+1, stack:box.top>=m.bottom-1});
   }
  }
  return items;
 });
 for(const x of view){
  assert.ok(Math.abs(x.actualWidth-x.width)<1, JSON.stringify(x));
  assert.ok(x.inside, JSON.stringify(x));
  if(x.width===390){assert.equal(x.pads,"0px");assert.equal(x.stack,true);}
  else {assert.ok(x.measure>=255.8,JSON.stringify(x));assert.equal(x.pads,"20px");}
 }
 console.log("Actual Node WordPress Playground retained overlap copy measure and stacked correctly in both directions",view);
 } finally { await browser.close(); }
})().catch(e=>{console.error(e); process.exitCode=1;});
