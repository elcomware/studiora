# 0020: Add-ons are signed packs whose code runs as WebAssembly

**Context.** Some features are made and released apart from the app. Go code
cannot be added to a built program in a way that works on every system, and
the app must stay complete without any add-on.

**Decision.** An add-on is one file in the user's add-ons folder. The app
reads it whole into memory, checks an Ed25519 signature and the hash of every
file, and only then uses it. Its code is WebAssembly, run by wazero: the same
file works on every system, and it has no files, network, clock or
environment. A signed licence file names the products, the computers and the
last paid day.

**The paid year (changed 26 December 2026).** Add-ons are sold by the year, so
they lock seven days after the last paid day and open again when a renewed
licence arrives. A licence fetched online also names the day by which the app
must have asked again; one made for a computer without internet does not. The
free app is not touched: projects open, change and export with everything
already in them, and exported websites check nothing. An export says which
add-on it left out. The date comes from the computer's clock, and only a clock
older than the licence itself is corrected; more would punish honest users with
a wrong clock and stop nobody else.

The studio service asks add-ons after a target has compiled. Wrapping the
targets instead would hide their optional interfaces.

**Consequences.**

- A pack that is missing, not covered, broken or too slow leaves the app as it
  is without it. An export then says what it left out.
- This build trusts no key yet, so it loads no add-on. Private keys are never
  in a repository. Builds with the tag `addontestkeys` take test keys from the
  environment; releases never use that tag.
- The code is prepared in memory at each start, in the background. Keeping the
  prepared code on disk would be faster, but it would run without a check.
- `STUDIORA_ADDONS_DIR` and `STUDIORA_LICENCES_DIR` choose other places, for
  servers.

**Screens.** A pack can bring a screen as a JavaScript module. Unlike its other
code, it runs with the app's rights, because it draws inside the Studio. That
is acceptable only because the same signature check comes first and we alone
hold the key; opening packs to other makers would need another way. The module
gets what it may use from the app and imports nothing, so the app can change
underneath.

**Activation.** With a key, the app asks a licence service for the signed
licence and the packs. It sends the key and a random code for this computer,
and nothing about projects. Plans and prices on the Add-ons screen come from
the service too, so the shop can change them without a new version of the app.
About once a month it asks for a renewed licence.
Only the service's own word "withdrawn" removes a licence; no answer, a fault
or another refusal changes nothing. Without internet, the licence and the packs
come as files. This build knows no service, so it sends nothing and hides the
Add-ons screen. The key is kept beside its licence, in a file only the user can
read, because the service keeps no record.

**Several licences.** A plan and add-ons bought alone each have a key, so the
app keeps any number of licences, by id, in the `licences` folder. A pack runs
when one of them covers it. A new key never replaces another; each is removed
by itself, which frees its place.
