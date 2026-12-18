# Lean clinical oversight (draft — internal product framing)

**Not legal or regulatory advice.** Validate positioning, copy, and workflows with counsel for each market you operate in.

## Goal

Ship **fast, scalable** blood-result experiences **without** requiring a licensed physician to review **every** result line, while keeping **defensible oversight** and **honest user expectations**.

## Model that scales

### 1. Tiered paths (most teams use a variant of this)

| Tier | What happens | Human involvement |
|------|----------------|-------------------|
| **A — Routine in-range** | Automated explanation, wellness framing, links to education | **No individual review**; periodic **audit/sampling** by clinical team |
| **B — Soft flags** | Borderline / pattern nudges (“worth discussing with your clinician”) | Optional **async** clinical team spot-check or batch review |
| **C — Hard escalation** | Critical labs, dangerous combinations, acute red-flag language in user flow | **Required** clinical (or delegated) review within an SLA you define |

You decide thresholds (which markers, how far out of range, first-time vs repeat abnormality). That’s where “lean” lives.

### 2. “Clinical team” vs “doctor on every PDF”

- **Oversight** can mean: protocols, prompt/version control, QA on a **sample** of outputs, escalation rules, and sign-off on **classes** of messaging — not necessarily reading every client’s full panel.
- **Direct patient care** (diagnosis, prescribing, urgent advice) stays clearly **out of scope** in copy unless you’re licensed and structured for it.

### 3. What makes this *safer* at small scale

- **Escalation rules** documented and testable (automated tests + periodic human audit).
- **No silent certainty** in UI: “educational”, “not a diagnosis”, “talk to your clinician” where appropriate.
- **Versioned** AI / rules and a **change log** when interpretation logic shifts.
- **Partner path**: IMULAB already leans on **linked practitioners** — their review can be the “human layer” for many clients while you stay scalable on the platform side.

## Copy you can reuse (tune per screen)

- *“Results are explained using clinical rules and AI assistance. A clinician does not review every result unless flagged for follow-up.”*
- *“Your practitioner remains responsible for medical decisions about your care.”*
- *“Some results may be flagged for clinical team review; urgent symptoms always need real-world care.”*

## When “no doctor per result” is *not* enough

Markets, insurance, employer programmes, or “decision support” claims can trigger **different** rules. Re-check when you: add diagnoses language, treatment plans, medication advice, or sell into regulated channels.

---

**Summary:** You can stay lean by **automating the bulk**, **sampling + auditing** for quality, and **reserving human review for escalations** — while keeping UX and legal language aligned with what you actually do.
