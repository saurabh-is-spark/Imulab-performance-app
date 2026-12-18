# Product orders (Shopify handoff) — API contract

## COM-01 status and SiS preparation

The endpoints and authorization rules below describe the intended legacy contract, not proof of live payment or fulfilment. Existing ESN IDs and order history must retain their identity. Supplier-approved SiS records and any Nike co-brand permission are currently unavailable.

The [COMMERCE handoff](../features/commerce/README.md) contains the product/rationale/dose audit, a concrete **unapplied TL-owned mock suppression patch**, domain-local SiS contract proposal and synthetic regression fixtures. Runtime recommendation suppression still requires TL integration. An empty approved mapping fixture set must not be interpreted as an approved default prescription.

The app records supplement **checkout** in IMULAB and opens **off-app** payment (Shopify / web store). These endpoints expose **order history** for clients and partners.

## Types (mirror `lib/types.ts`)

`ProductOrder`:

- `id`, `clientId`, `partnerId`, `carePlanId`
- `mode`: `"one_time"` | `"subscription"`
- `items`: `{ productId, quantity, unitPrice }[]`
- `total`: number (GBP in mock)
- `createdAt`: ISO string

`PurchaseCarePlanResult` (POST purchase response) may include:

- `checkoutUrl?` — open in in-app browser
- `orderId?` — IMULAB order reference

---

## Client — list own orders

**`GET /clients/:clientId/product-orders`**

- **Auth:** session user must be `:clientId` (client role).
- **Response:** `ProductOrder[]`, newest first.

---

## Partner — list orders for a linked client

**`GET /partners/:partnerId/clients/:clientId/product-orders`**

- **Auth:** session user must be `:partnerId` (partner role).
- **Authz:** client must be assigned to this partner; return `403` if not.
- **Response:** `ProductOrder[]` for that client+partner, newest first.

---

## Purchase (existing)

**`POST /clients/:clientId/care-plans/:carePlanId/purchase`**

- Body: `{ mode: "one_time" | "subscription" }`
- Response: `PurchaseCarePlanResult` (include `checkoutUrl` / `orderId` when applicable)

Implement these on the real API so `EXPO_PUBLIC_IMULAB_BACKEND=http` matches the `httpBackend` routes in `services/providers/httpBackend.ts`.
