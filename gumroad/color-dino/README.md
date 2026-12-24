# Gumroad landing page: Color Dino (kuurtm)

`landing.html` is a custom product page for the printable dinosaur coloring book, for parents and teachers. Like the Trickologue page it is one self-contained file: fonts (Grandstander, Atkinson Hyperlegible) and images are inlined, so nothing loads from outside Gumroad. It follows the viewer's light or dark setting.

`landing.src.html` is the same page before inlining. Edit that one, never `landing.html`.

## What's on the page

- **A real page to try.** The hero shows the book's Tyrannosaurus page. There are ten crayons: the rainbow in order, then white, black and grey. Each press colors one part (head, neck, body, tail, legs, arms), and tapping a part colors that part with the crayon in hand. The part outlines are the `PARTS` list in the script; `t-rex-mask.webp` keeps the color off the scenery. Without the script, or if the mask is missing, the crayons are hidden and the page shows as it prints.
- **Save as JPG** downloads the T-Rex as the visitor colored it (760 × 980 px). Gumroad shows the page in a sandboxed frame without `allow-downloads`, so there the picture opens in a new tab that saves it; opened as a plain file, the page downloads directly.
- **The landscape** behind the page is `assets/landscape.svg`, inlined so CSS can turn it into a night scene in dark mode. The dinosaur shapes are traced from the book's own pages.
- **All 30 dinosaurs**, from two sprite sheets, with names as text.
- **At home / In class**, what the download holds, the free 3-page sample, four questions.
- **DINO30** (30% off) appears twice and disappears by itself after 31 December 2026, 23:59 in Vilnius. It is hidden in the CSS and only the script shows it, so it can never outlive the code. Remove the `.cd-promo` lines and the script block in the new year, or change `PROMO_END` for a new code.

Facts come from the product description. There are no reviews on the page because the product has none yet.

## What Gumroad fills in

Three buy buttons carry `data-gumroad-action="buy"` and a `data-gumroad-field="price"` span. The €6.99 inside is only a fallback.

## Build

```sh
python3 tools/subset-fonts.py color-dino    # only when new characters appear in the copy
node tools/build-landing.mjs color-dino
```

Gumroad refuses a page over 500,000 characters, so the build fails above that. The page is at about 488,000, so anything new has to replace something. It also refuses a page with an inlined image over 200,000 characters (150 KB as a file), which is why the thumbnails are in two sheets; the build checks that too. The images take most of it. They were made from the A4 book PDF: `t-rex.webp` 760 px wide, `species-1.webp` and `species-2.webp` 6 × 3 and 6 × 2 thumbnails of 184 × 220 px, `bonus.webp` three pages of 240 × 300 px.

## Publish

**Before the first publish**

1. Check that the product's files are exactly the US Letter and A4 PDFs the page promises.
2. A different custom page is already live on this product, and its source is not in this repo. `publish` replaces it. The JSON answer holds the old page in `.previous_custom_html`, so keep that file: it is the way back.

```sh
gumroad products page preview kuurtm ./gumroad/color-dino/landing.html --json --no-input --non-interactive
gumroad products page publish kuurtm ./gumroad/color-dino/landing.html --json --no-input --non-interactive > color-dino-publish.json
```

In the preview's `.sanitization_report`, only `<meta>`, `<title>` and `open` should be gone (the script puts `open` back). Check that these survived: the `data-gumroad-*` attributes, the `<canvas>`, the inline `<svg>` landscape, the `<script>`, the inline `style` attributes (`--c`, `--r`, `--k`), the `data-color` attributes, the CSS `mask` and the `@font-face` rules.

On the live page, pick a crayon, save the JPG, then click a buy button through to checkout and enter DINO30.
