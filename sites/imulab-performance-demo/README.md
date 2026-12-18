# IMULAB performance investor demo

Static website, published with Sites. Public access was requested by the user on 16 October 2026. All member information and outcomes are scripted examples.

The app content is in `dist/index.html`; tactile interaction is in `dist/motion.js` and `dist/motion.css`. The active artwork is `dist/assets/imulab-knit-layers-v3.png` with `dist/assets/imulab-fabric-cocoon-v2.png`. No Shopify, accounts, analytics or data integrations are required by this code.

Each layer opens with one continuous 1.7-second press / lift / macro camera path, followed by the content reveal. A critically damped spring follows horizontal dragging and settles on release. Animation frames stop once objects rest. The image is decoded once and each object is drawn into its own small canvas, avoiding repeated enlargement of the entire atlas. Upper objects retain their overlap while a lower object emerges. Hit areas follow the exposed faces so adjacent objects do not intercept taps. The cocoon image is decoded before entry. Information scrolls within the enclosing textile background. Escape cancels an active entry; reduced-motion preference skips the zoom and spring. The tour and plan are interactive; Restart demo resets the sample state.

This uses generated raster artwork and browser animation, not a simulated 3D fabric mesh. The small press deformation and movement suggest weight; there is no physical cloth solver or arbitrary 3D rotation. All navigation is local to the browser. Search-index exclusion is requested through meta/robots directives; it is not an access restriction.

QA: all five named layers opened their correct content and returned successfully. Horizontal swipe into Recovery, Escape cancellation, 320px and 390px mobile layouts and the 1200px desktop composition were checked in the local browser. The guided tour and plan remain available. This is responsive browser QA, not a guarantee of performance on every physical device. No real health recommendations or clinical services are connected.

## Artwork direction

Built-in image generation was used. The rounded reference locked by the user was recovered from the original conversation and used directly for the v3 extraction. The fuller right shoulders, continuous closed undersides and fine knitted material replace the flatter v2 objects. Red and petrol blue are retained; the later amber, jade and plum palette is retained. See [the exact asset prompt and paths](ARTWORK.md). The existing textured cocoon and dark central reading area are preserved.
