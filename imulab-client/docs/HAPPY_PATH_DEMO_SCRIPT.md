# Happy-path screen recording script (~3–5 minutes)

Use this to record **one reliable demo** for family, investors, or testers. Turn on **Do Not Disturb**, use **mock** backend unless you intend to show live APIs.

## Before you hit record

- [ ] Build: **EAS preview** on device (see `docs/EAS_PREVIEW_BUILD.md`) or **Expo Go** + same Wi‑Fi as laptop.
- [ ] **Portrait**, brightness up, **show taps** on (iOS: Settings → Control Center; Android: Developer options).
- [ ] Know your **demo account** (see `README.md` → Demo Accounts).

---

## Path A — Client (wellness + results)

1. **0:00** — Open app cold → login screen. Say: *“This is the IMULAB client app.”*
2. **0:15** — Log in as **client** (`client@imulab.com` / demo password).
3. **0:30** — Land on **Home** — scroll slightly; tap **Blood Test Results** (or your tab name).
4. **0:50** — Open **one panel**; pause on ranges (legibility).
5. **1:10** — Back → **Your plan** (stack tab) or **Care plan** flow (whichever you want to highlight); show **one** primary CTA.
6. **1:30** — Optional: **Order blood test** or **Share results** — only if that path is stable today.
7. **1:50** — **Sign out** (header) — say: *“Early TestFlight build — some steps open our website on purpose.”*

**Stop.** Save as `IMULAB-client-happy-path-YYYYMMDD.mp4`.

---

## Path B — Partner (clients + plan)

1. **0:00** — Login as **partner**.
2. **0:20** — **Dashboard** → **Clients** → open **one client** with shared results.
3. **0:45** — Show **results** view (scoped markers if you demo consent).
4. **1:05** — **Build supplement plan** (or open builder) — **do not** need to finish AI; show the flow.
5. **1:25** — Sign out.

**Stop.** Save as `IMULAB-partner-happy-path-YYYYMMDD.mp4`.

---

## After recording

- Watch once with **sound off** — is text readable? Any embarrassing notifications?
- Keep the file in **one folder** (e.g. `Demos/`) so you’re not hunting before a call.

If something breaks mid-recording: **that’s the bug list for tomorrow** — not a reason to skip sleep.
