# Third-party notices

Jithub for DeepSeek Harness is an independent DSH adaptation inspired by
[Jithub](https://github.com/Jensen-AI-dot/Jithub). It is not an official
Jithub release and is not affiliated with its authors.

The bundled catalog in `data/apps.json` is derived from the MIT-licensed
Jithub repository (v0.6.0, commit `189b9595dfcc88b4a12629840a0338049fdc5611`,
and later upstream `main` updates through `scripts/sync-upstream.mjs`) using
`data/catalog.json`, `data/windows.json`, `data/practical.json`,
`data/github.json`, and `src/summaries.json`. Earlier snapshots also informed
the category grouping and icon choices from `src/model.ts`,
`src/upstream/categories.ts`, and `data/icon-sources.json`. The original Jithub
license is reproduced verbatim in `LICENSE-JITHUB.txt`.

Jithub's README states that its application catalog comes from
[GetFoss](https://github.com/Setups-Works/getfoss) and [Scoop](https://scoop.sh/);
its practical-software dataset also references public curated lists (such as
awesome-windows, Awesome Mac, open-source-mac-os-apps and free-lunch, as
labelled in its `reference` field). We are not affiliated with those list
maintainers and only use the app names, links and metadata to help users find
official upstream releases.
Names, logos, icons, screenshots, release files and trademarks of featured
projects remain the property of their respective owners. This plugin only
links to the official GitHub repositories and release assets; it does not
bundle or redistribute those binaries.

The plugin's original source code is licensed under `LICENSE`.

## OpenUI — design inspiration

The generative picking board is conceptually inspired by
[OpenUI](https://github.com/thesysdev/openui) by Thesys and its contributors
(MIT License): a component library that constrains what a model can emit,
streaming parsing of that output, and separating generation from local
execution. Jithub implements its own small vocabulary (`Brief`, `Pick`, `Note`)
and parser in `lib/brief.js`; it does not include OpenUI source code, does not
depend on any `@openuidev/*` package, and is not an OpenUI-compatible runtime.
OpenUI's license and attribution remain with the upstream project.

## UI UX Pro Max — design reference

The interface polish in v0.2.0 was reviewed against the local design
intelligence provided by
[UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) by
Next Level Builder (MIT License). No source code, CSV data, fonts, or scripts
from that project are included in this repository, and it is not a runtime
dependency. All UI implementation and styling remain original to Jithub and
use DeepSeek Harness theme variables.
