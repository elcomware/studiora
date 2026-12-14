# Studiora interface localization

**Goal:** A complete English and French operator interface, with a device-local setting independent of every project's website language.

**Architecture:** Keep captions and errors that belong to Studiora in typed catalogs, with an explicit locale for date and number formatting. Translate display text at the UI boundary, never page titles, menus, slugs, saved documents or WordPress block markup. Keep English as the existing default.

## Checks and work order

- [ ] Introduce the typed catalog, interpolation checks and locale validation. Keep any public switch unavailable while coverage is partial.
- [ ] Translate the launcher, wizard, project view, preferences and dialogs. Check keyboard and accessibility labels as well as visible text.
- [ ] Translate the editor shell, ribbon, command search, inspectors, history, library and export results. Retain the existing English keyword matches alongside localized searches.
- [ ] Format app dates and counts through Intl under the app locale, without modifying stored timestamps or emitted sites.
- [ ] Enable the switch only after the visible app has French coverage. Exercise switching, reload, editing and export in a real browser and check both labels and unchanged authored content.
- [ ] Treat multilingual website content and generated CMS translations as a separate contract. This work must not imply they are done.
