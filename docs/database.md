# Database Schema & Indexing

## Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ issues : reports
    users ||--o{ issue_upvotes : casts
    issues ||--o{ issue_upvotes : receives
    issues ||--o{ issue_status_history : tracks
    users ||--o{ issue_status_history : changes
```

## Tables & Integrity Constraints

- **`users`**: Stores `UUID` primary keys, unique `email`, `scrypt` password hashes (`<salt>:<derivedKey>`), and `CHECK (role IN ('citizen', 'moderator'))`.
- **`issues`**: Enforces valid `category`, `status`, `severity`, and geographic bounds (`latitude BETWEEN -90 AND 90`, `longitude BETWEEN -180 AND 180`). Stores `resolved_at` to compute accurate resolution lead times.
- **`issue_upvotes`**: Composite primary key `PRIMARY KEY (issue_id, user_id)` guarantees at the database level that a user cannot upvote the same issue twice, even under concurrent requests.
- **`issue_status_history`**: Append-only audit table recording `from_status`, `to_status`, `changed_by`, optional `note`, and `created_at`.

## Indexing Strategy

| Index | Purpose |
|---|---|
| `idx_issues_status_created ON issues(status, created_at DESC)` | Accelerates status-filtered feeds sorted newest-first |
| `idx_issues_category ON issues(category)` | Speeds up category filtering |
| `idx_issues_reporter_id ON issues(reporter_id)` | Prevents sequential scans on foreign-key joins/deletes |
| `idx_issues_active_created ON issues(created_at DESC) WHERE status IN ('open', 'acknowledged', 'in_progress')` | Partial index keeping active-queue queries compact as resolved issues grow |
| `idx_issue_upvotes_user_id ON issue_upvotes(user_id)` | Indexes the trailing column of the `(issue_id, user_id)` PK |
| `idx_status_history_issue_created ON issue_status_history(issue_id, created_at ASC)` | Ordered lookup of an issue's audit timeline |

## Avoiding N+1 Queries

Issue listing joins `users` and aggregates `issue_upvotes` in a single query using `COUNT(iu.user_id)` and `COALESCE(BOOL_OR(iu.user_id = $userId), false)`, returning issue metadata, reporter name, upvote count, and caller upvote status in one round trip.
