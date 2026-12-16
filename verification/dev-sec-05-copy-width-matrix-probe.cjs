const {chromium}=require(process.argv[2]);
const fs=require('node:fs');
const assert=require('node:assert/strict');
const raw=fs.readFileSync(process.argv[4],'utf8');
const css=raw.match(/const imageTextCSS = `([\s\S]*)`\s*$/)[1];
(async()=>{
 const b=await chromium.launch({executablePath:process.argv[3]});
 try {
 const p=await b.newPage();
 const checks=[];
 for(const viewport of [390,781,782,1024,1440]){
  await p.setViewportSize({width:viewport,height:850});
  await p.setContent('<style>body{margin:0}html{font:16px/24px monospace}p{margin:0} .photo{height:144px;background:#ccc} '+css+'</style><main></main>');
  const measured=await p.evaluate(({viewport}) => {
   const results=[];
   for(const width of [280,390,455,456,457,460,480,620,780,1040].filter(n=>n<=viewport))
    for(const dir of ['ltr','rtl']) for(const mode of ['left','right','overlap','wrap'])
     for(const share of [30,40,50,60,70,57]){
      const container=document.querySelector('main');
      container.innerHTML='<section class="studiora-image-text image-text-'+mode+'" dir="'+dir+'" style="width:'+width+'px;--studiora-image-share:'+share+'%;--studiora-image-share-fraction:'+share/100+'"><div class="studiora-image-text-media"><div class="photo"></div></div><div class="studiora-image-text-copy"><p>'+('Short readable words stay on the page. '.repeat(28))+'</p></div></section>';
      const el=container.firstElementChild, media=el.firstElementChild,copy=el.lastElementChild,para=copy.firstElementChild;
      const m=media.getBoundingClientRect(),c=copy.getBoundingClientRect(),g=el.getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(para);
      const lines=[...range.getClientRects()].filter(x=>x.height>1&&x.width>20);
      results.push({viewport,width,dir,mode,share,copyWidth:c.width,mediaWidth:m.width,sameRow:Math.abs(c.y-m.y)<3, lineOutside:lines.some(x=>x.left<g.left-1||x.right>g.right+1), anyOverflow:el.scrollWidth>g.width+1,narrowestEarly:Math.min(...lines.slice(0,3).map(x=>x.width))});
     }
    return results;
  },{viewport});
  checks.push(...measured);
 }
 const outside=checks.filter(l=>l.lineOutside||l.anyOverflow);
 const narrow=checks.filter(l=>l.viewport>=782&&l.width>456&&l.mode!=='wrap'&&l.copyWidth<256-1);
 const tightWrap=checks.filter(l=>l.viewport>=782&&l.width>456&&l.mode==='wrap'&&l.width-l.mediaWidth-24<255);
 const fact=checks.filter(l=>l.viewport===1440&&[457,460,480].includes(l.width)&&l.dir==='ltr'&&l.mode==='overlap'&&l.share===70);
 console.log(JSON.stringify({tested:checks.length,outside:outside.slice(0,10),narrow:narrow.slice(0,10),tightWrap:tightWrap.slice(0,12),fact},null,2));
 assert.equal(outside.length,0);
 assert.equal(narrow.length,0);
 assert.equal(tightWrap.length,0);
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
