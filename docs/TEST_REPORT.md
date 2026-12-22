# Test Report — taskflow

**Date:** 21 December 2026  
**Environment:** Windows, Node.js `v24.19.0`, MongoDB `8.2.3`, Vite `6.4.6`  
**Automated Test Command:** `npm test` (`server/test/api.test.js`)  
**Frontend Build Command:** `npm run build` (`client/dist`)

---

## 1. Automated Backend Integration Suite Summary

| Metric | Value |
|---|---|
| Suites | 4 passed / 4 total |
| Tests | 6 passed / 6 total |
| Failures | 0 |
| Duration | ~5.2s |
| Database | MongoDB `8.2.3` via `mongodb-memory-server` (system binary) |

> **Note on GST adapter during automated tests:**  
> Automated CI/unit tests inject a deterministic test adapter into `createApp({ gst })` so tests run offline and never hit the government portal automatically. **Real live GST portal lookups with human CAPTCHA completion are executed through `server/src/gstPortal.js` during interactive runtime.**

---

## 2. Test Matrix

### A. Authentication & Security

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| AUTH-01 | Valid admin signup | Returns `201`, sets HTTP-only JWT cookie, `registrationPending: true` | Verified in `api.test.js` | PASS |
| AUTH-02 | Duplicate email signup | Returns `409 duplicate_email` | Verified in `api.test.js` | PASS |
| AUTH-03 | Login with wrong password | Returns `401 invalid_credentials` | Verified in `api.test.js` | PASS |
| AUTH-04 | Valid login after logout | Returns `200`, restores session cookie | Verified in `api.test.js` | PASS |
| AUTH-05 | Unauthenticated API access (`GET /api/tasks`) | Returns `401 unauthenticated` | Verified in `api.test.js` | PASS |
| AUTH-06 | Missing CSRF header (`X-Taskflow-Request: 1`) on `POST` | Returns `403 csrf` | Verified in `api.test.js` | PASS |
| AUTH-07 | Pending registration accesses `/api/tasks` | Returns `403 company_required` | Verified in `api.test.js` | PASS |
| AUTH-08 | Forgot password + single-use reset token | Reset works once, reuse rejected with `400`, new password logs in | Verified in `api.test.js` | PASS |

### B. GST Integration & Company Registration

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| GST-01 | Valid GSTIN format & Mod-36 checksum | Accepted by `isValidGstin` | Verified in `api.test.js` | PASS |
| GST-02 | Invalid GSTIN checksum / malformed string | Returns `400 invalid_gstin` | Verified in `api.test.js` | PASS |
| GST-03 | Incorrect CAPTCHA (`SWEB_9000` & adapter) | Returns `400 captcha_invalid` | Verified in `api.test.js` | PASS |
| GST-04 | Expired CAPTCHA session | Returns `400 captcha_expired` | Verified in `api.test.js` | PASS |
| GST-05 | Portal timeout | Returns `504 portal_timeout` | Verified in `api.test.js` | PASS |
| GST-06 | Portal WAF block / lock (`SWEB_9035`, `Request Rejected`) / HTTP 503 | Returns `503 portal_unavailable` | Verified in `api.test.js` | PASS |
| GST-07 | Response normalization (date, address, legal/trade name) | DD/MM/YYYY converted to YYYY-MM-DD, fields normalized | Verified in `api.test.js` | PASS |
| GST-08 | Cancel lookup before confirmation | `DELETE /api/gst/lookups/:id` consumes snapshot; subsequent confirm returns `400` | Verified in `api.test.js` | PASS |
| GST-09 | Duplicate GSTIN registration by second account | Returns `409 duplicate_gstin` | Verified in `api.test.js` | PASS |
| GST-10 | **Live GST portal lookup with real GSTIN + human CAPTCHA** | Fetches live CAPTCHA image, human solves it, real taxpayer data populates read-only review | **Manual verification required** (no outbound internet inside sandbox) | PENDING MANUAL |

