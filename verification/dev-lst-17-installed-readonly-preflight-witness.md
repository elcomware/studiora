# Read-only installed collection routing witness, not product code

18 Dec 2026. Fresh disposable WordPress 7.2 with PHP 8.4, WordPress Importer 0.9.7 through WP-CLI `--authors=skip --rewrite_urls`, and a separately configured real Polylang 3.9.3 installation. Node 24.24.0; `@wp-playground/cli@3.1.68`; fixture WXR and language manifest emitted from exact main `3c29b431741c9a6492ced0a3c80b2380ec8c3227` via the [archived fixture](dev-lst-17-polylang-fixture.go.txt) using Go 1.26.12. Only loopback disposable installs were used; no live site or product changes.

1. Red on actual installed WordPress used the flat guessed route as baseline: the expected French installed URL differed and the fallback accepted seven unsafe/unresolvable candidates.
2. Green on a fresh real Polylang import resolved exact authored French page to `/fr/fr-route-guide/`. The reader required one raw identity-meta row across all statuses, exact expected GUID, public published unprotected Page, exact Polylang language and same-origin installed permalink. It rejected draft, wrong GUID, wrong language, repeated meta on the same page, the same meta on another (draft) page, missing ID, and invalid ID. The SQL query hook saw zero non-read statements while resolving, not counting fixture setup/import. No fallback URL was emitted for any negative test.
3. On fresh **stock** WordPress without Polylang, the WXR's exact French identity existed and had a flat permalink, but the localized preflight correctly refused to report it as an eligible French link. Again, zero observed write statements during resolution. A monolingual WXR does not currently emit the locale identity plan; it is a separate future compatibility case, not demonstrated here.

Previous actual guest and importer evidence: [wrong-content 200 and title/date reuse](dev-lst-17-stock-wordpress-route-witness.md), [French redirect and exact target body](dev-lst-17-actual-polylang-permalink-witness.md). This fixture extends their safety checks, not their link rendering. It does not register an endpoint or CLI command, materialize a native list, detect modified snapshots, implement manifest membership, support cross-domain Polylang, prove WooCommerce parity, run manual M1 or build an installer. Preserve existing CMS omission until broader acceptance. Next proof should compare an exact native generated snapshot with an independently edited one after actual native editor save, without making an update; defer mutating apply until that ownership boundary is demonstrated.

## Reproduce in a disposable Playground

Generate fixture files with the linked Go helper from exact main. Use the [previous Polylang blueprint](dev-lst-17-polylang-blueprint.json.txt), replacing the last verifier step with `runPHP` requiring `/fixture/verify.php`. Test once without `resolve.php` mounted (red), once with it (green), using a fresh site each time. For stock use only the first three steps (permalinks, importer install, WXR import), then require `/fixture/check.php` with `resolve.php` present. Ports 9625/9626 are the observed loopback ports.

```
c72924f014b801fb5dad36db60ebe45a5084d76771640e8ccc284ae0255507a5  fixture/content.xml
c3c68967187b1801e5ac0f2031436818119aabba6b133b921169a917545cc2ee  fixture/page-languages.json
1de1ee40a1d0d9a48a567b336a1d820f818e4a42653d90784407e09ea08850bb  fixture/assign-page-languages.php
d1b4d5c516351a5433fd98a58e1ff965c7822048d63de38840b6c7c506f422a6  fixture/wordpress-importer.zip
7174182164b6a1cbedf19f961af733c11342b252c5d9de82b19245c92e8554f6  fixture/polylang.zip
```

### expected-red.json

```json
{
    "checks": {
        "fr-route-guide": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/fr-route-guide/"
        },
        "test-draft": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/test-draft/"
        },
        "test-wrong-guid": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/test-wrong-guid/"
        },
        "test-other-language": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/test-other-language/"
        },
        "test-duplicate-row": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/test-duplicate-row/"
        },
        "test-duplicate": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/test-duplicate/"
        },
        "missing-id": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/missing-id/"
        },
        "../malformed": {
            "state": "resolved",
            "url": "http://127.0.0.1:9625/../malformed/"
        },
        "writes": 0
    },
    "errors": [
        "fr-route-guide did not resolve installed language permalink",
        "test-draft expected unpublished, got resolved",
        "test-draft exposed a fallback URL",
        "test-wrong-guid expected wrong-guid, got resolved",
        "test-wrong-guid exposed a fallback URL",
        "test-other-language expected wrong-language, got resolved",
        "test-other-language exposed a fallback URL",
        "test-duplicate-row expected ambiguous, got resolved",
        "test-duplicate-row exposed a fallback URL",
        "test-duplicate expected ambiguous, got resolved",
        "test-duplicate exposed a fallback URL",
        "missing-id expected missing, got resolved",
        "missing-id exposed a fallback URL",
        "../malformed expected invalid-id, got resolved",
        "../malformed exposed a fallback URL"
    ]
}
```

