# 🚌 Centurion University — Transport Management System (ERP)

A production-quality, **100 % local** Transport Management ERP for Centurion University
(CUTM, Andhra Pradesh). Built with **Node.js + Express + MongoDB (Mongoose)** on the
backend and a modular **HTML/CSS/vanilla-JS (ES modules) + Chart.js** single-page app on
the frontend. Real fleet, driver, route and compliance data is imported from the
university's own Excel spreadsheets.

> Everything runs on your machine. Nothing is uploaded, published, deployed or committed anywhere.

---

## ✨ Features

- **Authentication** — local username/email + password (bcrypt) **and** Google OAuth 2.0,
  issuing JWTs (Bearer header *or* httpOnly cookie). Role-based access control (RBAC).
- **Login page** — university branding, gradient/glassmorphism hero, dark mode,
  remember-me, forgot-password, password visibility toggle, responsive layout.
- **Live dashboard** — 12 KPI cards + 8 Chart.js analytics + upcoming-expiry & notification panels, all from live MongoDB data.
- **28 collections / modules** — vehicles, drivers, routes, stoppages, trips, assignments,
  attendance, GPS, maintenance, fuel, expenses, insurance, pollution, RC book, fitness,
  permits, documents, students, faculty, transport fees, notifications, users, roles,
  settings, audit logs.
- **Full REST API** — `GET / POST / PUT / PATCH / DELETE` for every module, with search,
  filtering, sorting and pagination.
- **Compliance alerts** — automatic expiry detection for insurance, PUC, fitness, permits,
  RC and driving licenses, plus upcoming maintenance.
- **Reports** — vehicle, driver, route, maintenance, fuel, insurance, expense, fee (and
  more) exportable to **PDF, Excel and CSV**.
- **Document management** — upload PDFs/images (Multer), served locally from `/uploads`.
- **Realtime** — Socket.io broadcasts create/update/delete + notification events.
- **Audit trail** — every write is logged with actor, action and entity.

---

## 🧰 Tech stack

| Layer      | Technology |
|------------|------------|
| Frontend   | HTML5, CSS3, JavaScript (ES6 modules), Chart.js, Lucide icons, Socket.io client |
| Backend    | Node.js, Express.js |
| Database   | MongoDB + Mongoose |
| Auth       | JWT (`jsonwebtoken`), `bcryptjs`, `google-auth-library` |
| Uploads    | Multer |
| Reports    | `xlsx` (Excel/CSV), `pdfkit` (PDF) |
| Misc       | `cors`, `cookie-parser`, `dotenv`, `socket.io` |

---

## ✅ Prerequisites

1. **Node.js 18+** (tested on v24) — <https://nodejs.org>
2. **MongoDB Community Server** (tested on 8.2) — <https://www.mongodb.com/try/download/community>

---

## 🚀 Quick start

```bash
# 1. Install dependencies
npm install

# 2. Start MongoDB (keep this terminal open). Uses ./data/mongodb — no admin needed.
npm run mongo
#    ...or use your own mongod / the MongoDB Windows service on 127.0.0.1:27017

# 3. (optional) create your own config
copy .env.example .env      # Windows      (defaults already work out of the box)

# 4. Import the real data from the Excel files in your Downloads folder
node seed.js --fresh

# 5. Start the app (in a second terminal)
npm run dev                 # or: npm start
```

Then open **<http://127.0.0.1:4000>**.

### Default logins

| Username    | Password        | Role              |
|-------------|-----------------|-------------------|
| `admin`     | `Admin@123`     | Super Admin       |
| `transport` | `Transport@123` | Transport Manager |
| `faculty`   | `Faculty@123`   | Faculty           |
| `driver`    | `Driver@123`    | Driver            |
| `student`   | `Student@123`   | Student           |

> You can sign in with the **username or the email** (`<username>@cutmap.ac.in`).

---

## 🎫 QR Attendance & Fleet module

A **100 % local** QR-based attendance & live-fleet module (SRS/SDD) built on top of the
same Node + MongoDB stack. No external APIs or keys: the map uses **OpenStreetMap** tiles,
the QR scanner and map libraries (**jsQR**, **Leaflet**) are **vendored locally** under
`frontend/public/assets/vendor/`, and all alerts are delivered **in-app over Socket.io**
(no Google Maps / FCM / SMS).

