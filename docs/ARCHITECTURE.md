# Architecture

## Overview

A single Node/Express process serves three things on port **4000**:

1. **REST API** under `/api` (JSON).
2. **Uploaded files** under `/uploads` (static).
3. The **frontend SPA** for every other path (static + SPA fallback to `index.html`).

Realtime create/update/delete events are pushed over **Socket.io**.

```
Browser (SPA)  ──HTTP──►  Express  ──►  Mongoose  ──►  MongoDB (local)
     ▲                       │
     └────── Socket.io ◄──────┘
```

## Backend layout

- **config/** — `env.js` (typed config from `.env`) and `db.js` (Mongoose connection).
- **models/** — one Mongoose schema per collection. `baseSchema.js` (a shared plugin) adds a
  unique `code` business key, timestamps and a clean `id` JSON transform (and strips
  `password`). `models/index.js` is a **registry** mapping each REST path to its model +
  search/filter/permission config.
- **controllers/** — `crudController.js` is a factory that returns the five REST handlers for
  any registry entry. Specialised controllers handle auth, dashboard, reports, documents and
  notifications.
- **routes/** — `routes/index.js` loops over the registry and auto-mounts CRUD routes with
  the right auth/RBAC guards, then mounts the specialised routers.
- **middleware/** — `auth.js` (JWT from header/cookie), `rbac.js` (`requireRole`),
  `upload.js` (Multer).
- **services/** — `analyticsService` (dashboard aggregation), `alertService` (expiry
  detection + notification sync), `reportService` (build + export CSV/XLSX/PDF),
  `auditService` (write logging).
- **utils/** — `dates` (messy-spreadsheet date parsing), `codes` (business-code generation),
  `query` (list search/filter/sort/paginate), `response` (envelope + error handler),
  `importExcel` (workbook → normalised records).

## Data model & IDs

Every document keeps an internal Mongo `_id` **and** a stable, human-readable `code`
(`VEH-001`, `RTE-011`, `DRV-034`, …). The API exposes the `code` as `id`, and cross-module
references are stored both as codes (e.g. `assignedRouteCode`) and denormalised display
values (e.g. `assignedRoute = "Route 1"`) so lists render without joins.

## Frontend layout

Vanilla ES modules, no build step:

- **api.js** — fetch wrapper (JWT, `{data,meta}` envelope, auto-logout on 401, downloads).
- **ui.js** — DOM builder, formatters, status badges, toasts, modals.
- **table.js / resource.js** — a config-driven CRUD page (toolbar, sortable/paginated table,
  view/add/edit modals, delete, upload, CSV export) reused by ~25 modules.
- **charts.js** — theme-aware Chart.js helpers.
- **config.js** — sidebar navigation + per-module columns/fields/filters.
- **pages/** — bespoke `login`, `dashboard` and `reports` pages.
- **app.js** — auth boot, app shell (sidebar/topbar), hash router, notifications, theme,
  user menu, Socket.io.

## Security notes

- Passwords are bcrypt-hashed (cost 10) via a Mongoose pre-save hook.
- JWTs are signed with `JWT_SECRET` and expire per `JWT_EXPIRES_IN` (default 8h).
- RBAC is enforced on the server for both reads (sensitive modules) and writes.
- The frontend hides actions the user can't perform, but the server is the source of truth.
- Google ID tokens are verified server-side with `google-auth-library`.