### C. Hierarchy, RBAC & Employee Management

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| HIER-01 | Company Admin creates Manager → Team Lead → Employee | Returns `201` with valid reporting links | Verified in `api.test.js` | PASS |
| HIER-02 | Employee joins via invitation token preview & accept | Joins existing company with assigned role, no new company created | Verified in `api.test.js` | PASS |
| HIER-03 | Employee attempts role escalation (`PATCH /api/employees/:id`) | Returns `403 forbidden` | Verified in `api.test.js` | PASS |
| HIER-04 | Employee attempts to create/assign a task | Returns `403 forbidden` | Verified in `api.test.js` | PASS |
| HIER-05 | Team Lead attempts assignment outside direct reports | Returns `403 forbidden` | Verified in `api.test.js` | PASS |
| HIER-06 | Last active Company Admin attempts self-deactivation | Returns `400 last_admin` | Verified in `api.test.js` | PASS |

### D. Task Lifecycle & Audit History

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TASK-01 | Team Lead creates overdue task for direct report | Returns `201`, `overdue: true` | Verified in `api.test.js` | PASS |
| TASK-02 | Employee transitions `todo → in_progress → in_review` + evidence | Returns `200`, attaches evidence URL | Verified in `api.test.js` | PASS |
| TASK-03 | Employee attempts direct `completed` or title modification | Returns `403 forbidden` | Verified in `api.test.js` | PASS |
| TASK-04 | Employee posts task comment | Returns `201`, recorded in activity | Verified in `api.test.js` | PASS |
| TASK-05 | Manager marks descendant's task `completed` | Returns `200`, `overdue: false`, sets `completedAt` | Verified in `api.test.js` | PASS |
| TASK-06 | Task activity history completeness | `activity.length >= 5` covering creation, status, evidence, comment, completion | Verified in `api.test.js` | PASS |

### E. Tenant Isolation

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| TEN-01 | Company B admin lists tasks (`GET /api/tasks`) | Returns `0` tasks from Company A | Verified in `api.test.js` | PASS |
| TEN-02 | Company B admin fetches Company A task by ID | Returns `404 not_found` | Verified in `api.test.js` | PASS |
| TEN-03 | Company B admin lists employees (`GET /api/employees`) | Sees only its own `1` admin record | Verified in `api.test.js` | PASS |
| TEN-04 | Company B admin patches Company A employee | Returns `404 not_found` | Verified in `api.test.js` | PASS |
| TEN-05 | Company B dashboard counts | Shows `0` completed (no leakage from Company A) | Verified in `api.test.js` | PASS |

### F. Build & Deployment Readiness

| ID | Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| BLD-01 | Server JavaScript syntax checks | Zero syntax errors | `node --check` exited `0` | PASS |
| BLD-02 | Frontend production build (`vite build`) | Builds `client/dist` cleanly | Built 1662 modules in 5.03s (`dist/assets/index-BuFuH3PD.js`) | PASS |
| BLD-03 | SPA deep-link rewrite configs | `client/vercel.json` & `client/public/_redirects` present | Files created and verified | PASS |
| BLD-04 | Live deployment & browser responsive QA | Deployed URLs + mobile/tablet/desktop visual test | **Manual step** after GitHub push & Render/Vercel deploy | PENDING DEPLOY |

---

## 3. Known Limitations & Notes

1. **Live GST portal verification (`GST-10`)**: Because this build environment runs offline, test `GST-10` manually once connected to the internet (`npm run dev`, sign up with a fresh email, enter a real GSTIN, read the official CAPTCHA image, and confirm the retrieved taxpayer details).
2. **File attachments**: Implemented as validated external `http`/`https` evidence links (max 8 per task) rather than server-side binary uploads.
3. **Email delivery**: SMTP works automatically when `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` are set; otherwise invite links are displayed to the admin in the modal for manual sharing.
4. **Screenshots / Demo Video & Live URLs**: To be captured after deploying the backend to Render and frontend to Vercel/Netlify.
