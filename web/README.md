# Chancel Mews website

Static website for Chancel Mews, three detached homes at Eccles, Norfolk. Plain HTML, CSS and JavaScript with no build step, so the contents of this folder can be uploaded to a static host as they are.

Run it locally from this folder with `python3 -m http.server`, then open http://localhost:8000. Opening the files directly from disk will not load the film once one is set.

## Pages
- `index.html`: hero, scroll tour with live plan, the three homes, gallery, location and enquiry form.
- `chancel-house.html`, `saxon-house.html`, `glebe-house.html`: one page per home (figures, floor plan spaces, images, enquiry link).
- `404.html`: page not found.

## Files
- `site.js`: shared header, footer, lightbox and enquiry form, plus the `SITE` settings at the top: the three homes, the gallery slots (6 exterior and 6 interior), the brochure file and the enquiry route.
- `tour.js`: the scroll tour. Everything to change is in the `TOUR` object at the top.
- `styles.css`: brand styling (Nunito, deep red-brown #684437 on warm ivory, from the R02 information pack).
- `brand/`: stacked logo (unaltered), tower icon cropped from it, 5% tower repeat tile.
- `fonts/`: Nunito variable font as WOFF2, cut down to the Latin characters the site uses, and its SIL Open Font License. The site loads no files from other websites.
- `img/`: renders as WebP at 1200 and 2400 pixels wide, plus `share.jpg`, the picture shown when a link to the site is shared.
- `_headers`: Cloudflare Pages settings. It keeps search engines off the free `pages.dev` address; a custom domain is not affected.

## What is standing in for now
- **Tour film.** `TOUR.video` is empty, so the tour shows still renders. Stops with a render zoom gently as you scroll; stops without one show a dimmed holding image and a "to follow" tag. When the film arrives, encode it with `ffmpeg -i in.mp4 -an -vf scale=1600:-2 -c:v libx264 -crf 26 -g 10 -movflags +faststart tour.mp4`, keep it under 25 MB (Cloudflare's limit for one file), set `TOUR.video` to its path, and set each chapter's `from` to the point in the film (0 to 1) where that stop begins.
- **Plans.** The site plan and the Glebe House floor plans in the tour are indicative diagrams. Replace the drawings in `TOUR.floors` and the `route` points with the real ones.
- **Enquiries.** The form is not connected. Set `SITE.enquiry.endpoint` to a form service address, or `SITE.enquiry.email` to open the visitor's email program. Until then it sends nothing and says so.
- **Brochure.** Set `SITE.brochure` to the PDF path to turn the "Brochure to follow" line into a download link.
- **Images.** Two exterior and six interior gallery slots, the Saxon House visual and each home's floor plans are empty. Fill them in `SITE.gallery` and `SITE.homes`.

## Hosting on Cloudflare Pages (free plan)
The site is deployed to the Pages project `chancel-mews`, at https://chancel-mews.pages.dev. To update it by hand:

1. Zip the contents of this folder, leaving out `README.md`.
2. In the Cloudflare dashboard choose Create application, Get started, Drag and drop your files. Name the project, drop the zip in and deploy.
3. To update the site later, open the project, choose Create a new deployment and drop in a new zip.

Limits on the free plan: 25 MB for any one file and 1,000 files per drag-and-drop upload. Cloudflare serves `404.html` for missing pages and drops `.html` from addresses on its own. A project made this way cannot later be switched to deploy from GitHub.

## Before release
Floor areas are indicative figures from the drawings and must be confirmed. The pairing of each render with a home must be checked against the drawings. Public copy uses the house names only; plot numbers stay on drawings. Once the domain is known, change each page's `og:image` to the full address of `img/share.jpg`, because link previews need a full address.
