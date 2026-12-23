# AEVORO website

The AEVORO website, built around the VYRA pen. `stage.js` plays the take-apart picture sequence and `vyra/` holds its pictures, part texts and the hero DNA.
Live at https://aevoroscience.com (GitHub Pages, custom domain set by the CNAME file).

Third-party libraries in lib/: GSAP (GreenSock standard license).

## Newsletter and the 6% code

The newsletter form, the code in the cart and the `#welcome=` and `#stop=` links from the email all use the "enquiry" function in aevoro-app, which must be deployed first. The discount is `PERK` in `index.html`: 6% off VYRA, never cartridges, for 12 hours after the code is emailed. When the wording beside the tick box or in the privacy notice changes, change `notice` in the form's code too.

## Full report: opening soon

The AEVORO app is still private, so the scan result says "opening soon" and offers the enquiry form instead of Register and Sign in. When the app opens to everyone, set `APP_OPEN` to `true` in `index.html`.

## Free skin scan: wrinkles, fine lines, pigmentation, pimples and pores

`skin-detail.js` finds these with plain pixel measurements, in a worker in the visitor's browser. No photo leaves the device and there is no paid service. `index.html` shows each one in five steps, from "Very few" to "Very many", or "Not read", says how many it marked, and marks them on the photo. Four marks or more are never called "Very few". The lower cheeks and chin are read too, unless a beard or stubble covers them.

Tested on public photos, each rated by eye by Claude, not a dermatologist. 191 faces from Open Images and 25 photos of acne from SCIN were used while the rules and limits were set. The finished rules were then run on photos not used before: 30 faces from Open Images, and 10 face photos with red spots from SCIN. "Not read" answers are left out:

| Reading | Rated clearly present | Rated slight | Rated absent |
| --- | --- | --- | --- |
| Wrinkles | 4: 2 Very many, 2 Few | 7: 1 Many, 4 Some, 2 Few | 14: 1 Very many, 1 Many, 3 Some, 2 Few, 7 Very few |
| Fine lines | 2: 1 Few, 1 Very few | 15: 1 Very many, 3 Many, 8 Some, 3 Few | 8: 1 Some, 4 Few, 3 Very few |
| Pigmentation | none | 9: 1 Very many, 3 Some, 2 Few, 3 Very few | 21: 3 Some, 10 Few, 8 Very few |
| Pimples | 10: 5 Very many, 2 Many, 2 Some, 1 Very few | none | 30: 3 Some, 6 Few, 21 Very few |

Known weak points:

- Glasses can count as lines. Deep wrinkles count as wrinkles, so a deeply lined face can show few fine lines.
- Flushed skin can count as pimples: two flushed cheeks without spots came back Many.
- The SCIN photos have black boxes over the eyes, so the skin area and face width were set by hand for them. That is easier than a real scan.
- Pores are the least certain, and the new photos were too small to test them. Shrinking 89 sharp photos showed that they still read well at 480 pixels across the face but not at 420, so below 480 the page says "Not read".

Scars are not read. Only two or three usable labelled photos were found, too few to test it, and dents need light from the side, while the scan asks for even light. Don't add a claim for it without a test.

