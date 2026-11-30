# Architecture & Design Decisions

## Layered Dependency Model

CivicPulse follows a strict inward dependency flow across four backend layers:

1. **Routes (`src/routes/`)** — Map HTTP method + URL patterns to middleware (`optionalAuth`, `requireAuth`, `requireRole`) and controllers.
2. **Controllers (`src/controllers/`)** — Extract HTTP parameters, body, and authenticated `req.user`; set cookies and HTTP status codes.
3. **Services (`src/services/`)** — Enforce domain invariants (status state machine, ownership checks, role checks, validation, password/JWT operations). Accept repository interfaces via dependency injection so unit tests execute without a database.
4. **Repositories (`src/repositories/`)** — Encapsulate parameterized PostgreSQL queries (`$1, $2...`) and ACID transactions via `withTransaction()`.

```
HTTP Request -> Middleware -> Controller -> Service -> Repository -> PostgreSQL
```

---

## Security Controls

- **Password Storage:** `crypto.scrypt` with a unique 16-byte random salt per user and `crypto.timingSafeEqual` during verification.
- **Session Transport:** Signed JWTs stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production), preventing client-side JavaScript from reading session tokens.
- **Privilege Escalation Prevention:** Public `/auth/register` always assigns `role = 'citizen'`, ignoring any client-supplied role field.
- **XSS Prevention:** All dynamic content in the Vanilla JS frontend is rendered using `textContent` and `document.createElement` (never `innerHTML` with user-supplied data), reinforced by a strict Helmet Content Security Policy.
- **SQL Injection Prevention:** Every database query uses positional bind parameters (`$1, $2...`) and an explicit allowlist for `ORDER BY` sort expressions.

---

## Architecture Decision Records (ADRs)

### ADR-001: Parameterized `pg` SQL over an ORM
- **Context:** Reviewers and maintainers need to inspect data access clearly without fighting generated queries or N+1 traps.
- **Decision:** Use `pg` directly with focused repository modules and explicit SQL migrations.
- **Consequences:** Single-query upvote aggregation (`COUNT` + `BOOL_OR`), partial indexes, and SQL `FILTER` analytics are straightforward and transparent; schema changes require writing explicit `.sql` migration pairs (`up` and `down`).

### ADR-002: HTTP-only JWT Cookies over `localStorage` Tokens
- **Context:** Storing JWTs in `localStorage` exposes credentials if any script injection occurs.
- **Decision:** Issue JWTs inside `HttpOnly`, `SameSite=Lax` cookies.
- **Consequences:** Browser sessions are automatically attached via `credentials: 'include'` and inaccessible to `document.cookie`.

### ADR-003: Vanilla ES Modules over an SPA Build Pipeline
- **Context:** Small-to-medium civic web apps gain little from bundler complexity and heavy frontend state libraries.
- **Decision:** Structure the frontend as native ES Modules (`api.js`, `store.js`, `mapView.js`, `feedView.js`, `modals.js`, `app.js`) with CSS custom properties.
- **Consequences:** Zero frontend build step, fast startup, and directly readable browser source code.

### ADR-004: Transactional Status Audit Log
- **Context:** Citizens need trustworthy accountability showing *who* changed an issue's status and *why*.
- **Decision:** Enforce allowed state transitions in `issueService.js` and update `issues` + insert into `issue_status_history` inside a single PostgreSQL transaction.
- **Consequences:** Current issue status and audit history can never drift out of sync.
