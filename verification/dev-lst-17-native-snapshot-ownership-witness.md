# Native WordPress collection snapshot ownership witness

18 Dec 2026. Separate, disposable stock WordPress 7.2 / PHP 8.4.28, Node 24.24.0, pinned Playground CLI 3.1.68 / Playwright Core 1.59.1 / packaged Chromium 158.0.8127.0. Exact Studiora main remains `3c29b431741c9a6492ced0a3c80b2380ec8c3227`; no product edits, installer, release, actual site, or mutating apply.

The fixture seeds one **ordinary registered native List and List Item** with a fictional marker and a separate human paragraph via the native WordPress post API. The JSON case name “untouched-imported-shape” refers to its synthetically seeded import-like markup, not WXR import in this experiment. [Separate actual WXR routing evidence](dev-lst-17-installed-readonly-preflight-witness.md) remains the authority for external identity/permalink behavior.

- Opened the actual stock editor, confirmed the registered `core/list` was valid and used native editor store operations and its real post-save command for three independent changes: unrelated paragraph, list label, duplicate list. Each reload retrieved actual persisted REST `content.raw` anew. Marker alone wrongly approved the edited and duplicated cases, red. Exact scoped parser-tree comparison kept the pristine and only-sibling edits eligible, rejected the human list edit as changed, and rejected two markers as ambiguous, green.
- All four comparisons left raw persisted bytes unchanged and issued no captured page REST writes while comparing. Three real writes were the deliberately simulated human editor saves. Separate read-only core PHP `parse_blocks` on the actual saved snapshots agreed for all four, also rejected one removed marker and one relocated into a Group, and recorded zero non-read SQL statements during comparison. Both parsers sort associative keys only; the checks still compare all content, attributes and nested block sequence. This is intentionally conservative: an unfamiliar editor normalization may refuse to match rather than overwrite a person's work.
- Not a security signature or replacement permission. Future code must separately bind exact site/locale, imported page identity and manifest membership, and must not infer authorship from a marker alone. A missing or duplicated marker never creates a list, persists output, or picks a candidate. Read-only receipt only.

## Next product slice

Build one bounded **read-only optional WordPress installation report**, not an updater. It can be export-time Go/PHP without adding Studio startup JS. Only include the report when a compatible published-pages selection exists and all records are explicit project-scoped IDs; do not silently re-enable collection output on CMS targets or change unrelated page content. Reuse the existing portable locale identity contract where it exists; do not guess default/monolingual language or reuse slugs. Define deliberate mono-language behavior separately rather than importing guessed routes. Validate manifest identity, duplicate/missing records and collection limits before emitting anything. In actual fresh WordPress plus configured Polylang, verify WXR, expected identity and language, current route, no DB/content writes, structured preview statuses and actionable failure. Keep WooCommerce/Drupal as explicit omissions; no implicit parity or auto-apply. Any later apply needs a separate specification and exact unchanged snapshot guards, including refusing author edits and duplicates.

## Reproduction archive

Use the fixture files and `run.sh` below under the documented scratch base. Install the three pinned Node packages into `tool` with a temporary HOME/npm cache. Run once without `tool/guard.mjs` (expected red), then restore it and rerun on a fresh disposable database (expected green). For the separate PHP parser replay, mount the same fixture at `/fixture` in a new WordPress 7.2/PHP 8.4 Playground and use `backend-blueprint.json`; check `backend.json`. No signed-in external browser or existing content is needed.

### fixture/original-list.html

```html
<!-- wp:list {"className":"studiora-owned-51d824522b"} -->
<ul class="wp-block-list studiora-owned-51d824522b"><!-- wp:list-item -->
<li><a href="/intended-guide/">Intended guide</a></li>
<!-- /wp:list-item --></ul>
<!-- /wp:list -->
```

### fixture/fixture.php

```php
<?php
require_once '/wordpress/wp-load.php';
update_option('permalink_structure','/%postname%/');
$p=wp_insert_post(['post_type'=>'page','post_status'=>'publish','post_name'=>'intended-guide',
  'post_title'=>'Intended guide','post_content'=>'Synthetic destination body'],true);
if(is_wp_error($p))throw new RuntimeException($p->get_error_message());
$raw=file_get_contents('/fixture/original-list.html');
$post=wp_insert_post(['post_type'=>'page','post_status'=>'publish','post_name'=>'ownership-witness',
  'post_title'=>'Ownership Witness','post_content'=>"<!-- wp:paragraph -->\n<p>Independent sibling</p>\n<!-- /wp:paragraph -->\n\n".$raw],true);
if(is_wp_error($post))throw new RuntimeException($post->get_error_message());
file_put_contents('/fixture/ids.json',wp_json_encode(['post'=>$post,'destination'=>$p,'wp'=>$GLOBALS['wp_version'],'php'=>PHP_VERSION]));
```

