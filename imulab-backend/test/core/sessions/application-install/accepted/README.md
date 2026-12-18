# Frozen accepted installer inputs

Byte-identical copies, from baseline `6955b93`, of the sources the reviewed staging install package (migrations 1 to 3) was built from: `migrate.mjs`, `errors.mjs` and migrations `0001` to `0003`. `build-package.mjs` hashes and imports these copies, never the live `src/persistence` files, so the historical install package stays reproducible when the live migration list grows (migration 4 `athlete_profiles`). The pinned hashes in `build-package.mjs` and `manifest.json` are unchanged. Do not edit these files.
