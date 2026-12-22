# Workspace

Workspace helps a company organise people and work in one place. It is built with React, Node.js, Express, and MongoDB.

## What you can do

- Create a company workspace after checking its GSTIN with a CAPTCHA from the official GST portal.
- Add employees, send invitations, and organise the team into four roles: Company Admin, Manager, Team Lead, and Employee.
- Create and assign tasks, set priorities and due dates, and track work on a board or in a list.
- Comment on tasks, attach evidence links, and follow task updates and notifications.
- See task totals, overdue work, department progress, and team workload on the dashboard.
- Manage company details, account settings, and password resets.
- Control access so people see and manage work allowed by their role and reporting line.

## Run it on your computer

You need Node.js 20 or newer and MongoDB running locally, or a MongoDB Atlas database.

1. Install the project dependencies:

   ```bash
   npm install
   npm run install:all
   ```

2. Copy `.env.example` to `server/.env`. Set `MONGODB_URI` and `JWT_SECRET` there. Keep this file private.
3. Start the app:

   ```bash
   npm run dev
   ```

Open the app at [http://localhost:5173](http://localhost:5173). The API runs at `http://localhost:5000`.

Optional local demo data:

```bash
npm run seed
```

Demo password: `Password123`. The seed command prints the demo account emails.

## Deploy

Deploy `client` and `server` as separate Vercel projects. The client forwards `/api` requests to the backend through a same-origin Vercel rewrite, so it does not need `VITE_API_URL`. On the backend, set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_ORIGIN` to the deployed frontend URL. For the CAPTCHA and GST lookup flow, see [GST integration notes](docs/GST_INTEGRATION.md).

## Useful commands

```bash
npm test          # Run backend tests
npm run build     # Build the frontend
```
