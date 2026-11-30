import { query } from '../config/db.js';

export const analyticsRepository = {
  /**
   * Computes live civic KPIs, category distribution, and neighborhood hot-spots
   * directly in PostgreSQL.
   */
  async getSummary() {
    const totalsResult = await query(`
      SELECT
        COUNT(*)::int AS all,
        COUNT(*) FILTER (WHERE status = 'open')::int AS open,
        COUNT(*) FILTER (WHERE status = 'acknowledged')::int AS acknowledged,
        COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress,
        COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved,
        COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected,
        ROUND(
          AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600.0)
          FILTER (WHERE status = 'resolved' AND resolved_at IS NOT NULL),
          1
        )::float AS avg_resolution_hours
      FROM issues
    `);

    const byCategoryResult = await query(`
      SELECT
        category,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status IN ('open', 'acknowledged', 'in_progress'))::int AS active
      FROM issues
      GROUP BY category
      ORDER BY total DESC, category ASC
    `);

    const byNeighborhoodResult = await query(`
      SELECT
        neighborhood,
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status IN ('open', 'acknowledged', 'in_progress'))::int AS active
      FROM issues
      GROUP BY neighborhood
      ORDER BY total DESC, neighborhood ASC
      LIMIT 6
    `);

    const row = totalsResult.rows[0] || {};
    return {
      totals: {
        all: Number(row.all ?? 0),
        open: Number(row.open ?? 0),
        acknowledged: Number(row.acknowledged ?? 0),
        in_progress: Number(row.in_progress ?? 0),
        resolved: Number(row.resolved ?? 0),
        rejected: Number(row.rejected ?? 0),
      },
      avgResolutionHours:
        row.avg_resolution_hours !== null && row.avg_resolution_hours !== undefined
          ? Number(row.avg_resolution_hours)
          : null,
      byCategory: byCategoryResult.rows.map((r) => ({
        category: r.category,
        total: Number(r.total),
        active: Number(r.active),
      })),
      topNeighborhoods: byNeighborhoodResult.rows.map((r) => ({
        neighborhood: r.neighborhood,
        total: Number(r.total),
        active: Number(r.active),
      })),
    };
  },
};
