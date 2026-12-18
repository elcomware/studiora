# DEV-SEC-11 • Native WordPress billing choice with a safe fallback

18 December 2026. **Staged only**, not another source draft. Generated WordPress-compatible themes can add a native keyboard choice to a correctly marked, editable pricing table without altering the stored block or gathering a payment/preference. Both labelled periods always remain in the native table, visible without JavaScript, when printed, or if row labels no longer match uniquely. Shared features and row headers stay in place. Script/style are conditional, local to the generated theme and not loaded into Studio; no new schema, dependencies, checkout or Drupal content support.

- Exact independent replay on main `7b81682034446b10642a6b6c628f88a95a1e71dd` yielded staged tree `f3dd5348dc80683087660d8cc19d85dc545be272`. [13-file source patch](dev-sec-11-native-pricing-billing-staged.patch.gz.b64.txt) verified blob **fb26d6ac34fbd12ad83bd1ce78b2aa860c64d379**, 24,165 decoded bytes, SHA-256 `0d2ef3d141909f69808d90c5dc87b4bee7c1a7587facfc5718d6cd7315ea7787`. Decode with `base64 -d | gzip -dc`; use `git apply --index` after verifying your base. It also replayed on the exact still-draft #115 true tree at `dca241bb77257f531dadfc1b2aa116b524e6c37e`, predicted combined tree **b58b69e450877588f77357008776ee9042e34ee4**; that was a byte check, not a merge or test of the full combined source. Verify actual new main later before another source draft.
- Focused Go red for missing marker/assets, then green. WordPress/WooCommerce unit tests, fresh harness compile, Node/shell syntax, full Go server tests and frozen production startup gate passed (unchanged 179,974 JS / 12,224 CSS). No change to Studio frontend source. Existing stock WordPress hosted fixture is extended to assert both scriptless and printed periods, keyboard choice, and survival of a native edited year price; the additional hosted proof has not run yet.
- Actual fresh stock WordPress 7.2 / PHP 8.4.28 / Importer 0.9.7 / Chromium 158.0.8127.0: the generated theme and WXR installed in disposable Playground. Two separate marked tables showed both periods without scripts and in print. A native radio changed rows by keyboard at a 375 px viewport without changing the second table or feature rows. After editing a period label in actual native core Table, saving and reopening, the native Table stayed valid/editable. The edited table's switch hid **nothing** and the second still worked. This was real local stock WordPress, not hosted or live WooCommerce evidence. No package or alpha release.

## Reproduction archive

Use Node 24.24 with pinned Playground CLI 3.1.68 and Playwright Core 1.59.1, official WordPress Importer 0.9.7 and local Chromium. Source used exact staged Go archive tool on the needed tree. The loopback fixture uses synthetic French prices and never opens an existing WordPress site.

### scratch_pricing_wp.go

```go
package main

import (
 "context"
 "encoding/json"
 "log"
 "os"
 "path/filepath"
 "strings"

 "studiora/internal/adapters/archive"
 "studiora/internal/adapters/targets/wordpress"
 "studiora/internal/domain/design"
 "studiora/internal/domain/project"
 "studiora/internal/ports"
 "studiora/starters"
)

func main(){
 bytes,e:=starters.Designs.ReadFile("designs/simple.json");if e!=nil{log.Fatal(e)}
 var d design.Document
 if e:=json.Unmarshal(bytes,&d);e!=nil{log.Fatal(e)}
 data:=`{"caption":"Offres de formation","featureLabel":"Options","billingLabel":"Période de facturation","monthlyLabel":"Mensuel","yearlyLabel":"Annuel","featuredLabel":"Recommandé","yesLabel":"Inclus","noLabel":"Non inclus","unsetLabel":"Non précisé","featuredPlan":"plus","plans":[{"id":"start","name":"Start","monthly":"10 €","yearly":"100 €"},{"id":"plus","name":"Plus","monthly":"20 €","yearly":"200 €","includes":["support"]}],"features":[{"id":"support","name":"Assistance & conseils"}]}`
 groups:=[]design.Node{}
 for _, cap:=range []string{"Offres de formation","Offres d’accompagnement"} {
  groups=append(groups,design.Node{Type:design.NodeGroup,Props:map[string]string{"tag":"section","sectionCategory":"pricing","sectionFrame":"stack","pricingData": strings.Replace(data,"Offres de formation",cap,1)}})
 }
 d.Pages[0].Nodes=groups
 d.Pages[0].Title="Native pricing comparison fixture"
 d=d.ForWrite()
 src:=ports.Source{ProjectID:"pricing-billing-fixture",Kind:project.KindSite,Name:"Pricing witness",Slug:"pricing-witness",Design:&d,Year:2026}
 bundles,e:=(wordpress.Target{}).Compile(src);if e!=nil{log.Fatal(e)}
 root:=os.Args[1]
 if _,e:=(archive.Zip{}).Zip(context.Background(),bundles[0],filepath.Join(root,"theme.zip")); e!=nil{log.Fatal(e)}
 if e:=os.WriteFile(filepath.Join(root,"content.xml"),bundles[1].Files[bundles[1].Root+"/content.xml"],0644);e!=nil{log.Fatal(e)}
}
```

