# Catalogue covers and installation

Source-art correction within the existing release. No separate public patch announcement.

## Covers

Historical source-edition covers take priority where the book, source declaration and named illustrators can be checked. Source-declared cover images are retrieved from Project Gutenberg's designated mirror. Possible newly created transcriber covers are held for separate permission review. Matching Standard Ebooks edition covers require its CC0 dedication and a documented artist death year of 1905 or earlier. These are edition covers, not claims about first-edition artwork.

Verified source covers have priority. The original Casid collection artwork fills listings without verified source artwork, as requested by the owner. Unverified modern publisher covers are excluded. Source artwork and collection artwork have separate metadata and credits. Scanned title pages are explicitly labelled as title pages. A historical binding is not a claim about the first edition or the edition used for the reading text. Complete books and reading progress are unchanged.

Internet Archive candidates require a matching work and author, unrestricted access, an explicit public-domain statement, a publication date no later than 1905, and contributor screening. The actual first scanned leaf is inspected: a `cover` endpoint can return a title page, library bookplate or a modern scanning notice. Modern notices and uncertain images are held. Source images are resized and compressed without adding artwork, replacing type or removing source markings.

The reported Furness pamphlet uses its actual 1852 title page. Robinson's *A Hero of Ticonderoga* uses the scanned 1898 binding from the University of California Libraries. Existing credited CC0 Standard Ebooks artwork remains labelled as edition artwork, never as an original historical jacket.

The machine-readable [cover review](cover-rights-review.json) records counts, source URLs, scan metadata, credits and image hashes. Research candidates are kept outside the publication artifact. Only reviewed source images and authorised collection artwork are copied into the website. Display images retain their full aspect ratio, fit within 480 × 760 pixels and stay at or below 64 KiB each. They load as they enter the viewport; collection artwork loads through the same viewport image loader. Broken source images receive the same plain fallback. This screening does not constitute universal legal certification.

## Installation

Install app is available in the home/personal-library side menu and in App settings. Browsers that expose an installation prompt use it directly. Otherwise the same action opens platform instructions, including Brave desktop, Android and Safari on iOS/macOS. Prompt failure also falls back to instructions.

Related-app detection only recognizes GoodReadence's own manifest or app identity. Missing identifiers and unrelated origins cannot hide the install entry. Installed display modes hide the action; supported related-app detection is checked again when returning to the browser. Browsers do not provide a universal uninstall notification, so unsupported browsers re-evaluate on a fresh visit. Installation behavior is unchanged by the cover correction.

References: [Brave installation help](https://support.brave.app/hc/en-us/articles/39077114659597-How-do-I-install-and-use-Web-Apps-in-Brave), [Standard Ebooks rights](https://standardebooks.org/about/standard-ebooks-and-the-public-domain).

## Verification

`scripts/check-cover-release.cjs` verifies source records and hashes, the two reported examples, labelled title pages, safe missing/broken artwork, compact source images and unchanged edition fingerprints. The catalogue approval gate rejects generated covers. The shared `app/scripts/public-cover.js` renderer is used by client listings, static catalogue pages and book details. Catalogue pagination, bounded server searches and viewport image loading are preserved.

`scripts/check-cover-cache.cjs` verifies retirement of the old public artwork and catalogue caches and the absence of fabricated offline image responses. Saved books, annotations, provider settings and downloaded sounds are not in those caches. Missing uncached artwork produces an image failure that the shared renderer replaces with plain text. `scripts/check-cover-publication.cjs` checks every generated book page and the approved-only publication artifact.

## Current display policy

The owner requested restoration of the original collection artwork for books without verified source covers. All 5,000 listings now display an image. Verified source covers lead browsing and session shuffles, followed by historical title pages, then collection artwork. Source image provenance remains separate from `fallbackCover` artwork and is not relabelled as a historical cover. `docs/collection-art-review.json` records restored collection assets. Modern publisher jackets with uncertain rights remain excluded.

The shared cover renderer no longer inserts `noscript` elements into client-side HTML. Native lazy images support static catalogue pages without JavaScript. Legacy cover `noscript` elements remain hidden defensively so their raw markup cannot become visible text. All public pages use the landing page ivory and plum palette in both appearances.
