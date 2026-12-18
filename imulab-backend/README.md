# IMULAB Backend

Standalone backend for Garmin wearables and laboratory results.

This service does **not** render app screens. Test with `curl` first, then point the Expo app at it with `EXPO_PUBLIC_IMULAB_BACKEND=http`.

Do **not** run `npx expo start` in this folder.

## Run

```bash
cd /Users/christymarshall/Desktop/IMULAB_app/imulab-backend
cp .env.example .env
npm run dev
```

Run Expo only from:

```bash
cd /Users/christymarshall/Desktop/IMULAB_app/imulab-client
npx expo start -c
```

Health check:

```bash
curl http://localhost:4000/health
```

## Lab results (canonical model)

Labs are adapters. IMULAB stores Patient, Order, Sample, and marker results. Every row has `labId` plus `externalSampleId` unique **per lab**.

Alderley Lighthouse Labs is the first adapter. Vendor fields stay inside `src/lab/adapters/alderley.mjs`.

- `POST /integrations/:labId/webhooks/results` — preferred PUSH ingest
- `POST /integrations/:labId/webhooks/status` — optional receipt status
- `POST /integrations/:labId/reconcile` — GET-by-barcode backup (`{ "externalSampleId": "..." }`)
- `POST /auth/login` — `{ email, password }`
- `GET /clients/:clientId/panels` — portal Panel/Marker payload (IMULAB marker `key` for charts)
- `POST /clients/:clientId/panels` — mint `externalSampleId` and POST a JSON order to the lab

Durable store: `data/lab-store.json` (patients, orders, samples, markerResults, rawPayloads, labMarkerMap).

Demo login: `client@imulab.com` / `client123` (client id `3`) is seeded with two completed samples so trends have numeric points.

### Example: push Alderley JSON results

```bash
curl -X POST http://localhost:4000/integrations/alderley/webhooks/results \
  -H "Content-Type: application/json" \
  -d '{
    "sampleID": "SFSDJKJK31212MC",
    "processedAt": "2026-06-12T15:18",
    "sampleTakenAt": "2026-06-10T13:59",
    "patientDetails": {
      "dateOfBirth": "1990-01-01",
      "sex": "M",
      "firstName": "John",
      "lastName": "Doe"
    },
    "biomarkerResults": [
      {
        "biomarkerId": "BIC",
        "biomarkerName": "Bicarbonate",
        "result": "23.4",
        "unit": "mmol/L",
        "interpretation": "N",
        "interpretationRule": "22.0 - 30.0"
      }
    ]
  }'
```

Lab API keys are stubbed (`ALDERLEY_API_KEY=replace_me`). Outbound order POST is skipped until real credentials arrive; the canonical order/sample rows are still persisted.

## Garmin routes

App-facing:

- `POST /clients/:clientId/wearables/garmin/oauth/start`
- `POST /clients/:clientId/wearables/garmin/oauth/complete`
- `GET /clients/:clientId/wearables/sync-status`
- `GET /clients/:clientId/wearables`

Garmin-facing:

- `POST /integrations/garmin/webhooks/ping`
- `POST /integrations/garmin/webhooks/push`

Garmin OAuth and webhook ingest remain in-memory. Lab results persist to disk.
