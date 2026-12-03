# PRD review and local implementation

Reviewed 3 December 2026 against `GoodReadence_PRD.pdf` (11 pages) and the active vanilla JavaScript application. Local branch: `codex/prd-local-features`, based on main commit `daeefe596`. The user approved publication after the follow-up review on 3 December 2026. This feature bundle is prepared as version 1.8.0.

The request authorizes auditing and implementing the missing features throughout the PRD. The document's proposed Next.js stack and initial-phase-only note were not used to replace the current application or restrict that request. Features were added to the existing reader, then checked independently. The home page, cover display, existing reader modes, library catalogue and branding are preserved.

## Feature audit

| PRD requirement | Already present | Added on this branch | Verification and limits |
| --- | --- | --- | --- |
| Global notes/highlights search | Shelf title filter and individual-book search | Shelf-wide, on-device search of notes, indexed PDF highlights, EPUB passages/bookmarks, drawings, titles, authors and available chapter names; book/type/date filters; highlighted matches; search-to-location navigation | Tested across PDF and EPUB, Unicode/case/partial words, deleted marks, offline and phone-width layouts. Existing visual PDF highlights can be indexed explicitly, once, without parsing full books on each search. Legacy marks without dates are not assigned invented dates. |
| Master Markdown export | Per-book Markdown/text annotation export | One UTF-8 Markdown file for all books or the selected search/book/type/date filters; title/author/location and available dates; safe Markdown escaping | Actual downloaded file inspected; Unicode and paragraph breaks preserved; no full book text exported. Drawings retain a location/description; their shapes stay in ZIP backups. |
| OLED and warm amber themes | Ivory, Midnight, Light, Warm; EPUB colour controls | True black and amber EPUB reading surfaces and matching controls; additional PDF interface themes | Immediate change and persistence tested. PDF document content stays original for these two new themes; existing Midnight image-preserving behaviour is retained. No new screen-wide image-inversion filter. |
| Custom EPUB fonts | Built-in typefaces, size, spacing, margins, line width | Local TTF/OTF/WOFF2 import, preview, select, remove, built-in fallback; signatures, 10 MB limit and browser font validation; persistent IndexedDB files | Actual TTF import/reload/removal and ZIP roundtrip tested. All three signatures tested; actual OTF/WOFF2 rendering remains dependent on the device's FontFace implementation. PDF typography is unchanged. Fonts load only when selected or needed by an open book. |
| BYOC replication | Google/Dropbox/OneDrive adapters; in-memory OAuth; PKCE for Dropbox/OneDrive; app-folder scopes; 100 MB chunked uploads; vector-clock conflict copies; lazy downloads; offline pending state | First-connection merge preview; metadata-only/book-file toggle; compatible EPUB type preferences (custom font binaries/references remain local); progress review; file-identity guard | Two isolated browser libraries tested with simulated provider storage, actual IndexedDB, offline/reconnect and real EPUB reading. All three adapter upload/auth-expiry tests pass. Real provider-account testing is still required. |
| Reading position conflict prompt | Active books were protected from immediate replacement; concurrent changes retained as copies | Quiet review notice plus Jump / Keep / Decide later; deferred decisions persist; backward positions supported; resolution adopts the remote clock then advances the local revision; notes retained | Actual IndexedDB tests cover no automatic jump, defer, keep, intentional backward jump, incoming notes and no repeat prompt for the resolved revision. Concurrent edits retain a readable recovery copy. |
| Narration | Local-voice PDF/EPUB reading of the visible view; stop on navigation | EPUB play/pause/resume/stop, sentence previous/next, voice selection, 0.5–2× speed, independent volume, optional ambience ducking; explicit permission for labelled online voices; preferences | Lifecycle/consent/speed/ducking tested with a deterministic Web Speech double. Real installed voices and mobile audio restrictions vary; naturalness is supplied by the device, not an AI speech service. Narration stops at the end of the selected/visible passage and on navigation, close or backgrounding. |
| Reading history and statistics | Daily goals, reading time chart, calendar, book completion and streak display | Stable session records; local-day and per-book aggregates; total/today/week/month/current/longest streak; 91-day activity calendar; CSV/JSON export; tracking toggle; 3/5/10-minute idle threshold; clear-history confirmation | Actual Web Locks/IndexedDB two-tab test verifies no double counting, idle cutoff, hidden-tab pause and propagated opt-out. Five-minute qualifying days, midnight splitting, duplicate session IDs and safe CSV tested. Earlier Stats stay intact; detailed history is not fabricated from old totals. |
| Article to EPUB | No article importer | Preview and edit title/author/source, local HTML extraction, pasted-text fallback, direct Wikipedia import and existing permitted Standard Ebooks origin; standards-structured EPUB; offline shelf save; content identity prevents duplicate article imports | Hostile HTML test verifies no script execution/resource leaks. Saved attributed EPUB opens in the existing reader offline. External images and active content are omitted. Most other sites require paste/saved HTML; no general-purpose proxy or backend was added. |
| Existing local-first features | IndexedDB books, annotations and progress; ZIP backup/restore; local-folder backup; QR/WebRTC transfer; optional sound downloads; offline app pages | ZIP capture/restore extended to fonts and detailed history; optional modules included in the offline shell and static publication list | ZIP font/history roundtrips (including restoring fonts without overwriting existing books), existing offline/PDF import/sound behaviour and navigation regressions checked. Audio remains opt-in. Existing QR transport is reused, not replaced. |

