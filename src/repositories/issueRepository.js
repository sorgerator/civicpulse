import { query, withTransaction } from '../config/db.js';
import { NotFoundError } from '../utils/errors.js';

const SORT_CLAUSE = Object.freeze({
  newest: 'i.created_at DESC',
  upvotes: 'upvote_count DESC, i.created_at DESC',
  severity: `CASE i.severity
    WHEN 'critical' THEN 4
    WHEN 'high' THEN 3
    WHEN 'medium' THEN 2
    ELSE 1
  END DESC, i.created_at DESC`,
});

function mapIssueRow(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    severity: row.severity,
    neighborhood: row.neighborhood,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    reporterId: row.reporter_id,
    reporterName: row.reporter_name,
    upvoteCount: Number(row.upvote_count ?? 0),
    hasUpvoted: Boolean(row.has_upvoted),
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const issueRepository = {
  /**
   * Lists issues with single-query upvote aggregation, safe ORDER BY allowlist,
   * and total count for pagination.
   */
  async findAll({
    status,
    category,
    severity,
    neighborhood,
    q,
    sort = 'newest',
    limit = 50,
    offset = 0,
    currentUserId = null,
  }) {
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`i.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`i.category = $${params.length}`);
    }
    if (severity) {
      params.push(severity);
      conditions.push(`i.severity = $${params.length}`);
    }
    if (neighborhood) {
      params.push(neighborhood);
      conditions.push(`LOWER(i.neighborhood) = LOWER($${params.length})`);
    }
    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      conditions.push(
        `(i.title ILIKE $${idx} OR i.description ILIKE $${idx} OR i.neighborhood ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = SORT_CLAUSE[sort] || SORT_CLAUSE.newest;

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM issues i ${whereClause}`,
      params
    );
    const total = countResult.rows[0]?.total ?? 0;

    const dataParams = [...params, currentUserId, limit, offset];
    const userParamIdx = params.length + 1;
    const limitParamIdx = params.length + 2;
    const offsetParamIdx = params.length + 3;

    const { rows } = await query(
      `SELECT
         i.id,
         i.title,
         i.description,
         i.category,
         i.status,
         i.severity,
         i.neighborhood,
         i.latitude,
         i.longitude,
         i.reporter_id,
         u.name AS reporter_name,
         i.resolved_at,
         i.created_at,
         i.updated_at,
         COUNT(iu.user_id)::int AS upvote_count,
         COALESCE(BOOL_OR(iu.user_id = $${userParamIdx}), false) AS has_upvoted
       FROM issues i
       JOIN users u ON u.id = i.reporter_id
       LEFT JOIN issue_upvotes iu ON iu.issue_id = i.id
       ${whereClause}
       GROUP BY i.id, u.name
       ORDER BY ${orderBy}
       LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}`,
      dataParams
    );

    return {
      items: rows.map(mapIssueRow),
      total,
      limit,
      offset,
    };
  },

  async findByIdWithHistory(id, currentUserId = null) {
    const issueResult = await query(
      `SELECT
         i.id,
         i.title,
         i.description,
         i.category,
         i.status,
         i.severity,
         i.neighborhood,
         i.latitude,
         i.longitude,
         i.reporter_id,
         u.name AS reporter_name,
         i.resolved_at,
         i.created_at,
         i.updated_at,
         COUNT(iu.user_id)::int AS upvote_count,
         COALESCE(BOOL_OR(iu.user_id = $2), false) AS has_upvoted
       FROM issues i
       JOIN users u ON u.id = i.reporter_id
       LEFT JOIN issue_upvotes iu ON iu.issue_id = i.id
       WHERE i.id = $1
       GROUP BY i.id, u.name`,
      [id, currentUserId]
    );

    if (issueResult.rows.length === 0) {
      return null;
    }

    const historyResult = await query(
      `SELECT
         h.id,
         h.from_status,
         h.to_status,
         h.note,
         h.created_at,
         u.id AS changed_by_id,
         u.name AS changed_by_name,
         u.role AS changed_by_role
       FROM issue_status_history h
       JOIN users u ON u.id = h.changed_by
       WHERE h.issue_id = $1
       ORDER BY h.created_at ASC`,
      [id]
    );

    const issue = mapIssueRow(issueResult.rows[0]);
    issue.statusHistory = historyResult.rows.map((h) => ({
      id: h.id,
      fromStatus: h.from_status,
      toStatus: h.to_status,
      note: h.note,
      createdAt: h.created_at,
      changedBy: {
        id: h.changed_by_id,
        name: h.changed_by_name,
        role: h.changed_by_role,
      },
    }));

    return issue;
  },

  async findRawById(id) {
    const { rows } = await query(
      `SELECT id, title, description, category, status, severity,
              neighborhood, latitude, longitude, reporter_id, resolved_at,
              created_at, updated_at
       FROM issues
       WHERE id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async createWithHistory({
    title,
    description,
    category,
    severity,
    neighborhood,
    latitude,
    longitude,
    reporterId,
  }) {
    const issueId = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO issues (
           title, description, category, status, severity,
           neighborhood, latitude, longitude, reporter_id
         )
         VALUES ($1, $2, $3, 'open', $4, $5, $6, $7, $8)
         RETURNING id`,
        [title, description, category, severity, neighborhood, latitude, longitude, reporterId]
      );
      const id = inserted.rows[0].id;

      await client.query(
        `INSERT INTO issue_status_history (issue_id, changed_by, from_status, to_status, note)
         VALUES ($1, $2, NULL, 'open', $3)`,
        [id, reporterId, 'Issue reported']
      );

      return id;
    });

    return this.findByIdWithHistory(issueId, reporterId);
  },

  async updateById(id, fields, currentUserId) {
    const allowedColumns = {
      title: 'title',
      description: 'description',
      category: 'category',
      severity: 'severity',
      neighborhood: 'neighborhood',
      latitude: 'latitude',
      longitude: 'longitude',
    };

    const sets = [];
    const params = [];
    for (const [key, column] of Object.entries(allowedColumns)) {
      if (fields[key] !== undefined) {
        params.push(fields[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    sets.push('updated_at = NOW()');
    params.push(id);

    const { rows } = await query(
      `UPDATE issues
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING id`,
      params
    );

    if (rows.length === 0) {
      return null;
    }

    return this.findByIdWithHistory(id, currentUserId);
  },

  async deleteById(id) {
    const { rows } = await query('DELETE FROM issues WHERE id = $1 RETURNING id', [id]);
    return rows.length > 0;
  },

  async toggleUpvote(issueId, userId) {
    return withTransaction(async (client) => {
      const exists = await client.query('SELECT id FROM issues WHERE id = $1', [issueId]);
      if (exists.rows.length === 0) {
        throw new NotFoundError('Issue not found');
      }

      const removed = await client.query(
        `DELETE FROM issue_upvotes
         WHERE issue_id = $1 AND user_id = $2
         RETURNING issue_id`,
        [issueId, userId]
      );

      let hasUpvoted = false;
      if (removed.rows.length === 0) {
        await client.query(
          `INSERT INTO issue_upvotes (issue_id, user_id)
           VALUES ($1, $2)
           ON CONFLICT (issue_id, user_id) DO NOTHING`,
          [issueId, userId]
        );
        hasUpvoted = true;
      }

      const countResult = await client.query(
        'SELECT COUNT(*)::int AS count FROM issue_upvotes WHERE issue_id = $1',
        [issueId]
      );

      return {
        issueId,
        upvoteCount: countResult.rows[0].count,
        hasUpvoted,
      };
    });
  },

  async updateStatusWithHistory({ issueId, fromStatus, toStatus, resolvedAt, changedBy, note }) {
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE issues
         SET status = $1,
             resolved_at = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [toStatus, resolvedAt, issueId]
      );

      await client.query(
        `INSERT INTO issue_status_history (issue_id, changed_by, from_status, to_status, note)
         VALUES ($1, $2, $3, $4, $5)`,
        [issueId, changedBy, fromStatus, toStatus, note]
      );
    });

    return this.findByIdWithHistory(issueId, changedBy);
  },
};
