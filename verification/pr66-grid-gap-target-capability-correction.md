# Grid gap coverage correction on draft #66

The original draft at d455cea failed the exact PR CI 'check' job 153969965021 (run 49953211408). Target coverage identified a real omission, not an infrastructure failure: the two new style keys were missing from the capability catalogue and there were no per-target compile/compatibility samples. The same exact targeted local tests reproduced both errors. Other jobs that depend on 'check' did not run on that PR attempt.

The narrow capability correction a4e06d0 adds both keys, checks explicit CSS emission or legitimate compatibility reporting for all registered targets, and regenerates the reference. Static HTML classifies the axes as native; WordPress/WooCommerce carry vertical gap through generated CSS on editable stacked Groups and do not reproduce a grid's horizontal gap; Drupal theme CSS is inherited but the authored grid is not imported. The full local server-tag Go suite over internal, starters and tests passed, including target coverage and regenerated-doc verification. Actual Chromium Go-backed grid-picker checks passed 4/4 and registration. No gate was relaxed.

The additional workflow-only commit b532a4264bfa0d96e1d78145fabf2aa2ac2fa6cf enables Fresh Drupal on shared theme style, HTML and capability changes on both pushes and PRs. Its test, target and fixtures are unchanged. Compared live Git objects independently: source tree abd1e111675f3db435e270b0aef28a5c6884c817, PR merge 5101759d57651d0f8c74af87b79cfea97dffc950 with same tree and parents 68882c80009ac43c28f5278258386e88a94e8d65 and b532a4264bfa0d96e1d78145fabf2aa2ac2fa6cf. Fast-forward only.

Exact final checks started: push CI 49954323257 and Drupal 49954323267; PR CI 49954329452, Drupal 49954329515, native 49954329533 and release 49954329568. The PR remains draft; none of the older runs are claimed as final acceptance, and nothing was released.

