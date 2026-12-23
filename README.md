# AEVORO website

The AEVORO website, built around the VYRA pen. `stage.js` plays the take-apart picture sequence and `vyra/` holds its pictures, part texts and the hero DNA.
Live at https://aevoroscience.com (GitHub Pages, custom domain set by the CNAME file).

Third-party libraries in lib/: GSAP (GreenSock standard license).

## Free skin scan: wrinkles, pigmentation and pores

`skin-detail.js` finds visible lines, dark spots and pores with plain pixel measurements, in a worker in the visitor's browser. No photo leaves the device and there is no paid service. `index.html` shows each one as Few, Some, Many or "Not read", and marks it on the photo.

Limits were set on 53 public photos of faces and then checked on 94 others, each rated by eye before the scan's answer was seen (Open Images, at up to about 1,000 pixels across the face). Results on those 94, counting only faces the scan could read:

| Reading | Faces where it is clearly present | Faces where it is not |
| --- | --- | --- |
| Wrinkles | 26: 22 Many, 4 Some, 0 Few | 29: 21 Few, 7 Some, 1 Many |
| Pigmentation | 8: 6 Many, 1 Some, 1 Few | 58: 48 Few, 7 Some, 3 Many |
| Pores (39 of the sharpest photos) | 5: 4 Many, 1 Some, 0 Few | 25: 19 Few, 4 Some, 2 Many |

On an earlier group rated from smaller pictures, pores matched less well (5 of 15 faces rated "none" came back as Many), so pores are the least certain reading. They need at least 550 pixels across the face, otherwise the page says "Not read". The pigmentation rule was adjusted using the first 54 of the 94 photos, so only the last 40 are a fully separate check for it. The ratings were made by Claude, not a dermatologist.

Acne scars are not read. Too few labelled front-facing photos exist to test it, and dents need light from the side, while the scan asks for even light. Don't add a claim for it without a test.
