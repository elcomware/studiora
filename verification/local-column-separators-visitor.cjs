const {chromium}=require(process.env.STUDIORA_PLAYWRIGHT_PATH), {pathToFileURL}=require("node:url"), assert=require("node:assert/strict");
(async()=>{
 const base=new URL(process.argv[2]); assert.equal(base.hostname,"127.0.0.1");
 const browser=await chromium.launch({executablePath:process.env.STUDIORA_CANDIDATE_CHROMIUM});
 try{
 const c=await browser.newContext({javaScriptEnabled:false,viewport:{width:1440,height:900}});
 await c.addCookies([{name:"playground_auto_login_already_happened",value:"1",url:base.href}]);
 const page=await c.newPage();
 for(const [label,url] of [["actual WordPress Playground",base.href],["actual scriptless HTML export",pathToFileURL(process.argv[3]).href]]){
  await page.goto(url);
  assert.equal(await page.locator("#wpadminbar").count(),0);
  const row=page.locator("#fresh-column-separators"); await row.waitFor();
  for(const dir of ["ltr","rtl"]){
   await row.evaluate((el,v)=>el.dir=v,dir);
   for(const width of [390,781,782,1440]){
    await page.setViewportSize({width,height:900});
    const got=await row.evaluate(el=>{
     const first=el.children[0], second=el.children[1], a=getComputedStyle(first), b=getComputedStyle(second);
     const p=first.getBoundingClientRect(), q=second.getBoundingClientRect();
     return [a.borderInlineStartWidth,a.borderBlockStartWidth,b.borderInlineStartWidth,b.borderBlockStartWidth,
      q.top > p.bottom-1,b.borderLeftWidth,b.borderRightWidth,second.textContent.trim()];
    });
    const phone=width<782;
    assert.deepEqual(got,["0px","0px",phone?"0px":"1px",phone?"1px":"0px",phone,
      !phone&&dir==="ltr"?"1px":"0px",!phone&&dir==="rtl"?"1px":"0px","Second separator column"],[label,dir,width].join(" "));
   }
  }
  console.log(label+": 8 LTR/RTL width cases passed; decoration appears only between columns.");
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
