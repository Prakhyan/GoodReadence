# Start here

To read, open [GoodReadence](https://goodreadence.vercel.app/). Your personal books and notes belong to your browser and device, not this project folder.

## Run this local copy

1. Install Node.js LTS from [nodejs.org](https://nodejs.org/).
2. Open a terminal in the main Goodreadence folder.
3. Run `npm ci` once to install project tools.
4. Run `npm run preview` and open **http://127.0.0.1:8799**.
5. Keep the terminal open while previewing. Stop it with Ctrl+C afterwards.

Do not double-click index.html to test the reader: modules, imports and offline features need the preview web address. Local and live copies have separate browser storage. Use **Backups & sync** to move a shelf between them.

## Before editing

- See the [project map](PROJECT-MAP.md) to find the right file.
- Keep private documents, screenshots and credentials out of Git.
- Edit source files, not generated dist/ files.
- Run `npm run build:static` to regenerate public pages.
- Pushing **main** starts a live deployment. Use a separate branch or local commit for unfinished work.

[Help & FAQ](https://goodreadence.vercel.app/faq.html) covers adding books, installation and backups.
