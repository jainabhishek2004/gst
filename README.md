# taskflow

**GST-Enabled Hierarchical Task Management System** — a responsive, multi-tenant business task platform built with the MERN stack (MongoDB, Express.js, React + Vite, Node.js).

Businesses register using their **GSTIN** with **human-completed official GST portal CAPTCHA verification**, review read-only taxpayer records before workspace creation, onboard employees with a **4-tier reporting hierarchy**, and assign, track, and audit tasks across isolated company workspaces.

---

## Features

- **Authentication & Security**
  - Signup, login, logout, protected routes & API endpoints.
  - Password hashing with `bcryptjs` (configurable rounds).
  - HTTP-only JWT cookies, CSRF custom request header (`X-Taskflow-Request`), CORS origin allowlist, `helmet` security headers, rate limiting, and Zod request validation.
  - Forgot-password & single-use token reset flow (SMTP email optional; `EXPOSE_RESET_LINKS=true` for local non-production testing).
- **GST Verification & Company Registration**
  - Live client + server 15-character GSTIN format and Mod-36 checksum validation.
  - Real official GST portal CAPTCHA image fetch (`services.gst.gov.in/services/searchtp`).
  - Manual human CAPTCHA entry (never automated, bypassed, or stored).
  - Single-use encrypted/ephemeral `GstSession` cookie jar with 10-minute TTL expiry.
  - Read-only review of Legal Name, Trade Name, Status, Registration Date, Constitution, Taxpayer Type, Principal Address, Nature of Business, State & Central Jurisdictions, Verification Source, and Timestamp.
  - Cancel/re-lookup flow and confirmation step before workspace creation.
  - Unique GSTIN enforcement preventing duplicate company registrations.
- **Employee Management & 4-Tier Hierarchy**
  - Roles: **Company Admin → Manager → Team Lead → Employee**.
  - Direct employee creation, copyable invitation links (`/invite/:token`), invite revocation, role/department/manager updates, password reset, deactivate & reactivate.
  - Cycle prevention on reporting lines and last-admin protection.
  - Interactive **Hierarchy Tree** view alongside the searchable employee directory.
- **Task Lifecycle & Collaboration**
  - Create, view, edit, assign/reassign, prioritize (`low`, `medium`, `high`, `urgent`), set due dates, update statuses (`todo`, `in_progress`, `in_review`, `completed`, `cancelled`).
  - Backend-enforced assignment scope (`reportingScope`) and employee status transitions (employees can progress & submit for review, not reassign or self-approve completion).
  - Overdue detection using workspace timezone (`Asia/Kolkata` default).
  - Task comments, evidence links (validated `http`/`https`, up to 8 per task), chronological activity timeline, in-app notifications, search, multi-filter, sort, and **CSV export**.
- **Dashboard**
  - Summary KPIs: Assigned to me, Created by me, Overdue, In progress, Completed (with completion percentage).
  - Department progress bars and employee-wise workload table.
  - Recent activity feed with direct drill-down links.
- **Responsive UI**
  - Clean desktop sidebar + topbar, tablet/mobile slide-over navigation drawer, and card layouts replacing wide tables on small screens (no horizontal overflow).

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, React Router 7, Lucide Icons, Custom CSS Design System |
| Backend | Node.js (ESM), Express 4, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `nodemailer` |
| Database | MongoDB + Mongoose 8 |
| Testing | Node built-in test runner (`node:test`), `supertest`, `mongodb-memory-server` |
| Deployment | Frontend: Vercel Static Build · Backend: Vercel Express Function · DB: MongoDB Atlas |

---

## Project Architecture

```text
gst-taskflow/
├── client/                     # React + Vite frontend
│   ├── public/_redirects       # Netlify SPA rewrite
│   ├── vercel.json             # Vercel SPA rewrite
│   └── src/
│       ├── api.js              # Fetch wrapper with CSRF header & credentials
│       ├── context/            # AuthContext & ToastContext
│       ├── components/         # Layout, UI primitives, TaskModal, AuthShell
│       ├── pages/              # Auth, GST Wizard, Dashboard, Tasks, Employees, etc.
│       └── utils/              # Formatters, GSTIN check digit, CSV export
├── server/                     # Express + Mongoose API
│   ├── src/
│   │   ├── app.js              # Express app factory (injectable GST adapter for tests)
│   │   ├── index.js            # Production entrypoint & MongoDB connection
│   │   ├── config.js           # Environment config helpers
│   │   ├── models.js           # Mongoose schemas (10 collections)
│   │   ├── hierarchy.js        # Reporting scope, RBAC, cycle checks
│   │   ├── gstin.js            # GSTIN regex + Mod-36 checksum validator
│   │   ├── gstPortal.js        # Official GST portal CAPTCHA + lookup client
│   │   ├── validate.js         # Zod request schemas
│   │   ├── middleware.js       # Auth, company, admin & CSRF middleware
│   │   ├── invites.js          # Invitation claim workflow
│   │   ├── mailer.js           # Optional SMTP email delivery
│   │   ├── seed.js             # Local demo fixture seed (non-production)
│   │   └── routes/             # auth, gst, companies, employees, tasks, dashboard
│   └── test/api.test.js        # Integration tests covering all requirements
├── docs/
│   ├── GST_INTEGRATION.md      # Permitted GST integration route & error matrix
│   └── TEST_REPORT.md          # Test cases, results & known limitations
├── .env.example
├── render.yaml                 # Optional legacy Render Blueprint; not used for Vercel
└── package.json
```

