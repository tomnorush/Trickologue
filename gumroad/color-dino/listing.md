# Color Dino: Gumroad listing text

Search engines and AI assistants read the product page through these fields, not only through `landing.html`. Gumroad shows the custom page inside a frame and writes the outer page itself:

| What they read | Where Gumroad takes it from |
|---|---|
| Page title, `og:title` | Product name |
| Meta description, `og:description` | First 150 or so characters of the description |
| Product structured data (JSON-LD) | Name, summary, first cover, price |
| Plain text beside the frame | The whole description, without formatting |

So the first paragraph of each description must stand on its own in under 150 characters. Keep facts here, in the custom page and in the files the same. Gumroad writes robots.txt (it blocks only `/purchases/`), the canonical link and the structured data; none can be edited, and no `llms.txt` can be added.

## Color Dino (kuurtm)

Name, category and additional details: unchanged.

**Summary**

> Printable dinosaur coloring book for kids 6+: 30 species, one per page, on painted prehistoric backgrounds. Instant PDF, US Letter and A4, 33 pages.

**Tags:** dinosaurs, dinosaur, coloring book, coloring pages, printable, kids printable, kids activity, homeschool, classroom, t-rex

**Description**

```html
<p><strong>Printable dinosaur coloring book for kids 6+: 30 named species on painted backgrounds. Instant PDF in US Letter and A4, for home or class.</strong></p>
<p>Every page of Color Dino is a ready-painted prehistoric landscape, with blue skies, rivers, ferns and cycads, and one big dinosaur left white for your child to color in.</p>
<p><strong>What's inside</strong></p>
<ul>
<li>30 dinosaur coloring pages, each labeled with its scientific name</li>
<li>Bonus pages: cover, "This book belongs to" and "Draw your own dinosaur"</li>
<li>Two printable PDFs, US Letter and A4 (33 pages each)</li>
<li>Print at home as often as you like for your own family or class</li>
</ul>
<p><strong>The 30 species:</strong> Tyrannosaurus (T-Rex), Triceratops, Stegosaurus, Brachiosaurus, Diplodocus, Apatosaurus, Brontosaurus, Velociraptor, Deinonychus, Spinosaurus, Ankylosaurus, Parasaurolophus, Allosaurus, Iguanodon, Pachycephalosaurus, Carnotaurus, Dilophosaurus, Giganotosaurus, Baryonyx, Protoceratops, Styracosaurus, Edmontosaurus, Archaeopteryx, Compsognathus, Gallimimus, Therizinosaurus, Oviraptor, Microraptor, Plateosaurus, Coelophysis.</p>
<p><strong>Questions</strong></p>
<p><strong>How is it different from other dinosaur coloring pages?</strong> The background is already painted in full color, with sky, rivers and ferns. Only the dinosaur is left white, so that is the part your child colors.</p>
<p><strong>Do I need a color printer?</strong> Use one if you can, because the scenery is in color. On a black and white printer it comes out in shades of grey.</p>
<p><strong>Will I get a printed book?</strong> No. Color Dino is a digital download and nothing is shipped. You get the PDFs right after checkout and print them yourself.</p>
<p><strong>Can I print more than one copy?</strong> Yes, as often as you like for your own family or class. Please don't resell or share the files.</p>
<p><strong>What age is it for?</strong> Kids 6 and up, and dinosaur fans of every age.</p>
<p><strong>What should we color with?</strong> Colored pencils and crayons work best. Thicker paper (120–160 gsm) gives the nicest result.</p>
<p><strong>Can I try it first?</strong> Yes. The <a href="https://pixelsdontcry.gumroad.com/l/color-dino-free">free sample</a> has the T-Rex, Triceratops and Stegosaurus pages.</p>
<p><strong>Who drew the pictures?</strong> The illustrations were created with AI image tools.</p>
```

## Free sample (buabs)

Name, summary, category, tags and additional details: unchanged.

**Description**

```html
<p><strong>3 free printable dinosaur coloring pages for kids: T-Rex, Triceratops and Stegosaurus on painted backgrounds. Instant PDF, US Letter and A4.</strong></p>
<p>Each page is a ready-painted prehistoric scene, with sky, river and ferns already illustrated, and one big dinosaur left white for your child to color in. Every dinosaur is labeled with its real scientific name.</p>
<p><strong>What's inside</strong></p>
<ul>
<li>3 dinosaur coloring pages: Tyrannosaurus (T-Rex), Triceratops, Stegosaurus</li>
<li>Two printable PDFs, US Letter and A4</li>
<li>Print at home as often as you like for your own family or class</li>
</ul>
<p><strong>Want all 30?</strong> The full <a href="https://pixelsdontcry.gumroad.com/l/color-dino">Color Dino printable dinosaur coloring book</a> has 30 named species, from Spinosaurus to Microraptor, plus bonus pages.</p>
<p><strong>Good to know</strong></p>
<ul>
<li>Free. Pay what you want if you'd like to support more pages.</li>
<li>For kids 6 and up. Colored pencils and crayons work best.</li>
<li>For personal and classroom use. Please don't resell or share the files.</li>
<li>The illustrations were created with AI image tools.</li>
</ul>
```
