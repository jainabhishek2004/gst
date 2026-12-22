# GST Taxpayer Verification & Integration Architecture

This document explains how **taskflow** integrates with the official Indian GST portal to retrieve real taxpayer information during company registration while respecting every security, privacy, and compliance constraint in the project brief.

## 1. Permitted Integration Route

taskflow uses the **official public GST taxpayer search flow** hosted at:

- Search page: `https://services.gst.gov.in/services/searchtp`
- CAPTCHA endpoint: `https://services.gst.gov.in/services/captcha`
- Lookup submission: `POST https://services.gst.gov.in/services/api/search/taxpayerDetails`

> **Why this route?**  
> Official GSTN/GSP taxpayer APIs require a commercial GST Suvidha Provider (GSP) license and paid API credentials. The official public `searchtp` flow requires **manual human CAPTCHA verification** per request and returns only public taxpayer registration fields (the same fields visible to anyone using the GST portal).

## 2. Step-by-Step Request Flow

1. **GSTIN format & checksum validation (Client + Server)**  
   - Pattern: `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`
   - Mod-36 checksum digit verification (`server/src/gstin.js`) rejects typos before calling the portal.
2. **CAPTCHA session creation (`POST /api/gst/captcha`)**  
   - Backend creates an isolated HTTP cookie jar for `services.gst.gov.in/services/searchtp`.
   - Fetches the official live CAPTCHA image using the same session cookie jar.
   - Persists the temporary cookie jar in MongoDB (`GstSession` with a 10-minute TTL index) mapped to a random opaque `sessionId`.
   - Streams the raw CAPTCHA image back to the browser as a data URL so the **human user** reads and types it.
3. **Human-verified lookup (`POST /api/gst/lookup`)**  
   - Accepts `{ sessionId, gstin, captcha }`.
   - Loads the `GstSession` cookie jar and **immediately deletes it** (strictly single-use).
   - Forwards the GSTIN and human-entered CAPTCHA directly to `services.gst.gov.in/services/api/search/taxpayerDetails`.
   - **Never stores** the CAPTCHA value, OTPs, or GST portal credentials in MongoDB or logs.
4. **Normalization & review (`GstLookup`)**  
   - Normalizes returned public fields: GSTIN, Legal Name, Trade Name, GST Status, Constitution of Business, Taxpayer Type, Registration Date, Principal Place of Business, Nature of Business, State Jurisdiction, and Central Jurisdiction.
   - Records `verificationSource` and `retrievedAt` timestamp.
   - Displays all retrieved details in a **read-only review panel** with a 30-minute confirmation window.
   - Verifies that the returned GSTIN matches the requested GSTIN.
5. **Cancel or Confirm**  
   - **Cancel (`DELETE /api/gst/lookups/:id`)**: Marks the pending lookup consumed so the user can fetch a fresh CAPTCHA and re-verify.
   - **Confirm (`POST /api/companies`)**: Creates the isolated `Company` document from the verified `GstLookup` snapshot and promotes the pending user to `company_admin`. A unique index on `gstin` prevents duplicate company registrations.

## 3. Compliance & Security Safeguards

| Requirement | Implementation |
|---|---|
| Human-only CAPTCHA | Image is shown directly to the user; no OCR, ML, or third-party solvers are used. |
| No stored secrets | CAPTCHA values, GST credentials, and OTPs are never persisted or logged. |
| Single-use session | `GstSession` is deleted immediately before submitting the lookup and expires in 10 minutes via TTL index. |
| No hardcoded taxpayer data | Production registration strictly requires a live `GstLookup` created by `/api/gst/lookup`. |
| Audit metadata | `verificationSource` and `verifiedAt` are stored on every `Company` document and shown on `/company`. |
| Duplicate GSTIN protection | Unique MongoDB index on `Company.gstin` returns HTTP `409 duplicate_gstin`. |
| Rate limiting | `/api/gst` is rate-limited to prevent portal abuse. |

## 4. Error & Edge-Case Handling

| Scenario | HTTP Status / Code | User-Facing Handling |
|---|---|---|
| Invalid GSTIN format or checksum | `400 invalid_gstin` | Inline validation feedback before lookup + server rejection. |
| Incorrect or expired CAPTCHA (`SWEB_9000`) | `400 captcha_invalid` | Clears session and prompts user to refresh CAPTCHA image. |
| Expired `GstSession` (> 10 min) | `400 captcha_expired` | Prompts user to load a new CAPTCHA image. |
| Portal locked / rate-limited (`SWEB_9035`) | `503 portal_unavailable` | Advises waiting before retrying. |
| Portal WAF block (`Request Rejected`) | `503 portal_unavailable` | Explains temporary network refusal cleanly. |
| Portal timeout (> 20s) | `504 portal_timeout` | Friendly timeout alert with retry button. |
| Portal downtime (HTTP 5xx / network error) | `503 portal_unavailable` | Friendly outage alert without exposing stack traces. |
| GSTIN not recognised by portal | `400 gstin_rejected` | Tells user to verify the entered GSTIN. |
| Returned GSTIN mismatch | `502 portal_error` | Blocks registration immediately if response GSTIN differs. |
| Duplicate company registration | `409 duplicate_gstin` | Instructs user to request an invite from their company admin. |

## 5. Production Note on Cloud Hosting IPs

Some public cloud datacenter IP ranges are occasionally throttled or challenged by the GST portal WAF (`Request Rejected`). When deploying to Render/Railway/etc., verify live lookup from the deployed URL after launch; if the portal blocks a specific datacenter IP, migrating to a licensed GSP API adapter only requires replacing `server/src/gstPortal.js` while keeping all routes, models, and UI unchanged.