### Seed the demo data

```bash
npm run seed:transport
```

This creates 2 routes (RTE-3A / RTE-7B) with real Hyderabad GPS stops, 10 employees with
signed QR codes, rider assignments, 2 scanner devices and 2 live vehicle positions.

| Demo credential | Value |
|-----------------|-------|
| Scanner device 1 | ID `DEV-3A` · key `demo-key-3A-2f9a7c` (route RTE-3A) |
| Scanner device 2 | ID `DEV-7B` · key `demo-key-7B-6b3e1d` (route RTE-7B) |
| Demo employee QR | `EMP-00421` (Ravi Kumar) |

### Pages (sidebar → **QR Attendance & Fleet**)

- **Scan Attendance** — pair a device with its ID + API key, then scan employee QR codes
  with the camera (native `BarcodeDetector`, falling back to jsQR). Geo-tagged scans post
  to the server; when offline they queue in the browser and sync automatically (or via
  *Sync now*). Green / amber / red result overlay with live onboard count. A manual-entry
  box is provided for devices without a camera.
- **Live Map** — vehicles on an OpenStreetMap base layer with onboard counts, updated in
  real time (the scanner reports its GPS while running).
- **Live Scan Feed** — real-time boarding/alighting stream + KPI strip.
- **QR Codes** — search employees; generate, download, print or revoke signed QR codes.
- **Employees / Route Stops / Rider Assignments / Attendance Log** — standard CRUD tables.
- **Scanner Devices** — register devices (the API key is shown **once**), regenerate keys,
  deactivate.

### How scanning is validated

Each scan runs the pipeline in `backend/services/scanService.js`: idempotent de-dup by
client `event_id` → **HMAC-SHA256** signature check → revocation gate → employee status →
route-assignment → time-window de-dup → **geofence** (flag, don't reject) → persist →
Socket.io broadcast.

### API (mounted at `/api/transport`)

- **Device auth**: `POST /auth/device-token` `{ device_id, api_key }` → device JWT.
- **Scanning** *(device token)*: `POST /scan`, `POST /scan/batch` (offline sync).
- **Routes/riders** *(device or user)*: `GET /routes`, `GET /routes/:id/stops`,
  `GET /routes/:id/riders`, `GET /onboard/:routeCode`.
- **Live GPS**: `POST /vehicles/:id/position` *(device)*, `GET /vehicles/live` *(user)*.
- **QR lifecycle** *(user)*: `GET /qr-codes`, `GET /qr-codes/:employeeId`,
  `GET /qr-codes/:employeeId/image` (PNG), `POST /qr-codes/:employeeId/generate`,
  `POST /qr-codes/:employeeId/revoke`.
- **Devices** *(admin/manager)*: `GET /devices`, `POST /devices`,
  `POST /devices/:id/regenerate-key`, `DELETE /devices/:id`.
- **Reports/summary** *(user)*: `GET /reports/attendance`, `GET /reports/utilisation`,
  `GET /summary`.

Related `.env` keys: `QR_SECRET`, `DEVICE_JWT_SECRET`, `GEOFENCE_RADIUS_M`,
`SCAN_DEDUP_WINDOW_MIN`, `MAP_TILE_URL` (see `.env.example`).

> **Camera note:** browsers only expose the camera in a *secure context* — this works on
> `http://127.0.0.1` / `http://localhost`. Grant camera & location permission when prompted.

---

## 📂 Project structure

```
erp-transport-management/
├── backend/
│   ├── config/           # env + MongoDB connection
│   ├── controllers/      # auth, generic CRUD, dashboard, reports, documents, notifications
│   ├── middleware/       # JWT auth, RBAC, Multer upload
│   ├── models/           # Mongoose schemas + registry (index.js), incl. QR module
│   ├── routes/           # auth routes + auto-generated REST router
│   ├── services/         # analytics, alerts, reports, audit
│   ├── utils/            # dates, codes, query, response, importExcel, ...
│   └── server.js         # single Express + Socket.io entry point
├── frontend/
│   ├── index.html        # SPA shell
│   ├── assets/css/       # enterprise theme (light + dark)
│   ├── assets/js/        # app router + api client + ui/table/charts + pages/
│   └── public/assets/    # local logo copies
├── uploads/              # uploaded documents (Multer target)
├── data/mongodb/         # local MongoDB data files (git-ignored)
├── scripts/              # start-mongodb.ps1 helper
├── docs/                 # API + setup documentation
├── seed.js               # reads the Excel files -> MongoDB
├── .env / .env.example
└── package.json
```

---

## 📜 npm scripts

| Script              | Description |
|---------------------|-------------|
| `npm run dev`       | Start the server with nodemon (auto-reload). |
| `npm start`         | Start the server once. |
| `npm run mongo`     | Start a local mongod using `./data/mongodb`. |
| `npm run seed`      | Import/refresh data (idempotent upsert). |
| `npm run seed:fresh`| Wipe domain collections, then re-import. |
| `npm run seed:transport`| Seed the QR Attendance & Fleet demo (routes, employees, QR codes, devices). |

---

## 🔌 API overview

All endpoints are under `/api`. Protected routes need `Authorization: Bearer <token>`
(returned by `/api/auth/login`).

- **Auth**: `POST /auth/login`, `POST /auth/google`, `GET /auth/me`,
  `POST /auth/change-password`, `POST /auth/forgot-password`, `POST /auth/logout`,
  `POST /auth/register` *(admin)*, `GET /auth/config`.
- **Dashboard/alerts**: `GET /dashboard`, `GET /alerts`, `POST /alerts/sync`.
- **Reports**: `GET /reports`, `GET /reports/:type?format=json|csv|xlsx|pdf`.
- **Documents**: `POST /documents/upload` (multipart).
- **Notifications**: `GET /notifications/unread-count`, `PATCH /notifications/read-all`,
  `PATCH /notifications/:id/read`.
- **CRUD** for every module (`GET/POST/PUT/PATCH/DELETE`):
  `vehicles, drivers, routes, stoppages, trips, vehicle-assignments, attendance, gps-logs,
  maintenance, fuel, expenses, insurance, pollution, rc-book, fitness, permits, documents,
  students, faculty, transport-fees, notifications, users, roles, settings, audit-logs`.

List endpoints accept `?search=&page=&limit=&sort=&order=` plus module-specific filters.

See [`docs/API.md`](docs/API.md) for details.

---

## 🔑 Enable Google Sign-In (optional)

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) create an
   **OAuth 2.0 Client ID** of type **Web application**.
