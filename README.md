# AEVORO website

The AEVORO website, built around the VYRA pen. `stage.js` plays the take-apart picture sequence and `vyra/` holds its pictures, part texts and the hero DNA.
Live at https://aevoroscience.com (GitHub Pages, custom domain set by the CNAME file).

Third-party libraries in lib/: GSAP (GreenSock standard license).

## Newsletter and the 6% code

The newsletter form, the code in the cart and the `#welcome=` and `#stop=` links from the email all use the "enquiry" function in aevoro-app, which must be deployed first. The discount is `PERK` in `index.html`: 6% off VYRA, never cartridges, for 12 hours after the code is emailed. When the wording beside the tick box or in the privacy notice changes, change `notice` in the form's code too.

## Full report: opening soon

The AEVORO app is still private, so the scan result says "opening soon" and offers the enquiry form instead of Register and Sign in. When the app opens to everyone, set `APP_OPEN` to `true` in `index.html`.

## Free skin scan: wrinkles, pigmentation and pores

`skin-detail.js` finds visible lines, dark spots and pores with plain pixel measurements, in a worker in the visitor's browser. No photo leaves the device and there is no paid service. `index.html` shows each one as Few, Some, Many or "Not read", and marks it on the photo.

Tested on public photos of faces (Open Images, up to about 1,000 pixels across the face), each rated by eye before the scan's answer was seen. 147 photos were used while the rules and limits were set. The finished code was then run once on 43 new photos, counting only faces it could read:

| Reading | Rated clearly present | Rated slight | Rated absent |
| --- | --- | --- | --- |
| Wrinkles | 4: 4 Many | 12: 5 Many, 3 Some, 4 Few | 21: 16 Few, 4 Some, 1 Many |
| Pigmentation | 1: 1 Some | 9: 3 Some, 6 Few | 32: 26 Few, 6 Some |
| Pores | none readable | 2: 1 Some, 1 Few | 4: 3 Few, 1 Many |

On the 147 earlier photos, faces rated clearly spotted came back 13 Many, 1 Some, 2 Few. Pores were rated properly on 40 sharp close photos: 4 of 5 clear cases came back Many, and 19 of 25 faces without came back Few. Pores are the least certain reading, and need at least 550 pixels across the face; below that the page says "Not read". The ratings were made by Claude, not a dermatologist.

Acne scars are not read. Too few labelled front-facing photos exist to test it, and dents need light from the side, while the scan asks for even light. Don't add a claim for it without a test.
