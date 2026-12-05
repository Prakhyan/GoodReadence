# Library expansion to 10,000

The release adds exactly 5,000 distinct source editions and retains all previous 5,000 books, permanent links and reviewed cover images. The room experiment stays on the separate local `codex/reading-room-prototype` branch and is not included in this publication.

## Selection and permissions

Candidates come from the official Project Gutenberg metadata snapshot and its designated automated-download mirror. Selection prioritizes English editions and source-snapshot download counts, then considers a broader set of genres. A download count is a selection signal, not a reader rating.

Each approved edition has an explicit US public-domain source statement. Every named creative contributor in its source metadata has a resolved death year no later than 1945. Actual EPUB contributor credits are cross-checked against those names or uniquely dated source authorities. Parenthetical expansions are normalized; initials are accepted only against exactly one dated contributor in that same edition. Unknown or ambiguous contributors remain held. Source subtitles may extend a matching catalogue title, while changed work identities remain held. Editions with later printed copyright/publication notices require separate review.

The full EPUB is temporarily retrieved and checked for source identity, ZIP integrity and size limits, complete reading-order references, content, original licence, referenced illustrations and supported PDF-conversion characters. Duplicate screening uses stable source IDs, normalized author/work identities, source work references and normalized complete-text hashes. Separate partial volumes, adapted selections, uncertain editions and duplicate works are excluded from the published set. Equation-heavy mathematics, geometry and music-notation texts are also held for a separate rendition review: a text-only EPUB derivative may omit essential graphical notation. Review files stay in ignored research folders; they are not deployed.

This is documented rights screening, not a claim of universal worldwide copyright clearance. Gutenberg's US statement is checked separately from the CC0 licence on its catalogue metadata. The contributor cutoff is conservative for the ordinary literary-work terms in the intended India, UK and EU audience; exceptions and other countries can differ. Original notices and credits remain attached to each source edition.

Primary references: [Project Gutenberg permissions](https://www.gutenberg.org/policy/permission.html), [automated access](https://www.gutenberg.org/policy/robot_access.html), [UK literary-work term](https://www.legislation.gov.uk/ukpga/1988/48/section/12), [India Copyright Act, section 22](https://ipindia.gov.in/acts/copyright-act-1957/section-22).

## Reader experience and storage

- Browsing fetches twelve compact cards per page. Search stays on the catalogue service; the browser does not download the full search index.
- Covers are requested as they approach the viewport. Existing source-edition artwork is preserved. Where no historical cover has been verified, collection artwork is labelled separately and is not represented as an original cover.
- Ratings are published only when Open Library matches the source Gutenberg ID; unrated works remain unrated.
- Complete book files remain external. Add retrieves the chosen edition and prepares the selected EPUB or PDF reading copy for the reader's private browser library.
- Existing private shelves and reading data are not migrated or overwritten by this expansion.

## Repeatable checks

The scripts support `CATALOGUE_REVIEW_DIR` for an isolated batch. The source-review controller supports resumable checkpoints and `--stop`; preparation never publishes partial review counts as the requested expansion.

`check-library-10000.cjs` verifies the exact addition count and preserved baseline, all published permission/completeness proofs, duplicate screening, display-asset hashes, per-book static routes and separation from the room prototype. The catalogue performance/browser checks cover paginated listings, lazy images, server-side search and on-demand details. Representative new editions are also imported into EPUB/PDF reading views before publication.