2. Add `http://127.0.0.1:4000` (and `http://localhost:4000`) as an *Authorized JavaScript origin*.
3. Put the Client ID in `.env`: `GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com`
4. Restart the server. The "Sign in with Google" button appears automatically.

New Google accounts are created with the **Faculty** role by default.

---

## 📊 Where the data comes from

`seed.js` reads three workbooks from your **Downloads** folder and imports every sheet:

- **All Drivers Data.xlsx** — 34 transport staff (drivers/helpers/in-charge).
- **Tranport - 02-07-2026.xlsx** — 21 vehicles with pollution & insurance, plus the
  driver ⇄ bus ⇄ route ⇄ stoppage assignments.
- **Transportation Module-CU.xlsx** — bus details, driver licenses, routes, halts & fees.

Records are cross-linked (vehicle ⇄ driver ⇄ route ⇄ stoppages), duplicates are merged by
stable business codes, and re-running the seed is safe. Operational data that isn't in the
sheets (maintenance, fuel, students, fees, trips, attendance, GPS) is generated against the
real fleet so the dashboard, reports and analytics are populated. Override the source folder
with `SEED_SOURCE_DIR`.

---

## 🩹 Troubleshooting

- **`Could not connect to MongoDB`** — make sure `npm run mongo` (or your own mongod) is
  running on `127.0.0.1:27017`.
- **Port 4000 in use** — change `PORT` in `.env`.
- **Excel files not found** — set `SEED_SOURCE_DIR` in `.env` to the folder containing the
  three `.xlsx` files.
- **Charts/icons look unstyled on first paint** — they load from a CDN; core CRUD works
  offline once the server is up.

---

_Centurion University Transport ERP · runs entirely on your local machine._
#   t r a n s p o r t - d e p a r t m e n t  
 #   t r a n s p o r t - d e p a r t m e n t  
 