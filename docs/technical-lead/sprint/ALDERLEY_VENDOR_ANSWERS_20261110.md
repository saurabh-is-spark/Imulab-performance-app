# Alderley vendor answers, 10 November 2026

Source: email from Ellis Derbyshire, Alderley Lighthouse Labs, replying to the user's 4 November note (`ALDERLEY_EMAIL_DRAFT_20261104.md`); forwarded by the user in chat on 10 November. Vendor statements are recorded as supplied facts, not independently verified. **The email contained the rotated development API key. It is deliberately absent from this note, the repository and every other record.**

| Topic | Vendor answer | Effect |
| --- | --- | --- |
| API key | Rotated; a new key is issued for future development-environment orders. The 3 November key is retired. | The key exposed on 4 November is no longer valid. The new key goes only into the user's shell for a future test order and must not be pasted into chat. |
| Test results | Results can be generated for `IMUSYN-7E2NLCFTFSE2`, but generation is manual: Ellis will prepare them when IMULAB is ready to receive status and result messages, so that the automated event handlers deliver them rather than a manual send. | Nothing arrives until we ask. Ask only once the callback receiver is live on the managed runtime and the shared secret has been exchanged. This gives a clean end-to-end delivery test on request. |
| Analyte codes | Apolipoprotein B `APOB`, zinc `ZN`, copper `CU`. | Match the identifiers already used in the demo seed. Added to the Alderley adapter map and the marker catalogue (candidate commit, this date). The order catalogue still carries no panel with these codes; adding one is a product decision. |
| Collection | SST (serum separator tube) "should be the standard for these as far as I'm aware". | Recorded as stated with the vendor's own hedge. Zinc and copper by SST is a departure from the trace-element tube expectation in the evidence handover; confirm with Alderley before any real sample, since tube contamination affects zinc results. Decision 3 in the interpretation proposal stays open on this point. |

## Still open with Alderley

1. Confirmation, not hedged, of the tube for zinc and copper, and whether any special handling applies.
2. Homocysteine interval and separation requirements, when reinstated.
3. Non-201 order error bodies; cancellation or withdrawal of a sample; what the GET function returns.
4. The callback shared-secret header name and exchange, once our receiver address exists.

## Credential handling

The retired 3 November key appeared in chat and in the user's Terminal on 4 November; its rotation closes that exposure. The new key has now also been pasted into chat by the user (10 November), so it should be treated as exposed in the same way: use it for development test orders only, and ask for a further rotation before anything beyond the development environment. Keys must come through a private channel, never chat.