### fixture/blueprint.json

```json
{"preferredVersions":{"php":"8.4","wp":"7.2"},"login":true,"steps":[{"step":"runPHP","code":"<?php require '/fixture/fixture.php';"}]}
```

### fixture/backend-blueprint.json

```json
{"preferredVersions":{"php":"8.4","wp":"7.2"},"steps":[{"step":"runPHP","code":"<?php require '/fixture/backend.php';"}]}
```

### tool/witness.mjs

```js
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const f="/tmp/stu-snapshot1210/fixture";
const ids=JSON.parse(readFileSync(`${f}/ids.json`));
const seed=readFileSync(`${f}/original-list.html`,"utf8");
const marker="studiora-owned-51d824522b";
const url="http://127.0.0.1:9627";
const path=`/wp-admin/post.php?post=${ids.post}&action=edit`;
const useGuard=existsSync(new URL("./guard.mjs",import.meta.url));
const guard=useGuard?(await import("./guard.mjs")).check:(blocks,expected,tag)=>{
  return blocks.some(b=>b.attrs?.className===tag)?"eligible":"missing";
};
const browser=await chromium.launch({headless:true,executablePath:await bundled.executablePath(),args:bundled.args});
const context=await browser.newContext();
const page=await context.newPage();
const errors=[], edits=[], checks={};
let checkOn=false;
page.on("request",req=>{
  if(!/^GET$|^HEAD$/.test(req.method())&&new URL(req.url()).pathname.includes("/wp-json/wp/v2/pages")) edits.push({phase:checkOn?"check":"editor",method:req.method(),url:req.url()});
});
async function ready() {
  await page.goto(url+path,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>Boolean(window.wp?.data?.select("core/block-editor")?.getBlocks().some(b=>b.name==="core/list")&&window.wp?.apiFetch&&window.wp?.blockSerializationDefaultParser),{},{timeout:45000});
}
async function stored() {
  return page.evaluate(id=>wp.apiFetch({path:`/wp/v2/pages/${id}?context=edit`}).then(p=>p.content.raw),ids.post);
}
async function check(label,want) {
  checkOn=true;
  try {
    const raw=await stored();
    const ast=await page.evaluate(({seed,raw})=>({expected:wp.blockSerializationDefaultParser.parse(seed).filter(b=>b.blockName),current:wp.blockSerializationDefaultParser.parse(raw)}),{seed,raw});
    const state=guard(ast.current,ast.expected,marker);
    const after=await stored();
    checks[label]={state,byteStableRead:after===raw,raw};
    if(state!==want) errors.push(`${label} expected ${want} saw ${state}`);
    if(after!==raw) errors.push(`${label} changed persisted content during compare`);
  } finally {checkOn=false;}
}
async function mutate(kind) {
  await page.evaluate(async kind=>{
    const blocks=wp.data.select("core/block-editor").getBlocks();
    const list=blocks.find(b=>b.name==="core/list");
    const ops=wp.data.dispatch("core/block-editor");
    if(kind==="sibling") {
      const p=blocks.find(b=>b.name==="core/paragraph");
      ops.updateBlockAttributes(p.clientId,{content:"Independent sibling changed in native editor"});
    } else if(kind==="item") {
      const li=list.innerBlocks[0];
      ops.updateBlockAttributes(li.clientId,{content:'<a href="/intended-guide/">Human-written list label</a>'});
    } else if(kind==="duplicate"){
      ops.insertBlock(wp.blocks.cloneBlock(list),blocks.length);
    }
    if(!wp.data.select("core/editor").isEditedPostDirty()) throw Error("fixture did not cause an actual native editor change: "+kind);
    await wp.data.dispatch("core/editor").savePost();
  },kind);
  await page.waitForFunction(()=>!wp.data.select("core/editor").isSavingPost()&&!wp.data.select("core/editor").isEditedPostDirty(),{},{timeout:20000});
  await ready();
}
try {
  await page.goto(url+"/wp-admin/",{waitUntil:"domcontentloaded"});
  await ready();
  const wpInfo=await page.evaluate(()=>({listType:wp.blocks.getBlockType("core/list")?.name,valid:wp.data.select("core/block-editor").getBlocks().filter(b=>b.name==="core/list").every(b=>b.isValid)}));
  assert.deepEqual(wpInfo,{listType:"core/list",valid:true});
  await check("untouched-imported-shape","eligible");
  await mutate("sibling");
  await check("only-independent-sibling-edited","eligible");
  assert.match(checks["only-independent-sibling-edited"].raw,/Independent sibling changed in native editor/);
  await mutate("item");
  await check("human-changed-list","changed");
  assert.match(checks["human-changed-list"].raw,/Human-written list label/);
  await mutate("duplicate");
  await check("duplicated-ownership-marker","ambiguous");
  assert.equal(checks["duplicated-ownership-marker"].raw.match(/"className":"studiora-owned-51d824522b"/g)?.length,2);
  if(edits.some(x=>x.phase==="check")) errors.push("comparison issued a captured WordPress pages write");
  const result={wp:ids.wp,php:ids.php,chrome:browser.version(),edits,checks,errors};
  writeFileSync(`${f}/${useGuard?"green":"red"}.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify({wp:ids.wp,php:ids.php,chrome:browser.version(),edits,checks:Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,{state:v.state,byteStableRead:v.byteStableRead}])),errors},null,2));
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
```

### tool/guard.mjs

```js
function stable(value) {
  if(Array.isArray(value))return value.map(stable);
  if(value!==null&&typeof value==="object")return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,stable(v)]));
  return value;
}
function withMarker(blocks,marker,depth=0) {
  return blocks.flatMap(b=>{
    const owned=typeof b.attrs?.className==="string"&&b.attrs.className.split(/\s+/).includes(marker);
    return [...(owned?[{b,depth}]:[]),...withMarker(b.innerBlocks??[],marker,depth+1)];
  });
}
export function check(blocks,expected,marker) {
  if(expected.length!==1||expected[0].blockName!=="core/list")return "invalid-expected";
  const fixed=withMarker(expected,marker);
  if(fixed.length!==1||fixed[0].depth!==0)return "invalid-expected";
  const actual=withMarker(blocks,marker);
  if(actual.length===0)return "missing";
  if(actual.length!==1)return "ambiguous";
  if(actual[0].depth!==0||actual[0].b.blockName!=="core/list")return "unexpected-placement";
  return JSON.stringify(stable(actual[0].b))===JSON.stringify(stable(fixed[0].b))?"eligible":"changed";
}
```

### fixture/backend.php

```php
<?php
require_once '/wordpress/wp-load.php';
const SNAPSHOT_MARKER = 'studiora-owned-51d824522b';
function snapshot_find(array $blocks, int $depth=0): array {
    $list=[];
    foreach($blocks as $block) {
        $class=$block['attrs']['className']??null;
        if(is_string($class)&&in_array(SNAPSHOT_MARKER,preg_split('/\s+/',$class),true)) $list[]=['block'=>$block,'depth'=>$depth];
        array_push($list,...snapshot_find($block['innerBlocks']??[],$depth+1));
    }
    return $list;
}
function snapshot_stable(array $a): array {
    if(!array_is_list($a)) ksort($a,SORT_STRING);
    foreach($a as &$v) if(is_array($v)) $v=snapshot_stable($v);
    return $a;
}
function snapshot_compare(string $expected, string $observed): string {
    $a=snapshot_find(parse_blocks($expected)); $b=snapshot_find(parse_blocks($observed));
    if(count($a)!==1||$a[0]['depth']!==0||$a[0]['block']['blockName']!=='core/list')return 'invalid-expected';
    if(count($b)===0)return 'missing';
    if(count($b)!==1)return 'ambiguous';
    if($b[0]['depth']!==0||$b[0]['block']['blockName']!=='core/list')return 'unexpected-placement';
    return snapshot_stable($a[0]['block'])===snapshot_stable($b[0]['block'])?'eligible':'changed';
}
$seed=file_get_contents('/fixture/original-list.html');
$witness=json_decode(file_get_contents('/fixture/red.json'),true,512,JSON_THROW_ON_ERROR);
$raws=$witness['checks'];
$expected=['untouched-imported-shape'=>'eligible','only-independent-sibling-edited'=>'eligible',
           'human-changed-list'=>'changed','duplicated-ownership-marker'=>'ambiguous'];
