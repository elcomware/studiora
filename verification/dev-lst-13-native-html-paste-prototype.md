# DEV-LST-13: bounded native HTML clipboard feasibility

Separate companion to the plain list prototype 2fafa0479bfbf6ca1d51546a9fc61b39ed34d64f. Actual Chromium158 and WebKit27.2 each 11 cases, zero network requests with synthetic clipboard markup; red stub first returned unsupported. This is a staged exploratory implementation for tests, NOT product code or a clipboard request to a real Word/Google account.

Accept exactly one native outer UL/OL and up to six nesting levels with a bounded detached inert template. Preserve semantically marked emphasis/links, supported numbering type, start/reversal, text and nested list structure; no external styles, scripts, embeds, attributes, media tracking or URL autoload. Refuse shapes the adapter cannot preserve, including extra paragraphs outside, split content after a nested list, untrusted URL, advanced element or per-item override. Nonsemantic spans flatten; safe links are re-encoded rather than copying imported HTML. The fixture with Google-Docs-like wrappers is a synthetic shape, not certification that every version of Google Docs exports that markup. Microsoft Word uses paragraph lists without UL/OL in some pastes; still open. If a safe plain fallback loses rich source formatting, label it and let the author choose; do not silently change a normal paste.

Next integration should use explicit clipboard choice/preview single Undo, typed document nodes, existing strict cross-language inline validation and existing CSS marker presets; do not adopt detached nodes into the live editor. Import/export parity, actual native WordPress editor, original clipboard event, UI/insertion guards, and tests with real permitted source documents remain open. No product change or release.

## native-list.js
```js
function readNativeList(doc, raw) {
  const no = reason => ({ok:false, reason});
  const demand = (truth, reason) => { if (!truth) throw reason; };
  const encoder = new TextEncoder();
  if (raw.length > 65536 || encoder.encode(raw).length > 65536) return no('bytes');
  if (raw.includes('\0')) return no('structure');
  const holder = doc.createElement('template'); // Keep all foreign nodes inert. Never adopt them.
  holder.innerHTML = raw;
  const name = n => n?.nodeType === 1 ? n.localName : '';
  const isList = n => ['ol','ul'].includes(name(n));
  const meaningful = n => [...n.childNodes].filter(c => c.nodeType === 1 || (c.nodeType === 3 && c.textContent.trim()));
  const escape = v => v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tagMap = {b:'strong',strong:'strong',i:'em',em:'em',code:'code',u:'u',s:'s',del:'s',strike:'s',sub:'sub',sup:'sup',mark:'mark'};
  const numbers = {'1':'decimal',a:'lower-alpha',A:'upper-alpha',i:'lower-roman',I:'upper-roman'};
  const okURL = h => /^(?:https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(h) && !/[\u0000-\u0020\u007f\\]/.test(h);
  let itemCount=0;
  const inline = (node, depth=0, inLink=false) => {
    demand(depth<=24,'inline');
    if(node.nodeType===8) return ['',''];
    if(node.nodeType===3){const t=node.textContent.replaceAll('\u00a0',' ');return [t,escape(t)];}
    const t=name(node);
    if(t==='br')return ['\n','<br>'];
    demand(t==='span'||t==='a'||Object.hasOwn(tagMap,t),'inline');
    const href=t==='a'?(node.getAttribute('href')??'').trim():'';
    demand(t!=='a'||(!inLink&&okURL(href)),'inline');
    const parts=[...node.childNodes].map(n=>inline(n,depth+1,inLink||t==='a'));
    const plain=parts.map(x=>x[0]).join(''), marked=parts.map(x=>x[1]).join('');
    if(t==='span'||!plain)return [plain,marked];
    if(t==='a')return [plain,`<a href="${escape(href)}">${marked}</a>`];
    const mapped=tagMap[t];
    return [plain,`<${mapped}>${marked}</${mapped}>`];
  };
  const parse = (node, depth=1) => {
    demand(depth<=6,'depth');
    const children=meaningful(node);
    demand(children.length&&children.every(c=>name(c)==='li'),'structure');
    const ordered=name(node)==='ol';
    const start=node.getAttribute('start'), reversed=node.hasAttribute('reversed'), type=node.getAttribute('type');
    demand(ordered||(start===null&&!reversed&&type===null),'numbering');
    demand(start===null||/^[1-9][0-9]{0,5}$/.test(start),'numbering');
    demand(type===null||Object.hasOwn(numbers,type),'numbering');
    const list={ordered,items:[]};
    if(ordered){if(start||reversed)list.start=start?Number(start):children.length;if(reversed)list.reversed=true;if(type)list.numberStyle=numbers[type];}
    for(const li of children){
      demand(++itemCount<=200,'count'); demand(!li.hasAttribute('value'),'numbering');
      const ch=[...li.childNodes];
      const sub=meaningful(li).find(isList);
      demand(!sub||meaningful(li).at(-1)===sub,'structure');
      const chunks=ch.filter(n=>n!==sub).map(n=>inline(n));
      const rawText=chunks.map(p=>p[0]).join(''), rich=chunks.map(p=>p[1]).join('');
      demand(rawText.trim().length>0,'structure');
      demand(encoder.encode(rawText).length<=4096&&encoder.encode(rich).length<=8192,'item');
      const item={text:rawText};
      if(rich!==escape(rawText))item.rich=rich;
      if(sub)item.sublist=parse(sub,depth+1);
      list.items.push(item);
    }
    return list;
  };
  try {
    let nodes=meaningful(holder.content);
    for(let i=0;i<12&&nodes.length===1&&['div','span','b'].includes(name(nodes[0]));i++) nodes=meaningful(nodes[0]);
    demand(nodes.length===1&&isList(nodes[0]),'structure');
    return {ok:true,list:parse(nodes[0]),itemCount};
  } catch(reason) {
    if(typeof reason!=='string')throw reason;
    return no(reason);
  }
}

```

