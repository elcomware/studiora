# 0003: WordPress Playground as the first local runtime

**Context.** A project needs a real WordPress without asking users to install
MySQL, Apache or PHP.

**Decision.** Run `@wp-playground/cli server` per project (PHP in WebAssembly,
SQLite). Persist by mounting `.studiora/wp-content` before install. Mount the
theme folder and the extracted plugin. It sits behind `ports.SiteRuntime`.

**Consequences.** Requires Node.js 24.18+ (checked at startup and shown in the
launcher). First boot downloads WordPress. A native PHP + SQLite adapter can
replace it (M4) without touching the application layer. Exports are verified
on stock MySQL/Apache WordPress, never only on Playground.
