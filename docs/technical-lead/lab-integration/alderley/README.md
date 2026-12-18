# IMULAB and Alderley integration pack

30 September 2026 · pack version 1.0 · for technical mapping and sandbox configuration planning.

Start with IMULAB_Alderley_Integration_Pack.docx. The three JSON files reproduce the field layout in Alderley IT-INT-001 v1.0, pages 6–8, using wholly synthetic values. They are not Alderley-certified fixtures or proof that an endpoint is available. No real person, account, accession or order is represented. BIC+CL and the sample ID namespace need Alderley confirmation; this is not a commercial panel order.

Do not send these files to a live endpoint. The IMULAB staging receiver, authentication, acknowledgements and delivery/revision rules are not yet released. No base URL or credential is included. Agree a sandbox and test window before transmission.

The source result/status examples omit time-zone offsets. These files retain that shape to make the missing convention visible; do not assume the result collection timestamp and order UTC timestamp are equivalent until Alderley confirms the time zone and DST handling. The documentation's range text is illustrative, not clinical approval. The status id is a tracker, not a proved event or revision ID.

01-order.json — proposed IMULAB-to-Alderley order shape, DD/MM/YYYY DOB and explicit UTC collection time.
02-status.json — Alderley-to-IMULAB status shape; physical sample receipt semantics remain to be confirmed.
03-results.json — Alderley-to-IMULAB result shape, string results with original units/ranges/flags.

No extra wire fields were invented for report state, revisions, observation IDs or authentication. Alderley must supply supported metadata or an approved alternate procedure for partial/final/corrected reports and replays before these cases can be built safely.

The source master document and intake form are not redistributed in this pack. No credentials, runnable submission commands, real health data or internal security findings are included. Mapping examples may be reviewed now; operational activation follows the acceptance steps in the Word document.