### fixture/resolve.php

```php
<?php
// Disposable fixture only. Not a shipped WordPress or Studiora component.
function studiora_fixture_resolve(string $project,string $pageid,string $language): array {
    global $wpdb;
    if(!preg_match('/\A[A-Za-z0-9][A-Za-z0-9_-]{0,127}\z/D',$pageid)) return ['state'=>'invalid-id'];
    $hash=hash('sha256',$project."\0".$pageid);
    // Count raw matches, including repeated metadata rows and nonpublished posts.
    // WordPress queries by slug or queries limited to published posts hide those collisions.
    $rows=$wpdb->get_results($wpdb->prepare(
        "SELECT p.ID,p.post_type,p.post_status,p.post_password,p.guid,m.meta_key,m.meta_value
         FROM {$wpdb->postmeta} m JOIN {$wpdb->posts} p ON p.ID=m.post_id
         WHERE m.meta_key=%s AND m.meta_value=%s ORDER BY m.meta_id ASC LIMIT 2",
        '_studiora_locale_identity',$hash));
    if($wpdb->last_error!=='') return ['state'=>'query-failed'];
    if(count($rows)===0) return ['state'=>'missing'];
    if(count($rows)!==1) return ['state'=>'ambiguous'];
    $r=$rows[0];
    if($r->meta_key!=='_studiora_locale_identity'||$r->meta_value!==$hash) return ['state'=>'wrong-identity'];
    if($r->guid!=='https://studiora.invalid/records/localized-page/'.$hash) return ['state'=>'wrong-guid'];
    if($r->post_type!=='page'||$r->post_status!=='publish'||$r->post_password!=='') return ['state'=>'unpublished'];
    if(!function_exists('pll_get_post_language')) return ['state'=>'language-unverified'];
    if(pll_get_post_language((int)$r->ID,'slug')!==$language) return ['state'=>'wrong-language'];
    $url=get_permalink((int)$r->ID);
    $a=$url?wp_parse_url($url):false;
    $b=wp_parse_url(home_url('/'));
    if(!$a||!$b||!in_array($a['scheme']??'',['http','https'],true)
       ||($a['scheme']??'')!==($b['scheme']??'')||strcasecmp($a['host']??'',$b['host']??'')!==0
       ||($a['port']??null)!==($b['port']??null)||isset($a['user'])||isset($a['pass']))
       return ['state'=>'unsafe-permalink'];
    return ['state'=>'resolved','wp_id'=>(int)$r->ID,'url'=>$url];
}
```

### fixture/verify.php

