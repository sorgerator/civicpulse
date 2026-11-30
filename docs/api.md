# REST API Reference

Base URL: `/api/v1`

## Error Envelope

All `4xx` and `5xx` errors return a consistent JSON structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check the submitted fields",
    "details": [{ "field": "title", "message": "Title must be between 5 and 140 characters" }],
    "requestId": "6f3f6c8e-..."
  }
}
```

---

## System Endpoints

### `GET /api/v1/health`
Verifies Express and PostgreSQL connectivity.

```json
{
  "status": "ok",
  "uptimeSeconds": 42,
  "database": { "ok": true, "latencyMs": 2 }
}
```

### `GET /api/v1/config`
Returns configured city map defaults, `demoMode` flag, and allowed taxonomy/state transitions.

---

## Authentication Endpoints

### `POST /api/v1/auth/register`
Creates a `citizen` account and sets an `HttpOnly` JWT cookie.

**Request:**
```json
{
  "name": "Tarik Sorguč",
  "email": "tarik@example.com",
  "password": "Password123!"
}
```
**Response (`201 Created`):** `{ "user": { "id": "...", "name": "...", "email": "...", "role": "citizen" } }`

### `POST /api/v1/auth/login`
Authenticates an existing account and sets the session cookie.

### `POST /api/v1/auth/logout`
Clears the session cookie (`200 OK`).

### `GET /api/v1/auth/me` *(Auth required)*
Returns the active user profile (`200 OK`) or `401 Unauthorized`.

---

## Issue Endpoints

### `GET /api/v1/issues`
Query parameters: `status`, `category`, `severity`, `neighborhood`, `q`, `sort` (`newest` | `upvotes` | `severity`), `limit` (1–100, default 50), `offset` (default 0).

### `GET /api/v1/issues/:id`
Returns `{ "issue": { ...fields, "statusHistory": [...] } }`.

### `POST /api/v1/issues` *(Auth required)*
Creates a new issue (`status: "open"`) and writes the initial audit trail record inside one transaction.

**Request:**
```json
{
  "title": "Streetlight out near Skenderija",
  "description": "Pole #14 has been flickering and dark since yesterday.",
  "category": "lighting",
  "severity": "high",
  "neighborhood": "Skenderija",
  "latitude": 43.8548,
  "longitude": 18.4149
}
```

### `PATCH /api/v1/issues/:id` *(Owner or Moderator)*
Partially updates editable fields (`title`, `description`, `category`, `severity`, `neighborhood`, `latitude`, `longitude`).

### `DELETE /api/v1/issues/:id` *(Owner or Moderator)*
Deletes the issue (`204 No Content`).

### `POST /api/v1/issues/:id/upvote` *(Auth required)*
Atomically toggles the caller's upvote and returns `{ "issueId": "...", "upvoteCount": 4, "hasUpvoted": true }`.

### `PATCH /api/v1/issues/:id/status` *(Moderator only)*
Transitions status according to the state machine (`409 Conflict` if transition is invalid).

**Request:**
```json
{
  "status": "in_progress",
  "note": "Repair crew scheduled for tomorrow morning"
}
```

---

## Analytics Endpoint

### `GET /api/v1/analytics`
Returns live PostgreSQL aggregates:

```json
{
  "totals": {
    "all": 9,
    "open": 2,
    "acknowledged": 2,
    "in_progress": 2,
    "resolved": 3,
    "rejected": 0
  },
  "avgResolutionHours": 56.0,
  "byCategory": [{ "category": "roads", "total": 2, "active": 2 }],
  "topNeighborhoods": [{ "neighborhood": "Centar", "total": 2, "active": 0 }]
}
```
