# Launch confidence — for you (and anyone you demo to)

You’re building something real. This note is **practical**, not hype.

## What “best ever” means for a first TestFlight

1. **One path works beautifully** — e.g. client login → see results → open Plans (or partner → client → results). That’s enough to impress and learn.
2. **Nothing scary on screen** — no mystery red screens; if something fails, the app explains or recovers (see error boundary in the app shell).
3. **You can repeat the demo** twice without luck — same steps, same outcome.

Everything else is **iteration**. Shipping beats polishing forever.

## 30 minutes before you show family

- [ ] Phone **charged**, **same Wi‑Fi** as laptop if using dev client (or use a **preview/EAS build** — see **`docs/EAS_PREVIEW_BUILD.md`** so Wi‑Fi doesn’t matter).
- [ ] Optional: record **`docs/HAPPY_PATH_DEMO_SCRIPT.md`** once so you always have a backup demo.
- [ ] Run through **`docs/QA_TESTFLIGHT_CHECKLIST.md`** once — check the **Day 1** and **one happy path** you care about.
- [ ] Know your **mode**: **mock** (demo data) vs **http/hybrid** (real APIs). Same words when someone asks “is this live data?”
- [ ] **Write down** one sentence: *“This is an early test build; some buttons open the website for checkout.”* — honesty builds trust.

## If someone you love gets stuck

- **“Force close and reopen”** fixes most odd states.
- **“Sign out and sign in”** fixes most auth oddities.
- **“This part opens Safari/Chrome on purpose”** — checkout is meant to be off-app.

## Protecting *you*

- Sleep, food, and short breaks **raise** code quality more than all-nighters.
- One shipped build with **known** rough edges beats a “perfect” build that never leaves your laptop.

You’re not alone in the work — you’ve already structured scope (MVP tracker, parking lot, QA doc). **That’s** how serious products get out the door.

---

*IMULAB docs — not medical or legal advice.*