```php
<?php
require_once '/wordpress/wp-load.php';
global $wpdb;
$key='_studiora_locale_identity';
$project='route-proof-20261218';
function token(string $id): string {return hash('sha256',$GLOBALS['project']."\0".$id);}
function expected_guid(string $hash): string {return 'https://studiora.invalid/records/localized-page/'.$hash;}
function synthetic(string $slug,string $pageid,string $state,string $lang,bool $exact=true): int {
    $h=token($pageid);
    $id=wp_insert_post(['post_type'=>'page','post_status'=>$state,'post_name'=>$slug,
        'post_title'=>$slug,'post_content'=>'Fictional negative control',
        'guid'=>$exact ? expected_guid($h):'urn:unrelated:'.$slug,'meta_input'=>[$GLOBALS['key']=>$h]],true);
    if(is_wp_error($id)) throw new RuntimeException($id->get_error_message());
    pll_set_post_language($id,$lang);
    return $id;
}
synthetic('identity-negative-draft','test-draft','draft','fr');
synthetic('identity-negative-guid','test-wrong-guid','publish','fr',false);
synthetic('identity-negative-language','test-other-language','publish','en');
$id=synthetic('identity-negative-duplicate-row','test-duplicate-row','publish','fr');
add_post_meta($id,$key,token('test-duplicate-row'));
synthetic('identity-negative-duplicate-a','test-duplicate','publish','fr');
synthetic('identity-negative-duplicate-b','test-duplicate','draft','en',false);
$expected=['fr-route-guide'=>'resolved','test-draft'=>'unpublished','test-wrong-guid'=>'wrong-guid',
           'test-other-language'=>'wrong-language','test-duplicate-row'=>'ambiguous','test-duplicate'=>'ambiguous',
           'missing-id'=>'missing','../malformed'=>'invalid-id'];
$resolverPath='/fixture/resolve.php';
if(is_readable($resolverPath)) require $resolverPath;
// A deliberately incomplete baseline, equivalent to treating a page's guessed URL as sufficient.
$resolver = function_exists('studiora_fixture_resolve') ? 'studiora_fixture_resolve' :
    fn($project,$id,$language)=>['state'=>'resolved','url'=>home_url('/'.$id.'/')];
$writes=[];
$fn=static function($q) use (&$writes) {
    if(!preg_match('/^\s*(SELECT|SHOW|DESCRIBE|EXPLAIN)\b/i',$q)) $writes[]=$q;
    return $q;
};
add_filter('query',$fn);
$out=[];
$errors=[];
foreach($expected as $id=>$want) {
    $actual=$resolver($project,$id,'fr');
    $out[$id]=$actual;
    if($actual['state']!==$want) $errors[]="$id expected $want, got ".$actual['state'];
    if($want==='resolved' && !str_contains($actual['url'],'/fr/fr-route-guide/')) $errors[]="$id did not resolve installed language permalink";
    if($want!=='resolved' && isset($actual['url'])) $errors[]="$id exposed a fallback URL";
}
$out['writes']=count($writes);
remove_filter('query',$fn);
if($writes) $errors[]='expected no database writes while resolving';
file_put_contents('/fixture/preflight-results.json',wp_json_encode(['checks'=>$out,'errors'=>$errors],JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES));
```

### fixture/preflight-results.json

```json
{
    "checks": {
        "fr-route-guide": {
            "state": "resolved",
            "wp_id": 11,
            "url": "http://127.0.0.1:9625/fr/fr-route-guide/"
        },
        "test-draft": {
            "state": "unpublished"
        },
        "test-wrong-guid": {
            "state": "wrong-guid"
        },
        "test-other-language": {
            "state": "wrong-language"
        },
        "test-duplicate-row": {
            "state": "ambiguous"
        },
        "test-duplicate": {
            "state": "ambiguous"
        },
        "missing-id": {
            "state": "missing"
        },
        "../malformed": {
            "state": "invalid-id"
        },
        "writes": 0
    },
    "errors": []
}
```

### stock/check.php

```php
<?php
require_once '/wordpress/wp-load.php';
require '/fixture/resolve.php';
global $wpdb;
$writes=0;
$guard=static function($sql) use (&$writes){if(!preg_match('/^\s*(SELECT|SHOW|DESCRIBE|EXPLAIN)\b/i',$sql)) $writes++; return $sql;};
add_filter('query',$guard);
$out=studiora_fixture_resolve('route-proof-20261218','fr-route-guide','fr');
remove_filter('query',$guard);
if($out!==['state'=>'language-unverified']||$writes!==0) throw new RuntimeException(wp_json_encode($out));
$identity=hash('sha256',"route-proof-20261218\0fr-route-guide");
$row=$wpdb->get_row($wpdb->prepare("SELECT p.ID,p.guid FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON p.ID=m.post_id WHERE m.meta_key=%s AND m.meta_value=%s",'_studiora_locale_identity',$identity));
if(!$row||$row->guid!=='https://studiora.invalid/records/localized-page/'.$identity)throw new RuntimeException('Missing native stock WordPress imported identity');
file_put_contents('/fixture/preflight-stock.json',wp_json_encode(['version'=>$GLOBALS['wp_version'],'found_exact_stock_identity'=>true,'stock_path'=>get_permalink((int)$row->ID),'scope'=>'fr','result'=>$out,'writes'=>$writes],JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES));
```

### stock/preflight-stock.json

```json
{
    "version": "7.2",
    "found_exact_stock_identity": true,
    "stock_path": "http://127.0.0.1:9626/fr-route-guide/",
    "scope": "fr",
    "result": {
        "state": "language-unverified"
    },
    "writes": 0
}
```
