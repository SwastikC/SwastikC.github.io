# swastikc.github.io

My website, live at https://swastikc.github.io. It is one page of plain HTML, CSS and a little JavaScript. There is nothing to install or build: edit `index.html`, commit to `main`, and GitHub Pages publishes it within a few minutes.

## What is where

| File | What it is |
|---|---|
| `index.html` | The page: text, papers, talks, observing table |
| `css/style.css`, `js/script.js` | Styling and behaviour |
| `js/figures.js` | Draws the charts |
| `js/colour.js` | The colour scales: direction of light, wavelength, temperature of a star, speed of gas |
| `js/sky.js` | The star chart and what is above the telescope right now |
| `data/figures.json` | The numbers behind the charts |
| `images/lkca15-strokes.svg` | The disk at the top: polarisation of LkCa 15, one stroke per 1.6 pixels, coloured by its direction |
| `images/disks/` | The eighteen disks, all cut to the same physical scale, each in the colour of its star |
| `images/research/` | The LkCa 15 images. `lkca15-qu.webp` holds the polarisation data for the polariser |
| `images/sky.svg` | The star chart, each star in its measured colour, without the circles |
| `fonts/` | The fonts |
| `CREDITS.txt` | Licences and sources of the fonts, the star chart and the disk images |
| `cv.pdf` | The CV. `CV_Swastik.pdf` is the same file, kept for old links |
| `404.html` | Shown for wrong addresses |
| `about.html`, `contact.html`, `projects.html`, `research.html`, `website/` | Send old links to the right place |
| `llms.txt`, `robots.txt`, `sitemap.xml`, `site.webmanifest` | For search engines and browsers |

## Colour

Colour is only used where it stands for something: the direction of polarised light, a wavelength, the temperature of a star, the speed of gas, the kind of object, or the topic of a paper. Everything else is black, white or the red of hydrogen (656.28 nm).

## Common changes

**News.** Copy a line in the list under "Lately" in `index.html`.

**A paper.** Copy an entry in the `refs` list. Set `data-topic` to `disks`, `hosts` or `other`; it sets the colour of the stroke and the filter. Give the entry an `id` if something else on the page links to it. Update the count at the top of the section. The BibTeX button is made from the entry itself, so keep the form "Journal volume, page (year)" and the DOI link. Before a paper has page numbers, write "Journal, accepted (year)" and give the arXiv link.

**A talk.** Copy a line in one of the two lists under "Talks".

**An observing programme.** Copy a row of the table. A target written as `<span data-ra="69.82" data-dec="22.35">LkCa 15</span>` (J2000 degrees) gets its circle on the star chart by itself.

**A number in a chart.** Change it in `data/figures.json`, then run `node tools/figures.mjs`, which redraws the charts in `index.html`.

**The CV.** Replace both `cv.pdf` and `CV_Swastik.pdf`.

After changing `css/style.css` or anything in `js/`, change the `?v=` date where `index.html` loads them, so that returning visitors get the new version.

## Looking at it before publishing

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.
