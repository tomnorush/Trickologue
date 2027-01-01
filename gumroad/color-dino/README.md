# Gumroad landing page: Color Dino (kuurtm)

`landing.html` is a custom product page for the printable dinosaur coloring book, for parents and teachers. Like the Trickologue page it is one self-contained file: fonts (Grandstander, Atkinson Hyperlegible) and images are inlined, so nothing loads from outside Gumroad. It follows the viewer's light or dark setting.

`listing.md` holds the product's listing text, which is what search engines and AI assistants read first.

`landing.src.html` is the same page before inlining. Edit that one, never `landing.html`.

## What's on the page

- **A real page to try.** The hero shows the book's Tyrannosaurus page. There are ten crayons: the rainbow in order, then white, black and grey. Each press colors one part (head, neck, body, tail, legs, arms), and tapping a part colors that part with the crayon in hand. The part outlines are the `PARTS` list in the script; `t-rex-mask.webp` keeps the color off the scenery. Without the script, or if the mask is missing, the crayons are hidden and the page shows as it prints.
- **Save as JPG** downloads the T-Rex as the visitor colored it (760 × 980 px). Gumroad shows the page in a sandboxed frame without `allow-downloads`, so there the picture opens in a new tab that saves it; opened as a plain file, the page downloads directly.
- **The jungle** behind the page is `assets/jungle.webp`: [a prehistoric scene by Willgard on Pixabay](https://pixabay.com/photos/jungle-dinosaur-past-forest-7462781/), free for commercial use without credit under the Pixabay Content License, brightened and made greener. In dark mode a dark veil (`--veil`) lies over it.
- **All 30 dinosaurs**, from two sprite sheets, with names as text.
- **When did they live?** A timeline of all 30 dinosaurs, 2400 × 3000 px. It is too big to inline, so it sits on Gumroad's own file host, the only outside host Gumroad lets a page load pictures from. `hosted/` holds the files, `gumroad media upload <file>` puts them there, and the addresses are in `tools/build-landing.mjs`. Browsers pick the 1200 or 2400 px file, and a tap opens the large one. The timeline is not part of the book, and the page says so.
- **At home / In class**, what the download holds, the free 3-page sample, six questions.

Facts come from the product description. There are no reviews on the page because the product has none yet.

## What Gumroad fills in

Three buy buttons carry `data-gumroad-action="buy"` and a `data-gumroad-field="price"` span. The $9.99 inside is only a fallback. The page mentions no discount code. A link that carries a code, such as `/l/color-dino/CODE`, makes Gumroad show the reduced price in these spans.

## Build

```sh
python3 tools/subset-fonts.py color-dino    # only when new characters appear in the copy
node tools/build-landing.mjs color-dino
```

Gumroad refuses a page over 500,000 characters, so the build fails above that. The page is at about 498,000, so anything new has to replace something. It also refuses a page with an inlined image over 200,000 characters (150 KB as a file), which is why the thumbnails are in two sheets; the build checks that too. The images take most of it. They were made from the A4 book PDF: `t-rex.webp` 760 px wide, `species-1.webp` and `species-2.webp` 6 × 3 and 6 × 2 thumbnails of 184 × 220 px, `bonus.webp` three pages of 240 × 300 px.

## Publish

Last published on 31 December 2026, with the listing text in `listing.md`.

Before publishing, check that the product's files are exactly the US Letter and A4 PDFs the page promises. `publish` replaces the page that is live, and its JSON answer holds the old one in `.previous_custom_html`. Keep that file: it is the way back.

```sh
gumroad products page preview kuurtm ./gumroad/color-dino/landing.html --json --no-input --non-interactive
gumroad products page publish kuurtm ./gumroad/color-dino/landing.html --json --no-input --non-interactive > color-dino-publish.json
```

In the preview's `.sanitization_report`, only `<meta>`, `<title>` and `open` should be gone (the script puts `open` back). Check that these survived: the `data-gumroad-*` attributes, the `<canvas>`, the `<script>`, the inline `style` attributes (`--c`, `--r`, `--k`), the `data-color` attributes, the CSS `mask` and the `@font-face` rules.

On the live page, pick a crayon, save the JPG, then click a buy button through to checkout.