## Where to find the additions

- Personal shelf, bottom tools: **Notes & highlights**, **Save an article**, **Reading history**.
- EPUB **Aa**: OLED/amber themes and **Your fonts**.
- EPUB **Read aloud**: local/online voice choice, sentence controls, speed, volume and ambience ducking.
- Reader **Stats**: **Reading history & export**.
- **Backup & transfer → Your cloud**: connection preview, file toggle and **Review reading positions**.
- Full ZIP backups include imported fonts and detailed history. A single-book QR transfer does not silently include the device's complete history or fonts.

## Storage and compatibility

No reset, deletion or database-version migration was introduced. Existing `casid` version 1 stores `b` (books) and `f` (files) remain primary. Optional font files use `f` keys `gr:font:<uuid>`. Detailed sessions use `f['gr:reading-history']`, schema 1, with unique session IDs and a generation marker so clearing history cannot be undone by a stale recording tab. History writes merge transactionally; checkpoints happen every 30 seconds while a visible, active book holds the reading lock. Idle time stops at the configured threshold. Browser/process termination can lose the most recent checkpoint interval. History is limited to 50,000 session records; recording stops with an export/clear message at the limit rather than silently discarding older entries.

Book metadata adds available chapter names/authors, note dates, stable IDs/dates for new EPUB marks, cached text keyed to existing PDF highlight rectangles and recorded progress decisions. Older annotations continue to work. Removing a custom font clears its active references and restores built-in typography. Nonexistent fonts after a book-only restore fall back safely.

Cloud version 2 is retained. Pending progress choices live in the existing cloud settings store. Vector clocks govern causality; timestamps do not decide concurrent data loss. Concurrent whole-book reading-data revisions are preserved as separate copies rather than destructively merging arbitrary overlapping annotations. Causal removals travel in those complete revisions. Removing a synced book locally still keeps the cloud copy; destructive cross-device deletion is not offered. Dropbox/OneDrive use revision checks; Google uses recoverable per-device journals plus its shared index. Compatible EPUB preferences replicate without uploading custom font files. Session history is not uploaded to cloud providers by this addition.

## Dependencies and safety

- Added pinned `@mozilla/readability` 0.6.0 and DOMPurify 3.5.1, with local bundles, licenses and SHA-256 pins. These load only when HTML extraction is requested. EPUB packaging reuses existing fflate; no framework, paid service or server extraction endpoint was added.
- Readability is an extractor, not a sanitizer. HTML is sanitized before extraction and the resulting XHTML is rebuilt from a small structural allowlist, without source scripts, event attributes, frames, remote images or executable URLs. Preview uses safe DOM nodes. Source title/author text is escaped in generated XML.
- Direct retrieval omits cookies and credentials, disallows redirects, limits responses to 2 MB and times out after 15 seconds. It is restricted to already permitted origins. Private/local/non-HTTPS/credential-bearing/custom-port URLs are rejected. Other websites use manual paste/HTML fallback. Existing CSP is not widened.
- OAuth tokens remain in memory and are excluded from exports. Existing narrow provider permissions remain unchanged. No new cloud credentials were created or read.
- Native local speech is the default. Online voices need an explicit per-opening permission check before text is spoken by that provider.
- Production dependency audit: **0 reported vulnerabilities** at review time. This is not a guarantee against all future vulnerabilities.

