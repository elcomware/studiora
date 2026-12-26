# 0021: A page can hold its words in several languages

**Context.** A second language used to mean a copy of every page, layout,
header, footer and menu. A change of look had to be made once per language,
and the copies drifted apart. The owner asked for one page whose text can be
written in several languages, seen while designing and in previews.

**Decision.**

1. The words of another language sit beside the original ones, on the element,
   page or menu item they belong to, by language tag. Everything else (look,
   order, pictures, links) exists once. Text therefore moves, copies and
   disappears with what it belongs to; elements need no ids.
2. A translation keeps the original it was written from. When the original
   changes, it is marked for another look instead of being dropped.
3. `Document.EachLanguage` turns such a design into ordinary pages, one for
   each language, linked as page versions already are. The application does
   this before a target compiles, so no target knows about translations and
   every present and later CMS gets them. `OriginPath` leads from what a
   target names back to what the author made.
4. For a language that reads the other way, the same step swaps what was
   placed by side, as it does for a separate page version.
5. Text without a translation shows the original. The export report counts
   it. A language can stay hidden while it is prepared: previews show it,
   exports leave it out.
6. Separate page versions stay, and win over translations for their page.
   They fit pages that must differ by more than their words. Their links to
   a page that holds the language itself lead to it in that language, as do
   those of layouts, parts and menus only they show. The editor no longer
   makes them for a new language: it keeps them for older projects, shows a
   page and its versions as one row, and leads to joining them.
7. An add-on can bring a plugin that shows the languages on the website
   itself. Then the pages stay whole: a target compiles only the original
   words, and still knows nothing about translations. Without the add-on the
   same design exports as above, and the export says so if the last one was
   different.
8. The design core sets no limit on the number of languages. The editor
   offers two on a page; opening, saving and exporting never ask.
9. A section of a page can show only in chosen languages (`languages`, schema
   30), so pages that differ by whole sections still are one page. Only the
   sections themselves, not elements inside them: taking a cell out of a grid
   or a tab out of its row would break what holds it. The page's own language
   is written `original`, so that its tag can change.

**Consequences.** Each language gets a layout, header, footer and menus of its
own in a CMS, as separate versions already did, because a CMS edits those
without knowing their origin. Exports grow with the number of languages. A
theme's language switcher in WordPress links the versions Studiora published;
addresses such as `/fr/` still need a translation plugin. A language can
have a font of its own, and room for its headings (`:lang()` rules, so a
plugin that shows every language on one page needs nothing for it). Prices per
currency are not part of this decision.
