# 0016: The ribbon follows tools, and the selection brings its own tab

**Status.** Accepted by the owner on 15 December 2026.

**Context.** Studio was built to match the TemplateToaster reference: one
ribbon tab for each region of a page (Body, Header, Menu, Slideshow,
Sidebar, Footer and so on). The same Background, Layout and Effects groups
came back in seven tabs, the row did not fit common laptops, and people had
to know the region before they could find the tool. The owner asked for a
ribbon like InDesign's. Draft PR #19 already moves in this direction.

**Decision.**

1. Permanent tabs are named after what a person wants to do, never after a
   region of the page.
2. Selecting something adds its own tabs at the end of the row, in one fixed
   place and one colour. They are named after the element, such as Image,
   List, Divider, Table or Header. They disappear with the selection.
3. Selection tabs appear at once but do not take over an open permanent tab.
   If a selection tab is already open, it changes to the new element.
4. At most two selection tabs show at a time: the element, and the shared
   region that it belongs to.
5. A command has one home. The same tool is not repeated in several tabs.
6. No tab is ever empty, and the ribbon never changes height.
7. Every command can be reached at 1,024 px in every interface language.
8. Command ids (`data-command`) stay the same when a command moves, so the
   command finder, the tests and personal shortcuts keep working.
9. What a command offers depends on the capabilities of the project's
   targets and never on the name of a CMS.

**Direction for the tabs.** Keep the ribbon structure that landed in
PR #19 while data safety is being fixed. For the ribbon phase, the owner
clarified that adding tools should not share one catch-all Insert tab.
**Container** owns layout boxes and nesting. **Elements** owns individual
content such as text, media, lists and dividers. **Components** owns prefab
sections, reusable parts and structured items such as tables and forms.
Use labelled groups and give each command just one home. Review can hold
checks, comparison, history and export readiness. The rules above stay.

**Consequences.** The reference atlas no longer decides the order or names
of the tabs. Its audit stays useful as a list of features. The look stays:
flat, light and quiet. The test that pinned the region tabs is replaced by
tests for rules 2 to 8. STUDIO-RIBBON.md describes the earlier plan.
