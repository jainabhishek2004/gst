# GST Taskflow

GST Taskflow is a team workspace for company registration, employee hierarchy, and task tracking. A company admin creates an account, verifies the company GSTIN with a human-entered CAPTCHA, reviews the GST record, then creates the workspace.

## Live application

- **Frontend:** [https://client-omega-tawny-76.vercel.app](https://client-omega-tawny-76.vercel.app)
- **Backend API:** [https://server-chi-one-77.vercel.app](https://server-chi-one-77.vercel.app)
- **Backend health check:** [https://server-chi-one-77.vercel.app/api/health](https://server-chi-one-77.vercel.app/api/health)

The frontend forwards `/api` requests to the backend with a Vercel rewrite. The browser uses the frontend origin for API requests, which lets the sign-in cookie work through the full registration flow.

## Features

### Company signup and GST verification

- Create a Company Admin account with a name, work email, and password.
- Validate the GSTIN format and checksum before lookup.
- Fetch a live CAPTCHA image from the official GST taxpayer search portal.
- Enter the CAPTCHA manually. The app does not solve or store CAPTCHA answers.
- Submit the GSTIN and CAPTCHA to retrieve the legal and trade names, registration status and date, business constitution, taxpayer type, address, business activities, and state and central jurisdictions.
- Review the taxpayer details before creating the company workspace. Cancel and retry an expired or incorrect lookup. GSTINs already linked to a company cannot be registered again.
- If signup is interrupted, sign in with the new account to continue the pending GST registration.

### People and reporting hierarchy

- Manage a four-level structure: **Company Admin → Manager → Team Lead → Employee**.
- Add employees directly or invite them with a link. Revoke invitations when needed.
- Set each employee’s role, department, and reporting manager.
- Search the employee directory and view the reporting structure as a hierarchy tree.
- Update employee details, reset passwords, and deactivate or reactivate accounts.
- Prevent invalid reporting cycles and protect the company from removing its last active admin.

### Tasks and collaboration

- Create tasks with a title, description, assignee, priority, and due date.
- Use a Kanban board or table view to see work by status.
- Track task states: To Do, In Progress, In Review, Completed, and Cancelled. Set Low, Medium, High, or Urgent priority.
- Change task status, edit or reassign tasks according to role permissions, and track overdue work using the workspace timezone.
- Search, filter by status, priority, department, or assignee, and sort tasks. Export task data to CSV.
- Add comments and up to eight validated evidence links to a task.
- View task activity history and receive in-app notifications for relevant changes.
- Enforce assignment and visibility rules based on each person’s place in the reporting hierarchy.

### Dashboard and account

- View assigned, created, overdue, in-progress, and completed task totals.
- Review completion rates, department progress, employee workloads, and recent task activity.
- Manage company details, account profile, password, and appearance settings.
- Use password reset links through configured email, or copy invite links when SMTP is not configured.

### Access and security

- Keep company workspaces and their employees, tasks, and audit history isolated from other companies.
- Protect API routes with role and reporting-line checks.
- Store passwords as hashes and use HTTP-only JWT session cookies.
- Validate API inputs, restrict browser origins, and rate-limit authentication and GST lookup requests.
- Record task activity and GST verification source and time for review.

## Registration flow

1. Open the frontend and choose **Create workspace**.
2. Enter the Company Admin’s name, work email, and password.
3. Enter the company GSTIN and load the official CAPTCHA.
4. Type the CAPTCHA, submit the lookup, and review the returned taxpayer details.
5. Confirm the details. The app creates the company workspace and signs you in as Company Admin.

The workspace is not created until GST verification is confirmed.

More technical details are in [GST integration notes](docs/GST_INTEGRATION.md).

## Technology

- **Frontend:** React 19, Vite, React Router, Lucide icons
- **Backend:** Node.js, Express, Zod, JWT, bcryptjs, Nodemailer
- **Database:** MongoDB with Mongoose
- **Hosting:** Vercel for the frontend and API; MongoDB Atlas for hosted data

## Run locally

You need Node.js 20 or newer and MongoDB running locally, or a MongoDB Atlas connection string.

1. From the project root, install dependencies:

   ```bash
   npm install
   ```

2. Copy `server/.env.example` to `server/.env`. Set `MONGODB_URI` and a long, private `JWT_SECRET`.

3. Start the frontend and backend:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173). The Vite dev server forwards `/api` requests to `http://localhost:5000`.

Optional local demo data:

```bash
npm run seed
```

The seed command prints the demo account emails. The password for seeded accounts is `Password123`. Use a new email to test live GST registration.

## Deploy on Vercel

Use the same Git repository for two Vercel projects:

| Project | Root directory | Purpose |
|---|---|---|
| Frontend | `client` | React and Vite app at `https://client-omega-tawny-76.vercel.app` |
| Backend | `server` | Express API at `https://server-chi-one-77.vercel.app` |

The frontend’s `client/vercel.json` sends `/api/*` to the backend before applying the frontend page fallback. **Do not set `VITE_API_URL`** for this frontend build; it uses relative `/api` URLs.

Set these backend variables in Vercel for Production (and Preview if you deploy previews):

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Long, randomly generated secret |
| `CLIENT_ORIGIN` | `https://client-omega-tawny-76.vercel.app` |
| `COOKIE_SAMESITE` | `lax` |
| `TRUST_PROXY` | `true` |
| `APP_TIMEZONE` | `Asia/Kolkata` |
| `EXPOSE_RESET_LINKS` | `false` |

SMTP variables are optional and only needed to send emails. Keep database credentials and JWT secrets in Vercel settings, not in Git. After changing variables or deployment configuration, redeploy the affected Vercel project.

## Useful commands

```bash
npm run dev      # Start frontend and backend for local development
npm run seed     # Add local demo data
npm test         # Run backend API tests
npm run build    # Build the frontend
```

## Project layout

```text
client/              React pages, components, API client, and Vercel rewrite
server/src/          Express app, MongoDB models, auth, GST, employee, and task APIs
server/test/         Backend API tests
docs/GST_INTEGRATION.md  GST portal request flow and error handling
```

The root `package.json` manages `client` and `server` as npm workspaces. Run install, development, build, test, and seed commands from the project root.

## Notes

- The GST portal may block or rate-limit requests from cloud hosting networks. If live lookup fails after deployment, check the backend Vercel logs; the portal may be rejecting the Vercel request.
- Evidence is attached as secure external HTTP/HTTPS links, not uploaded files.
- Email invitations and password reset delivery require SMTP settings. Without SMTP, invitation links can be copied from the app.
