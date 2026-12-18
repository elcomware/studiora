# PR 114 • Local read-only WordPress preflight acceptance

Staged 18 Dec 2026. [Draft](https://github.com/elcomware/studiora/pull/114) exact source `0a9f1ec9556862ffbe43cbd9f94acdcc9dae6d38`, prior main `3c29b431741c9a6492ced0a3c80b2380ec8c3227`, independent true merge `3524d4b6967a34952f3001f43c449737220ba824`, and independently verified shared candidate tree `79c6aa7dd8327a89b1cea640b773bccdcdfe9dd7`. All ten source blobs matched local staged bytes. Only protected drafts #17/#43/#46/#60 remain outside this work.

- Optional **portable multilingual WordPress Site** report for top-level published page collections. Checks typed project identity manifest, exact existing WXR import meta and GUID, actual public state, installed locale and same-origin permalink. Ambiguity, unpublished destinations and unmatched owners do not receive substitute links. Report requires WordPress administration capability. No post, option, project schema, native list, frontend JS or preview behavior changes. Ordinary WXR, language identity plan and importer bytes are unchanged. WooCommerce, Drupal, live/preview and monolingual exports do not acquire this report.
- Raw fixture no-report baseline failed first, full focused WordPress/Woo target tests then passed. Actual Go1.26.12 server suite after real pinned Bun1.4.5 frozen production frontend build passed. Startup budget 179,974/180,000 JS and 12,224 CSS. Fresh Go harness compiles and shell syntax passes.
- Actual stock WordPress 7.2 / PHP 8.4.28 via Playground CLI 3.1.68, official WXR Importer 0.9.7, actual Polylang 3.9.3 and real WP-CLI. Generated script byte-identical to staged candidate. Actual French owner and destination matched their installed `/fr/` routes. Repeated identical meta on one page refused as ambiguous; published-to-draft refused as not public, neither with any fallback URL. Each CLI case recorded zero non-read SQL statements during report and byte-identical persisted page content. Setup and negative controls were deliberate fixture mutations outside measurement. Earlier [[ownership test]](dev-lst-17-native-snapshot-ownership-witness.md) does not imply updater permission.
- The added hosted test checks genuine guest destination rendering, duplicate identity on a different page, capability denial and content preservation. Await exact hosted source and true runs before Ready. Fresh Drupal has configured path filters and is not triggered by this WordPress/Woo-only change; do not claim it ran for this head. Existing exact main Drupal receipt stays separate. No alpha, package, or manual M1 claim.

## Reproduction archive

Generate files with the Go helper from the exact candidate. Add official pinned importer and Polylang ZIPs from the previous [WordPress preflight witness](dev-lst-17-installed-readonly-preflight-witness.md). Run the fixture under the pinned Playground CLI with the mounted directory and the archived runner. The tiny wrapper uses actual active WP-CLI function calls, extracts the resulting array after the generated script prints it, and observes every query only during the report operation.

### scratch_proof.go

```go
package main

import (
 "encoding/json"
 "log"
 "os"
 "path/filepath"
 "strings"
 "studiora/internal/adapters/targets/wordpress"
 "studiora/internal/domain/design"
 "studiora/internal/domain/project"
 "studiora/internal/ports"
 "studiora/starters"
)

func main() {
 raw,err:=starters.Designs.ReadFile("designs/simple.json")
 if err!=nil {log.Fatal(err)}
 var doc design.Document
 if err=json.Unmarshal(raw,&doc);err!=nil {log.Fatal(err)}
 doc.Site=&design.Site{Language:"en",Locales:[]design.ContentLocale{{Tag:"fr",Label:"Français"}}}
 doc.Pages=append(doc.Pages,
  design.Page{ID:"route-source",Slug:"route-source",Title:"Route Source Fixture",Status:design.PagePublished,Nodes:[]design.Node{
   {Type:design.NodeButton,Props:map[string]string{"text":"Go to the authored guide","page":"route-guide"}},
  }},
  design.Page{ID:"route-guide",Slug:"route-guide",Title:"Imported Guide Fixture",Status:design.PagePublished,Nodes:[]design.Node{
   {Type:design.NodeParagraph,Props:map[string]string{"text":"Imported guide identity"}},
  }},
  design.Page{ID:"route-reused",Slug:"route-reused",Title:"Fixture Same Title Same Date",Status:design.PagePublished,Nodes:[]design.Node{
   {Type:design.NodeParagraph,Props:map[string]string{"text":"Imported copy should not replace existing"}},
  }},
 )
 doc.Pages=append(doc.Pages,
  design.Page{ID:"fr-route-source",Slug:"fr-route-source",Title:"Fiche de départ",Status:design.PagePublished,Language:"fr",TranslationOf:"route-source",Nodes:[]design.Node{
   {Type:design.NodeButton,Props:map[string]string{"text":"Ouvrir le guide français","page":"fr-route-guide"}},
   {Type:design.NodePublishedPageList,Props:map[string]string{"pageListLimit":"4"}},
  }},
  design.Page{ID:"fr-route-guide",Slug:"fr-route-guide",Title:"Guide français",Status:design.PagePublished,Language:"fr",TranslationOf:"route-guide",Nodes:[]design.Node{
   {Type:design.NodeParagraph,Props:map[string]string{"text":"Contenu exact de la fiche française"}},
  }},
 )
 doc=doc.ForWrite()
 src:=ports.Source{Kind:project.KindSite,Name:"Disposable route witness",Slug:"disposable-route-witness",ProjectID:"route-proof-20261218",Design:&doc,Year:2025}
 bundles,err:=(wordpress.Target{}).Compile(src)
 if err!=nil {log.Fatal(err)}
 out:=os.Args[1]
 for _,b:=range bundles {for p,v:=range b.Files{
  if !strings.HasSuffix(p,"/content.xml") && !strings.HasSuffix(p,"/page-languages.json") && !strings.HasSuffix(p,"/assign-page-languages.php") && !strings.HasSuffix(p,"/published-page-preflight.json") && !strings.HasSuffix(p,"/preview-published-pages.php"){continue}
  if e:=os.WriteFile(filepath.Join(out,filepath.Base(p)),v,0644);e!=nil{log.Fatal(e)}
 }}
}
```

### cli-proof/blueprint.json

```json
{"preferredVersions": {"php": "8.4", "wp": "7.2"}, "steps": [{"step": "runPHP", "code": "<?php require '/wordpress/wp-load.php'; update_option('permalink_structure','/%postname%/');"}, {"step": "installPlugin", "pluginData": {"resource": "vfs", "path": "/fixture/wordpress-importer.zip"}, "options": {"activate": true}}, {"step": "wp-cli", "command": "wp import /fixture/content.xml --authors=skip --rewrite_urls --allow-root"}, {"step": "installPlugin", "pluginData": {"resource": "vfs", "path": "/fixture/polylang.zip"}, "options": {"activate": true}}, {"step": "wp-cli", "command": ["wp", "--user=1", "eval", "foreach (array(\"en\" => \"en_US\",\"fr\" => \"fr_FR\") as $slug=>$locale) { $r=new WP_REST_Request(\"POST\",\"/pll/v1/languages\");$r->set_param(\"locale\",$locale);$r->set_param(\"slug\",$slug);$response=rest_do_request($r);if($response->is_error()) WP_CLI::error(wp_json_encode($response->get_data())); }"]}, {"step": "wp-cli", "command": "wp --user=1 eval-file /fixture/assign-page-languages.php /fixture/page-languages.json apply"}, {"step": "wp-cli", "command": ["wp", "--user=1", "eval-file", "/fixture/observe.php", "positive"]}, {"step": "wp-cli", "command": ["wp", "--user=1", "eval-file", "/fixture/observe.php", "duplicate"]}, {"step": "wp-cli", "command": ["wp", "--user=1", "eval-file", "/fixture/observe.php", "draft"]}]}
```

### cli-proof/observe.php

```php
<?php
if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) { throw new Exception('not actual WP-CLI'); }
global $wpdb;
$fixture_case=$args[0];
$manifest=json_decode(file_get_contents('/fixture/published-page-preflight.json'),true,12,JSON_THROW_ON_ERROR);
$collection=$manifest['collections'][0];
$destination=$collection['items'][0]['identity'];
$id=$wpdb->get_var($wpdb->prepare("SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key=%s AND meta_value=%s",'_studiora_locale_identity',$destination));
if(!$id) WP_CLI::error('fixture target missing');
if($fixture_case==='duplicate') $duplicate_mid=add_post_meta((int)$id,'_studiora_locale_identity',$destination);
if($fixture_case==='draft') wp_update_post(['ID'=>(int)$id,'post_status'=>'draft']);
$before=$wpdb->get_col("SELECT post_content FROM {$wpdb->posts} ORDER BY ID");
$writes=[];
$hook=static function($q) use (&$writes) { if(!preg_match('/^\s*(SELECT|SHOW|DESCRIBE|EXPLAIN)\b/i',$q))$writes[]=$q; return $q; };
add_filter('query',$hook);
$observed=(static function($args) {
  require '/fixture/preview-published-pages.php';
  return $result;
})(['/fixture/published-page-preflight.json','/fixture/page-languages.json']);
remove_filter('query',$hook);
$after=$wpdb->get_col("SELECT post_content FROM {$wpdb->posts} ORDER BY ID");
if($writes||$before!==$after) WP_CLI::error('preview changed the destination database');
file_put_contents('/fixture/'.$fixture_case.'.json',wp_json_encode(['wp'=>$GLOBALS['wp_version'],'php'=>PHP_VERSION,'sqlWrites'=>count($writes),'contentUnchanged'=>$before===$after,'report'=>$observed],JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES));
if($fixture_case==='duplicate') delete_metadata_by_mid('post',(int)$duplicate_mid);
```

### cli-proof/positive.json

```json
{
    "wp": "7.2",
    "php": "8.4.28",
    "sqlWrites": 0,
    "contentUnchanged": true,
    "report": {
        "version": 1,
        "mode": "read-only",
        "collections": [
            {
                "position": 2,
                "language": "fr",
                "owner": {
                    "status": "matched",
                    "wordpressPage": 10,
                    "permalink": "http://127.0.0.1:9629/fr/fr-route-source/"
                },
                "items": [
                    {
                        "authoredTitle": "Guide fran\u00e7ais",
                        "status": "matched",
                        "wordpressPage": 11,
                        "permalink": "http://127.0.0.1:9629/fr/fr-route-guide/"
                    }
                ]
            }
        ]
    }
}
```

### cli-proof/duplicate.json

```json
{
    "wp": "7.2",
    "php": "8.4.28",
    "sqlWrites": 0,
    "contentUnchanged": true,
    "report": {
        "version": 1,
        "mode": "read-only",
        "collections": [
            {
                "position": 2,
                "language": "fr",
                "owner": {
                    "status": "matched",
                    "wordpressPage": 10,
                    "permalink": "http://127.0.0.1:9629/fr/fr-route-source/"
                },
                "items": [
                    {
                        "authoredTitle": "Guide fran\u00e7ais",
                        "status": "ambiguous"
                    }
                ]
            }
        ]
    }
}
```

### cli-proof/draft.json

```json
{
    "wp": "7.2",
    "php": "8.4.28",
    "sqlWrites": 0,
    "contentUnchanged": true,
    "report": {
        "version": 1,
        "mode": "read-only",
        "collections": [
            {
                "position": 2,
                "language": "fr",
                "owner": {
                    "status": "matched",
                    "wordpressPage": 10,
                    "permalink": "http://127.0.0.1:9629/fr/fr-route-source/"
                },
                "items": [
                    {
                        "authoredTitle": "Guide fran\u00e7ais",
                        "status": "not-public-page"
                    }
                ]
            }
        ]
    }
}
```

### replay-cli.sh

```bash
#!/bin/bash
set -euo pipefail
f=/tmp/stu-snapshot1210; rm -f "$f/cli-proof/"{positive,duplicate,draft}.json
export HOME="$f/home" npm_config_cache="$f/cache"; cd "$f/tool"
./node_modules/.bin/wp-playground-cli server --wp=7.2 --php=8.4 --workers=2 --port=9629 --site-url="http://127.0.0.1:9629" --mount="$f/cli-proof:/fixture" --blueprint="$f/cli-proof/blueprint.json" >"$f/cli.log" 2>&1 &
pid=$!; trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
for ((i=0;i<90;i++)); do
 if [[ -s "$f/cli-proof/draft.json" ]]; then break; fi
 if ! kill -0 "$pid" 2>/dev/null; then tail -55 "$f/cli.log"; exit 1; fi
 sleep 1
done
test -s "$f/cli-proof/draft.json" || { tail -65 "$f/cli.log"; exit 1; }
for case in positive duplicate draft; do cat "$f/cli-proof/$case.json"; done
jq -e '.report.collections[0].items[0].status=="matched" and (.report.collections[0].items[0].permalink|contains("/fr/fr-route-guide/")) and .sqlWrites==0 and .contentUnchanged' "$f/cli-proof/positive.json"
jq -e '.report.collections[0].items[0].status=="ambiguous" and .report.collections[0].items[0].permalink==null and .sqlWrites==0 and .contentUnchanged' "$f/cli-proof/duplicate.json"
jq -e '.report.collections[0].items[0].status=="not-public-page" and .report.collections[0].items[0].permalink==null and .sqlWrites==0 and .contentUnchanged' "$f/cli-proof/draft.json"
```
