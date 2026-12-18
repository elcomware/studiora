# DEV-SEC-22: stock native Gallery lightbox feasibility

18 December 2026. A synthetic stock WordPress witness, not a Studiora feature, converter change, new product draft or alpha acceptance. Studiora still exports its existing WordPress/WooCommerce managed Gallery fallback rather than the advanced layout, cropping, or viewer.

On WordPress 7.2 / Playground 3.1.68 with PHP 8.4 and Chromium 158, two ordinary native `core/gallery` blocks with nested Images were rendered. The first held two explicit unlinked lightbox Images (Alpha and Beta) and a separate linked image between them. At 390 CSS pixels, keyboard Enter on Alpha opened the core viewer; ArrowRight advanced to Beta, not the linked photo or a photo in the second gallery. The authored link and all three captions were still present. A new visitor context with scripts disabled rendered all three inline images and retained the linked image's navigation. No plugins were used for this probe.

Escape focus is conditional: returning focus is asynchronous in the close transition. With no navigation, it returned to Alpha, the original trigger. After moving to Beta, it returned to the currently selected Beta trigger rather than Alpha. An assertion checking immediate/original focus after navigation correctly failed; the passing witness checks the observed destination and waits for the actual transition. Do not market a focus guarantee that differs from core. This does not establish every accessibility property.

The [WordPress 7.2 Gallery renderer](https://github.com/WordPress/wordpress-develop/blob/7.2/src/wp-includes/blocks/gallery.php) adds per-gallery navigation context; the [Image renderer](https://github.com/WordPress/wordpress-develop/blob/7.2/src/wp-includes/blocks/image.php) only enables lightbox for unlinked images declaring that setting. Avoid a global `theme.json` change. An adapter change would first require an exact, strict translation of a recognized photo-only body (and explicit preservation of links, alt, captions, order, assets and non-photo content), an importer and native editor save/reopen witness, actual Woo guest rendering and older supported WordPress fallback. Maintain honest output for mixed/authored structures and no consent/analytics dependency. The fixture below is hand-built native visitor markup, not proof the WordPress editor accepts raw exported markup. A separate editor probe remains outside this positive witness. A second actual guest render with the same seeded content under WordPress 6.9/PHP 8.4 retained all captions and the explicit link, emitted four per-image triggers across the two galleries, and did not emit the 7.2 grouped gallery navigation markup. That is an HTML fallback check, not 6.9 keyboard or CMS editor evidence. Reproduce it with the same blueprint and CLI but set the WordPress version to 6.9. No package or publication.

## Disposable fixture

Run with pinned Playground CLI 3.1.68, Playwright Core 1.59.1 and local Chromium 158. Place the PHP and blueprint under a local fixture directory, mount it at `/fixture`, and start only loopback port 9644 with PHP 8.4 and WordPress 7.2. Run `node browser.mjs` after the guest fixture renders. The fixture contains only local synthetic images and links.

```php
<?php
require '/wordpress/wp-load.php';
$up = wp_upload_dir();
$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLkuQAAAABJRU5ErkJggg==');
foreach ( array('alpha','beta','linked','delta','epsilon') as $f ) {
  file_put_contents($up['basedir'].'/proof-'.$f.'.png',$png);
}
$img = function($name,$link=false) use ($up) {
  $url = esc_url($up['baseurl'].'/proof-'.strtolower($name).'.png');
  $attrs = $link ? '{"linkDestination":"custom"}' : '{"linkDestination":"none","lightbox":{"enabled":true}}';
  $raw = '<img src="'.$url.'" alt="Photo '.$name.'" width="96" height="96"/>';
  if ($link) $raw='<a href="/?proof=target">'.$raw.'</a>';
  return "<!-- wp:image $attrs -->\n".'<figure class="wp-block-image">'.$raw.'<figcaption class="wp-element-caption">Caption '.$name.'</figcaption></figure>'."\n<!-- /wp:image -->\n";
};
$gallery = function($name,$body) {
  return '<!-- wp:gallery {"columns":3,"linkTo":"none","className":"'.$name.'"} -->'."\n".'<figure class="wp-block-gallery has-nested-images columns-3 is-cropped '.$name.'">'.$body.'</figure>'."\n<!-- /wp:gallery -->\n";
};
$c=$gallery('proof-one',$img('Alpha').$img('Linked',true).$img('Beta')).$gallery('proof-two',$img('Delta').$img('Epsilon'));
$id=wp_insert_post(array('post_title'=>'Native viewer witness','post_status'=>'publish','post_type'=>'page','post_content'=>$c),true);
if(is_wp_error($id))throw new RuntimeException($id->get_error_message());
update_option('show_on_front','page');update_option('page_on_front',$id);
```

```json
{"preferredVersions":{"php":"8.4","wp":"7.2"},"login":false,"steps":[{"step":"runPHP","code":"<?php require '/fixture/seed.php';"}]}
```

```js
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
try {
 const site='http://127.0.0.1:9644';
 const page=await b.newPage({viewport:{width:390,height:844}});
 await page.goto(site+'/',{waitUntil:'networkidle'});
 const one=page.locator('.proof-one');
 const two=page.locator('.proof-two');
 const first=one.locator('button.lightbox-trigger').first();
 const overlay=page.locator('.wp-lightbox-overlay.active');
 assert.equal(await one.locator('button.lightbox-trigger').count(),2);
 assert.equal(await two.locator('button.lightbox-trigger').count(),2);
 assert.equal(await one.locator('a[href="/?proof=target"]').count(),1);
 assert.deepEqual(await one.locator('figcaption').allTextContents(),['Caption Alpha','Caption Linked','Caption Beta']);
 await first.press('Enter');
 await overlay.waitFor({state:'visible'});
 const lastPhoto=overlay.locator('img[alt]').last();
 assert.equal(await lastPhoto.getAttribute('alt'),'Photo Alpha');
 await page.keyboard.press('ArrowRight');
 await overlay.locator('img[alt="Photo Beta"]').first().waitFor({state:'visible'});
 assert.notEqual(await lastPhoto.getAttribute('alt'),'Photo Delta');
 await page.keyboard.press('Escape');
 await overlay.waitFor({state:'hidden'});
 const focusedAfter = await page.waitForFunction(()=>document.activeElement?.closest("figure")?.querySelector("img")?.getAttribute("alt")==="Photo Beta");
 assert.equal(await focusedAfter.jsonValue(),true);
 const directPage=await b.newPage({viewport:{width:390,height:844}});
 await directPage.goto(site+'/',{waitUntil:'networkidle'});
 const directFirst=directPage.locator('.proof-one button.lightbox-trigger').first();
 await directFirst.press('Enter');
 await directPage.waitForFunction(()=>!!document.activeElement?.closest(".wp-lightbox-overlay.active"));
 await directPage.keyboard.press('Escape');
 await directPage.waitForFunction(()=>document.activeElement?.closest("figure")?.querySelector("img")?.getAttribute("alt")==="Photo Alpha");
 await directPage.close();
 const noJS=await b.newPage({javaScriptEnabled:false});
 await noJS.goto(site+'/');
 assert.equal(await noJS.locator('.proof-one img').count(),3);
 assert.equal(await noJS.locator('.proof-one a[href="/?proof=target"]').count(),1);
 console.log('STOCK_NATIVE_GALLERY',JSON.stringify({eligible:2,linked:1,captions:['Alpha','Linked','Beta'],viewport:390,opens:'keyboard',next:'Beta',escape:'focus on selected photo after close transition; initial trigger if no navigation',scriptless:'three images and authored link'}));
} finally {await b.close();}
```
