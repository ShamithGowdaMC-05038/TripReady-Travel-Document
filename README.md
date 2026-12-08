# TripReady – Travel Document Checklist Management System

**TripReady** is a full-stack MERN (MongoDB, Express.js, React, Node.js) travel readiness SaaS platform that helps travellers organize trips, manage per-traveller document checklists, track bookings, and receive automated document expiry warnings.

> **Important Planning Disclaimer:** TripReady's suggested checklists and Trip Readiness Score are organizational planning aids only. A 100% checklist completion score does not guarantee visa approval, airline boarding, immigration eligibility, or legal entry into any country. Always verify official entry, passport validity, and health requirements directly with government authorities and carriers.

---

## Architecture & Tech Stack

- **Frontend (`src/`):** React 19, Vite, Tailwind CSS, React Router DOM, Axios, Lucide React, Recharts
- **Backend (`server/` & `server.ts`):** Node.js, Express.js REST API, JWT authentication (`HttpOnly` cookie + Bearer token), `bcryptjs` password hashing, `express-validator`, `helmet`, scoped `cors`, `express-rate-limit`, `multer` with binary magic-byte file verification
- **Database (`server/models/`):** MongoDB with Mongoose ODM (`Users`, `Trips`, `Travellers`, `Documents`, `ChecklistItems`, `Bookings`, `Notifications`, `ActivityLogs`)

---

## Project Structure

```text
.
├── server.ts                  # Express + Vite/static full-stack entry point
├── server/
│   ├── config/                # MongoDB connection & JWT helpers
│   ├── controllers/           # Auth, Trips, Travellers, Documents, Checklist, Bookings, Dashboard, Notifications
│   ├── middleware/            # Auth guard, express-validator handler, centralized error handler
│   ├── models/                # 8 Mongoose schemas with ObjectId refs & indexes
│   ├── routes/                # REST API routes (/api/*)
│   ├── services/              # Readiness scoring, expiry notifications sync, cascade deletes
│   ├── utils/                 # Pure readiness/expiry/masking/file-signature logic + node:test unit tests
│   ├── uploads/               # Private uploaded document storage (never exposed statically)
│   └── seed.ts                # Optional development demonstration data seed script
└── src/
    ├── components/            # Reusable UI components & modals
    ├── context/               # AuthContext & ToastContext
    ├── layouts/               # Collapsible desktop sidebar + mobile navigation drawer
    ├── pages/                 # Login, Register, Dashboard, Trips, TripDetail (6 tabs), Documents, Bookings, Alerts
    ├── services/              # Axios API client
    ├── types/                 # Shared TypeScript interfaces
    └── utils/                 # Formatting & semantic status helpers
```

---

## Local Setup & Running

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env`:
   - `MONGODB_URI`: Your MongoDB Atlas or local MongoDB connection URI. *(If left empty during local development/preview, TripReady automatically runs an embedded MongoDB daemon persisted under `.data/mongodb` so Mongoose works immediately without external setup.)*
   - `JWT_SECRET`: A strong random string (at least 32 characters) for signing session tokens in production.
   - `PORT`: Server port (defaults to `3000`).

3. **Run in development mode**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Seed demonstration data (optional)**
   ```bash
   npm run seed
   ```
   Demo credentials (clearly labeled as demonstration data):
   - **Email:** `alex.johnson@tripready.demo`
   - **Password:** `DemoPass123!`

5. **Run unit tests**
   ```bash
   npx --yes tsx --test server/utils/readiness.test.ts
   ```

6. **Build for production**
   ```bash
   npm run build
   npm start
   ```

---

## Deploying to GitHub Pages

A pre-configured workflow is included at `.github/workflows/deploy.yml`:

1. Push your repository to GitHub (`main` or `master` branch).
2. In your GitHub repository, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions** (do not serve raw source files from the `main` branch root, since browsers cannot execute uncompiled `.tsx` files directly).
3. GitHub Actions will automatically build `dist/` with relative asset paths (`base: './'`) and publish the site.
4. *(Optional)* To connect your GitHub Pages frontend to a hosted Express + MongoDB backend (e.g., Render, Railway, or Cloud Run), add a repository variable `VITE_API_BASE_URL` pointing to your backend `/api` URL and re-run the workflow. Without a live backend URL, the GitHub Pages site runs in interactive demonstration preview mode so every screen works cleanly.

---

## Key Security Controls

- Passwords hashed with `bcryptjs` (cost factor 12) and excluded from default queries.
- Protected endpoints verify authenticated identity and enforce strict per-user resource ownership on every trip, traveller, document, checklist item, booking, and notification.
- Passport and document numbers are masked in UI responses (`•••••0145`).
- Uploaded files (PDF, JPG, PNG; max 5 MB) are validated by both MIME type and binary magic-byte signatures, saved with random UUID filenames outside public web directories, and downloaded exclusively via authorized endpoints with path confinement checks.
