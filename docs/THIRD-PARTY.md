# Third-party material

## Lucide icons

`internal/domain/design/icons.json` holds drawings from
[Lucide](https://lucide.dev) 1.96.0, except the 22 icons listed as `firstIcons`
in `icons.go`. The line weight is Studiora's own.

```text
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## CMS logos

`frontend/src/assets/cms/` holds each project's own logo file, byte for byte.
Studiora shows them beside the project's name, only to say where a site can go.
The names and logos belong to their owners. None of these projects made,
sponsors or endorses Studiora.

| File | Source | Terms |
| --- | --- | --- |
| `wordpress.svg` | `wp-admin/images/wordpress-logo.svg` in the WordPress download from wordpress.org | GPL v2 or later. The [WordPress trademark policy](https://wordpressfoundation.org/trademark-policy/) allows the logo to refer to WordPress, not as part of a product's own name or logo. |
| `html5.svg` | <https://www.w3.org/html/logo/downloads/HTML5_Badge.svg> | HTML5 Logo by the [W3C](https://www.w3.org/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). |
| `drupal.png` | `core/misc/druplicon.png` in Drupal core, from www.drupal.org | The Druplicon, GPL v2 or later. The newer Drupal wordmark has [its own policy](https://www.drupal.org/about/media-kit/copyright-and-trademark) and is not used. |
| `joomla.png` | <https://tm.joomla.org/images/stories/logos/conditional-use/Joomla_Symbol_BW_TM.png> | A [conditional use logo](https://tm.joomla.org/conditional-use-logos.html): no approval needed while it is unaltered, never enlarged, and less prominent than Studiora's own name. The coloured logo needs approval and is not used. |

WooCommerce has no logo here. Its [guidelines](https://woocommerce.com/trademark-guidelines/)
allow nobody to use it without a licence, so Studiora shows a plain shopping
bag from Lucide.

## Photographs in the built-in starters

Every photograph is dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They come from
themes in the WordPress.org directory, whose readme files name the source and
the licence. Studiora's copies are cropped, resized and saved as WebP. The
people, companies and addresses in the starters are invented.

### Business

From the HomeLot theme by Automattic. Its readme says the pictures were
**generated with AI (Midjourney)** and released under CC0. The four portraits
do not show real people. Each file says so in its own metadata (IPTC digital
source type).

| File in `starters/designs/business/assets` | File in HomeLot |
| --- | --- |
| `cedar-house.webp` | `homelot-cover-image.jpg` |
| `kitchen.webp`, `living-room.webp`, `study.webp`, `bathroom.webp` | `homelot-gallery-1.webp` to `homelot-gallery-4.webp` |
| `tom.webp`, `ingrid.webp`, `marcus.webp`, `naomi.webp` | `agent-1.webp` to `agent-4.webp` |

### Agency

From Twenty Twenty-Four by the WordPress team, which lists each one as CC0 on
rawpixel.

| File in `starters/designs/agency/assets` | File in the theme | Source |
| --- | --- | --- |
| `gallery-stair.webp` | `art-gallery.webp` | https://www.rawpixel.com/image/3286187 |
| `civic-hall.webp` | `building-exterior.webp` | https://www.rawpixel.com/image/430335 |
| `facade.webp` | `windows.webp` | https://www.rawpixel.com/image/3286615 |
| `relief.webp` | `abstract-geometric-art.webp` | https://www.rawpixel.com/image/3283970 |
| `museum-hall.webp` | `museum.webp` | https://www.rawpixel.com/image/3297419 |
| `visitor.webp` | `tourist-and-building.webp` | https://www.rawpixel.com/image/5928004 |

### Portfolio

From Twenty Twenty-Five by the WordPress team, which lists each one as CC0 on
rawpixel. The book in `stories-cover.webp` uses a public domain template by
Beatriz Fialho.

| File in `starters/designs/portfolio/assets` | File in the theme | Source |
| --- | --- | --- |
| `stories-cover.webp` | `book-image-landing.webp` | https://www.rawpixel.com/image/8799536 |
| `typewriter.webp` | `typewriter.webp` | https://www.rawpixel.com/image/12240004 |
| `phacelia.webp` | `grid-flower-2.webp` | https://www.rawpixel.com/image/2222743 |
| `calla.webp` | `botany-flowers.webp` | https://www.rawpixel.com/image/8812207 |
| `hibiscus.webp` | `grid-flower-1.webp` | https://www.rawpixel.com/image/8799471 |
| `buttercup.webp` | `northern-buttercups-flowers.webp` | https://www.rawpixel.com/image/8802603 |
| `meadow.webp` | `coming-soon-bg-image.webp` | https://www.rawpixel.com/image/8800058 |
| `hill-tree.webp` | `404-image.webp` | https://www.rawpixel.com/image/13029755 |

### Restaurant

From four restaurant themes. Their readmes list the pxhere pages the pictures
came from, all CC0, but do not say which page belongs to which file.

| File in `starters/designs/restaurant/assets` | Theme and file | pxhere photos the theme lists |
| --- | --- | --- |
| `dining-room.webp`, `window-table.webp` | Vegan Cafe Restaurant, `slider2.png` and `slider3.png` | 1591695, 1617698, 1615240 |
| `long-table.webp`, `plating.webp` | Fine Dining Restaurant, `banner1.jpg` and `default-header.png` | 1591695, 740439, 712314, 693979, 714871, 844668 |
| `kitchen.webp` | Event Caterer, `banner2.png` | 880135, 566211, 1210788, 956979, 488170 |
| `pasta.webp` | Italian House Restaurant, `service2.png` | 1004853, 652720, 669904, 1056486 |

A photo's page is `https://pxhere.com/en/photo/` followed by its number.

The marks (`mark.svg`, `juniper-mark.svg`) were drawn for Studiora.

## Fonts in the theme preview picture

Studiora draws a theme's preview picture with Latin subsets of these fonts,
under the SIL Open Font License 1.1. The fonts stay in the app; an export only
holds the picture. The licences are beside the files in
`internal/adapters/targets/themepicture/fonts/`.

| Font | Copyright |
| --- | --- |
| Inter | Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter) |
| Gelasio | Copyright 2022 The Gelasio Project Authors (https://github.com/SorkinType/Gelasio) |

## Fonts in the built-in starters

These fonts are used under the
[SIL Open Font License 1.1](https://openfontlicense.org). The files are the
Latin subsets published by [Fontsource](https://fontsource.org), unchanged.
Each one carries its copyright notice and a link to the licence inside the
file, so the notice travels with an exported site.

| Font | Starter | Copyright |
| --- | --- | --- |
| Hanken Grotesk | Business | Copyright 2021 The Hanken Grotesk Project Authors (https://github.com/marcologous/hanken-grotesk) |
| Schibsted Grotesk | Agency | Copyright 2023 The Schibsted-Grotesk Project Authors (https://github.com/schibsted/schibsted-grotesk) |
| Newsreader | Portfolio | Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader) |
| Instrument Sans | Portfolio | Copyright 2022 The Instrument Sans Project Authors (https://github.com/Instrument/instrument-sans) |
| Cormorant Garamond | Restaurant | Copyright 2015 The Cormorant Project Authors (github.com/CatharsisFonts/Cormorant) |
| Mulish | Restaurant | Copyright 2016 The Mulish Project Authors (https://github.com/googlefonts/mulish) |

```text
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