Implementation references: [Mozilla Readability security guidance](https://github.com/mozilla/readability/blob/main/SECURITY.md), [Readability usage](https://github.com/mozilla/readability), [MediaWiki cross-origin API](https://www.mediawiki.org/wiki/API:Cross-site_requests), [MediaWiki article parsing](https://www.mediawiki.org/wiki/API:Parsing_wikitext).

## Checks

The checked-in scripts provide repeatable verification:

| Check | Evidence |
| --- | --- |
| `check-prd-core.mjs` | Search/filter/deletion, Markdown Unicode/escaping/immutability, font signatures/size, local dates, streaks, session deduplication, CSV safety, URL validation, EPUB structure and attribution |
| `check-prd-browser.cjs` | Real EPUB import, cross-book search navigation, OLED, persistent font select/remove, ZIP font roundtrip, actual Markdown download and 390px layout |
| `check-prd-pdf-browser.cjs` | Real PDF text extraction from saved rectangles, offline search-to-page, live deletion and four-page canvas-cache bound |
| `check-prd-extended-browser.cjs` | Hostile HTML/no resource leaks, article EPUB offline reading, narration lifecycle/consent double, tracking opt-out, history ZIP roundtrip |
| `check-prd-activity-browser.cjs` | Real two-tab reading lock, idle cutoff, hidden-tab pause, transactional checkpoints and cross-tab opt-out |
| `check-prd-cloud-browser.cjs` | Persistent progress review/resolution and notes, metadata-only sync, optional file upload and disconnect safety |
| `check-prd-offline.cjs` | Installed service-worker reload offline, lazy-loaded search/article tools, EPUB save/open, amber mode and history |
| Existing cloud core/browser tests | Three provider upload/auth-expiry implementations; two-device lazy restore, concurrent notes, offline queue and recovery |
| Existing navigation/offline tests | Phone navigation, themes, install flow, book turn/cache, optional sounds, offline information pages and PDF import |
| Vendor pins/security audit/static build | Local bundle/version hashes, dependency advisory audit and explicit publication artifact |

Search benchmark: 5,000 sample annotations averaged approximately **8 ms** per query on this Windows PC. No Worker was needed for that measured index; expensive document parsing is not performed while typing. The startup diagnostic alternated five fresh baseline/current desktop browser contexts. It showed approximately 328 ms versus 305 ms median DOM-ready time and about 35 KB additional initially fetched resources (roughly 4.4%). These timings are noisy diagnostics, not a claim that the app became faster or an Android certification. Extraction libraries and imported fonts are not loaded for the initial shelf.

## Still requiring external setup or validation

1. **Real cloud-account validation.** Google has a public client ID, but a successful real two-device Google OAuth roundtrip is not claimed. Dropbox/OneDrive need their app registrations/public client IDs (Dropbox must be App Folder). Existing `docs` cloud setup instructions are retained. No secrets belong in frontend configuration.
2. **Physical devices and other browser engines.** Chrome/Edge-family desktop automation and phone viewport tests passed. Real Android/iOS, Safari, Firefox, installed PWA lifecycle, device speech voices and actual OTF/WOFF2 samples still need representative-device testing before production release.
3. **Arbitrary URL extraction and remote images.** Intentionally not enabled: a server fetcher, general proxy, paywall bypass, external article-image downloads, or guaranteed import from every website. Paste/saved HTML works locally. A server importer would require its separate infrastructure and abuse/security review.
4. **No continuous background guarantee.** Sync and recording run while the app/browser allows them. Nothing claims to run after an installed app is closed. Tokens can require reconnection. Local storage can still be evicted or manually cleared; ZIP/local-folder backups remain important.

## Review, release and rollback

Start a local preview with `npm run preview`; open the printed localhost link. The current review session also uses `http://127.0.0.1:8806/index.html?library=1`. Test with disposable copies of personal books before broad rollout.

The user subsequently approved merging the reviewed feature branch and follow-up changes to GitHub main and Vercel. Version 1.8.0 groups the feature bundle in one concise release summary. The offline shell cache moves from v57 to v59 and the catalogue cache to v4; personal IndexedDB data and opt-in sound caches are preserved. Rolling back the branch removes the new controls but must not delete the extra font/history records; export a ZIP before switching versions. Older app versions cannot restore the new auxiliary records, so use this candidate or a later compatible version to restore its complete ZIP backups.
