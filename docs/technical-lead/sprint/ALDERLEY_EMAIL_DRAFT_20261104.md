# Draft reply to Alderley, 4 November 2026

Prepared for the user to send from their own mailbox in reply to Ellis Derbyshire's email of 3 November. **Sent by the user on 4 November 2026** (confirmed in chat). Awaiting: a fresh API key, whether a test result will follow for IMUSYN-7E2NLCFTFSE2, and the ApoB, zinc and copper codes with collection requirements. No credential appears here.

---

Subject: Re: Alderley Lighthouse & Imulab - API Information

Hi Ellis,

Thank you for the details, the example result and the new key. That answered everything we needed for a first test.

We have now placed our first synthetic test order against the development address and received a 201 "Order created successfully" response:

- Sample ID: IMUSYN-7E2NLCFTFSE2
- Test panel: AST+GGT+GLU+IN+FERR+VITD+ALT+ALP+ALB+HBA1
- Patient: IMULAB SYNTHETIC (test person, F, 01/01/1990)
- Sent: 4 November 2026, 14:40 UTC

Three things from our side:

1. Could you issue a fresh API key and retire the one in your last email? It was handled on screen during our testing, so we would rather not keep using it. If you can send it by a different route than email (for example a one-time link or a call), even better.

2. Will a test result be generated for this sample? Our callback endpoint is not yet live, so please do not enable result delivery for IMULAB just yet. We will confirm the receiving address and share the callback shared secret privately once it is ready. The batched delivery and retry-until-2xx behaviour you described suits us well.

3. When convenient, could you confirm the analyte codes for apolipoprotein B, zinc and copper, and the collection requirements for zinc and copper (trace-element tubes)? We will add homocysteine later once its interval and separation requirements are agreed.

Thanks again,
Christy
