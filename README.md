<p align="center"><img src="brand-mark.svg" width="88" alt="GoodReadence"></p>
<h1 align="center">GoodReadence</h1>
<p align="center"><strong>Good riddance to bad reads.</strong></p>
<p align="center"><a href="https://goodreadence.vercel.app/">Open the app</a> · <a href="https://goodreadence.vercel.app/library.html">Browse 13,845 books</a> · <a href="https://goodreadence.vercel.app/faq.html">Help & FAQ</a></p>

A good reader should make you want to stay with a book. **GoodReadence is a free, private reading room for PDFs and EPUBs**, built around crisp pages, tactile page turns and a shelf that remembers where you left off. Bring a book of your own, or find one in the public library. No GoodReadence account is needed.

![A public-domain classic open in GoodReadence](docs/images/reading-room.png)

<details><summary>A look at the reading room</summary>

![GoodReadence’s home page](docs/images/home.png)

</details>

## Built around the book

PDFs keep their original layout. Read two pages together, fold a single page back behind the book, or scroll. The spine, paper edges and remaining page stack follow your progress. Choose a hardcover colour and desk that suit your reading space.

EPUBs give you control of font, size, spacing and margins, including fonts you import yourself. Light, dark and dedicated night reading themes let you settle in on a phone, tablet or larger screen.

| When you want to… | GoodReadence gives you… |
| --- | --- |
| Find something to read | **13,845 complete books across 33 genres and 18 languages**, searchable by title, author and genre, with covers, descriptions, author information and available reader ratings. |
| Keep a passage | Highlights, freehand marks, bookmarks and margin notes, with search across saved notes and Markdown or text exports. |
| Read without distractions | A quiet toolbar, optional ambience, device read aloud and flexible reading views. |
| Build a reading habit | Daily goals, active reading time, history and progress charts. |
| Put documents together | PDF merging, image-to-PDF arrangement and PDF page extraction through **Combine files**. |
| Keep your shelf safe | ZIP backup and restore, QR device transfer and local-folder backups in compatible browsers. |
| Take it offline | Saved books and the cached interface work offline. Installation is optional; sounds are downloaded individually when requested. |

Public books are fetched **when you add them**, as EPUB or an optional PDF reading copy prepared on your device. Thousands of full books are not bundled into the app download. Catalogue results are paginated and covers load near the viewport.

## Start reading

1. [Open GoodReadence](https://goodreadence.vercel.app/) and enter your library.
2. Choose **Add books** for a PDF or EPUB, or **Public library** to find a classic. The menu also has a sample chapter.
3. Open a book. Your place, notes and marks are saved in this browser.

PDF and EPUB are the main formats. JPG/PNG images can be made into a PDF. DOCX and PPTX import is **experimental and text-only**; export to PDF first when layout matters.

## Private by default

Personal books are parsed in your browser and saved on your device. Basic reading needs no account. Catalogue searches, new public books and online lookups need a connection. Read aloud depends on the voices available on the device.

Browser storage can be cleared or removed by the device: keep a ZIP backup outside the browser. Optional personal-cloud connections use your own drive while the app is open and signed in. Google Drive is configured for the live app; Dropbox and OneDrive require app registrations. See [cloud setup and permissions](docs/CLOUD-SETUP.md).

## Run and explore the project

Open **[START HERE.html](START%20HERE.html)** in the local folder for a beginner-friendly guide, or see [Getting started](docs/GETTING-STARTED.md).

```sh
npm ci
npm run preview
```

Open **http://127.0.0.1:8799**. Use the preview server rather than opening index.html directly so modules, workers and browser storage have a proper web address.

| Folder | Contents |
| --- | --- |
| app/scripts/, app/styles/ | Browser app code and styles |
| features/ | Notes search, fonts, history and focused reading tools |
| src/cloud/, cloud/ | TypeScript cloud source and compiled browser modules |
| public-books/, server/ | Reviewed catalogue sources and server-side search data |
| library/, catalogue/ | Generated, crawlable book and catalogue pages |
| assets/, textures/, ambience/, vendor/ | Artwork, recordings and locally served engines |
| scripts/, docs/ | Build tools, checks and project guides |

Public entry pages and configuration stay in the root. Personal material, research, backups and retired prototypes stay out of Git. The website build publishes an explicit list of app assets.

Run `npm run build:static` to regenerate the publication in dist/. Main is connected to the live Vercel project.

- [Project map](docs/PROJECT-MAP.md) and [documentation index](docs/README.md)
- [Contributing and verification](CONTRIBUTING.md)
- [Catalogue maintenance and rights screening](docs/PUBLIC-LIBRARY.md)
- [Security](SECURITY.md) and [dependency credits](docs/DEPENDENCIES-AND-LICENSES.md)
- [Version history](CHANGELOG.md)

## Credits and rights

GoodReadence is a product of **Casid Studio**. Books, source covers and bundled libraries retain their own licences and credits. See each book’s **More Info**, its source edition and the [rights records](docs/library-rights-review.json). Catalogue screening is not a blanket worldwide copyright guarantee. This repository does not grant a blanket licence to application code or third-party material.

© 2026 Casid Studio · GoodReadence
