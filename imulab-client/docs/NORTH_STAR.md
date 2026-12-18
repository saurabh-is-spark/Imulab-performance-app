# North star — one screen to protect

**Chosen focus:** **Client Home** (`app/(protected)/(client)/index.tsx`)

## One sentence

> The first screen a client sees should make them feel **seen**, **safe**, and **clear on one next step** — blood context, practitioner-linked care, and calm editorial UI — without promising a doctor read every line.

## Why this screen

- It’s the **emotional front door** after login.
- It already bundles **identity**, **latest panel**, **wearables**, **retest**, **James**, and paths to **order / plan / consent**.
- Polishing **here** lifts the whole product story before you scatter effort across every tab.

## “Good enough to wow” checklist (iterate; don’t require perfection)

1. **Load state** — skeleton doesn’t feel broken; error has one retry path. *(Implemented: try/catch on load; full-screen retry if no cached data; banner + retry if stale data.)*
2. **Latest blood** — one obvious tap into the panel; date + score readable at a glance. *(Cue: “View full panel breakdown →”.)*
3. **Next step** — user always sees *one* primary action (e.g. order test, open plan, link partner) based on their state. *(Hero CTA: plan ready → link practitioner if results but no partner → retest → results.)*
4. **Trust** — one short line on **educational / wellness** framing where it matters (no clinical overclaim). *(Disclaimer strip on home.)*
5. **James card** — **parked** (non-tappable; copy explains focus on practitioner flows). See `PARKING_LOT.md` to restore.
6. **Greeting** — time-aware (morning / afternoon / evening).

## This week: allowed changes

- Copy, hierarchy, empty states, and **one** new CTA logic if it’s tied to “next step.”
- Bug fixes that crash or confuse on this screen.

## This week: defer

- New tabs, new major flows, partner/admin polish — unless they **unblock** client home (e.g. data missing).

## When you feel scattered

Open **only** this file + `index.tsx`. Ask: *“Does this change make the home screen clearer for a tired person in 10 seconds?”* If not, park it in `PARKING_LOT.md`.

---

You’re not building the whole company in one day. You’re making **one doorway** worthy of the people walking through it.