## native-list.web.cjs (local probe)
```js
const {chromium,webkit}=require('/tmp/st0727/list/frontend/node_modules/playwright');
const fs=require('node:fs'), assert=require('node:assert/strict');
const source=fs.readFileSync('/tmp/st0757/list-paste/native-list.js','utf8');
const cases=[
 ['wrapped authored structure','<div><ol start="12" reversed type="I"><li><b>Alpha</b> <a href="#about">About &amp; more</a><ul><li>Nested</li></ul></li><li>Beta</li></ol></div>',
  {ok:true,itemCount:3,list:{ordered:true,start:12,reversed:true,numberStyle:'upper-roman',items:[{text:'Alpha About & more',rich:'<strong>Alpha</strong> <a href="#about">About &amp; more</a>',sublist:{ordered:false,items:[{text:'Nested'}]}},{text:'Beta'}]}}],
 ['implicit reversed start','<ol reversed><li>Two</li><li>One</li></ol>',{ok:true,itemCount:2,list:{ordered:true,start:2,reversed:true,items:[{text:'Two'},{text:'One'}]}}],
 ['ignores style and event attributes, preserves allowed semantic pieces','<b id="docs-internal-guid-example"><ul class="kix"><li><span style="color:red" onmouseover="void 0"><em>Résumé</em></span><br>écoles</li></ul></b>',
  {ok:true,itemCount:1,list:{ordered:false,items:[{text:'Résumé\nécoles',rich:'<em>Résumé</em><br>écoles'}]}}],
 ['refuses content outside the list','<p>Intro</p><ul><li>One</li></ul>',{ok:false,reason:'structure'}],
 ['refuses layouts it would flatten','<ul><li>First<ul><li>X</li></ul>later content</li></ul>',{ok:false,reason:'structure'}],
 ['refuses item number overrides','<ol><li value="30">One</li></ol>',{ok:false,reason:'numbering'}],
 ['refuses out-of-range starts','<ol start="1000000"><li>One</li></ol>',{ok:false,reason:'numbering'}],
 ['refuses unsafe URLs without following them','<ul><li><a href="javascript:void(0)">X</a></li></ul>',{ok:false,reason:'inline'}],
 ['refuses active or fetchable elements in inert clipboard markup','<ul><li>Hello<img src="https://example.invalid/paste-probe" alt="Picture"></li></ul>',{ok:false,reason:'inline'}],
 ['refuses multiple root lists','<ul><li>One</li></ul><ul><li>Two</li></ul>',{ok:false,reason:'structure'}],
 ['refuses seven levels','<ul><li>N'.repeat(7)+'</li></ul>'.repeat(7),{ok:false,reason:'depth'}],
];
(async()=>{
 for(const [name,engine,options] of [['Chromium',chromium,{executablePath:'/tmp/st0727/tools/chromium'}],['WebKit',webkit,{}]]) {
  const browser=await engine.launch(options);
  try{
   const p=await browser.newPage();const requests=[];
   p.on('request',r=>requests.push(r.url()));
   await p.addScriptTag({content:source});
   for(const [label,raw,expected] of cases)assert.deepEqual(await p.evaluate(raw=>readNativeList(document,raw),raw),expected,label);
   assert.deepEqual(requests,[]);
   console.log(name+' '+browser.version()+': '+cases.length+' isolated native HTML clipboard cases, 0 network requests');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1});

```
