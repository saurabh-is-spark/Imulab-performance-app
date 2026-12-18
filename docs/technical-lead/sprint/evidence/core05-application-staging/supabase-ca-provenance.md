# Public Supabase CA provenance

11 October2026. TL downloaded the exact public certificate URL exposed by the
existing project's Database Settings page, observed10 October:

`https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`

The bounded HTTPS download followed no redirect and used normal certificate
verification. No project API, database connection, private credential or secret
was used. Saved bytes: `supabase-prod-ca-2021.crt` in this directory.

- PEM-file SHA-256: `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`.
- Certificate DER SHA-256 fingerprint:
  `80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`.
- Subject and issuer: `C=US, ST=Delware, L=New Castle, O=Supabase Inc,
  CN=Supabase Root 2021 CA` (provider's spelling retained).
- Valid from28 April2021 10:56:53UTC through26 April2031 10:56:53UTC.

OpenSSL parsed subject, issuer, validity and fingerprint locally. This is source
and validity evidence for the public trust anchor, not evidence that a connection
to the staging database or shared pooler has passed TLS/hostname/project checks.
Those remain mandatory in the separately reviewed connection procedure.
