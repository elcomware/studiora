# Pending row authoring batch: exact source manifest

Integration dependency: #49 must be merged and its exact tree must match 3c4b20c2603301684984b35022197f88c9b1b46a. Do not stage against a different tree without a new application and verification. The commits below are separate source changes; combine them in one new product draft to avoid duplicating the complete hosted check cycle.

## Chosen-column movement and removal

Staged tree: 0c70074349c4c3e56cda2e6570bb9ee851199f17.
Patch: [chosen column](dev-row-05-chosen-column-staged.patch.txt).

- abf96b86c1f74e0d93225ff9278d8891b7cde508  frontend/e2e/chosen-column-removal.spec.ts
- b40a5510f9f9497f54137267f6774dedfacc4ec4  frontend/src/i18n/messages.ts
- b589c1ebcc8b25874cd65d962eaa1ed88d91b7f9  frontend/src/studio/ColumnRemovalDialog.tsx
- fe9b7cb880dc5369f137ad1afdb6f89f72c4e41d  frontend/src/studio/Inspector.tsx
- e06d1080683b4c6882482ce6aab18f5bb85225cf  frontend/src/studio/Studio.tsx
- f4174165ad81a072bea52953442fa4077ba6421d  frontend/src/studio/columnRemoval.test.ts
- e7b46eaf92292694024c4fb13d1e3fd9942946b7  frontend/src/studio/columnRemoval.ts

## Row count typing and stepping

Staged tree: ae2d992c9220727f477c1ef527d32b239f48dce1, based on the chosen-column tree above.
Patch: [numeric count](dev-row-04-numeric-count-staged.patch.txt).

- 604ae1d3eda0dbf11c4aa25934e3c3d3a7a569d6  frontend/e2e/numeric-row-count.spec.ts
- b8d3a09f12fcbcc3e81dddbe067d3a066df4c5b4  frontend/e2e/row-shrink.spec.ts
- 439640f8f4a3c3726b861843b8c568d841c71b27  frontend/src/i18n/messages.ts
- 78fe5369d5f57cd36102f79dcebcf297144b04c9  frontend/src/studio/ColumnRatioField.tsx
- 769131b834054b94edbb190725aa9e9fe4272ff0  frontend/src/studio/Inspector.tsx

Local final cumulative receipt: 18 real browser cases (including both added flows and dialog axe), 218 frontend tests, type check and production bundle. No hosted claim for these trees yet.