### pricing-wp/blueprint.json

```json
{"preferredVersions":{"php":"8.4","wp":"7.2"},"login":true,"steps":[{"step":"runPHP","code":"<?php require '/wordpress/wp-load.php'; update_option('permalink_structure','/%postname%/');"},{"step":"installTheme","themeData":{"resource":"vfs","path":"/fixture/theme.zip"},"options":{"activate":true}},{"step":"installPlugin","pluginData":{"resource":"vfs","path":"/fixture/wordpress-importer.zip"},"options":{"activate":true}},{"step":"wp-cli","command":"wp import /fixture/content.xml --authors=skip --rewrite_urls --allow-root"},{"step":"runPHP","code":"<?php require '/fixture/observe.php';"}]}
```

### pricing-wp/observe.php

```php
<?php
require_once '/wordpress/wp-load.php';
$p=get_page_by_path('home');
if(!$p||substr_count($p->post_content,'studiora-billing-')!==4) throw new RuntimeException('Missing exactly two marked native tables');
file_put_contents('/fixture/ids.json',wp_json_encode(['id'=>$p->ID,'wp'=>$GLOBALS['wp_version'],'php'=>PHP_VERSION,'visitor'=>get_permalink($p->ID)]));
```

### pricing-wp-tool/verify.mjs

```js
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
const dir="/tmp/stu1240/pricing-wp";
const id=JSON.parse(readFileSync(dir+"/ids.json"));
const root="http://127.0.0.1:9631";
const ownDialog=id.visitor;
const b=await chromium.launch({executablePath:"/tmp/chromium",headless:true,args:["--no-sandbox"]});
const plain=await b.newContext({javaScriptEnabled:false,viewport:{width:375,height:850}});
const visitor=await b.newContext({viewport:{width:375,height:850}});
const admin=await b.newContext();
const counts={};
async function snapshot(p){
 return p.evaluate(()=>Array.from(document.querySelectorAll("figure.wp-block-table")).map(f=>({
  active:f.dataset.studioraBillingChoice??null,
  fieldset:!!f.querySelector("fieldset.studiora-billing-controls"),
  rows:Array.from(f.querySelectorAll(":scope > table > tbody > tr")).map(r=>({label:r.cells[0].textContent.trim(),visible:getComputedStyle(r).display!=="none"})),
 })));
}
const both=(x,m="Mensuel",y="Annuel")=>[m,y].every(k=>x.rows.some(r=>r.label===k&&r.visible));
const row=(x,label)=>x.rows.find(r=>r.label===label)?.visible;
try {
 const a=await plain.newPage();
 await a.goto(ownDialog,{waitUntil:"load"});
 const fallback=await snapshot(a);
 assert.equal(fallback.length,2);
 assert(fallback.every(x=>!x.fieldset&&both(x)));counts.scriptlessBoth=true;
 const v=await visitor.newPage();
 await v.goto(ownDialog,{waitUntil:"load"});
 const first=v.locator("figure.wp-block-table").first(),second=v.locator("figure.wp-block-table").nth(1);
 await first.getByRole("radio",{name:"Mensuel",exact:true}).waitFor({state:"visible",timeout:12000});
 let on=await snapshot(v);
 assert(on.every(x=>x.active==="monthly"&&row(x,"Mensuel")&&!row(x,"Annuel")));
 await first.getByRole("radio",{name:"Mensuel",exact:true}).focus();
 await v.keyboard.press("ArrowRight");
 on=await snapshot(v);
 assert(!row(on[0],"Mensuel")&&row(on[0],"Annuel")&&row(on[0],"Assistance & conseils"));
 assert(row(on[1],"Mensuel")&&!row(on[1],"Annuel"));
 assert(await second.getByRole("radio",{name:"Mensuel",exact:true}).isChecked());
 counts.keyboardAndSeparateTables=true;
 await v.emulateMedia({media:"print"});
 assert((await snapshot(v)).every(x=>both(x)));
 assert(!(await first.getByRole("group",{name:"Période de facturation"}).isVisible()));counts.printBoth=true;
 const e=await admin.newPage();
 await e.goto(root+"/wp-admin/",{waitUntil:"domcontentloaded"});
 const editor=root+`/wp-admin/post.php?post=${id.id}&action=edit`;
 const open=async()=>{
  await e.goto(editor,{waitUntil:"domcontentloaded"});
  await e.waitForFunction(()=>{
    const walk=xs=>xs.flatMap(x=>[x,...walk(x.innerBlocks)]);
    return walk(window.wp?.data?.select("core/block-editor")?.getBlocks()??[]).filter(x=>x.name==="core/table").length===2;
  },{},{timeout:45000});
 };
 await open();
 const raw=async()=>await e.evaluate(id=>wp.apiFetch({path:`/wp/v2/pages/${id}?context=edit`}).then(p=>p.content.raw),id.id);
 const before=await raw();
 assert(before.includes("Mensuel")&&before.includes("Annuel")&&before.includes("100 €"));
 await e.evaluate(async ()=>{
   const walk=xs=>xs.flatMap(x=>[x,...walk(x.innerBlocks)]);
   const tables=walk(wp.data.select("core/block-editor").getBlocks()).filter(x=>x.name==="core/table");
   if(!tables.every(x=>x.isValid))throw Error("native Table invalid before editing");
   const [first]=tables;
   const next=first.attributes.body.map((r,i)=>i? r:{...r,cells:r.cells.map((cell,j)=>j?cell:{...cell,content:"Période révisée"})});
   wp.data.dispatch("core/block-editor").updateBlockAttributes(first.clientId,{body:next});
   await wp.data.dispatch("core/editor").savePost();
 });
 await e.waitForFunction(()=>!wp.data.select("core/editor").isSavingPost()&&!wp.data.select("core/editor").isEditedPostDirty(),{},{timeout:20000});
 await open();
 const after=await raw();
 assert(after.includes("Période révisée")&&after.includes("Annuel")&&after.includes("100 €")&&after.includes("Assistance"));
 assert.equal((after.match(/<!-- wp:table/g)||[]).length,2);
 counts.nativeEditorSaveAndReopen=true;
 await v.emulateMedia({media:"screen"});
 await v.reload({waitUntil:"load"});
 await second.getByRole("radio",{name:"Mensuel",exact:true}).waitFor({state:"visible"});
 const checked=await snapshot(v);
 assert(!checked[0].fieldset&&both(checked[0],"Période révisée","Annuel"));
 assert(checked[1].fieldset&&checked[1].active==="monthly");
 counts.staleLabelFailsOpen=true;
 const record={wp:id.wp,php:id.php,browser:b.version(),counts,fallback,afterNativeSave:checked};
 writeFileSync(dir+"/result.json",JSON.stringify(record,null,2));
 console.log(JSON.stringify({wp:id.wp,php:id.php,browser:b.version(),checks:counts},null,2));
}finally{await b.close();}
```

