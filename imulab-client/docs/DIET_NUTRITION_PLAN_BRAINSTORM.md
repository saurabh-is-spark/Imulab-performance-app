# Coach programme delivery — nutrition, training & supplements (brainstorm)

**Selling point for coaches:** One place to tie **results context → recommendations → what to eat → how to train → optional supplement list**, versioned like today’s care plan, with **easy client delivery + PDF**. *“So easy, why use anything else?”* — that’s **distribution + versioning + client app**, not beating Hevy/Trainerize on logging.

**Is nutrition alone enough?** For **stickiness with coaches**, **no** — many will still send training in WhatsApp/Docs. Adding a **training block** (same technical shape as nutrition) is **low extra cost** if you avoid building a workout *tracker* in v1.

---

## 0. Non-negotiable UX: upload & download must feel trivial

**Coach (upload)** — smallest number of taps, no jargon:

- One obvious control per area: **“Add file”** (training / nutrition) — pick **PDF** (and optionally **.docx** / image later) from Files or cloud; show **file name + replace + remove**.
- Optional: drag-and-drop on **web** partner portal later; mobile = native document picker.
- After upload, **“Send to client”** (same as publishing the care-plan version) so the file is tied to that snapshot.

**Client (download)** — no hunting:

- On **Your plan**, each attachment shows **Open** and **Download / Share** (system share sheet → Save to Files, AirDrop, WhatsApp self, etc.).
- Use **presigned HTTPS URLs** or authenticated file endpoint + **`expo-sharing`** / **`expo-file-system`** (or open in browser on web). Goal: **two taps** from home: Your plan → Share.

**v1 priority:** If Markdown-only is faster to ship first, **still** add **one attachment slot per section** (or a single “Programme PDF”) early — many coaches already have a finished PDF; **upload → client downloads** is the easiest “why IMULAB” loop.

---

## 1. What “enough” means in v1 (scope-safe)

| Include in v1 (thin slice) | Defer (high scope) |
|----------------------------|---------------------|
| **Nutrition** as Markdown (+ optional dates / phase label) | Macro calculators, food database, meal photos |
| **Training** as Markdown **and/or** **uploaded PDF** (coach’s existing doc) | Set logging, RPE, rest timers, video hosting, exercise library UX |
| **Per-section file attachment** (PDF first) — **easy upload / easy download** | Parsing arbitrary PDFs into structure |
| **One merged PDF** export (in-app generated) for clients who want a single bundle | Native programme builder with drag-drop weeks |

**Training in v1 = “publish the plan,” not “run the workout in the app.”** That still hooks coaches because **delivery and archive** live in IMULAB; execution can stay in their current gym flow until you’re ready.

---

## 2. Who does what

| Actor | Needs |
|-------|--------|
| **Coach** | One flow: see client + results summary, write **nutrition** + **training**, attach file if needed, align **stack** when relevant, **send version** to client. |
| **Client** | **Your plan** hub: readable sections (Training | Nutrition | Products), **Export PDF**, clear **last updated** / version. |
| **Nutritionist** | May fill only nutrition; leave training empty. |

---

## 3. MVP slice (recommended): two optional blocks on `CarePlanVersion`

Mirror the same small schema twice (or one generic `CoachPlanSection` type):

```text
CarePlanVersion
  ├── stackItems[]            (existing)
  ├── testRecommendations[]   (existing)
  ├── nutritionPlan?          (optional)
  │     ├── title, phaseLabel?, effectiveFrom?, effectiveTo?, bodyMarkdown
  └── trainingPlan?           (optional)
        ├── title, phaseLabel?, effectiveFrom?, effectiveTo?, bodyMarkdown
  └── attachments[]?          (v1-friendly) — e.g. `{ id, label, fileName, mimeType, url, createdAt }` scoped to this version; nutrition vs training via `category: "nutrition" | "training" | "general"`
```

**Why two blocks vs one big Markdown:** Cleaner **client UI** (tabs or accordions), optional **section PDF**, and coaches who only do nutrition aren’t forced to scroll past empty training.

**One PDF for “everything”:** HTML template with headings **Training** / **Nutrition** / **Supplement notes** (if any) → `expo-print`.

---

## 4. Alternative slices (still valid)

### Slice B — Upload-first

- Coach uploads **PDF(s)** for training and/or nutrition; client opens/downloads.
- Fastest for coaches who already use Google Docs / Sheets.
- Combine with **Slice A** later: Markdown for quick edits, PDF for long programmes.

### Slice C — Structured meal / workout builders

- Park until you have revenue or a partner paying for the complexity.

---

## 5. PDF (unchanged idea)

- **v1:** Markdown → HTML → **`expo-print`** → share sheet.
- **Later:** Server-rendered branded PDF if marketing needs pixel-perfect.

---

## 6. UX hooks (partner + client)

**Partner**

- Two sections: **Training programme** | **Nutrition** (template chips: Hyrox, strength block, comp prep — **headings only**, not medical claims).
- **Preview as client.**

**Client (`Your plan`)**

- Sections in order: **Training** → **Nutrition** → **Your practitioner’s product notes** (stack), with empty states that don’t shame (“Your coach hasn’t added a training block yet”).
- **Export full programme (PDF)** at bottom.

---

## 7. Risks & copy

- **Training** still needs **coach-led / educational** framing; not medical rehab unless you add clinical compliance.
- Don’t promise **in-app logging** until you ship it — marketing: **“Deliver and archive the full programme in one place.”**

---

## 8. Sequencing

1. Types + mock API + **attachments** (upload URL flow) + client **Open / Share** — fastest path to “easy up, easy down.”
2. Partner fields for nutrition + training **Markdown** + client read UI.
3. Combined **generated** PDF (`expo-print`) for clients who want one file.
4. Logging / integrations (post-MVP).

---

## 9. Parking lot

See `PARKING_LOT.md` row linking here; update that row to mention **training block** as part of the same thin slice.
