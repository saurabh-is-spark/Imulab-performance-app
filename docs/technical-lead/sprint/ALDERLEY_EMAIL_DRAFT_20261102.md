# Draft email to Alderley, 2 November 2026

Prepared for the user to send from their own account to Ellis Derbyshire, Integration Engineer, Alderley Lighthouse Labs. Not sent by TL; no external message is authorised by this file. It carries no credential. If the user wants, the second and third paragraphs can be dropped and sent later.

---

Subject: IMULAB first synthetic order: a few confirmations before we send

Hi Ellis,

Thank you for the quick and clear answers last week. They settled most of what we needed, and we are now ready to send our first synthetic order to the test address once a few details are confirmed.

Sample IDs and panel. We plan to use identifiers of the form IMUSYN- followed by twelve upper-case letters and digits, for example IMUSYN-ABCDEFGHJKLM, so test samples can never be mistaken for live ones. The first order will carry the panel code AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1. Could you confirm both are acceptable to your LIMS, and tell us if any of those analyte codes should be different?

API key. Our key was pasted into an internal chat on our side. Nothing has been sent with it, but as a precaution could you issue a replacement and retire the current one? Please send it by the same private route as before.

Callbacks. For your status and results messages to us, we will verify a shared secret sent in a header named x-lab-webhook-secret, and we can also allow-list your sending address. We will share the secret privately once our receiving address is live. Could you confirm that 62.64.230.90 remains your only sending address, and let us know what acknowledgement you expect from our endpoint, your retry schedule if we do not answer, and whether the result timestamps are UTC or local time?

Finally, if the example result JSON files you mentioned are available, they would help us check our mapping before the first real test result arrives.

Once you confirm the sample format and panel, we will send one synthetic order, and tell you the identifier so you can see it on your side.

Best regards,

Christy Marshall
IMULAB

---

Checklist for TL after the reply: record the answers in `ALDERLEY_VENDOR_ANSWERS_20261102.md` (vendor statements, not verified facts); update the panel code in `src/lab/orderCatalog.mjs` only if Alderley changes it; write the chosen identifier and collection instant into `LAB06_FIRST_ORDER_PROPOSAL_20261102.md`; the replacement key goes only into the user's shell for the send.
