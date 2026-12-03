# Where things belong

The app stays in one checkout. Browser code and styles are grouped under **app/** so the main folder is easier to scan.

| Location | Purpose |
| --- | --- |
| START HERE.html | Local welcome page and useful links |
| index.html | Home, personal library and reader structure |
| app/scripts/, app/styles/ | Browser behaviour and app styles |
| features/ | Tools loaded when needed: notes, fonts, history and more |
| scripts/templates/landing.html | Landing-page content copied into index.html during builds |
| scripts/editorial-copy.cjs | Shared information-page copy; regenerate after editing |
| src/cloud/, cloud/ | Cloud TypeScript source and compiled browser modules |
| public-books/ | Reviewed catalogue sources, covers and local test editions |
| library/, catalogue/ | Generated book and catalogue HTML; do not hand-edit |
| server/, api/ | Catalogue search and restricted public-source streaming |
| assets/, textures/, ambience/, vendor/ | Branding, textures, recordings and bundled engines |
| docs/, scripts/ | Current guides, builds, preview and checks |
| docs/archive/, scripts/archive/ | Historical records and retired one-time tools |
| dist/ | Generated website publication; recreate with npm run build:static |
| .local/ | Private local material and migration record; not committed |
| research/, Backups/ | Local checks and personal backups; not committed |

Public entry pages, icons, manifests, catalogue metadata and deployment configuration retain their established root web addresses. **audio-cache.js** remains at the root so its service worker can control the entire app. Old root script/style addresses map to the new app/ locations for existing installed copies.

Retired prototypes remain separate. No project folder backs up a reader’s IndexedDB: export a ZIP from **Backups & sync** for that.

[Documentation index](README.md)