---

## Local Setup Instructions

### Prerequisites
- Node.js `>= 20`
- MongoDB running locally (`mongodb://127.0.0.1:27017/gst_taskflow`) or a MongoDB Atlas connection string.

### 1. Install dependencies
```bash
npm install
npm run install:all
```

### 2. Configure environment variables
Copy `.env.example` to `server/.env` and update values as needed:
```bash
cp .env.example server/.env
```
Key variables (see `.env.example` for full list):
- `PORT=5000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/gst_taskflow`
- `JWT_SECRET=<long-random-secret>`
- `CLIENT_ORIGIN=http://localhost:5173`
- `EXPOSE_RESET_LINKS=true` *(local demos only; keep `false` in production)*

### 3. Seed demo workspace (optional, non-production)
```bash
npm run seed
```
This creates a clearly marked demo workspace (`Taskflow Demo Workspace Private Limited`) with all four roles and sample tasks, comments, and notifications.

### 4. Start backend & frontend
```bash
npm run dev
```
- Frontend: `http://localhost:5173` (proxies `/api` to `http://localhost:5000`)
- Backend API: `http://localhost:5000/api/health`

### 5. Deploy frontend and backend to Vercel

Deploy the two directories as separate Vercel projects from the same Git repository. Use the project names `workspace-web` and `workspace-api` to keep the deployments easy to identify.

#### Backend project (`workspace-api`)

1. Import the repository in Vercel and set **Root Directory** to `server`.
2. Use the Node.js runtime. Vercel detects the Express entrypoint at `src/index.js`; the API remains under `/api/*` and its health endpoint is `/api/health`.
3. Add these Production environment variables in Vercel Project Settings:

   | Variable | Value |
   |---|---|
   | `MONGODB_URI` | MongoDB Atlas connection string for the application database |
   | `JWT_SECRET` | Long, random secret value |
   | `CLIENT_ORIGIN` | Exact deployed frontend origin, such as `https://workspace-web.vercel.app` |
   | `COOKIE_SAMESITE` | `none` |
   | `TRUST_PROXY` | `true` |
   | `APP_TIMEZONE` | `Asia/Kolkata` |
   | `EXPOSE_RESET_LINKS` | `false` |

   SMTP variables are optional and are needed only for email delivery. Do not add a `PORT` variable; Vercel supplies the runtime port.
4. In MongoDB Atlas, create a database user for this app and configure network access for the Vercel deployment. Keep the database URI in Vercel settings, never in source control.
5. Deploy and verify `https://<backend-project>.vercel.app/api/health` returns JSON with `ok: true`.

#### Frontend project (`workspace-web`)

1. Import the same repository again as a second Vercel project and set **Root Directory** to `client`.
2. Select **Vite** as the framework. Set the build command to `npm run build` and output directory to `dist`.
3. Add the Production environment variable `VITE_API_URL` with the backend project origin, for example `https://workspace-api.vercel.app` (no trailing slash).
4. Deploy. `client/vercel.json` keeps client-side routes working after refresh. The frontend calls the backend origin directly, and the backend `CLIENT_ORIGIN` must match the frontend’s deployed URL exactly.

For Vercel preview deployments, add the preview frontend origin to the backend `CLIENT_ORIGIN` value as a comma-separated entry or use the production frontend URL for final acceptance testing. After changing environment variables, redeploy the affected project.

The Express backend runs as a Vercel Function, so it is request-driven rather than a continuously running server process. Vercel may occasionally cold-start a function; this differs from the fixed idle spin-down behavior of a free Render web service. Check the live GST lookup from the deployed backend because the GST portal may reject requests from cloud networks.

`render.yaml` is retained for reference only and is not part of this Vercel deployment.

### 6. Build & run tests
```bash
# Run automated backend integration tests (uses in-memory MongoDB)
npm test

# Build frontend for production
npm run build
```

---

## Demo Login Credentials (Local Seed)

> **Note:** Demo accounts use a clearly labeled **local non-production seed fixture**. To test live GST taxpayer lookup with manual CAPTCHA, sign up with a brand-new email on `/signup`.

| Role | Email | Password | Department |
|---|---|---|---|
| Company Admin | `admin@demo-taskflow.local` | `Password123` | Executive |
| Manager | `manager@demo-taskflow.local` | `Password123` | Operations |
| Team Lead | `lead@demo-taskflow.local` | `Password123` | Compliance |
| Employee | `employee@demo-taskflow.local` | `Password123` | Compliance |

Additional seeded accounts (same password `Password123`): `finance.lead@demo-taskflow.local`, `priya@demo-taskflow.local`, `neha@demo-taskflow.local`.

---

## Known Issues & Unimplemented Optional Features

- **Evidence uploads**: Currently implemented as validated external `http`/`https` evidence links (max 8 per task) rather than binary file uploads to object storage.
- **Email delivery**: SMTP delivery is wired up via `nodemailer`, but requires configuring `SMTP_*` environment variables in production. Without SMTP, invite URLs are shown to the admin to copy manually.
- **Live GST portal WAF**: Cloud datacenter IPs are occasionally rate-limited or blocked by `services.gst.gov.in`; see [docs/GST_INTEGRATION.md](docs/GST_INTEGRATION.md) for details and GSP upgrade path.
- **Optional bonus items not yet built**: Recurring tasks, task dependencies, subtasks, calendar view, PDF export, configurable workflow statuses, and multiple GSTINs per legal entity.