$expected['removed-marker']='missing';
$raws['removed-marker']=['raw'=>str_replace(SNAPSHOT_MARKER,'unowned',$raws['untouched-imported-shape']['raw'])];
$expected['moved-into-group']='unexpected-placement';
$raws['moved-into-group']=['raw'=>"<!-- wp:group --><div class=\"wp-block-group\">".$seed."</div><!-- /wp:group -->"];
$writes=0;
$guard=static function($q) use (&$writes){if(!preg_match('/^\s*(SELECT|SHOW|DESCRIBE|EXPLAIN)\b/i',$q))$writes++;return $q;};
add_filter('query',$guard);
$results=[];
foreach($expected as $k=>$want)$results[$k]=snapshot_compare($seed,$raws[$k]['raw']);
remove_filter('query',$guard);
file_put_contents('/fixture/backend.json',wp_json_encode(['version'=>$GLOBALS['wp_version'],'php'=>PHP_VERSION,
     'checks'=>$results,'non_read_sql_statements'=>$writes,'all_passed'=>$expected===$results&&$writes===0],JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES));
```

### fixture/red.json

```json
{
  "wp": "7.2",
  "php": "8.4.28",
  "chrome": "158.0.8127.0",
  "edits": [
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "OPTIONS",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/?context=edit&_locale=user"
    }
  ],
  "checks": {
    "untouched-imported-shape": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Intended guide</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->\n"
    },
    "only-independent-sibling-edited": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Intended guide</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    },
    "human-changed-list": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    },
    "duplicated-ownership-marker": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    }
  },
  "errors": [
    "human-changed-list expected changed saw eligible",
    "duplicated-ownership-marker expected ambiguous saw eligible"
  ]
}
```

### fixture/green.json

```json
{
  "wp": "7.2",
  "php": "8.4.28",
  "chrome": "158.0.8127.0",
  "edits": [
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "POST",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/5?_locale=user"
    },
    {
      "phase": "editor",
      "method": "OPTIONS",
      "url": "http://127.0.0.1:9627/wp-json/wp/v2/pages/?context=edit&_locale=user"
    }
  ],
  "checks": {
    "untouched-imported-shape": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Intended guide</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->\n"
    },
    "only-independent-sibling-edited": {
      "state": "eligible",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Intended guide</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    },
    "human-changed-list": {
      "state": "changed",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    },
    "duplicated-ownership-marker": {
      "state": "ambiguous",
      "byteStableRead": true,
      "raw": "<!-- wp:paragraph -->\n<p>Independent sibling changed in native editor</p>\n<!-- /wp:paragraph -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->\n\n<!-- wp:list {\"className\":\"studiora-owned-51d824522b\"} -->\n<ul class=\"wp-block-list studiora-owned-51d824522b\"><!-- wp:list-item -->\n<li><a href=\"/intended-guide/\">Human-written list label</a></li>\n<!-- /wp:list-item --></ul>\n<!-- /wp:list -->"
    }
  },
  "errors": []
}
```

### fixture/backend.json

```json
{
    "version": "7.2",
    "php": "8.4.28",
    "checks": {
        "untouched-imported-shape": "eligible",
        "only-independent-sibling-edited": "eligible",
        "human-changed-list": "changed",
        "duplicated-ownership-marker": "ambiguous",
        "removed-marker": "missing",
        "moved-into-group": "unexpected-placement"
    },
    "non_read_sql_statements": 0,
    "all_passed": true
}
```

### run.sh

```bash
#!/bin/bash
set -euo pipefail
f=/tmp/stu-snapshot1210
export HOME="$f/home" npm_config_cache="$f/cache"
cd "$f/tool"
rm -f "$f/fixture/ids.json"
port=9627
./node_modules/.bin/wp-playground-cli server --wp=7.2 --php=8.4 --workers=2 --port="$port" --site-url="http://127.0.0.1:$port" --mount="$f/fixture:/fixture" --blueprint="$f/fixture/blueprint.json" >"$f/server.log" 2>&1 &
p=$!; trap 'kill "$p" 2>/dev/null || true; wait "$p" 2>/dev/null || true' EXIT
for ((i=0;i<100;i++)); do
 if [[ -s "$f/fixture/ids.json" ]] && curl -fsS --max-time 3 --noproxy '*' "http://127.0.0.1:$port/wp-login.php" -o /dev/null 2>/dev/null; then break; fi
 if ! kill -0 "$p" 2>/dev/null; then tail -40 "$f/server.log"; exit 1; fi
 sleep 1
done
test -s "$f/fixture/ids.json" || { tail -40 "$f/server.log"; exit 1; }
node witness.mjs "$@"
```
