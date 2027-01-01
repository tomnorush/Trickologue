# Trickologue web app

The same tracker as the iPhone and Android versions, as a web page that installs to the home screen and opens with no connection.

- **Everything stays on the phone.** No account, no tracking. The page's own security policy blocks it from sending data anywhere.
- **Backup.** "Save backup" writes a JSON file; "Restore backup" adds what is in it to what is already there and never removes anything. The Scriptable app's `progress.json` can be restored too.
- **No book text.** The web build never includes it, even with `--full`.

`manifest.webmanifest`, `sw.js` and `icons/` are here; the page itself comes from `app/` and `data/`.

## Build and test

```sh
npm ci                     # once: the compiler the Android page needs
node tools/build.mjs       # writes dist/web/
node tools/test-web.mjs    # needs Playwright: npm i --no-save playwright
```

To look at it on a computer: `npx serve dist/web`. Installing and offline use need `https://` or `localhost`.

## Put it online

The public copy is at <https://trickologue.lovable.app>, free and without a login. It is the Lovable project "Trickologue", which serves these files unchanged: `index.html` as `src/site/index.html`, the rest from `public/`. To update it, build, send `dist/web/` to the Lovable chat as a zip, ask it to replace those files byte for byte, and publish.

Visitors who ticked tricks on the first Lovable version keep them: the page reads the old `tricking-academy:v1` entry until it has saved its own.

GitHub Pages is a second option, and is off. To switch it on:

1. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions → Web app → Run workflow** on `main`.

The app is then at `https://tomnorush.github.io/Trickologue/`. Run the workflow again to publish later changes; phones pick them up the next time the app is opened with a connection, and show them the time after.

The files in `dist/web/` work on any other static host as they are, at the root or in a folder.

## Install on a phone

Open the address once with a connection, then:

- **iPhone:** in Safari, tap Share, then Add to Home Screen. Open it from there once while still online.
- **Android:** in Chrome, tap "Install the app" near the bottom of the page.
