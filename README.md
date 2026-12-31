# Ivan Song — Portfolio

Personal portfolio site, rebuilt by hand from the Webflow "Home 2025" design.
Plain HTML, CSS and JavaScript: no build step and no framework.

## Run locally

Open `index.html` in a browser, or serve the folder so paths behave like production:

```sh
npx serve .
# or
python3 -m http.server 8000
```

## Structure

```
index.html          page markup (nav, hero, selected works, work history, contact)
css/styles.css      all styles; design tokens live in :root at the top
js/main.js          scroll and hover interactions
assets/images/      optimised WebP images, SVG icons, favicon
assets/fonts/       PP Neue Montreal Book, Financier Display Light
```

## Interactions

| Effect | Where |
| --- | --- |
| Smooth scrolling ([Lenis](https://github.com/darkroomengineering/lenis), loaded from jsDelivr) | `js/main.js` |
| Spinning logo flower; drag it to spin it faster and it eases back to normal speed (easter egg) | `js/main.js` (CSS `@keyframes spin` without JS) |
| Hero photos sit stacked with the centre one tilted; on hover they spring out into a fan while the centre photo straightens, lifts and grows (always fanned on touch screens) | CSS (`.hero__photo`) |
| Gradient below the hero unfolds from `rotateX(84deg)` to flat as it scrolls in | `js/main.js` sets `--bleed-angle` |
| Nav switches from dark to light text once the dark section is under it | `js/main.js` sets `--nav-*` variables |
| Progressive blur behind the nav | `.site-nav__blur` (stacked masked backdrop filters) |
| Case image zoom and "View project" arrow slide on hover | CSS |
| Work-history column lines grow in on scroll | `.is-grown` added by `js/main.js` |
| Work-history row highlight and preview card on hover (follows the pointer while scrolling) | `.is-hovered` added by `js/main.js` |

All motion is reduced or disabled when the visitor has "reduce motion" turned on.

## Responsive layout

Desktop (992px and up) is the Webflow design. Below that, `css/styles.css` adds:

- **Tablet (991px and below)**: larger hero pictures, smaller headings, and the case date above its title.
- **Mobile (767px and below)**: a 6-column hero (pictures, text, then three small pictures),
  stacked case studies, and work-history rows with the company and dates on one line, without
  the column lines. With a mouse or trackpad the row preview follows the cursor; touch phones get none. The nav hides "Product Designer".
- **Small phones (479px and below)**: tighter hero and a stacked footer.
- **Touch screens**: the "View project" arrow is always shown.

## Editing content

- **Case studies**: each is an `<article class="case">` in `index.html`. Images come in
  500/800/1080/1440 px WebP sizes for `srcset`.
- **Work history**: each row is a `.job` block. The preview image and avatar for a row are
  set by the `job__popup-image--<name>` and `job__avatar--<name>` classes in `css/styles.css`.

## Deploying

Any static host works. For GitHub Pages: Settings → Pages → deploy from the `main` branch, root folder.

## Fonts

The fonts are trial versions (PP Neue Montreal from Pangram Pangram, Test Financier Display
from Klim). Buy web licences before using them on a public production site.
