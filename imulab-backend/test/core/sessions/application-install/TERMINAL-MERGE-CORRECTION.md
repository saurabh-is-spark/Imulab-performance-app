# Integrated terminal-reader correction

11 October 2026. Local-only correction against exact integration baseline
`68faeb231fd5a50aaa352e4fe3234ea3f44cf531`. No branch reset or other integration
file was copied into the working tree.

The reader differs from that baseline by **one condition**: E1 publishable-key and
password format validation now runs only when `!ownerOnly`. All E1 guidance,
correction/discard behavior, field/total deadlines and owner input limits remain
byte-identical. No accepted runtime or helper implementation changes.

Existing PTY checks move from `binding.test.mjs` into `terminal-input.test.mjs`
so they can run without loading database/helper modules. Each temporary fixture
uses the actual corrected reader bytes plus exact `operator-policy.mjs` and
`probe.mjs` blobs from the integrated baseline, not mocked validators. Those
dependency files are unchanged in both live checkouts. The older CORE branch lacks
the accepted validator exports; this correction targets integration at/after
`68faeb2`, not standalone execution against that older policy. Do not overwrite
the integration policy during cherry-pick.

Only this command ran: `node --test imulab-backend/test/core/sessions/application-install/terminal-input.test.mjs`.
**6 checks passed**, no failures/skips, **675.831166 ms**. Real PTYs and synthetic
inputs reproduce the merged owner rejection, then prove normal and longer owner
password acceptance, cancellation/oversize containment, realistic E1 return shape,
invalid key/password correction and pasted-field discard. Virtual time proves
both corrected fields still time out at the original **120000 ms** deadline.
Source equality independently checks that no other guidance or timeout changed.

Corrected reader SHA-256:
`37ef15b278b47f8172dd49ce8097a458a718919bd658ada0e053f752d7ebd1aa`.
Focused test SHA-256:
`58b2082090b4327a8ad8405c5f3f685b682c70c6e41606085beee83c284b979d`.

No database, helper-wide or provider suite reran. No managed access, live private
input, credential collection, resource change or execution approval occurred.
The temporary test trees are removed after each check. Prior helper and managed
installation evidence remains unchanged; QA/TL must verify this hash after merge.
