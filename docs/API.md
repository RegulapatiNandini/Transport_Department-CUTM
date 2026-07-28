# API Reference

Base URL: `http://127.0.0.1:4000/api`

Responses use a consistent envelope:

```jsonc
// list
{ "data": [ ... ], "meta": { "total": 21, "page": 1, "limit": 10, "pages": 3 } }
// single
{ "data": { ... } }
// error
{ "error": "message", "details": ["..."] }
```

Authenticated requests must send the JWT as `Authorization: Bearer <token>` (the token is
also set as an httpOnly `erp_token` cookie on login).

Every record exposes a human-readable `id` (its business code, e.g. `VEH-001`). Use that
`id` in `/:id` routes.

---

## Authentication

| Method | Path | Auth | Body / Notes |
|--------|------|------|--------------|
| POST | `/auth/login` | public | `{ username, password }` — `username` may be a username or email |
| POST | `/auth/google` | public | `{ credential }` — Google ID token (GSI) |
| GET  | `/auth/config` | public | `{ googleClientId }` — whether Google login is enabled |
| POST | `/auth/forgot-password` | public | `{ username }` |
| POST | `/auth/logout` | public | clears the cookie |
| GET  | `/auth/me` | any | current user profile |
| POST | `/auth/change-password` | any | `{ currentPassword, newPassword }` |
| POST | `/auth/register` | **Super Admin** | `{ name, username, email, password, role }` |

`login` / `google` return `{ data: { token, user } }`.

---

## Dashboard, alerts & reports

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/dashboard` | any | `{ stats, charts, alerts, recent }` |
| GET | `/alerts?days=60` | any | computed compliance/maintenance expiries |
| POST | `/alerts/sync` | write | regenerate expiry notifications |
| GET | `/reports` | any | list report types |
| GET | `/reports/:type?format=json\|csv\|xlsx\|pdf` | any | report data or file download |

Report types: `vehicle, driver, route, stoppage, maintenance, fuel, insurance, pollution,
fitness, permit, expense, fee`.

---

## Documents & notifications

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| POST | `/documents/upload` | write | multipart: `file` (PDF/image) + optional `title, category, vehicleNumber, expiryDate, notes` |
| GET | `/notifications/unread-count` | any | `{ count }` |
| PATCH | `/notifications/read-all` | any | mark all read |
| PATCH | `/notifications/:id/read` | any | mark one read |

---

## Generic CRUD (every module)

For each resource below:

| Method | Path | Auth |
|--------|------|------|
| GET | `/<resource>` | read |
| GET | `/<resource>/:id` | read |
| POST | `/<resource>` | write |
| PUT / PATCH | `/<resource>/:id` | write |
| DELETE | `/<resource>/:id` | write |

**Resources:** `vehicles, drivers, routes, stoppages, trips, vehicle-assignments,
attendance, gps-logs, maintenance, fuel, expenses, insurance, pollution, rc-book, fitness,
permits, documents, students, faculty, transport-fees, notifications, users, roles,
settings, audit-logs`.

**List query params:** `search`, `page`, `limit` (0 = all), `sort`, `order` (`asc`/`desc`),
plus per-module filter fields (e.g. `vehicles?vehicleType=HMV&status=Active`).

### Permissions

- **read** = any authenticated user, **except** `users` and `audit-logs` (Super Admin only).
- **write** = Super Admin & Transport Manager, **except** `users`, `roles`, `settings`
  (Super Admin only). `gps-logs` and `audit-logs` are read-only.

### Examples

```bash
# login
curl -s http://127.0.0.1:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@123"}'

# list HMV vehicles (page 1)
curl -s "http://127.0.0.1:4000/api/vehicles?vehicleType=HMV&limit=10" \
  -H "Authorization: Bearer <token>"

# create a maintenance record
curl -s http://127.0.0.1:4000/api/maintenance -X POST \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"vehicleNumber":"AP39UH4267","description":"Oil change","totalCost":4200,"serviceDate":"2026-07-10"}'

# download the fuel report as Excel
curl -s "http://127.0.0.1:4000/api/reports/fuel?format=xlsx" \
  -H "Authorization: Bearer <token>" -o fuel-report.xlsx
```
