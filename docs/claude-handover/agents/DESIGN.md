# DESIGN handoff

## TL reconciliation

TL reconciliation: this handoff records the latest selected knit direction, superseding the older stone-only description. Included design references are static/prototype artifacts, not runtime or clinical acceptance. Untracked references are supplied as additions with hashes. Original Downloads videos/images are not copied.

## Owner response

This DESIGN handoff covers IMULAB’s visual direction and complete app journey. The latest work added search for genetic results, blood markers and wearable data to the PDF concepts. It did not implement live search, modify the deployed app or establish a production backend.

The accepted direction is an editorial, art-gallery experience with realistic, tactile materials. Stone was the original reference and porous stone remained a comparison option; the user subsequently selected **fine performance knit with fuller, pebble-shaped layers**. Preserve that distinction. The home sculpture remains central. Interiors retain the layer’s coloured fabric, with dark reading surfaces and **option 2 tinted buttons**. The motion brief is tactile and accordion-like: layers lift, separate and settle with substance; selection compresses the material and moves into the knit, which settles around readable content. This is a design brief, not verified production motion.

Delivered artifacts:

- [Complete app visuals, screens only](output/pdf/IMULAB-Whole-App-Search-Screens.pdf)
- [Complete app visuals with usage notes](output/pdf/IMULAB-Whole-App-Search-With-Notes.pdf)
- Authoring and handoff documentation: [README](output/app-marker-search-v6/README.md), [build source](output/app-marker-search-v6/source/build.py), [verification record](output/app-marker-search-v6/source/verification.json).

Both PDFs contain 41 pages. Search occupies pages 2-8. Existing records report 82 rendered pages inspected, no detected text collisions, and working PDF navigation checks. The renderer also depends on `output/app-product-journey-v4/source/build_journey.py`.

Local assets requiring explicit transfer checks are under `output/app-marker-search-v6/assets/`: `home-art.jpg`, `knit.jpg`, `biology.jpg`, `nutrition.jpg`, `mind.jpg`, `recovery.jpg`, `training.jpg`, `maya.jpg`, `Manrope-Regular.ttf` and `Manrope-Medium.ttf`. Original references also exist at `/Users/christymarshall/Downloads/IMULAB_performance_animated.mp4`, `/Users/christymarshall/Downloads/IMULAB_performance_loop.gif`, `/Users/christymarshall/Downloads/Layered Performance Insights.png` and `/Users/christymarshall/Downloads/IMULAB_ Inside the performance weave.png`. Their Git tracking status is not established; do not assume the private repository contains them.

The fabric direction, fuller pebble form and option 2 controls were selected. Final acceptance of the latest search screens is not recorded. Manrope and the crisp cut-chevron are present in the artifacts; explicit final approval of those details is not established. Clinical performance ranges remain authorised draft examples. Maya collaboration, access tiers and centre offers remain proposals.

Next: transfer the authoring dependency and assets, obtain design review of the search flow, then prepare implementation against the agreed integration gates. Supplied coordination context is integration `660278a`, Supabase selected, TL02 frozen, managed app-session held, and FE02 held until CORE07. No separate design commit is established. No Symphony setup or live dispatch was performed or verified here.