### pricing-wp/result.json

```json
{
  "wp": "7.2",
  "php": "8.4.28",
  "browser": "158.0.8127.0",
  "counts": {
    "scriptlessBoth": true,
    "keyboardAndSeparateTables": true,
    "printBoth": true,
    "nativeEditorSaveAndReopen": true,
    "staleLabelFailsOpen": true
  },
  "fallback": [
    {
      "active": null,
      "fieldset": false,
      "rows": [
        {
          "label": "Mensuel",
          "visible": true
        },
        {
          "label": "Annuel",
          "visible": true
        },
        {
          "label": "Assistance & conseils",
          "visible": true
        }
      ]
    },
    {
      "active": null,
      "fieldset": false,
      "rows": [
        {
          "label": "Mensuel",
          "visible": true
        },
        {
          "label": "Annuel",
          "visible": true
        },
        {
          "label": "Assistance & conseils",
          "visible": true
        }
      ]
    }
  ],
  "afterNativeSave": [
    {
      "active": null,
      "fieldset": false,
      "rows": [
        {
          "label": "Période révisée",
          "visible": true
        },
        {
          "label": "Annuel",
          "visible": true
        },
        {
          "label": "Assistance & conseils",
          "visible": true
        }
      ]
    },
    {
      "active": "monthly",
      "fieldset": true,
      "rows": [
        {
          "label": "Mensuel",
          "visible": true
        },
        {
          "label": "Annuel",
          "visible": false
        },
        {
          "label": "Assistance & conseils",
          "visible": true
        }
      ]
    }
  ]
}
```

### run-pricing-wp.sh

```bash
#!/bin/bash
set -euo pipefail
d=/tmp/stu1240; rm -f "$d/pricing-wp/ids.json"
export HOME="$d/home" npm_config_cache="$d/cache"
cd "$d/pricing-wp-tool"
./node_modules/.bin/wp-playground-cli server --wp=7.2 --php=8.4 --workers=2 --port=9631 --site-url=http://127.0.0.1:9631 --mount="$d/pricing-wp:/fixture" --blueprint="$d/pricing-wp/blueprint.json" >"$d/pricing-wp.log" 2>&1 &
pid=$!; trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
for ((i=0;i<95;i++)); do
 if [[ -s "$d/pricing-wp/ids.json" ]] && curl -fsS --max-time 3 --noproxy '*' "http://127.0.0.1:9631/wp-login.php" -o /dev/null 2>/dev/null; then break; fi
 if ! kill -0 "$pid" 2>/dev/null; then tail -65 "$d/pricing-wp.log"; exit 1; fi
 sleep 1
done
test -s "$d/pricing-wp/ids.json" || { tail -65 "$d/pricing-wp.log"; exit 1; }
node verify.mjs
```
