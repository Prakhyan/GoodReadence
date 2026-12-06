# Broad catalogue expansion

This batch extends the existing 10,000-book catalogue. The exact published total, addition IDs, genre and language counts, and preserved baseline fingerprints are in [the release manifest](library-broad-review.json). It does not include the separate room prototype.

## Selection and permission

The batch rotates through subject and language groups, using source-snapshot download activity within each group. Fiction, essays, history, philosophy, nature, science, travel and other subjects are eligible. Download activity is not presented as a reader rating.

Every published addition has an explicit US public-domain content statement in its source metadata and actual EPUB. Named creative contributors are resolved and deceased by 1945. Actual edition credits are checked, including translators and editors. The catalogue metadata's CC0 licence is never treated as permission for a book's contents. Uncertain contributors, newer copyright notices, partial volumes, chapter-only downloads, previews and review-only records are held.

Free access and an informal nonprofit purpose do not establish reuse permission. No unlicensed or uncertain copies are admitted by this batch. Explicit noncommercial licences may support a future, separately reviewed source integration; they are not silently treated as public domain. Gutenberg's source statement applies to the United States, while the contributor screening is conservative for ordinary literary-work terms in India, the UK and EU. This is documented screening, not worldwide legal certification. Source notices and credits are retained.

Primary references: [Gutenberg permissions](https://www.gutenberg.org/policy/permission.html), [automated access](https://www.gutenberg.org/policy/robot_access.html), and [Creative Commons guidance on noncommercial use](https://creativecommons.org/faq/#does-my-use-violate-the-noncommercial-clause-of-the-licenses).

## What was checked

Each proposed addition is temporarily retrieved in full from the designated automated-download mirror. ZIP integrity, safe paths, package identity, complete reading order, chapter contents, referenced assets and supported PDF font characters are checked. Gutenberg's marker-delimited licence boilerplate is excluded from the substantive-text threshold: new additions require at least 5,000 body words. Extremely large collected texts and diagram/notation-dependent editions need a separate rendition review. These are complete source text editions; no claim is made that text-only derivatives reproduce every illustration of every print edition.

Every published addition is also opened by the real `GRBookArchive.read` parser in an isolated phone-sized browser context. The audit records parser hash, readable sections, characters and reading-order count. This is a parser/openability check for each edition, not a claim that someone has visually read every page. Representative new editions are additionally converted to PDF and opened with PDF.js, with beginning, middle and ending text checks and a rendered sample. Live import checks cover actual remote download, visible progress, the choice to continue browsing or return to the private shelf, opening the saved book and offline navigation.

Duplicate screening combines source IDs, complete-text digests, author/work identities, known work references and conservative same-author title-overlap holds. The previous comparison digest is retained for compatibility, with a correctly delimited body digest recorded separately. Existing editions, permanent URLs and reviewed covers stay intact.

## Browsing and storage

The catalogue still serves twelve compact listings per page. Search, genre and language filters run on the catalogue service; the browser never downloads the full search index. Cover requests wait until they approach the viewport. Source-edition covers keep their provenance. Separate collection artwork is labelled and is not described as an original cover. Ratings are included only where an actual Open Library rating matches the source ID.

Full books remain remote and are fetched only when a reader chooses Add. No book payloads, review downloads, research inventories or private reading data enter the deployment. Existing saved shelves are untouched.

## Repeating the checks

The isolated review uses `CATALOGUE_REVIEW_DIR`, `CATALOGUE_MIN_BODY_WORDS=5000` and `CATALOGUE_RUNTIME_REVIEW=1`. `--stop` finishes active editions and saves a resumable checkpoint. Preparation does not publish inventory counts. `CATALOGUE_PUBLISH_ALL=1` stages the actual accepted set without imposing a round-number quota; publication holds can reduce it further.

Run `test:catalogue:review`, `test:catalogue:download`, `test:library:broad`, `test:catalogue:languages`, `test:catalogue`, `test:product-facts` and `test:project` after building. Historical 10,000-book checks continue to verify their original subset. Production publication must be checked against the current release version and manifest total before it is reported live.
